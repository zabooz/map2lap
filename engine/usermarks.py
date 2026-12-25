"""The guard rails and road widths the user marks along the route.

A mark is {"kind": "rail", "start": [lat, lon], "end": [lat, lon], "side": "left" | "right" | "both" (of the route's
direction) | "none" (no rail there, the map data's neither)} or {"kind": "width", "start": ..., "end": ..., "metres": the carriageway's width, "manual": set by hand
rather than measured (widthmeasure)} or {"kind": "layout", "name", "start", "end"}: one more stage of the route
(track/layouts.py), its finish before its start for the other way. checked() admits them, stretch() cuts the route between a
mark's ends, rail_rows() stands Forest rows (guardrails.GROUPS) along the edge of the road under that line.
"""
import math

import numpy as np

MAX_MARKS = 200
WIDTH_M = (3.0, 20.0)       # m: a narrow one-lane road to a four-lane one
FAR_M = 100.0               # m: a mark's end this far off the route belongs to a route since changed
STEP_M = 2.8                # m between module centres (guardrails.MODULE_STEP_M: the 3 m models overlap)
ON_ROAD_M = 6.0             # m: the route's line lies this near its road's centreline
OUTSIDE_M = 0.4             # m outside the drawn carriageway
OWNED_M = 1.9               # m: at most this far out, or the rail has no road (editorinfo.guardrail_roads: 2 m)
ALONG_M = 4.0               # m between the points a road is judged at for the route's sidewalks
ALONG_LEAST = 5             # of them on the marked line (20 m): the road is the route's
WALK_CUT_M = 1.2            # m about a sidewalk's middle line that takes it away
CLEARED_M = 10.0            # m from a stretch marked "none" within which the map's rails go
CLEAR_M = 0.3               # m kept from any carriageway's edge: a joining road keeps its way in


def checked(marks):
    """The marks of a build input or an API request, as stored. Pure; ValueError for anything else."""
    if marks in (None, []):
        return []
    if not isinstance(marks, list) or len(marks) > MAX_MARKS:
        raise ValueError(f"At most {MAX_MARKS} road marks")
    out = []
    for mark in marks:
        try:
            kind = mark["kind"]
            # (6 places: 0.1 m; a track code carries up to MAX_MARKS of them)
            ends = {key: [round(float(mark[key][0]), 6), round(float(mark[key][1]), 6)] for key in ("start", "end")}
            if not all(abs(lat) <= 90 and abs(lon) <= 180 for lat, lon in ends.values()):
                raise ValueError
            if kind == "walk" and mark["side"] in ("left", "right", "both", "none"):
                out.append({"kind": kind, **ends, "side": mark["side"]})
            elif kind == "rail" and mark["side"] in ("left", "right", "both", "none"):
                out.append({"kind": kind, **ends, "side": mark["side"],
                            **({"found": "map"} if mark.get("found") == "map" else {}),
                            **({"of": mark["of"]} if mark["side"] == "none" and mark.get("of") in ("left", "right") else {})})
            elif kind == "width" and WIDTH_M[0] <= float(mark["metres"]) <= WIDTH_M[1]:
                out.append({"kind": kind, **ends, "metres": float(mark["metres"]),
                            **({"manual": True} if mark.get("manual") else {})})
            elif kind == "layout" and isinstance(mark["name"], str) and 0 < len(mark["name"].strip()) <= 40:
                out.append({"kind": kind, **ends, "name": mark["name"].strip()})
            else:
                raise ValueError
        except (KeyError, TypeError, IndexError, ValueError):
            raise ValueError("Invalid road mark") from None
    return out


def built(mark):
    """Whether a rail mark is one to build: an unchanged one of the map data stands there already. Pure."""
    return mark["kind"] == "rail" and mark.get("found") != "map"


def _project(points, at):
    """(segment index, share along it, distance) of the point of the line nearest at. Pure."""
    a, d = points[:-1], np.diff(points, axis=0)
    t = np.clip(((at - a) * d).sum(1) / np.maximum((d * d).sum(1), 1e-18), 0.0, 1.0)
    distance = np.linalg.norm(a + t[:, None] * d - at, axis=1)
    i = int(np.argmin(distance))
    return i, float(t[i]), float(distance[i])


def stretch(route, start, end, closed):
    """The route's [[lat, lon], ...] between the points nearest start and end, in the route's direction; on a closed
    course it runs over the start line when end lies before start. Pure."""
    points = np.asarray(route, np.float64)
    scale = np.array([1.0, math.cos(math.radians(float(points[0, 0])))])    # (longitude's degree is shorter)
    metric = points * scale
    # shortcut: nearest point only; where two legs of a route lie within a few metres a mark may take the other leg
    found = [_project(metric, np.asarray(p, np.float64) * scale) for p in (start, end)]
    if max(f[2] for f in found) * 111_320.0 > FAR_M:
        return []
    if found[0][:2] > found[1][:2] and not closed:
        found.reverse()
    (i, s, _), (j, t, _) = found
    a = points[i] + s * (points[i + 1] - points[i])
    b = points[j] + t * (points[j + 1] - points[j])
    if (i, s) <= (j, t):
        inner = points[i + 1:j + 1]
    else:
        inner = np.concatenate((points[i + 1:], points[1:j + 1]))
    line = [a, *inner, b]
    return [p.tolist() for k, p in enumerate(line) if k == 0 or np.linalg.norm(p - line[k - 1]) > 1e-9]


