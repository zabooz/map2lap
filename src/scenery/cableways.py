"""Static four-seat gondolas on mapped OSM alignments. Positions and heights are in local ENU metres."""
import functools
import hashlib
import json
import math
from pathlib import Path
from typing import NamedTuple

import numpy as np


class Variant(NamedTuple):
    cabin: str
    tower: str
    half_gauge: float
    roller_height: float
    tower_height: float


class Terminal(NamedTuple):
    model: str
    left: tuple
    right: tuple
    rear: tuple
    foundation: float


PACK = Path(__file__).resolve().parents[2] / "assets/cableways"
# Axes and dimensions of the Blender pair: cabin origin at the grip, tower foot on the ground.
VARIANTS = {"AT": Variant("rossbach-cabin", "rossbach-tower", 2.35, 11.11, 12.705)}
# Local buildings are identified independently of the country's cabin variant. The two downhill
# corners of OSM way 227492327 set the entrance centre, width and azimuth of the Rossbach model.
TERMINALS = {11191472256: Terminal("rossbach-upper-terminal", (47.0476711, 12.8510368),
                                (47.0477248, 12.8509534), (47.0478651, 12.8513062), 3.8)}
CABIN_INTERVAL = 45.0  # representative spacing along a moving rope at one instant; dispatch varies by lift.
STATION_GRIP = 5.02    # height of the station guide in the terminal GLB, also used without a mapped height.
ROPE_RADIUS = .033     # visible steel rope including its strands in the compact game model.


def variant(country):
    """Cabin, support and matching attachments for the build country. Pure."""
    return VARIANTS.get(country, VARIANTS["AT"])


@functools.lru_cache(maxsize=1)
def snapshot():
    """OSM ways with unwrapped longitude bounds for quick tile rejection."""
    with (PACK / "osm-four-seat.jsonl").open(encoding="utf-8") as stream:
        next(stream)  # ODbL attribution and snapshot timestamp.
        rows = list(map(json.loads, stream))
    first_end = {}
    for row in rows:
        for node in (row["nodes"][0], row["nodes"][-1]):
            first_end.setdefault(node[0], row["id"])
    for row in rows:
        row["shared_ends"] = [node[0] for node in (row["nodes"][0], row["nodes"][-1])
                              if first_end[node[0]] != row["id"]]
    bounds = []
    for row in rows:
        xy = np.array([n[1:3] for n in row["nodes"]])
        xy[:, 0] = np.degrees(np.unwrap(np.radians(xy[:, 0])))
        bounds.append([*xy.min(0), *xy.max(0)])
    return rows, np.asarray(bounds)


def near(frame, box):
    """Ways near an ENU tile, with their full projected centrelines for continuous cable and cabin spacing."""
    x0, y0, x1, y1 = box
    # Include the outer carriage and wheel bank when the mapped axis falls just outside the tile.
    pad = 32.  # includes the footprint of the 30.8 m hall adjoining its entrance
    lat, lon, _ = frame.enu_to_geodetic(np.array([x0-pad, x0-pad, x1+pad, x1+pad]),
                                         np.array([y0-pad, y1+pad, y0-pad, y1+pad]), 0.)
    lon = np.degrees(np.unwrap(np.radians(lon)))
    centre = (lon.min() + lon.max()) / 2
    rows, bounds = snapshot()
    mid = centre + ((bounds[:, 0] + bounds[:, 2]) / 2 - centre + 180.) % 360. - 180.
    half = (bounds[:, 2] - bounds[:, 0]) / 2
    hits = (mid-half <= lon.max()) & (mid+half >= lon.min()) & (bounds[:, 1] <= lat.max()) & (bounds[:, 3] >= lat.min())
    for i in np.flatnonzero(hits):
        row = rows[i]
        points = np.asarray([n[1:3] for n in row["nodes"]])
        for j in (0, len(points)-1):
            station = TERMINALS.get(row["nodes"][j][0])
            if station:
                points[j] = np.mean([station.left, station.right], axis=0)[::-1]
        e, n, _ = frame.geodetic_to_enu(points[:, 1], points[:, 0], 0.)
        yield row, np.column_stack((e, n))


def terminal_rings(frame, lines, tiles):
    """Projected entrance footprint witnesses for stations rendered within the built tiles. Pure."""
    corners = []
    for row, _ in lines:
        for node in (row["nodes"][0], row["nodes"][-1]):
            if node[0] in TERMINALS:
                spec = TERMINALS[node[0]]
                ll = np.array([spec.left, spec.right, spec.rear])
                x, y, _ = frame.geodetic_to_enu(ll[:, 0], ll[:, 1], 0.)
                ring = np.c_[x, y]
                # Only replace an existing house where the tile owning the new entrance is built.
                if tuple(np.floor(ring[:2].mean(0)/256).astype(int)) in tiles:
                    corners.append(ring)
    return corners


