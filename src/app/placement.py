"""A single object placed anew in the Editor (trackplace writes it into the kn5): what a placement is, what it does to points, where it
puts the object list's places. Pure.

A placement {"id", "x", "y", "z", "turn", "scale"} scales an object by scale and turns it by turn degrees around the upright through its
place (seen from above counter-clockwise, east to north), then moves it by x, y, z metres (AC: east, up, minus north). Its place: where
the build put it (track.objectlist's "at", the middle of its foot); a tree's or bush's the middle of its foot, by its corners. What
belongs to an object (a house's sign and door) goes with it, and can be placed by itself too: first its own placement, then its owner's.
The Move tool adds the change of ground height while dragging, retaining its clearance; this transform keeps that chosen height.
A slope under a house moved there is Elevation's.
"""
import math

import numpy as np

MAX_ID = 64
MAX_MOVE_M = 1000.0         # how far from where it was built: it stays in its tile's mesh, which AC draws while that sphere, grown by the
# way, is in view; a few tiles' way is a correction, further it would be another track
MAX_RAISE_M = 100.0         # (trackheights.MAX_MM: no real correction needs more)
MIN_SCALE, MAX_SCALE = 0.1, 10.0    # a tenth: smaller, a house is a box at the kerb; ten times: a bench as big as a house
NOT_ALONE = {"power line"}  # Wire endpoints follow their poles.
FIELDS = ("x", "y", "z", "turn", "scale")


def problem(p):
    """What is wrong with a placement as the draft holds it, None if nothing."""
    if not (isinstance(p, dict) and isinstance(p.get("id"), str) and 0 < len(p["id"]) <= MAX_ID and "#" in p["id"]):
        return "no id"
    if not all(type(p.get(k)) in (int, float) and math.isfinite(p[k]) for k in FIELDS):
        return "no numbers"
    if math.hypot(p["x"], p["z"]) > MAX_MOVE_M or abs(p["y"]) > MAX_RAISE_M:
        return "too far"
    if abs(p["turn"]) > 360 or not MIN_SCALE <= p["scale"] <= MAX_SCALE:
        return "no turn or size"
    return None


def problems(placed):
    """What is wrong with a list of placements, each and together (each object once); None if nothing."""
    if not isinstance(placed, list):
        return "no list"
    wrong = next(filter(None, map(problem, placed)), None)
    if wrong:
        return wrong
    return "an object placed twice" if len({p["id"] for p in placed}) != len(placed) else None