def _segments(roads_near):
    """(a, b, half width, offset of a rail from the centreline) arrays of the carriageways."""
    from roads import edge_margin
    a, b, half, offset = [], [], [], []
    for _fid, spec, line, *_ in roads_near:
        xy = np.asarray(line, np.float64)[:, :2]
        if spec is None or len(xy) < 2:
            continue
        h = float(spec.width) / 2
        a.extend(xy[:-1])
        b.extend(xy[1:])
        half.extend([h] * (len(xy) - 1))
        offset.extend([h + min(edge_margin(spec) + OUTSIDE_M, OWNED_M)] * (len(xy) - 1))
    return tuple(np.asarray(v, np.float64) for v in (a, b, half, offset))


def _place(point, direction, sign, segments):
    """The rail's point beside the road under the route's point (sign +1 right of direction), or None: no road there, or
    the spot lies on another carriageway."""
    a, b, half, offset = segments
    d = b - a
    length = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
    t = np.clip(((point - a) * d).sum(1) / (length * length), 0.0, 1.0)
    foot = a + t[:, None] * d
    distance = np.linalg.norm(foot - point, axis=1)
    own = (distance <= ON_ROAD_M) & (np.abs(d @ direction) / length >= 0.85)
    if not own.any():
        return None
    k = int(np.flatnonzero(own)[np.argmin(distance[own])])
    right = np.array([direction[1], -direction[0]])
    spot = foot[k] + sign * right * offset[k]
    t = np.clip(((spot - a) * d).sum(1) / (length * length), 0.0, 1.0)
    if (np.linalg.norm(a + t[:, None] * d - spot, axis=1) < half + CLEAR_M).any():
        return None
    return spot


def cleared(rows, lines):
    """The Forest rows without those within CLEARED_M of a stretch marked as having none. lines: ((line (k, 2) ENU m,
    "left" | "right" | "both": the side of the line's direction that has none), ...). Pure."""
    for line, side in lines:
        points = np.asarray(line, np.float64)[:, :2]
        if len(points) < 2:
            continue

        def goes(row):
            at = np.asarray(row[1:3], np.float64)
            i, _share, distance = _project(points, at)
            d, v = points[i + 1] - points[i], at - points[i]
            left = d[0] * v[1] - d[1] * v[0] > 0
            return distance <= CLEARED_M and side in ("both", "left" if left else "right")
        rows = [row for row in rows if not goes(row)]
    return rows


