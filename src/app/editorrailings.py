"""Find a generated bridge parapet inside its shared concrete mesh and fit Library railings to it."""
from collections import defaultdict
import functools
import hashlib
import re
import secrets

import numpy as np

from app import paths

paths.include_engine()
import roadmesh  # noqa: E402
from app import modeldata, objectlibrary, sidewalkcuts, trackview
from scenery import bridgerails, catalogue, facades
from track import kn5


def _rings(vertices):
    """Recognise stations from the generated Jersey profile's positions and perimeter UVs. Pure."""
    p = vertices["pos"].astype(float)
    uv = vertices["uv"]
    by_u = defaultdict(list)
    for i, u in enumerate(uv[:, 0]):
        by_u[u].append(i)
    for u, ids in by_u.items():
        ids = np.asarray(ids)
        v = uv[ids, 1]
        for base in np.unique(p[ids[np.abs(v) < .00015]], axis=0):
            delta = p[ids] - base
            radial = np.hypot(delta[:, 0], delta[:, 2])
            # OBJ rounds positions to millimetres and UVs to four decimal places before KN5 export.
            tops = np.flatnonzero((radial < .0015) & (delta[:, 1] > .01) &
                                  (delta[:, 1] <= roadmesh.PARAPET_H + .002) &
                                  (np.abs(v + roadmesh.UV_M * delta[:, 1]) < .0006))
            for h in np.unique(delta[tops, 1]):
                profile = np.array(roadmesh.jersey_section(h))
                closed = np.vstack([profile, profile[0]])
                perimeter = np.r_[0., np.linalg.norm(np.diff(closed, axis=0), axis=1).cumsum()]
                matches = [(np.abs(radial - offset) < .003) & (np.abs(v + per * roadmesh.UV_M) < .0008)
                           for (offset, _), per in zip(closed, perimeter)]
                if all(m.any() for m in matches):
                    toe = delta[np.flatnonzero(matches[-2])[0], [0, 2]]
                    normal = toe / np.linalg.norm(toe)
                    row = [*base, *normal, h]
                    yield u, row, ids[np.logical_or.reduce(matches)]


def _sections(vertices, faces):
    """Each separate parapet in a concrete mesh, with both windings and its ordered stations. Pure."""
    rings = list(_rings(vertices))
    owner = np.full(len(vertices), -1, int)
    positions = defaultdict(list)
    for i, (_, _, ids) in enumerate(rings):
        owner[ids] = i
        for xyz in np.unique(vertices["pos"][ids], axis=0):
            positions[tuple(xyz)].append(i)
    links = defaultdict(set)
    members = defaultdict(list)
    face_stations = owner[faces]
    for f in np.flatnonzero((face_stations >= 0).all(axis=1)):
        stations = set(face_stations[f])
        for a in stations:
            links[a].update(stations)
            members[a].append(int(f))
    # End caps have separate planar UVs. All three of their positions belong to a single ring.
    for f in np.flatnonzero((face_stations < 0).any(axis=1)):
        a, b, c = (positions.get(tuple(x), ()) for x in vertices["pos"][faces[f]])
        for i in set(a).intersection(b, c):
            members[i].append(int(f))
    remaining = set(links)
    while remaining:
        seed = remaining.pop()
        found, pending = {seed}, [seed]
        while pending:
            others = links[pending.pop()] & remaining
            pending.extend(others)
            remaining.difference_update(others)
            found.update(others)
        if len(found) > 1:
            yield (np.unique([n for st in found for n in members[st]]),
                   [rings[i][1] for i in sorted(found, key=lambda i: rings[i][0])])


class NoRailing(ValueError):
    """The chosen concrete face belongs to another part of the bridge."""


def _at(sections, seed):
    if type(seed) is int:
        for numbers, stations in sections:
            if seed in numbers:
                return numbers, stations
    raise NoRailing("Click the railing above the bridge deck")


def concrete(vertices, faces, seed):
    """Selected parapet faces including caps and both windings, and ordered AC stations. Pure."""
    return _at(_sections(vertices, faces), seed)


@functools.lru_cache(maxsize=32)
def _mesh_sections(path, revision, name):
    scan = trackview._scan(path, revision)
    matches = [(i, m) for i, m in enumerate(scan["meshes"]) if m["name"] == name]
    if len(matches) != 1:
        raise ValueError("Select one bridge railing")
    i, mesh = matches[0]
    with open(path, "rb") as source:
        return i, list(_sections(*kn5.mesh_arrays(source, mesh)))


def validate_cuts(path, revision, cuts):
    """Structural concrete can only lose complete recognised parapet sections."""
    for cut in cuts:
        if not cut["mesh"].startswith("1WALL_deck_con_"):
            continue
        _, sections = _mesh_sections(path, revision, cut["mesh"])
        wanted = {f for a, n in cut["faces"] for f in range(a, a+n)}
        for faces, _ in sections:
            if faces[0] in wanted and all(f in wanted for f in faces):
                wanted.difference_update(faces)
        if wanted:
            raise ValueError("Select a complete bridge railing above the deck")


def selected(path, revision, body):
    """Highlight and cuts of only the clicked side of a concrete deck."""
    name = body.get("mesh")
    if not isinstance(name, str) or not name.startswith("1WALL_deck_con_") or type(body.get("face")) is not int:
        raise ValueError("Select a concrete bridge railing")
    i, sections = _mesh_sections(path, revision, name)
    numbers, stations = _at(sections, body["face"])
    return ({"material": "guardrail", "truncated": False, "tiles": [], "meshes": [{"mesh": i, "faces": numbers.tolist()}]},
            [{"mesh": name, "faces": sidewalkcuts._ranges(numbers)}], stations)