def replaces_building(ring, entrances):
    """Does the footprint contain the entrance corners and rear corner of this mapped model? Pure."""
    # The source contains the same OSM vertices. Sub-metre tolerance accommodates coordinate rounding
    # in the saved building list, without claiming adjacent stations or houses.
    return any(np.all(np.linalg.norm(ring[:, None] - edge, axis=2).min(axis=0) < .35) for edge in entrances)


@functools.lru_cache(maxsize=32)
def _model(key):
    """Read the opaque single-atlas Blender model, preserving its ENU origin and flat face normals."""
    from app import modeldata, modelmesh
    model = modeldata.load((PACK / (key + ".glb")).read_bytes())
    part, = modelmesh.geometry(model, {"metres_per_unit": 1., "anchor": [0., 0., 0.]})
    v = part["vertices"]
    raw, = model.images
    material = "gondola-" + hashlib.sha256(raw).hexdigest()[:16]
    return (v["pos"][:, [0, 2, 1]] * [1, -1, 1], v["uv"] * [1, -1] + [0, 1],
            part["faces"], v["normal"][:, [0, 2, 1]] * [1, -1, 1], material, raw)


def _oriented(key, forward, at, scale_z):
    """Transform upright model key to the forward direction and ENU pivot. Pure for the cached model."""
    p, uv, faces, normals, mat, raw = _model(key)
    dx, dy = forward
    rotation = np.array([[dy, -dx, 0.], [dx, dy, 0.], [0., 0., 1.]])
    n = normals / [1., 1., scale_z]
    n /= np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True))
    return mat, raw, (p * [1., 1., scale_z] @ rotation + at, uv, faces, n @ rotation)


def _tube(line):
    """Four-sided dark rope following the clipped ENU profile. Pure."""
    direction = np.gradient(line, axis=0)
    direction /= np.linalg.norm(direction, axis=1)[:, None]
    across = np.c_[direction[:, 1], -direction[:, 0], np.zeros(len(line))]
    across /= np.linalg.norm(across, axis=1)[:, None]
    up = np.cross(across, direction)
    normal = np.stack((across, up, -across, -up), axis=1)
    p = (line[:, None] + ROPE_RADIUS * normal).reshape(-1, 3)
    a = np.arange((len(line)-1)*4)
    b = a//4*4 + (a+1)%4
    faces = np.vstack((np.c_[a, a+4, b], np.c_[b, a+4, b+4]))
    return p, np.zeros((len(p), 2)), faces, normal.reshape(-1, 3)


def _profile(a, b, t, sag):
    """Points on a parabolic suspended rope at fractions t. Pure."""
    t = np.asarray(t).reshape(-1, 1)
    points = a + t*(b-a)
    points[:, 2] -= 4*sag*t[:, 0]*(1-t[:, 0])
    return points


def _cylinder(at, radius, top_radius, height, sides):
    """Closed vertical drum or column with a flat cap, ENU coordinates. Pure."""
    angle = np.arange(sides)*2*math.pi/sides
    radial = np.c_[np.cos(angle), np.sin(angle), np.zeros(sides)]
    bottom = radial*radius + at
    top = radial*top_radius + at + [0., 0., height]
    p = np.vstack((bottom, top, bottom, top))
    i = np.arange(sides)
    j = (i+1) % sides
    cap = np.arange(1, sides-1)
    faces = np.vstack((np.c_[i, j, j+sides], np.c_[i, j+sides, i+sides],
                       np.c_[cap*0, cap+1, cap]+2*sides, np.c_[cap*0, cap, cap+1]+3*sides))
    normals = np.vstack((radial, radial, np.tile((0, 0, -1), (sides, 1)), np.tile((0, 0, 1), (sides, 1))))
    return p, np.zeros((len(p), 2)), faces, normals


def _span(a, b, side, offset, length, box):
    """Clipped pieces of rope and owned cabin grips on one side of a span. Pure."""
    import roads
    # Without measured tension, estimate sag from span length, capped for long gaps in the support data.
    sag = min(.016*length, 4.4)
    t = np.linspace(0., 1., max(3, math.ceil(length/20.)+1))
    path = _profile(a, b, t, sag)
    pieces = []
    for piece in roads.clip_polyline(path, *box):
        piece = piece[np.r_[True, np.linalg.norm(np.diff(piece, axis=0), axis=1) > 1e-8]]
        if len(piece) > 1 and roads.box_owns(box, *piece[:, :2].mean(0)):
            pieces.append(piece)
    phase = CABIN_INTERVAL*(.25 if side > 0 else .75)
    first = math.ceil((offset-phase)/CABIN_INTERVAL)*CABIN_INTERVAL + phase
    grips = _profile(a, b, (np.arange(first, offset+length, CABIN_INTERVAL)-offset)/length, sag)
    return pieces, [p for p in grips if roads.box_owns(box, *p[:2])]