def sidewalks(roads_near, marks):
    """(roads_near, cuts): where the route is marked for sidewalks ((line (k, 2) ENU m, side), ...), it has them only
    where a mark gives a side. A road along the marked line gets those sides alone, whatever the map says, and cuts
    [(line (m, 2), half width), ...] takes each away again outside its marks. roads_near: ((fid, spec, centreline, lon),
    ...). Pure."""
    import roads
    stretches = [(np.asarray(line, np.float64)[:, :2], side) for line, side in marks if len(line) > 1]
    if not stretches:
        return roads_near, []
    out, cuts = [], []
    for fid, spec, pts, lon in roads_near:
        dense = roads.densify(np.asarray(pts, np.float64), ALONG_M)
        heading = np.gradient(dense[:, :2], axis=0)
        heading /= np.maximum(np.linalg.norm(heading, axis=1, keepdims=True), 1e-9)
        on = np.zeros(len(dense), bool)
        wanted = {1: np.zeros(len(dense), bool), -1: np.zeros(len(dense), bool)}     # (+1: left of the geometry)
        for line, side in stretches:
            a, d = line[:-1], np.diff(line, axis=0)
            length = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
            t = np.clip(((dense[:, None, :2] - a) * d).sum(2) / (length * length), 0.0, 1.0)
            far = np.linalg.norm(a + t[..., None] * d - dense[:, None, :2], axis=2)
            k = np.argmin(far, axis=1)
            cos = (heading * d[k]).sum(1) / length[k]
            here = (far[np.arange(len(dense)), k] <= ON_ROAD_M) & (np.abs(cos) >= 0.85)
            on |= here
            for name, sign in (("left", 1), ("right", -1)):
                if side in (name, "both"):
                    for turn in (1, -1):
                        wanted[sign * turn] |= here & (cos * turn > 0)
        if on.sum() < min(ALONG_LEAST, len(on) // 2 + 1):
            out.append((fid, spec, pts, lon))
            continue
        sides = tuple(sign for sign in (1, -1) if wanted[sign].any())
        out.append((fid, spec._replace(sides=sides, sidewalk_unknown=0), pts, lon))
        for sign in sides:
            walk = roads.offset_polyline(dense, sign * (spec.width + spec.walk) / 2)[:, :2]
            gone = np.flatnonzero(~wanted[sign])
            for run in np.split(gone, np.flatnonzero(np.diff(gone) > 1) + 1):
                if len(run) > 1:
                    cuts.append((walk[run], WALK_CUT_M))
    return out, cuts


def painted_spec(spec, lon, lat, marks):
    """spec as sidewalks() leaves a road along lat / lon (k,), for the ground painted beside it; marks: ((line (m, 2)
    [lat, lon], side), ...). Pure."""
    if not marks or len(lat) < 2:
        return spec
    scale = np.array([111_320.0 * math.cos(math.radians(float(lat[0]))), 111_320.0])

    def metres(lon_, lat_):
        return (np.column_stack((lon_, lat_)) - (float(lon[0]), float(lat[0]))) * scale
    line = np.column_stack((metres(lon, lat), np.zeros(len(lat))))
    local = [(metres(np.asarray(m)[:, 1], np.asarray(m)[:, 0]), side) for m, side in marks]
    return sidewalks([("", spec, line, 0.0)], local)[0][0][1]


def rail_rows(line, side, roads_near, box, ground):
    """Forest rows (guardrails.forest_rows' layout) along one marked stretch: line (k, 2) its route in ENU metres, side
    "left" | "right" | "both", roads_near ((fid, spec, centreline (k, >= 2), ...)), ground(xy (n, 2)) heights. Only the
    modules centred in box (x0, y0, x1, y1): the neighbouring tiles make theirs from the same stations. Pure."""
    line = np.asarray(line, np.float64)[:, :2]
    segments = _segments(roads_near)
    if len(line) < 2 or not len(segments[0]):
        return []
    arc = np.r_[0.0, np.linalg.norm(np.diff(line, axis=0), axis=1).cumsum()]
    count = int(arc[-1] // STEP_M)
    if not count:
        return []
    stations = (arc[-1] - count * STEP_M) / 2 + STEP_M * np.arange(count + 1)
    at = np.column_stack([np.interp(stations, arc, line[:, k]) for k in (0, 1)])
    rows = []

    def add(a, b, sign, first, last):
        """The module from a to b; first / last: it begins or ends its run."""
        mid = (a + b) / 2
        if not (box[0] <= mid[0] < box[2] and box[1] <= mid[1] < box[3]):
            return
        # The beam is drawn at -back, and back = up x forward lies left of forward: it faces the road when the
        # left rail runs with the route and the right one against it.
        start, stop = (a, b) if sign < 0 else (b, a)
        if sign > 0:
            first, last = last, first
        za, zb, z = ground(np.array([start, stop, mid]))
        group = 1 if first and not last else 2 if last and not first else 0
        z = za if group == 1 else zb if group == 2 else z      # (a cap stands on its end point)
        p = start if group == 1 else stop if group == 2 else mid
        forward = np.array([*(stop - start), zb - za], np.float64)
        forward /= np.linalg.norm(forward)
        up = np.array([0.0, 0.0, 1.0]) - forward[2] * forward
        up /= np.linalg.norm(up)
        back = np.cross(up, forward)
        rows.append([round(float(v), 4) for v in (
            group, p[0], p[1], z, math.degrees(math.atan2(forward[1], forward[0])), 0.0, 0.9, 0.5,
            *forward, *back, *up)])

    for name, sign in (("left", -1.0), ("right", 1.0)):
        if side not in (name, "both"):
            continue
        ahead = []
        for i in range(len(at)):
            d = at[min(i + 1, count)] - at[max(i - 1, 0)]
            norm = float(np.linalg.norm(d))
            ahead.append(None if norm < 1e-6 else d / norm)
        ends = [None if d is None else _place(at[i], d, sign, segments) for i, d in enumerate(ahead)]

        def between(i):
            """The points along the edge from station i to the next, no farther apart than a module reaches: a bend's
            outer side is longer than the line. (From the stations alone: every tile finds the same.)"""
            a, b = ends[i], ends[i + 1]
            parts = max(1, int(np.ceil(np.linalg.norm(b - a) / STEP_M - 1e-6)))
            out = [a]
            for k in range(1, parts):
                t = k / parts
                d = (1 - t) * ahead[i] + t * ahead[i + 1]
                point = _place(at[i] + t * (at[i + 1] - at[i]), d / max(np.linalg.norm(d), 1e-9), sign, segments)
                if point is not None:
                    out.append(point)
            return out + [b]
        steps = [(None if ends[i] is None or ends[i + 1] is None or np.linalg.norm(ends[i + 1] - ends[i]) > 4 * STEP_M
                  else between(i)) for i in range(count)]
        for i, points in enumerate(steps):
            if points is None:
                continue
            for k, (a, b) in enumerate(zip(points, points[1:])):
                # (past a road's end two points fall on its last one: no module there)
                if not 0.1 < float(np.linalg.norm(b - a)) <= 3.0:
                    continue
                add(a, b, sign, k == 0 and (i == 0 or steps[i - 1] is None),
                    k == len(points) - 2 and (i == count - 1 or steps[i + 1] is None))
    return rows