STATION_M = 2.0          # m between a drawn rail's stations: its posts' bay


def stations(line, flip):
    """bridgerails' stations [x, y, z, inward x, inward z, height] along a kerb-like line [[x, y, z, ...], ...] (AC
    coordinates): the beam faces left of the way the line runs, flip: right. Pure."""
    points = np.asarray(line, float)[:, :3]
    arc = np.r_[0.0, np.linalg.norm(np.diff(points[:, [0, 2]], axis=0), axis=1).cumsum()]
    at = np.linspace(0.0, arc[-1], max(2, int(round(arc[-1] / STATION_M)) + 1))
    rows = np.column_stack([np.interp(at, arc, points[:, k]) for k in range(3)])
    way = np.gradient(rows[:, [0, 2]], axis=0)
    way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-9)
    inward = np.column_stack((way[:, 1], -way[:, 0])) * (-1 if flip else 1)
    return np.column_stack((rows, inward, np.full(len(rows), roadmesh.PARAPET_H))).tolist()


def _asset(style, rows, tone=0):
    """A library record of the railing of style along rows (relative to its place), stored for the draft: its asset."""
    from app import builtinobjects, trackmodels
    template = next((a for a in builtinobjects.catalogue(objectlibrary.ROOT) if a["builtin"]["name"] == style), None)
    if template is None:
        raise ValueError("The bridge railing catalogue is unavailable")
    _, record = trackmodels.snapshot_description(template)
    texture = catalogue.railing_texture(style, tone)
    raw = builtinobjects._glb([(*builtinobjects._enu(bridgerails.build(style, rows)), bridgerails.material(style))], texture)
    record.update(geometry=objectlibrary._summary(modeldata.load(raw)), rail_stations=rows, concrete_tone=tone,
                  model={**record["model"], "sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw)})
    return trackmodels._store_snapshot(record["library"], raw, trackmodels._digest(record), record)[0]


def drawn(ac, name, now, body):
    """A guard rail along the points the user clicked ([x, z, y]), following the ground, as one placed model."""
    from app import trackedits, trackkerbs
    style = body.get("rail")
    if style not in bridgerails.TITLES or type(body.get("flip", False)) is not bool:
        raise ValueError("Choose a guard rail")
    path, scan = trackview._scan_of(ac, name, now["base"])
    # (heights as built: the draft's height changes move a placed object themselves)
    line = trackkerbs.free_line(path, scan, body.get("points"), 0.3, trackedits.moved_without(ac, name, now["base"], None))
    rows = np.array(stations(line, body.get("flip", False)))
    anchor = rows[0, :3].copy()
    rows[:, :3] -= anchor
    model = {"id": "instance_" + secrets.token_hex(12), "at": anchor.tolist(), "collision": "mesh", "replaces": None}
    return {"model": {**model, "asset": _asset(style, rows.tolist())}, "cuts": []}


def replace(ac, name, now, body):
    """Prepare a fitted and portable replacement with its source mask for one editor history entry."""
    from app import builtinobjects, trackedits, trackheights, trackmodels, tracksurfaces
    style = body.get("railing")
    if style not in bridgerails.TITLES:
        raise ValueError("Choose a bridge railing")
    target = body.get("target")
    cuts = []
    if target:
        model = next((m for m in now["models"] if m["id"] + "#0" == target), None)
        if not model:
            raise ValueError("Select the railing again")
        _, old = trackmodels.resolve(ac, name, model["asset"])
        if old.get("builtin", {}).get("name") not in bridgerails.TITLES:
            raise ValueError("Select a railing model")
        stations = old.get("rail_stations", bridgerails.SAMPLE)
        tone = old.get("concrete_tone", 0)
    else:
        path, scan = trackview._scan_of(ac, name, now["base"])
        selection, cuts, stations = selected(path, now["base"], body)
        i = selection["meshes"][0]["mesh"]
        material = scan["materials"][scan["meshes"][i]["material"]].name
        match = re.fullmatch(r"con_(\d+)_[0-9]+", material)
        tone = int(match[1]) if match and int(match[1]) < len(facades.CONCRETE_TONES) else 0
        # Repeated requests against an already hidden source must not duplicate the fitted model.
        hidden = tracksurfaces.going(scan, [s for s in now["surfaces"] if "material" not in s])
        mesh_indices = {m["name"]: i for i, m in enumerate(scan["meshes"])}
        for cut in cuts:
            mask = hidden.get(mesh_indices[cut["mesh"]])
            if mask is not None and any(mask[a:a+n].any() for a, n in cut["faces"]):
                raise ValueError("This railing has already been edited")
        local = np.array(stations)
        # A scoped deck correction can raise each station by a different amount.
        if now["heights"]:
            moved = trackedits.moved_now(ac, name, now["base"])
            if moved and i in moved.vertices:
                with open(path, "rb") as file:
                    vertices, _ = kn5.mesh_arrays(file, scan["meshes"][i])
                raised = {tuple(p): q[1] for p, q in zip(vertices["pos"], moved.vertices[i]["pos"])}
                local[:, 1] = [raised[tuple(row[:3])] for row in local]
        anchor = local[0, :3].copy()
        local[:, :3] -= anchor
        stations = local.tolist()
        anchor[1] -= float(trackheights.Field(now["heights"]).at(anchor[0], anchor[2])[0])
        model = {"id": "instance_" + secrets.token_hex(12), "at": anchor.tolist(), "collision": "mesh", "replaces": None}
    return {"model": {**model, "asset": _asset(style, stations, tone)}, "cuts": cuts}