def _placements(row, xy, box, ground, style):
    """Models, wheel assemblies and rope pieces owned by one tile on a complete alignment. Pure for ground."""
    import roads
    keep = np.r_[True, np.any(np.diff(xy, axis=0) != 0., axis=1)]
    nodes = [node for node, ok in zip(row["nodes"], keep) if ok]
    xy = xy[keep]
    if len(xy) < 2:
        return
    deltas = np.diff(xy, axis=0)
    lengths = np.linalg.norm(deltas, axis=1)
    arc = np.r_[0., np.cumsum(lengths)]
    along = deltas / lengths[:, None]
    dirs = np.vstack((along[0], along[:-1] + along[1:], along[-1]))
    reverse = np.linalg.norm(dirs, axis=1) < 1e-8
    dirs[reverse] = np.vstack((along, along[-1]))[reverse]
    dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    right = np.c_[dirs[:, 1], -dirs[:, 0]]

    @functools.cache
    def heights(i):
        ident, _, _, role, h = nodes[i]
        base = float(ground(xy[i:i+1, 0], xy[i:i+1, 1])[0])
        if ident in TERMINALS:
            base += TERMINALS[ident].foundation  # exposed downhill side of the Rossbach station platform
        scale = h/style.tower_height if h else 1.
        terminal = role == "station" or i in (0, len(nodes)-1) and role != "pylon"
        return base, base + (STATION_GRIP if terminal else style.roller_height*scale), scale

    for i, (ident, _, _, role, _) in enumerate(nodes):
        if not roads.box_owns(box, *xy[i]):
            continue
        base, _, scale = heights(i)
        at = np.r_[xy[i], base]
        if role == "pylon":
            yield "gondola tower", style.tower, at, dirs[i], scale, ident
        elif ident in TERMINALS:
            yield "gondola station", TERMINALS[ident].model, at, dirs[i] if i else -dirs[i], 1., ident
        elif i in (0, len(nodes)-1) and ident not in row.get("shared_ends", ()):
            yield "gondola station", None, at, None, 1., ident

    for i, length in enumerate(lengths):
        ends = xy[i:i+2]
        if np.any(ends.max(0)+style.half_gauge < box[:2]) or np.any(ends.min(0)-style.half_gauge > box[2:]):
            continue
        for side in (-1, 1):
            a, b = np.column_stack((ends + side*style.half_gauge*right[i:i+2], [heights(i)[1], heights(i+1)[1]]))
            pieces, grips = _span(a, b, side, arc[i], length, box)
            for piece in pieces:
                yield "cable", None, piece.mean(0), piece, 1., None
            for pos in grips:
                yield "gondola cabin", style.cabin, pos, side*along[i], 1., None


def tile(lines, box, ground, country, objects):
    """Tile-owned cable pieces, cabins, mapped masts and terminals, batched by physics role and material."""
    style = variant(country)
    groups, textures = {}, {}
    for row, xy in lines:
        for kind, key, at, direction, scale, node in _placements(row, xy, box, ground, style):
            detail = {"osm": f"way/{row['id']}", "name": row["name"]}
            if node is not None:
                detail["osm_node"] = node
            if key:
                detail["asset"] = key
            owner = objects.new("cableway", *at, sort=kind, details=detail)
            def add(prefix, material, geometry):
                groups.setdefault((prefix, "cableway", material), []).append((*geometry, owner))
            if key:
                material, raw, geometry = _oriented(key, direction, at, scale)
                textures[material] = raw
                add("1WALL" if kind == "gondola station" else "nocol", material, geometry)
                if kind == "gondola tower":
                    # The column stops cars. A simple invisible collider keeps ladders and rollers out of physics.
                    groups.setdefault(("1WALL", "cablewaycol", "rail"), []).append((
                        *_cylinder(at, .70, .41, style.roller_height*scale, 8), owner))
            elif kind == "cable":
                add("nocol", "wire", _tube(direction))
            else:
                # A return wheel meets both rope strands. Buildings around it keep their own mapped footprint.
                add("1WALL", "rail", _cylinder(at, .55, .50, STATION_GRIP, 8))
                add("nocol", "rail", _cylinder(at+[0, 0, STATION_GRIP-.18], style.half_gauge,
                                              style.half_gauge, .36, 16))
    return groups, textures