def turning(turn):
    """The matrix that turns by turn degrees around the upright, counter-clockwise from above (AC's z is minus north)."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    return np.array([[c, 0.0, s], [0.0, 1.0, 0.0], [-s, 0.0, c]])


def chain(entry, tile, k, by_id):
    """The placements that move object k of a tile's list entry, its own first, then its owner's, ...: [(its place, the placement)].
    by_id: {id: placement}."""
    out = []
    while k >= 0:
        p = by_id.get(f"{tile}#{k}")
        if p:
            out.append((entry["at"][k], p))
        k = entry["parents"][k]
    return out


def through(pos, normal, tangent, placements, basis=None):
    """Places and directions (each n by 3) as placements [(its place, the placement)] move them, in that order."""
    pos, normal, tangent = (np.asarray(a, np.float64) for a in (pos, normal, tangent))
    for pivot, p in placements:
        rotation = turning(p["turn"])
        if basis is not None and p["turn"]:
            # Model vertices already carry their parking slope. Turn them about that plane's normal.
            frame = np.reshape(basis, (3, 3))
            rotation = frame @ rotation @ frame.T
        pos = pivot + (pos - np.asarray(pivot, np.float64)) @ (p["scale"] * rotation).T + [p["x"], p["y"], p["z"]]
        normal, tangent = normal @ rotation.T, tangent @ rotation.T
    return pos, normal, tangent


def tiles_of(by_id):
    """The tiles whose objects any of those placements name. A billboard's id names its mesh's base instead."""
    return {id_.rsplit("#", 1)[0] for id_ in by_id}


def sign_pose(details, turn, scale):
    """The pose of a generated town sign in baked geometry after a turn and uniform size change. Pure."""
    return {**details, "turn": (details["turn"] + turn + 180) % 360 - 180,
            "scale": details.get("scale", 1) * scale}


def house_pose(details, matrix):
    """Transform a generated house footprint and its measured roof rise and map bearing with its walls. Pure."""
    ring = np.asarray(details["footprint"])
    linear, offset = matrix[:, :3], matrix[:, 3]
    moved = np.column_stack((ring[:, 0], np.zeros(len(ring)), ring[:, 1])) @ linear.T + offset
    params = dict(details.get("parameters", {}))
    if params.get("roof_direction") is not None:
        turn = math.degrees(math.atan2(linear[0, 2], linear[2, 2]))
        params["roof_direction"] = (params["roof_direction"] - turn) % 360
    scale = float(np.linalg.norm(linear[:, 0]))
    for key in ("roof_height", "height", "floor_h", "min_h"):
        if params.get(key) is not None:
            params[key] *= scale
    return {**details, "footprint": moved[:, [0, 2]].tolist(), "parameters": params}


def wall_profile(profile, placements):
    """Move the baked wall's cap vertices and profile with its collision mesh for subsequent wall edits. Pure."""
    base = np.asarray(profile["base"])
    foot = np.column_stack((base[:, 0], profile["foot"], -base[:, 1]))
    top = foot.copy()
    top[:, 1] = profile["top"]
    def points(rows):
        directions = np.zeros_like(rows)
        return through(rows, directions, directions, placements)[0]
    moved = points(foot)
    updated = {**profile, "base": (moved[:, [0, 2]] * [1, -1]).tolist(),
               "foot": moved[:, 1].tolist(), "top": points(top)[:, 1].tolist(),
               "tops": points(np.asarray(profile["tops"], np.float32)).astype(np.float32).tolist()}
    if "toward" in profile:
        toward = np.asarray(profile["toward"])
        directions = np.column_stack((toward[:, 0], np.zeros(len(toward)), -toward[:, 1]))
        _, turned, _ = through(foot, directions, directions, placements)
        updated["toward"] = (turned[:, [0, 2]] * [1, -1]).tolist()
    if "thick" in profile:
        updated["thick"] = (np.asarray(profile["thick"]) * math.prod(p["scale"] for _, p in placements)).tolist()
    return updated


def list_placed(objects, placed):
    """The object list with its objects' places as the placements moved them."""
    if not placed:
        return objects
    by_id, out = {p["id"]: p for p in placed}, dict(objects)
    for tile in tiles_of(by_id) & objects.keys():
        entry, at = objects[tile], []
        details = entry.get("details", [])
        updated = {}
        for k, place in enumerate(entry["at"]):
            moving = chain(entry, tile, k, by_id)
            at.append([round(float(c), 3) for c in through([place], [[0, 1, 0]], [[1, 0, 0]], moving)[0][0]] if moving else place)
            if moving and details and details[k].get("asset") == "at-town-sign" and "turn" in details[k]:
                updated[k] = sign_pose(details[k], sum(p["turn"] for _, p in moving), math.prod(p["scale"] for _, p in moving))
            if moving and details and details[k].get("footprint") and entry["kinds"][k] == "house":
                axes = np.vstack((np.zeros(3), np.eye(3)))
                posed = through(axes, axes, axes, moving)[0]
                updated[k] = house_pose(details[k], np.c_[(posed[1:] - posed[0]).T, posed[0]])
            if moving and details and details[k].get("wall", {}).get("tops"):
                updated[k] = {**details[k], "wall": wall_profile(details[k]["wall"], moving)}
        out[tile] = {**entry, "at": at}
        if updated:
            out[tile]["details"] = [updated.get(k, d) for k, d in enumerate(details)]
    return out
