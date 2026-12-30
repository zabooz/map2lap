"""Bake previews and indexed export meshes from the same song models for Track Studio."""
import argparse
from base64 import b64decode, b64encode
from functools import lru_cache
import hashlib
import io
from itertools import groupby
import json
import os
from pathlib import Path
import re
import sys
import zlib

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "src"), str(ROOT / "engine")]
_opened = set()
# Memory of one worker process of the export. The largest was measured at 1.96, about 11 for all of them together.
GB_PER_PROCESS = 2.


def _watch(event, args):
    """Note every file that the export opens for reading. An audit hook also sees those of the modules it calls."""
    if event == "open" and isinstance(args[0], (str, os.PathLike)) and not (args[2] or 0) & (os.O_WRONLY | os.O_RDWR):
        _opened.add(os.path.abspath(args[0]))


# The modules below read some of their files as they are imported. A worker process has the same arguments (bake).
if __name__ in ("__main__", "__mp_main__") and "--record" in sys.argv:
    sys.addaudithook(_watch)
from app import songobjects, studiodesign
from scenery import treefx
from track import parallel, songdesign, wateranimation
import studio_fixtures


@lru_cache(maxsize=12)
def _sheet(raw):
    """Keep enough colour detail for a model a few hundred pixels tall. Pure."""
    with Image.open(io.BytesIO(raw)) as im:
        im.thumbnail((512, 512))
        return np.asarray(im.convert("RGB"))


def _paint(asset, role, material, uv, images):
    """Resolve the diffuse sheet of a Song mesh or an original TreeFX atlas."""
    if asset == "treefx":
        images[material["atlas"]] = 0
        return material, uv
    return songobjects._paint(asset, role, material, uv, images)


def _colours(asset, role, material, uv, faces):
    """Sample each face at its UV centroid using the Library's material lookup."""
    images = {}
    paint, uv = _paint(asset, role, material, uv, images)
    pbr = paint["pbrMetallicRoughness"]
    factor = np.array(pbr.get("baseColorFactor", [1., 1., 1.])[:3])**(1/2.2)
    if images:
        sheet = _sheet(next(iter(images)))
        h, w = sheet.shape[:2]
        x, y = ((uv[faces].mean(axis=1) % 1) * [w, h]).astype(int).T
        rgb = sheet[y % h, x % w] * factor
    else:
        rgb = np.broadcast_to(factor*255, (len(faces), 3))
    # A single colour would turn a leaf with a transparent surround into a black rectangle.
    cutout = images and paint.get("alphaMode") in ("BLEND", "MASK") and (
        asset.startswith("../alpine-trees/") or asset in ("jungle", "rainforest", "ocean", "treefx"))
    return np.uint8(rgb.clip(0, 255)), uv[faces], next(iter(images)) if cutout else None


def _foliage(name):
    """Reuse the Song world's canonical plant, including the original trunk pivot and finest leaves."""
    from track import songatlas, songtijuca

    if name in songatlas.PALMS.values() or name in ("acacia", "olive", "dry_shrub"):
        source = songatlas._model(name)
    elif any(name == role for role, *_ in songtijuca.CANOPY + songtijuca.UNDERSTORY):
        source = songtijuca._model(name)
    elif name+".bin" in songobjects.WORLDS:
        source = (songobjects.MUSIC / (name+".bin")).read_bytes()
    else:
        raise ValueError(f"Unknown Studio plant {name}")
    tree = treefx.read_bin(io.BytesIO(source))
    for part in tree["lods"][0]["parts"]:
        material = {"atlas": tree["textures"][part["diffuse"]], "alphaMode": "MASK", "pbrMetallicRoughness": {}}
        yield "treefx", name, material, part["pos"], part["uv"], part["indices"].reshape(-1, 3), part["normals"]


