"""Mapped benches, picnic tables and signs, using the same GLBs as the Editor Library."""
from dataclasses import dataclass
import functools
import hashlib
import json
from pathlib import Path

import numpy as np
from scenery import informationsigns

TITLES = {"picnic-bench": "Picnic Table", "picnic-bench-compact": "Picnic Table — Compact",
          "picnic-bench-rustic": "Picnic Table — Rustic", "park-bench-classic": "Park Bench — Classic",
          "park-bench-backless": "Park Bench — Backless", "park-bench-rustic": "Park Bench — Rustic"}
KEYS = tuple(TITLES)
PICNIC = KEYS[:3]
BENCHES = KEYS[3:]
BACKLESS = "park-bench-backless"
COMPASS = "N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW".split()
META = {"metres_per_unit": 1, "anchor": [0, 0, 0]}
FOOT_RELIEF_M = .20  # upright legs can sink this far on a sloped bank before the benches start to look buried


@dataclass(frozen=True)
class Site:
    source: str
    x: float
    y: float
    sort: str
    variants: tuple[str, ...]
    bearing: float | None = None
    tags: dict | None = None


def source_path(key):
    """Relative path of a shipped roadside model. Pure."""
    if key in informationsigns.TITLES:
        return informationsigns.source_path(key)
    pack = "picnic-tables" if key in PICNIC else "park-benches"
    return f"assets/{pack}/{key}.glb"


def raw(key):
    """Original, metre-scale GLB of the named variant."""
    return (Path(__file__).resolve().parents[2] / source_path(key)).read_bytes()


@functools.lru_cache(maxsize=len(KEYS) + len(informationsigns.TITLES))
def _model(key):
    from app import modeldata
    return modeldata.load(raw(key))


@functools.lru_cache(maxsize=len(KEYS) + len(informationsigns.TITLES))
def _mesh(key):
    from app import modelmesh
    # AC coordinates back to ENU for the OBJ writer.
    parts = []
    for part in modelmesh.geometry(_model(key), META):
        v = part["vertices"]
        parts.append((f'{key}-{part["material"]}', v["pos"][:, [0, 2, 1]] * [1, -1, 1],
                      v["uv"] * [1, -1] + [0, 1], part["faces"], v["normal"][:, [0, 2, 1]] * [1, -1, 1]))
    return parts, np.concatenate([p for _, p, *_ in parts])


def write_textures(folder, mtl):
    """Write the GLBs' diffuse images under folder and their declarations to the track's MTL stream."""
    from app import modelmesh
    for key in (*KEYS, *informationsigns.TITLES):
        model = _model(key)
        for i, material in enumerate(model.materials):
            name = f"{key}-{i}"
            pbr = material["pbrMetallicRoughness"]
            info = pbr.get("baseColorTexture")
            source = model.document["textures"][info["index"]]["source"] if info else None
            factor = np.array(pbr.get("baseColorFactor", [1., 1., 1., 1.]))
            _, recipe = modelmesh._recipe(model, source, factor, "OPAQUE", .5)
            (Path(folder) / (name + ".png")).write_bytes(modelmesh.image(model, recipe))
            mtl.write(f"newmtl {name}\nKd 1 1 1\nmap_Kd textures/{name}.png\n\n")


def _bearing(value):
    """OpenStreetMap compass point or degree bearing. Pure."""
    token = str(value).strip().upper()
    if token in COMPASS:
        return COMPASS.index(token) * 22.5
    try:
        angle = float(token)
    except ValueError:
        return None
    return angle if 0 <= angle <= 360 else None


def _infrastructure_sites(features, frame, box):
    """Mapped benches and visitor signs from one Overture infrastructure cell. Pure."""
    import roads
    if features is None:
        return
    attrs = features.attrs
    classes = np.asarray(attrs.get("class", ()))
    for i in np.flatnonzero(np.isin(classes, ("bench", "information"))):
        parts = features.parts(i)
        if not parts or not parts[0] or not len(parts[0][0]):
            continue
        ring = parts[0][0]
        lon, lat = (ring.min(axis=0) + ring.max(axis=0)) / 2
        x, y, _ = frame.geodetic_to_enu(lat, lon, 0.)
        if not roads.box_owns(box, x, y):
            continue
        source = str(attrs["src_record"][i]).split("@", 1)[0] if "src_record" in attrs else ""
        kind = {"n": "node", "w": "way", "r": "relation"}.get(source[:1])
        ident = f"{kind}/{source[1:]}" if kind else str(features.ids[i])
        tags = json.loads(str(attrs["tags"][i]) or "{}") if "tags" in attrs else {}
        tags = tags or {}
        if classes[i] == "bench":
            variants = {"no": (BACKLESS,), "yes": tuple(k for k in BENCHES if k != BACKLESS)}.get(tags.get("backrest"), BENCHES)
            yield Site(ident, float(x), float(y), "bench", variants, _bearing(tags.get("direction")))
        elif sign := informationsigns.site(ident, float(x), float(y), tags):
            yield sign