def _primitives(key):
    """Select a song assembly, material module or one city building, in the kit's local metres."""
    match = re.fullmatch(r"((?:orbit/|tree/)?[\w-]+)(?::(\w+)|#(\d+))?", key)
    if not match:
        raise ValueError(key)
    asset, module, node = match.groups()
    if asset.startswith("tree/"):
        if "alpine_" + asset[5:] not in treefx.ALPINE_TREES:
            yield from _foliage(asset[5:])
            return
        asset = "../alpine-trees/alpine_" + asset[5:]
    model, groups = songobjects._source(asset)
    roles = studio_fixtures.roles(asset, module, groups)
    if roles is None:
        roles = groups if not module else dict(songobjects._modules(asset, model)).get(module, [module])
    if key.startswith("tree/"):
        # The scan contains two coincident trees. Take the highest detail once and instance it.
        node = next(i.node for i in model.instances if model.document["nodes"][i.node]["name"] == "lod0")
    elif node is not None:
        if int(node) >= len(model.instances):
            raise ValueError(key)
        node = model.instances[int(node)].node
    for role in roles:
        if role not in groups:
            raise ValueError(key)
        group = [(i, p) for i, p in groups[role] if (node is None or i.node == node)
                 and studio_fixtures.keep(asset, module, model.document["nodes"][i.node]["name"])]
        if group:
            p, uv, faces, normals = songobjects._geometry(asset, module or "", group, model)
            if module and module.startswith("pair") and (asset == "pitlane" or asset.endswith("_pitlane")):
                pair = studio_fixtures.bays(asset, p, uv, faces, normals, module)
                if pair is None:
                    continue
                p, uv, faces, normals = pair
            if asset == "alpine_gate" and role == "sign" or asset.endswith("_grandstand") and role == "banner":
                uv = (uv-uv.min(0))/np.maximum(np.ptp(uv, axis=0), 1e-8)
            material = model.materials[group[0][1].material]
            yield asset, role, material, p, uv, faces, normals


def _parts(key):
    """Preview triangles and sampled colours per material."""
    for asset, role, material, p, uv, faces, _ in _primitives(key):
        yield p[faces], *_colours(asset, role, material, uv, faces)


def _reduce(points, limit):
    """Merge vertices in progressively coarser cells, discarding collapsed and duplicate faces. Pure."""
    for cells in (255, 96, 64, 48, 36, 27, 21, 16, 12, 9, 7, 5, 3):
        triangles = np.rint(points*cells).astype(np.int32)
        a, b, c = triangles.transpose(1, 0, 2)
        keep = np.flatnonzero(np.any(np.cross(b-a, c-a), axis=1))
        if len(keep) > limit*2:
            continue
        keys = triangles[keep] @ [65536, 256, 1]
        keep = keep[np.unique(np.sort(keys, axis=1), axis=0, return_index=True)[1]]
        if len(keep) <= limit:
            break
    return triangles[keep]/cells, keep


def _tree(key, points, uv):
    """Thin the scan's foliage evenly through the crown and enlarge retained cards. Pure."""
    foliage = uv[:, :, 0].mean(axis=1) < .5  # build_alpine_trees puts wood in the right half
    trunk, keep = _reduce(points[~foliage], 120)
    # Spruce scans have separate triangular twigs. Fir and maple have paired triangles per card.
    pair = 1 if key == "tree/spruce" else 2
    cards = np.flatnonzero(foliage).reshape(-1, pair)
    centres = points[cards, :, 1].mean(axis=(1, 2))
    count = min(len(cards), 360//pair)
    selected = cards[centres.argsort()[np.linspace(0, len(cards)-1, count).astype(int)]]
    branches = points[selected]
    centre = branches.mean(axis=(1, 2), keepdims=True)
    # Replace some of the lost crown coverage without stretching the canopy past its bounds.
    gain = min(2.2, (len(cards)/count)**.46)
    branches = np.clip(centre + gain*(branches-centre), 0, 1)
    return np.concatenate((trunk, branches.reshape(-1, 3, 3))), np.concatenate((np.flatnonzero(~foliage)[keep], selected.ravel()))


@lru_cache(maxsize=12)
def _cutout(raw):
    """One small texture per shared foliage atlas. Pure."""
    with Image.open(io.BytesIO(raw)) as im:
        im.thumbnail((384, 384), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=78)
    return hashlib.sha256(raw).hexdigest()[:16], b64encode(buf.getvalue()).decode("ascii")


def preview(key, sheets=None):
    """One local preview, with the original scale and foundation depth retained for placement."""
    faces, paint, coords, images = zip(*_parts(key))
    points = np.concatenate(faces)
    low, high = points.min(axis=(0, 1)), points.max(axis=(0, 1))
    size = high-low
    points = (points-low)/np.maximum(size, 1e-8)
    uv = np.concatenate(coords)
    scan = key.startswith("tree/") and "alpine_" + key[5:] in treefx.ALPINE_TREES
    reduced, keep = _tree(key, points, uv) if scan else _reduce(points, 900)
    xyz = np.uint8(np.rint(reduced*255)).reshape(-1, 9)
    data = b64encode(np.column_stack((xyz, np.concatenate(paint)[keep])).tobytes()).decode("ascii")
    if not data:
        raise ValueError(f"No visible triangles in {key}")
    origin = (low+high)*.5
    origin[1] = max(0, low[1])
    result = dict(bottom=round(float(min(0, low[1])), 4), size=size.round(4).tolist(), data=data,
                  origin=origin.round(4).tolist())
    if sheets is not None and len(images) == 1 and images[0]:
        name, image = _cutout(images[0])
        sheets[name] = image
        result.update(sheet=name, uv=b64encode(np.uint8(np.rint(uv[keep].clip(0, 1)*255)).tobytes()).decode("ascii"))
    return result


def pack(keys):
    """Model references and shared sheets for the requested song modules."""
    sheets = {}
    models = {key: preview(key, sheets) for key in sorted(set(keys))}
    return dict(models=models, sheets=sheets)


@lru_cache(maxsize=24)
def _export_sheet(raw):
    """Compress one shared atlas for the offline bundle. Pure."""
    with Image.open(io.BytesIO(raw)) as im:
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=90)
    return hashlib.sha256(raw).hexdigest()[:16], b64encode(buf.getvalue()).decode("ascii")