def sites(frame, md, tx, ty, log=None):
    """Mapped picnic tables, benches and information signs owned by tile (tx, ty) in frame."""
    import roads
    seen = {}
    box = roads.tile_bbox(tx, ty)
    for cell in roads.cells_of_tile(frame, tx, ty, 1.):
        for west, south, east, north, kind, ident in md.pois(cell, "picnic_tables"):
            key = f"{kind}/{ident}"
            x, y, _ = frame.geodetic_to_enu((south + north) / 2, (west + east) / 2, 0.)
            if roads.box_owns(box, x, y):
                seen["picnic table", key] = Site(key, float(x), float(y), "picnic table", PICNIC)
        try:
            features = md.cell(cell, layers=("infrastructure",), kind="demand").layers.get("infrastructure")
        except OSError as error:
            if log is not None:
                log(f"Mapped street furniture, cell {cell}: {error}")
            continue
        for item in _infrastructure_sites(features, frame, box):
            seen[item.sort, item.source] = item
    return [seen[key] for key in sorted(seen)]


def road_triangles(segments, widths):
    """Conservative triangles around the road-paint segments (ENU xy endpoints, half-widths in m). Pure."""
    lines = np.asarray(segments, np.float64).reshape(-1, 2, 2)
    delta = lines[:, 1] - lines[:, 0]
    length = np.linalg.norm(delta, axis=1)
    # Road paint closes each end with a disc; a square around the end also covers the arc.
    unit = np.divide(delta, length[:, None], out=np.zeros_like(delta), where=length[:, None] > 0)
    unit[length == 0] = (1., 0.)
    along = unit * np.asarray(widths)[:, None]
    across = along[:, ::-1] * [-1., 1.]
    start, end = lines[:, 0] - along, lines[:, 1] + along
    corners = np.stack((start - across, start + across, end + across, end - across), axis=1)
    return corners[:, [[0, 1, 2], [0, 2, 3]], :].reshape(-1, 3, 2)


def _touches(triangles, centre, turn, half):
    """Whether any projected triangle touches the rotated table rectangle. Pure."""
    reach = np.abs(turn) @ half
    local = triangles - centre
    close = ((local.min(axis=1) <= reach) & (local.max(axis=1) >= -reach)).all(axis=1)
    local = local[close] @ turn
    close = ((local.min(axis=1) <= half) & (local.max(axis=1) >= -half)).all(axis=1)
    local = local[close]
    edges = np.roll(local, -1, axis=1) - local
    axes = edges[..., ::-1] * [-1., 1.]
    projection = local @ axes.transpose(0, 2, 1)
    extent = np.abs(axes) @ half
    return bool(((projection.min(axis=1) <= extent) & (projection.max(axis=1) >= -extent)).all(axis=1).any())


def _rotation(angle):
    """Local ENU to world ENU rotation. Pure."""
    c, s = np.cos(angle), np.sin(angle)
    return np.array([[c, -s], [s, c]])


def place(site, ground, road, buildings, wet, geometry=None):
    """(variant, ENU pivot, material meshes) for a mapped site, or None when its footprint is obstructed. Pure."""
    import mapgeom
    choice, yaw = np.frombuffer(hashlib.blake2s(site.source.encode(), digest_size=8).digest(), dtype="<u4")
    key = site.variants[int(choice) % len(site.variants)]
    # The bench fronts face glTF +Z, which is south in the unrotated ENU footprint.
    angle = np.radians(180. - site.bearing) if site.bearing is not None else float(yaw) / 2**32 * (2 * np.pi)
    turn = _rotation(angle)
    centre = np.array([site.x, site.y])
    if geometry is None:
        parts, p = _mesh(key)
    else:
        parts = geometry
        p = np.concatenate([points for _, points, *_ in parts])
    local_feet = np.unique(p[p[:, 2] <= 0, :2], axis=0)
    feet = local_feet @ turn.T + centre
    heights = ground(*feet.T)
    if site.bearing is None and np.isfinite(heights).all() and np.ptp(heights) > FOOT_RELIEF_M:
        # An unmapped orientation can follow the contour. Keep the centre and face the downhill side.
        slope = np.linalg.lstsq(feet - feet.mean(axis=0), heights - heights.mean(), rcond=None)[0]
        turn = _rotation(np.arctan2(-slope[0], slope[1]))
        feet = local_feet @ turn.T + centre
        heights = ground(*feet.T)
    if not np.isfinite(heights).all() or np.ptp(heights) > FOOT_RELIEF_M:
        return None
    low, high = p[:, :2].min(axis=0), p[:, :2].max(axis=0)
    half = (high - low) / 2
    footprint = centre + (low + high) / 2 @ turn.T
    if any(len(part) and _touches(part, footprint, turn, half) for part in road):
        return None
    if any(mapgeom.clip_ring((ring - footprint) @ turn, (*-half, *half)) is not None for ring in buildings):
        return None
    if wet is not None and any(wet(a, b) for a, b in np.vstack((centre, feet))):
        return None
    z = float(heights.min())
    meshes = [(name, np.column_stack((points[:, :2] @ turn.T + centre, points[:, 2] + z)), uv, faces,
               np.column_stack((normals[:, :2] @ turn.T, normals[:, 2])))
              for name, points, uv, faces, normals in parts]
    return key, (site.x, site.y, z), meshes