@lru_cache(maxsize=len(studiodesign.TOWNS))
def _room_ids(world):
    """Match the original, alphabetically ordered room templates in the Studio CSP script."""
    names = json.loads(studiodesign.rooms(world)["map2lap_rooms.json"])
    return {name: i for i, name in enumerate(sorted(names), 1)}


def _windows(key, origin):
    """Reuse the original pane selection and room IDs in the centred model's coordinates."""
    from track import songrooms
    asset, _, role = key.partition(":")
    for world, (town, grid, share) in studiodesign.TOWNS.items():
        if asset != town or role not in _room_ids(world):
            continue
        # Song selects the glass from a UV atlas or a separate part depending on the kit.
        panes = next(points for name, points in songrooms._templates([(role,)], world) if name == role)
        _, mesh = songrooms._windows(role, panes)
        v = mesh.vertices
        points = np.column_stack((v["pos"]-origin, v["normal"], v["uv"])).astype("<f4")
        raw = points.tobytes() + mesh.indices.astype("<u4").tobytes()
        return dict(id=_room_ids(world)[role], name="Night windows", vertices=len(v), windows=dict(grid=grid, share=share),
                    data=b64encode(zlib.compress(raw)).decode("ascii"))


def _export_model(key, sheets, *, fitted=False, full=True):
    """Original indexed parts in the preview's local frame, including any sunken foundations."""
    parts = list(_primitives(key))
    bounds = [p[np.unique(faces)] for _, _, _, p, _, faces, _ in parts]
    low = np.min([v.min(0) for v in bounds], 0)
    high = np.max([v.max(0) for v in bounds], 0)
    origin = (low+high)*.5
    origin[1] = max(0, low[1])
    if fitted or parts[0][0] == "treefx" or key.startswith(("redwood:trunk", "redwood:arch")):
        # A shell's leading rib is at Z=0. A plant rotates about the foot of its trunk.
        origin[:] = 0.
    meshes = []
    for asset, role, material, p, uv, faces, normals in parts:
        images = {}
        paint, uv = _paint(asset, role, material, uv, images)
        factor = paint["pbrMetallicRoughness"].get("baseColorFactor", [1., 1., 1., 1.])
        vertices = np.column_stack((p-origin, normals, uv)).astype("<f4")
        raw = vertices.tobytes() + faces.astype("<u4").tobytes()
        mesh = dict(name=role, vertices=len(vertices), data=b64encode(zlib.compress(raw)).decode("ascii"),
                    colour=np.clip(factor, 0, 1).tolist())
        if emissive := studio_fixtures.emission(asset, role, material):
            mesh["emissive"] = emissive
        if images:
            name, image = (_export_sheet if full else _cutout)(next(iter(images)))
            sheets[name] = image
            mesh["texture"] = name
        if paint.get("alphaMode") == "BLEND" and asset not in ("tree", "rainforest", "jungle") and not asset.startswith("../alpine-trees/"):
            mesh["transparent"] = True
        elif paint.get("alphaMode") in ("MASK", "BLEND"):
            mesh["cutout"] = True
        meshes.append(mesh)
    model = dict(bottom=round(float(min(0, low[1])), 4), size=(high-low).round(4).tolist(), parts=meshes,
                 origin=origin.round(4).tolist())
    if windows := _windows(key, origin):
        model["windows"] = windows
    return model


def shell_kit(sheets, full):
    """Keep the original seam vertices in both workers. Only the texture resolution changes."""
    keys = songdesign.shells()
    result = {key: _export_model(key, sheets, fitted=True, full=full)["parts"] for key in keys if key != "overpass"}
    if "tunnel_lit" in result:
        result["tunnel_lit"] = [part for part in result["tunnel_lit"] if part["name"] != "glass"]
    if "overpass" not in keys:
        return result
    model, _ = songobjects._source("overpass")
    for i, instance in enumerate(model.instances):
        name = model.document["nodes"][instance.node]["name"]
        result["overpass:"+name] = _export_model(f"overpass#{i}", sheets, fitted=True, full=full)["parts"]
    return result


def export_pack(keys):
    """One indexed source per kit selection, with shared colour and alpha sheets."""
    sheets = {}
    models = {key: _export_model(key, sheets) for key in sorted(set(keys))}
    return dict(models=models, sheets=sheets)


def _webp(image, full):
    """Encode a tile for the offline browser workers. Pure."""
    encoded = io.BytesIO()
    image.save(encoded, "WEBP", quality=90 if full else 78)
    return b64encode(encoded.getvalue()).decode("ascii")


def _lines(centre, yellow, edge="solid"):
    """The lines of a road as Track Studio draws them (RoadLines in ui/src/studio/roadLook.ts). Pure."""
    return dict(edge=edge, centre=centre, edgeColour="white", centreColour="yellow" if yellow else "white")


# As each road's own picture has them. Favelas has no edge line, its asphalt breaks off at the gutter.
ROAD_LINES = dict(alpine=_lines("dashed", False), touge=_lines("dashed", True), favelas=_lines("double", True, "none"),
                  halong=_lines("dashed", True), amalfi=_lines("dashed", False), norway=_lines("solid", True),
                  redwood=_lines("double", True), grandprix=_lines("dashed", False))


def _road_source(family):
    """The paint of a road: its surface(kind, lines) as colour and normal picture, the names of its other kinds and the metres of one repeat."""
    from track import songalpine, songasfalto, songamalfiroad, songcassette, songgproad, songhalongroad, songnorwayroad, songredwoodroad, songtouge
    parks = {"norway": songnorwayroad, "redwood": songredwoodroad, "grandprix": songgproad}
    if family in parks:
        source = parks[family]
        return lambda kind, lines: source.surface(kind, 2, lines=lines), source.NAMES[1:], source.LENGTH
    if family in ("favelas", "halong", "amalfi"):
        source = {"favelas": songasfalto, "halong": songhalongroad, "amalfi": songamalfiroad}[family]
        metres = songasfalto.TILE if family == "favelas" else songhalongroad.TILE
        return lambda kind, lines: source.surface(kind, 2, 4., lines=lines), source.NAMES[1:], metres
    return {"alpine": lambda kind, lines: songalpine.road(2, lines=lines), "touge": lambda kind, lines: songtouge._road(2, lines=lines),
            "cassette": lambda kind, lines: (songcassette.road(2, lines=lines), None)}[family], (), 16.


ROADS = (*ROAD_LINES, "cassette")


def _road(family, sheets, full):
    """Bake the two-lane atlas of one road and the pictures that go with it. Studio stretches the pair across the edited width.

    For another number of lanes each road has the same asphalt without lines ("bare"), on which Studio draws them in the colours and
    dashes given here. Neon roads also use one lit picture per lane count ("counts") until the author chooses the markings."""
    from track import songcassette, songgproad, songnorwayroad, songredwoodroad

    def store(name, raw, edges=(), lanes=2):
        tile = Image.fromarray(raw) if isinstance(raw, np.ndarray) else Image.open(io.BytesIO(raw)).convert("RGB")
        if edges:
            # Song edge lines are separate ribbons on variable lane counts. Studio's two outer
            # edges stay at u=0 and u=1, so a 12 cm line can live on the atlas without z fighting.
            width = max(1, round(tile.width*.12/(4*lanes)))
            for x, colour in zip((width, tile.width-2*width), edges):
                tile.paste(colour, (x, 0, x+width, tile.height))
        if not full:
            tile.thumbnail((512, 512), Image.Resampling.LANCZOS)
        sheets[name] = _webp(tile, full)
        return name

    surface, others, metres = _road_source(family)

    def tile(name, kind, edges=(), lines=True, bare=""):
        colour, normal = surface(kind, lines)
        made = dict(texture=store(name+bare, colour, edges), metres=metres)
        if full and normal is not None:
            made["normal"] = store(name+bare+"_nm", normal)
        return made

    neon = [(200, 61, 235), (46, 194, 238)]
    emissive = family == "cassette"
    # Rio has worn centre paint and a broken edge that meets the gutter.
    edges = neon if emissive else () if family == "favelas" else [(218, 215, 200)]*2
    road = dict(tile(family+"_road", 0, edges), emissive=emissive)
    if emissive:
        road["counts"] = {lanes: store(f"cassette_road_{lanes}", songcassette.road(lanes), neon, lanes) for lanes in (1, 3, 4, 5, 6)}
        road["bare"] = dict(tile(family+"_road", 0, lines=False, bare="_bare"), lines=_lines("double", False))
        return road
    parks = {"norway": songnorwayroad, "redwood": songredwoodroad, "grandprix": songgproad}
    if family in parks:
        for suffix, image in zip(("", "_nm"), parks[family].pit_floor(), strict=True):
            if full or not suffix:
                store(family+"_pit"+suffix, image)
        road["pit"] = family+"_pit"
    if others:
        road["variants"] = [tile(name, kind, edges) for kind, name in enumerate(others, 1)]
    road["bare"] = dict(tile(family+"_road", 0, lines=False, bare="_bare"), lines=ROAD_LINES[family])
    if others:
        # A variant keeps the name of its material, which the grass and rain shaders know.
        road["bare"]["variants"] = [dict(name=name, **tile(name, kind, lines=False, bare="_bare")) for kind, name in enumerate(others, 1)]
    return road


def _pit(sheets, full):
    """The paving of the pits that most designs share. Each apron repeat covers four garage bays. Preserve that scale independently of the lane count."""
    from track import songalpinepaving
    colour, normal = songalpinepaving.floor()
    for name, image in (("pit", colour), ("pit_nm", normal)):
        if full or name == "pit":
            tile = Image.open(io.BytesIO(image))
            tile.thumbnail((1024, 2048) if full else (256, 512), Image.Resampling.LANCZOS)
            sheets[name] = _webp(tile, full)


def _by_world(roads):
    """The road of every design. roads: of _road, by family. Pure."""
    return {key: dict(roads[w["road"]["material"]], wet=w["road"]["wet"]) for key, w in songdesign.WORLDS.items()}


def road_kit(sheets, full):
    """Every road of the designs with its pictures."""
    _pit(sheets, full)
    return _by_world({family: _road(family, sheets, full) for family in ROADS})


def surface_kit(sheets, full, grounds):
    """The same surfaces without lines, for a road whose paving the author chooses. metres, across: the length and the width of
    one repeat. grounds: of ground_kit, whose scans pave an unmade road."""
    from track import songalpine, songasfalto, songgproad, songhalongroad, songtouge
    old, repair, slabs = range(3)
    result = {}
    for name, make, along in (
            ("asphalt", lambda: songalpine.road(2, lines=False), 16.),
            ("dark", lambda: songalpine.road(2, shade=songtouge.SHADE, lines=False), 16.),
            ("racing", lambda: songgproad.surface(songgproad.PLAIN, 2), songgproad.LENGTH),
            ("bleached", lambda: songhalongroad.surface(old, 2, 4., lines=False), songhalongroad.TILE),
            ("patched", lambda: songhalongroad.surface(repair, 2, 4., lines=False), songhalongroad.TILE),
            ("concrete", lambda: songhalongroad.surface(slabs, 2, 4., lines=False), songhalongroad.TILE),
            ("cracked", lambda: songasfalto.surface(0, 2, 4., lines=False), songasfalto.TILE)):
        key = "paving_"+name
        for suffix, raw in zip(("", "_nm"), make(), strict=True):
            if full or not suffix:
                tile = Image.fromarray(raw) if isinstance(raw, np.ndarray) else Image.open(io.BytesIO(raw)).convert("RGB")
                if not full:
                    tile.thumbnail((512, 512), Image.Resampling.LANCZOS)
                sheets[key+suffix] = _webp(tile, full)
        result[name] = dict(texture=key, metres=along, across=8., **({"normal": key+"_nm"} if full else {}))
    # Setts have no lines anyway.
    result["setts"] = dict(texture="favelas_setts", metres=songasfalto.TILE, across=8., **({"normal": "favelas_setts_nm"} if full else {}))
    for name, world, texture in (("gravel", "alpine", "alpine_scree"), ("dirt", "grandprix", "grandprix_earth")):
        tile = next(t for t in grounds[world]["layers"] if t["texture"] == texture)
        result[name] = dict(tile, across=tile["metres"])
    return result


def verge_kit(sheets, full):
    """Keep the original Song repeats for shoulders, grates, kerbs and masonry."""
    from track import songalpine, songamalfiroad, songasfalto, songcassette, songgproad, songhalongroad, songmars, songmasonry, songnorwayroad, songredwoodroad, songscenery

    def store(name, raw):
        tile = Image.open(io.BytesIO(raw)).convert("RGB")
        if not full:
            tile.thumbnail((512, 512), Image.Resampling.LANCZOS)
        sheets[name] = _webp(tile, full)

    store("alpine_shoulder", songalpine.shoulder_material()[1][1])
    store("cassette_shoulder", songcassette.shoulder())
    store("city_concrete", songscenery._concrete_texture()[1])
    store("mars_kerb", songmars.race_finish()[1][1])
    for build in (songasfalto.drain, songasfalto.shoulder, songasfalto.walkway, songhalongroad.shoulder,
                  songamalfiroad.shoulder, songnorwayroad.shoulder_material, songredwoodroad.shoulder_material,
                  songgproad.shoulder_material):
        _, (name, raw) = build()
        store(Path(name).stem, raw)
    for world in songmasonry.SCANS:
        _, textures = songmasonry.finish(world)
        for name, raw in textures:
            if full or not name.endswith("_nm.dds"):
                store(Path(name).stem, raw)


def ground_kit(sheets, full, worlds=None):
    """Pack the song worlds' graded scans, shared normal maps and repeat lengths in metres."""
    from track import songalpine, songasfalto, songcassette, songcliffs, songground, songmars

    side = 2048 if full else 256

    def store(name, raw, grade=None):
        if name not in sheets:
            with Image.open(io.BytesIO(raw)) as image:
                tile = image.convert("RGB")
                tile.thumbnail((side, side), Image.Resampling.LANCZOS)
            if grade:
                pixels = io.BytesIO()
                tile.save(pixels, "PNG", compress_level=0)
                tile = Image.open(io.BytesIO(songalpine._graded(pixels.getvalue(), *grade)))
            sheets[name] = _webp(tile, full)
        return name

    def scan(key, source, metres, grade=None, planet=None):
        (_, raw), (_, normal) = songalpine.photo(source, key)
        colour = songcliffs.cut_colour(planet, raw) if planet else raw
        layer = dict(texture=store(key, colour, grade), metres=metres)
        if full:
            layer["normal"] = store(source+"_nm", normal)
        return layer

    result = {}
    for world in songdesign.texture_order(songdesign.WORLDS) if worlds is None else worlds:
        terrain = songdesign.WORLDS[world]["terrain"]
        if world in songmars.MOUNTAINS:
            song = songmars.MOUNTAINS[world]
            layers = [scan(key, source, metres, song.GRADE[channel])
                      for channel, (source, key, metres) in song.LAYERS.items()]
            # A single upright scan covers the Studio slopes of this climate.
            source = songalpine.STYLES[terrain["cliffStyle"]]
            metres, grade, _ = song.CLIFFS[source]
            result[world] = dict(layers=layers, cliff=scan(world+"_cliff", source, metres, grade))
        elif terrain["builder"] == "space":
            # Keep the cassette lights on the deck. Exposed Studio ground uses planetary
            # gravel at the Song kit's scale in the dark graphite of the Space hardware.
            source = songground.BEDS["lava"][0]
            rng = np.random.default_rng(list(world.encode()))
            grain = songground._aggregate(source, rng)*.56 + songground._field(rng, 9)*6.
            rock = np.clip(songcassette.NIGHT_GRAPHITE + grain[..., None], 0, 255)
            key = store("space_soil", songground._jpeg(rock))
            result[world] = dict(layers=[dict(texture=key, metres=songground.RUNOFF_TILE)])
        elif terrain["builder"] == "city":
            # The song city is elevated. Keep the user's terrain and pave it with the song kit's concrete.
            tile = songasfalto._slabs((side, side), 5, 6, np.random.default_rng(430))
            sheets["city_slabs"] = _webp(Image.fromarray(np.uint8(np.clip(tile*[.34, .42, .55], 0, 255))), full)
            result[world] = dict(layers=[dict(texture="city_slabs", metres=12.)])
        else:
            key = store(world+"_soil", songground._tiles(world)[0])
            result[world] = dict(layers=[dict(texture=key, metres=songground.RUNOFF_TILE)])
            if world in songcliffs.STYLES:
                source, metres, _ = songcliffs.STYLES[world]
                result[world]["cliff"] = scan(world+"_cliff", source, metres, planet=world)
    return result


def panoramas(sheets, full):
    """Use the Song sky panorama and aquarium water shell. Pure except for the given atlas store."""
    from track import songaquarium, songorbit
    for name, source in [("nebula", songorbit._panorama("studio")), ("ocean_water", songaquarium._water("studio"))]:
        image = Image.open(io.BytesIO(source))
        image.thumbnail((2048, 1024) if full else (1024, 512), Image.Resampling.LANCZOS)
        sheets[name] = _webp(image, full)
    with Image.open(songobjects.MUSIC / "alpine_sky.jpg") as image:
        width = 4096 if full else 1024
        height = width//2
        horizon = round(height*273/512)
        upper = image.resize((width, horizon), Image.Resampling.LANCZOS)
        sky = Image.new("RGB", (width, height))
        sky.paste(upper)
        # Looking down from the studio camera reveals the missing lower hemisphere.
        # Blend the last mountain ridge into the workspace background below the horizon.
        edge = np.asarray(upper.crop((0, horizon-1, width, horizon)), dtype="f")
        fade = np.clip(np.arange(height-horizon, dtype="f")[:, None, None]/(height/8), 0., 1.)
        fade = fade*fade*(3.-2.*fade)
        lower = edge*(1.-fade)+np.array([18., 25., 31.])*fade
        sky.paste(Image.fromarray(np.uint8(lower)), (0, horizon))
        sheets["alpine_sky"] = _webp(sky, full)


def _job(kind, part):
    """One share of the export for a worker process: what it made, its sheets, and the files and modules it used."""
    sheets = {}
    make = {"models": lambda: {key: _export_model(key, sheets) for key in part}, "ground": lambda: ground_kit(sheets, True, [part]),
            "road": lambda: _road(part, sheets, True), "pit": lambda: _pit(sheets, True), "shells": lambda: shell_kit(sheets, True),
            "verges": lambda: verge_kit(sheets, True), "panoramas": lambda: panoramas(sheets, True)}
    return make[kind](), sheets, _opened, _code()


def _cutouts(models, sheets):
    """One opaque bit per texel of a shared leaf card, in the same row order as the packed image. Pure."""
    names = {p["texture"] for model in models.values() for p in model["parts"] if p.get("texture") and p.get("cutout")}
    masks = {}
    for name in sorted(names):
        with Image.open(io.BytesIO(b64decode(sheets[name]))) as image:
            # The KN5 and GLB alpha reference is 0.4. A transparent corner must leave the road clear.
            alpha = np.asarray(image.convert("RGBA"))[:, :, 3]
            bits = np.packbits(alpha >= 102, bitorder="little")
            masks[name] = dict(width=image.width, height=image.height, data=b64encode(zlib.compress(bits)).decode("ascii"))
    return masks


def bake(keys):
    """The whole export, on as many cores as the free memory allows. The parts are put together in a fixed order, so the number of processes
    changes nothing. Returns it with the files and modules that the workers used."""
    # The modules of one kit share its meshes and sheets, which a process reads once.
    kits = [list(group) for _, group in groupby(sorted(set(keys)), lambda key: re.split("[:#]", key)[0])]
    grounds = songdesign.texture_order(songdesign.WORLDS)
    # The long ones go first, so that none of them is left at the end.
    jobs = [*(("road", family) for family in ROADS), *(("ground", world) for world in grounds), ("verges", None), ("pit", None), ("shells", None),
            ("panoramas", None), *(("models", kit) for kit in kits)]
    with parallel.pool(parallel.workers(len(jobs), GB_PER_PROCESS)) as pool:
        made = list(zip(jobs, [f.result() for f in [pool.submit(_job, *job) for job in jobs]]))
    sheets, opened, code = {}, set(), set()
    part = lambda wanted: [(name, value) for (kind, name), (value, *_) in made if kind == wanted]
    for _, (_, own, files, modules) in made:
        for name, sheet in own.items():
            # Two parts may need the same picture. It has to be the same one.
            if sheets.setdefault(name, sheet) != sheet:
                raise ValueError(f"Two different pictures are named {name}")
        opened |= files
        code |= modules
    ground = {world: tile for _, value in part("ground") for world, tile in value.items()}
    result = dict(models={key: model for _, value in part("models") for key, model in value.items()}, sheets=sheets,
                  shells=part("shells")[0][1], ground=ground, roads=_by_world(dict(part("road"))), surfaces=surface_kit(sheets, True, ground))
    result["cutouts"] = _cutouts(result["models"], sheets)
    return result, opened, code


def _code():
    """The files of all modules that this process has loaded."""
    return {os.path.abspath(m.__file__) for m in list(sys.modules.values()) if getattr(m, "__file__", None)}


def inputs(opened=frozenset(), code=frozenset()):
    """What the export was made from: the hash of each source and asset, and the names beside the assets, where a new file can be a
    new choice. ui/tools/studioWorker.ts exports again once one of them differs. The two libraries stand for the environment.
    opened, code: what worker processes used."""
    code = code | _code()
    skip = [str(ROOT / name) + os.sep for name in (".venv", "cache", "out")]
    own = lambda path: path.startswith(str(ROOT) + os.sep) and not path.startswith(tuple(skip)) and "__pycache__" not in path
    assets = {p for p in _opened | opened if own(p) and not p.endswith((".py", ".pyc")) and os.path.isfile(p)}
    files = assets | {p for p in code if own(p)} | {np.version.__file__, sys.modules["PIL._version"].__file__}
    folders = {os.path.dirname(p) for p in assets}
    digest = lambda path: hashlib.sha256(Path(path).read_bytes()).hexdigest()
    return dict(files={p: digest(p) for p in sorted(files)}, folders={p: sorted(os.listdir(p)) for p in sorted(folders)})


def write_boards():
    """Bake the exact start and finish lettering that enters the model hashes, independent of the player's font setup."""
    for world in ("grandprix", "norway", "redwood"):
        kit = songobjects._gate_kit(world+"_gate")
        for key in ("start", "finish"):
            dest = songobjects.board(world, key)
            dest.parent.mkdir(exist_ok=True)
            # Each painted sign fills its gate's own UV rectangle.
            dest.write_bytes(kit._board([(songdesign.gate(world)[key], .58)], (2048, 540 if world == "norway" else 400)))


def catalogue():
    """Measure Library models once for the release. Preserve the hash of each exact GLB and keep no mesh data."""
    from app import modeldata, objectlibrary
    entries = []
    for selector in songobjects.selectors():
        raw = songobjects._render(*selector[:3])
        facts = objectlibrary._summary(modeldata.load(raw), cost=False)
        row = (*selector, hashlib.sha256(raw).hexdigest(), len(raw), facts)
        entries.append(json.dumps(row, separators=(",", ":"), allow_nan=False, ensure_ascii=False))
    return "[\n" + ",\n".join(entries) + "\n]\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalogue", action="store_true", help="Refresh the Library index and its gate signs in assets/music")
    parser.add_argument("models", nargs="*", help="Kit, kit:role or kit#instance from the Studio presets")
    parser.add_argument("--export", action="store_true", help="Keep the full indexed meshes for export")
    parser.add_argument("--record", type=Path, help="Write the files that the result depends on to this JSON file")
    args = parser.parse_args()
    if args.catalogue:
        write_boards()
        songobjects.INDEX.write_text(catalogue(), encoding="utf-8", newline="\n")
        return
    if not args.models:
        parser.error("Choose at least one model or --catalogue")
    used = ()
    if args.export:
        from app import studioinstall, version
        result, *used = bake(args.models)
        result.update(files=studioinstall.static_files() | wateranimation.templates(), effects=studiodesign.bundle(), version=version.VERSION,
                      trackVersion=version.TRACK_VERSION)
    else:
        result = pack(args.models)
        result["shells"] = shell_kit(result["sheets"], False)
        result["ground"] = ground_kit(result["sheets"], False)
        result["roads"] = road_kit(result["sheets"], False)
        result["surfaces"] = surface_kit(result["sheets"], False, result["ground"])
        verge_kit(result["sheets"], False)
        panoramas(result["sheets"], False)
    print(json.dumps(result, separators=(",", ":")))
    if args.record:
        args.record.write_text(json.dumps(inputs(*used)), encoding="utf-8")


if __name__ == "__main__":
    main()
