"""Install a browser-built Studio ZIP as a new track, or in place of the one that Studio installed from the same drawing."""
import io
import json
import math
import os
from pathlib import Path
import re
import shutil
import struct
import tempfile
import time
import zipfile
import zlib

import numpy as np
from PIL import Image

from app import mytracks, settings, studioconvert, studiodesign, studioseason, studiotrees, system, version
from app.paths import SRC
from track import kn5, wateranimation

# An ordinary ZIP counts its bytes in 32 bits.
MAX_UPLOAD = 2**32-1
# Match MAX_FILE in ui/src/studio/project.ts. Sculpt tiles and long paint strokes can exceed 200 MB together.
MAX_PROJECT = 256 * 1024**2
MAX_METADATA = 8 * 1024**2
# A line per plant, 90 bytes each: far more plants than a track can draw.
MAX_LISTING = 128 * 1024**2
WORK = re.compile(r"\.studio-map2lap-([0-9]+)-[a-z0-9_]{8}")
# The most grid places of a drawn track: SLOTS in ui/src/studio/startPit.ts.
SLOTS = 32
ROOT = re.compile(r"content/tracks/(m2l_studio_[a-z0-9_]{1,48})/(.+)")
NAME = re.compile(r"m2l_studio_[a-z0-9_]+")
NUMBERED = re.compile(r"(.+) \((\d+)\)")     # (what _called makes)
FILES = {"data/map2lap.json", "data/studio.m2l.json", "data/map2lap_route.txt", "data/surfaces.ini",
         "data/map.ini", "map.png", "ui/outline.png", "ui/preview.png", "ui/ui_track.json"}
SCENERY = {"extension/ext_config.ini", "extension/map2lap_studio.lua", "extension/map2lap_studio.json",
           "extension/map2lap_studio.kn5"}
CONFIG, SCRIPT = "extension/ext_config.ini", "extension/map2lap_studio.lua"
LIBRARY, INDEX = "extension/map2lap_studio.kn5", "extension/map2lap_studio.json"
REGION = re.compile(r"extension/map2lap_studio_([1-9][0-9]{0,5})\.json")
SIGNALS = {f"KS_START_LIGHT_{i}" for i in range(6)}
LIGHTS = "data/startinglights.ini"
# The lanes for traffic, on a road whose lanes are wide enough for a car. The most lanes: LANES in ui/src/studio/roadLook.ts.
TRAFFIC, LANES = "data/traffic.json", 6
PANEL = re.compile(r"Lane ([1-9]) \(([1-9][0-9]{0,4})\)")
MODEL = re.compile(r"nocol_studio_([0-9]+)_([0-9]+)")
WINDOW = re.compile(r"extension/studio_window_([1-9][0-9]{0,4})\.png")
ANCHOR = re.compile(r"anchor -?\d{1,2}(\.\d+)? -?\d{1,3}(\.\d+)?")
GLINTS = {"extension/map2lap_glints.json", "extension/map2lap_glints.png"}
WATER = {f"extension/studio_{kind}.png" for kind in (*wateranimation.KINDS, "waves")}


def static_files():
    """Only these bundled CSP instructions and physics settings can enter the game folder."""
    from track.make_track_folder import MODE_SCRIPTS, PIT_SURFACE, SURFACES
    from track.songjet import START_LIGHTS
    return {LIGHTS: START_LIGHTS,
            "extension/map2lap_studio.lua": Path(SRC, "track/map2lap_studio.lua").read_text(encoding="utf-8"),
            # NIGHT_SMOOTH controls the intensity of lamps and windows in the Studio script.
            "extension/ext_config.ini": "[SCRIPT_...]\nSCRIPT=map2lap_studio.lua\n\n[INCLUDE: common/conditions.ini]\n",
            "data/surfaces.ini": SURFACES + MODE_SCRIPTS + PIT_SURFACE}


def _project(archive):
    """The Studio project in an archive, {} without one."""
    for slot in archive.infolist():
        match = ROOT.fullmatch(slot.filename)
        if match and match[2] == "data/studio.m2l.json":
            if slot.file_size > MAX_PROJECT:
                raise ValueError(f"The blueprint exceeds {MAX_PROJECT // 1024**2} MiB.")
            if slot.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
                raise ValueError("Invalid Studio blueprint.")
            project = json.loads(archive.read(slot))
            if not isinstance(project, dict):
                raise ValueError("Invalid Studio blueprint.")
            # Keep only what installation reads. The full recipe is streamed unchanged into the track.
            keys = ("name", "version", "nodes", "closed", "width", "source", "fastDesign", "geo", "credits", "season")
            return {k: project[k] for k in keys if k in project}
    return {}


def _bundle(archive, project):
    """Select the immutable assets from the saved world, independently of archive member order."""
    fixed = {name: data.encode("utf-8") for name, data in static_files().items()}
    visuals = {LIGHTS} if any(p.endswith("/"+LIGHTS) for p in archive.namelist()) else set()
    credits = project.get("credits", {})
    if not isinstance(credits, dict):
        raise ValueError("Invalid Studio credits.")
    if "licenses" in credits:
        # A single text file carries all model notices. The Blueprint cannot name any files.
        notices = credits["licenses"]
        if not isinstance(notices, list) or not notices or any(not isinstance(s, str) or not s or "\0" in s for s in notices):
            raise ValueError("Invalid Studio model notices.")
        data = "\n\n".join(dict.fromkeys(notices)).encode("utf-8")
        if len(data) > MAX_METADATA:
            raise ValueError("Studio model notices are too large.")
        fixed["ui/credits.txt"] = data
        visuals.add("ui/credits.txt")
    placed, planted = (any(p.endswith("/"+path) for p in archive.namelist()) for path in (INDEX, studiotrees.LIST))
    if planted:
        fixed[CONFIG] = (fixed[CONFIG] if placed else b"") + studiotrees.CONFIG.encode("ascii")
    # Water can be the last object in a project. Require exactly its trusted scripts and
    # local pictures, with no placement script unless the track also streams models.
    styles = [kind for kind in wateranimation.KINDS if any(p.endswith(f"/extension/studio_{kind}.lua") for p in archive.namelist())]
    if styles:
        templates = wateranimation.templates()
        if not (planted or placed):
            fixed[CONFIG] = b""
        visuals.update((CONFIG, "extension/studio_waves.png"))
        for kind in styles:
            stem = f"extension/studio_{kind}"
            fixed[CONFIG] += templates[stem+".ini"].encode("ascii")
            fixed[stem+".lua"] = templates[stem+".lua"].encode("ascii")
            visuals.update((stem+".lua", stem+".png"))
    design = project.get("fastDesign")
    if design is not None:
        world = design.get("world") if isinstance(design, dict) else None
        if not isinstance(world, str) or world not in studiodesign.SCRIPTS:
            raise ValueError("Unknown Studio design.")
        config = "extension/ext_config.ini"
        base = fixed[config] if placed or planted or styles else b""
        fixed[config] = base+studiodesign.config(world).encode("utf-8")
        fixed["data/surfaces.ini"] = studiodesign.surfaces(world)
        visuals.add(config)
        for name, data in studiodesign.files(world).items():
            path = "extension/"+name
            fixed[path] = data
            visuals.add(path)
        if world in studiodesign.SOURCES:
            visuals.add("extension/"+studiodesign.SOURCES[world])
        if world in studiodesign.WET:
            visuals.update(GLINTS)
    if season := studioseason.of(project):
        known = set(fixed)
        config = fixed[CONFIG] if placed or planted or CONFIG in visuals else b""
        fixed.update(studioseason.files(season, design and design["world"], _listing(archive) if planted else ""))
        fixed[CONFIG] = config + studioseason.CONFIG.encode("ascii")
        visuals.update(fixed.keys() - known, {CONFIG})
    return fixed, visuals


def _listing(archive):
    """The plant list in an archive of a drawing."""
    entry = next(e for e in archive.infolist() if e.filename.endswith("/"+studiotrees.LIST))
    if entry.file_size > MAX_LISTING or entry.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
        raise ValueError("The Studio track has too many plants.")
    return archive.read(entry).decode("utf-8")


def _plant(archive, entry, path):
    """The bytes of an uploaded TreeFX model, which have to be those that Map2Lap gave the page."""
    data = archive.read(entry)
    if data != studiotrees.model(studiotrees.FILE.fullmatch(path)[1]):
        raise ValueError("A bundled Studio file was modified. Refresh Map2Lap and export again.")
    return data


def _dressing(root, known, names):
    """The fixed files that a design may bring to an opened track, by path. Its own settings stay in front. root, known: of the original.
    names: of all files in the archive."""
    fixed = {path: data.encode("utf-8") for path, data in static_files().items()}
    own = (root / CONFIG).read_bytes() if CONFIG in known else b""
    allowed = {path: fixed[path] for path in (SCRIPT, LIGHTS) if path not in known}
    placed, planted = (path not in known and any(name.endswith("/"+path) for name in names) for path in (INDEX, studiotrees.LIST))
    # A track that was drawn in Studio loads its models already.
    added = fixed[CONFIG] if INDEX not in known and (placed or not planted) else b""
    if planted:
        added += studiotrees.CONFIG.encode("ascii")
    return {**allowed, CONFIG: own + b"\n" + added if own else added} if added else allowed


def _converted(archive, stage, project, ac):
    """Copy the files of an opened track: what Studio draws of every track, what the installed original vouches for, and what a design adds."""
    drawn = FILES - {"data/surfaces.ini"}
    root, known = studioconvert.original(ac, project, drawn)
    fixed, placed = _dressing(root, known, archive.namelist()), False
    listing, plants = studiotrees.LIST, set()
    name, seen, size = None, set(), 0
    for entry in archive.infolist():
        match = ROOT.fullmatch(entry.filename)
        if not match or name and name != match[1]:
            raise ValueError("Unexpected Studio archive path.")
        name, path = match.groups()
        if path in seen or path not in known | drawn | SCENERY | {name+".kn5", LIGHTS, listing} and not REGION.fullmatch(path) and not studiotrees.FILE.fullmatch(path):
            raise ValueError("Unexpected Studio archive file.")
        seen.add(path)
        size += entry.file_size
        if size > MAX_UPLOAD or entry.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
            raise ValueError("Unsupported Studio archive size or compression.")
        dest = stage / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        added = path in fixed and entry.file_size == len(fixed[path]) and archive.read(entry) == fixed[path]
        placed |= path not in known and (path in SCENERY or bool(REGION.fullmatch(path))) or added and path == CONFIG and INDEX not in known and listing in known
        if added:
            dest.write_bytes(fixed[path])
        elif path == listing:
            before = (root / listing).read_text(encoding="utf-8") if listing in known else ""
            own, grown = studiotrees.split(archive.read(entry).decode("utf-8"), before)
            if listing in known:
                studioconvert.take(root, path, lambda: io.BytesIO(own.encode("utf-8")), dest)
            elif own:
                raise ValueError("Invalid Studio plant.")
            dest.write_bytes((own + grown).encode("utf-8"))
            plants = {f"extension/trees/{model}" for model in studiotrees.models(grown)}
        elif studiotrees.FILE.fullmatch(path) and path not in known:
            dest.write_bytes(_plant(archive, entry, path))
        elif path in fixed and path not in known:
            raise ValueError("A bundled Studio file was modified. Refresh Map2Lap and export again.")
        elif path in known and path not in (LIBRARY, INDEX):
            studioconvert.take(root, path, lambda: archive.open(entry), dest)
        else:
            with archive.open(entry) as source, dest.open("xb") as target:
                shutil.copyfileobj(source, target, 1024*1024)
    # Models without the script, or the script without models, would stay invisible.
    scripted = CONFIG not in fixed or CONFIG in seen and (stage / CONFIG).read_bytes() == fixed[CONFIG]
    if listing in seen - known and not scripted or not plants <= seen or any(map(studiotrees.FILE.fullmatch, seen - known - plants)):
        raise ValueError("The Studio track is incomplete.")
    if not name or not seen >= known | drawn | {name+".kn5"} | (SCENERY if placed else set()) or placed and not scripted:
        raise ValueError("The Studio track is incomplete.")
    return name, root


def _water(archive, entry):
    """Check the local 512 px display picture before it reaches CSP."""
    # A full RGBA display needs 1 MiB. Allow the same again for PNG overhead.
    if entry.file_size > 2 * 1024**2:
        raise ValueError("Invalid Studio water picture.")
    data = archive.read(entry)
    try:
        with Image.open(io.BytesIO(data), formats=("PNG",)) as image:
            if image.size != (512, 512) or image.mode not in ("RGB", "RGBA"):
                raise ValueError("Invalid Studio water picture.")
            image.verify()
    except (OSError, SyntaxError, Image.DecompressionBombError) as exc:
        raise ValueError("Invalid Studio water picture.") from exc
    return data


def _unpack(archive, stage, project):
    """Allow one exact tree and copy its validated members without interpreting archive paths."""
    name, seen, regions, plants, windows, size = None, set(), set(), set(), set(), 0
    fixed, visuals = _bundle(archive, project)
    for entry in archive.infolist():
        match = ROOT.fullmatch(entry.filename)
        if not match or name and name != match[1]:
            raise ValueError("Unexpected Studio archive path.")
        name, path = match.groups()
        if REGION.fullmatch(path):
            regions.add(path)
        if studiotrees.FILE.fullmatch(path):
            plants.add(path)
        if WINDOW.fullmatch(path):
            windows.add(path)
        if path in seen or path not in regions | plants | windows | {studiotrees.LIST} and path not in FILES | SCENERY | visuals | {name+".kn5", TRAFFIC}:
            raise ValueError("Unexpected Studio archive file.")
        seen.add(path)
        size += entry.file_size
        if size > MAX_UPLOAD or entry.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
            raise ValueError("Unsupported Studio archive size or compression.")
        dest = stage / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        if path in fixed:
            expected = fixed[path]
            if entry.file_size != len(expected) or archive.read(entry) != expected:
                raise ValueError("A bundled Studio file was modified. Refresh Map2Lap and export again.")
            dest.write_bytes(expected)
        elif path in plants:
            dest.write_bytes(_plant(archive, entry, path))
        elif path in WATER:
            dest.write_bytes(_water(archive, entry))
        elif path in visuals and path not in GLINTS:
            if entry.file_size > 16*1024**2:
                raise ValueError("Studio effect list is too large.")
            data = archive.read(entry)
            studiodesign.validate(dest.name, data.decode("ascii"))
            dest.write_bytes(data)
        else:
            with archive.open(entry) as source, dest.open("xb") as target:
                shutil.copyfileobj(source, target, 1024*1024)
    planted, drawn = studiotrees.LIST in seen, (seen - visuals) & SCENERY
    required = SCENERY if regions or drawn - {CONFIG} or drawn and not planted else {CONFIG} if planted else set()
    if planted:
        grown = (stage / studiotrees.LIST).read_text(encoding="utf-8")
        if not grown.startswith(studiotrees.MARK) or plants != {f"extension/trees/{model}" for model in studiotrees.models(grown)}:
            raise ValueError("The Studio track is incomplete.")
        seen -= plants | {studiotrees.LIST}
    if not name or windows and LIBRARY not in seen or seen - regions - windows - {TRAFFIC} != FILES | {name+".kn5"} | required | visuals:
        raise ValueError("The Studio track is incomplete.")
    if GLINTS <= visuals:
        _check_glints(stage / "extension")
    return name


def _check_glints(ext):
    """Check all offsets read by the wet road shader before publishing the PNG."""
    spec = ext / "map2lap_glints.json"
    if spec.stat().st_size > 1024:
        raise ValueError("Invalid Studio reflection settings.")
    data = json.loads(spec.read_bytes())
    if not (isinstance(data, dict) and set(data) == {"grid", "size", "width", "tile", "dampness"}
            and all(isinstance(data[k], list) and len(data[k]) == 4 and _numbers(data[k]) for k in ("grid", "size"))
            and _numbers([data["width"], data["tile"], data["dampness"]])
            and 0 < data["width"] <= 1000 and 0 < data["tile"] <= 1000 and 0 <= data["dampness"] <= 1):
        raise ValueError("Invalid Studio reflection settings.")
    x, z, width, height = data["grid"]
    step, reach, low, span = data["size"]
    if not (type(width) is type(height) is int and min(width, height) >= 1 and width*height < 2**24
            and step >= 24 and reach == 38 and span >= 1 and max(abs(x), abs(z), abs(low), step, span) < 1e7):
        raise ValueError("Invalid Studio reflection grid.")
    try:
        with Image.open(ext / "map2lap_glints.png", formats=("PNG",)) as image:
            if image.mode != "RGB" or image.width != 2048 or not 1 <= image.height <= 8192:
                raise ValueError("Invalid Studio reflection texture.")
            pixels = np.asarray(image).reshape(-1, 3)
    except (OSError, SyntaxError, Image.DecompressionBombError) as exc:
        raise ValueError("Invalid Studio reflection texture.") from exc
    count = width*height+1
    offsets = pixels[:count] @ np.array([1, 256, 65536], dtype=np.int32)
    # Each entry occupies three texels. Guard the shader loop from an
    # oversized cell as well as indices pointing outside its own table.
    delta = np.diff(offsets)
    if (len(offsets) != count or offsets[0] != count or offsets[-1] > len(pixels)
            or np.any(delta < 0) or np.any(delta % 3) or np.any(delta > 3*4096)):
        raise ValueError("Invalid Studio reflection offsets.")


def _check_meshes(path, scenery=False, known=None):
    """Check the static KN5 subset, each material reference and each 16-bit triangle index. known: the meshes of an opened
    track, by name with their most indices. One of them stays however large it was."""
    data = kn5.scan(path)
    names, known = set(), known or {}
    for mesh in data["meshes"]:
        name = mesh["name"]
        allowed = name in SIGNALS or name in known or name.startswith(("1ROAD_", "1PIT_", "1GRASS_", "1GRAVEL_", "1KERB_", "1WALL_", "nocol_"))
        if not (MODEL.fullmatch(name) if scenery else allowed):
            raise ValueError("Unknown Studio mesh.")
        if not (0 < mesh["vertices"] <= 65535 and mesh["indices"] > 0 and mesh["indices"] % 3 == 0
                and 0 <= mesh["material"] < len(data["materials"])):
            raise ValueError("Invalid Studio mesh.")
        if not name.startswith("nocol_") and mesh["indices"] > max(3*kn5.MAX_COLLISION_FACES, known.get(name, 0)):
            raise ValueError("Oversized Studio collision mesh. Refresh Map2Lap and export again.")
        names.add(name)
    if not scenery:
        for kind in wateranimation.KINDS:
            visible = any(name.startswith(f"nocol_studio_{kind}_") for name in names)
            if visible != (path.parent / f"extension/studio_{kind}.lua").is_file():
                raise ValueError("A Studio water display does not match the track.")
    if not scenery and (names & SIGNALS) != (SIGNALS if (path.parent / LIGHTS).exists() else set()):
        raise ValueError("Missing or incomplete Studio starting signals.")
    if not names or not scenery and not any(n.startswith("1ROAD_") for n in names):
        raise ValueError("Missing Studio road or scenery.")
    with path.open("rb") as source:
        for mesh in data["meshes"]:
            vertices, faces = kn5.mesh_arrays(source, mesh)
            if (len(faces)*3 != mesh["indices"] or faces.max() >= len(vertices)
                    or not np.isfinite(vertices.view("<f4")).all()):
                raise ValueError("Invalid Studio triangles.")
    return data


def _json(path, maximum=MAX_METADATA):
    if path.stat().st_size > maximum:
        raise ValueError("Studio metadata is too large.")
    return json.loads(path.read_bytes())


def _numbers(values):
    """Only finite JSON numbers, excluding booleans. Pure."""
    return all(type(v) in (float, int) and math.isfinite(v) for v in values)


def _effect(fx):
    """Only numeric motion, light and template coordinates enter the local visibility script. Pure."""
    if not isinstance(fx, dict) or not fx or set(fx) - {"light", "motion", "room", "offset", "night", "glow"}:
        return False
    if "night" in fx and ("light" not in fx or fx["night"] is not True):
        return False
    if "glow" in fx:
        # A part and a sheet ordinal, 0 for a pane and -1 for a lens. No supplied file or selector strings.
        glow = fx["glow"]
        if not isinstance(glow, list) or not glow:
            return False
        previous = -1
        for pair in glow:
            if not (isinstance(pair, list) and len(pair) == 2 and type(pair[0]) is type(pair[1]) is int
                    and previous < pair[0] <= 65535 and -1 <= pair[1] <= 65535):
                return False
            previous = pair[0]
    if "offset" in fx:
        p = fx["offset"]
        # x, y, z of each lamp. A grandstand has up to 20.
        if not ("light" in fx and isinstance(p, list) and len(p) in range(3, 97, 3) and _numbers(p) and max(map(abs, p)) <= 100):
            return False
    if "room" in fx:
        r = fx["room"]
        # A template ordinal and a stable house number, followed by its
        # local pivot. No filenames or user-supplied mesh filters.
        if not (isinstance(r, list) and len(r) == 5 and _numbers(r) and type(r[0]) is type(r[1]) is int
                and 0 < r[0] <= 65535 and 0 <= r[1] < 2**31 and max(map(abs, r[2:])) <= 1000):
            return False
    if "motion" in fx:
        m = fx["motion"]
        if not (isinstance(m, list) and len(m) == 9 and _numbers(m) and m[0] in (0, 1, 2)
                and .1 <= m[1] <= 60 and max(map(abs, m[2:])) <= 100):
            return False
    if "light" in fx:
        light = fx["light"]
        if not (isinstance(light, list) and len(light) == 5 and _numbers(light)
                and 0 <= min(light) and 0 < light[4] <= 100 and max(light[:4]) <= 100):
            return False
    return True


def _check_cells(cells, models):
    """Each visibility cell places a known model using complete affine frames. Pure."""
    if not isinstance(cells, list) or not cells:
        raise ValueError("Missing Studio scenery.")
    for cell in cells:
        if not (isinstance(cell, list) and len(cell) in (6, 7) and type(cell[0]) is int and cell[0] in models
                and _numbers(cell[1:5]) and cell[4] > 0 and isinstance(cell[5], list) and cell[5]):
            raise ValueError("Invalid Studio scenery.")
        if len(cell) == 7 and not _effect(cell[6]):
            raise ValueError("Invalid Studio effect.")
        for row in cell[5]:
            if not (isinstance(row, list) and len(row) == 12 and _numbers(row)):
                raise ValueError("Invalid Studio instance.")


def _check_scenery(folder):
    """Validate the region index and then read only one area of the track at a time."""
    library = _check_meshes(folder / "map2lap_studio.kn5", scenery=True)
    parts = {tuple(map(int, MODEL.fullmatch(mesh["name"]).groups())) for mesh in library["meshes"]}
    models = {model for model, _ in parts}
    masks = set()
    regions = _json(folder / "map2lap_studio.json")
    if not (isinstance(regions, list) and regions and len(regions) == len(list(folder.glob("map2lap_studio_*.json")))):
        raise ValueError("Incomplete Studio region index.")
    for i, area in enumerate(regions, 1):
        path = folder / f"map2lap_studio_{i}.json"
        if not (isinstance(area, list) and len(area) == 3 and _numbers(area) and area[2] > 0 and path.is_file()):
            raise ValueError("Invalid Studio region.")
        cells = _json(path)
        _check_cells(cells, models)
        for cell in cells:
            if len(cell) == 7:
                for part, sheet in cell[6].get("glow", []):
                    if (cell[0], part) not in parts:
                        raise ValueError("Missing Studio light surface.")
                    if sheet > 0:
                        masks.add(f"studio_window_{sheet}.png")
    if masks != {p.name for p in folder.glob("studio_window_*.png")}:
        raise ValueError("Incomplete Studio window masks.")
    for name in masks:
        try:
            with Image.open(folder / name, formats=("PNG",)) as image:
                image.verify()
        except (OSError, SyntaxError, Image.DecompressionBombError) as exc:
            raise ValueError("Invalid Studio window mask.") from exc


def _check_anchor(header, layout, original):
    """The geographic anchor in a Blueprint must agree with the first line of the route. Pure."""
    if "geo" not in layout:
        if header and not (original and ANCHOR.fullmatch(header)):
            raise ValueError("Invalid Studio route header.")
        return
    geo = layout["geo"]
    if not (isinstance(geo, list) and len(geo) == 2 and _numbers(geo) and abs(geo[0]) <= 90 and abs(geo[1]) <= 180
            and ANCHOR.fullmatch(header)):
        raise ValueError("Invalid Studio geographic anchor.")
    # The route stores eight decimal places, while the Blueprint can keep the full input precision.
    if any(abs(float(written) - value) > 0.5e-8 + math.ulp(value) for written, value in zip(header.split()[1:], geo)):
        raise ValueError("The route does not match the Studio geographic anchor.")


def _check_map(stage, layout, original):
    """Check numeric map settings, the optional location in layout and the two-column centreline in stage."""
    keys = ("WIDTH", "HEIGHT", "MARGIN", "SCALE_FACTOR", "X_OFFSET", "Z_OFFSET", "DRAWING_SIZE", "MAX_SIZE")
    path = stage / "data/map.ini"
    if path.stat().st_size > 1024:
        raise ValueError("Invalid Studio map settings.")
    header, *lines = path.read_text(encoding="utf-8").splitlines()
    if header != "[PARAMETERS]" or len(lines) != len(keys):
        raise ValueError("Invalid Studio map settings.")
    for key, line in zip(keys, lines):
        name, _, raw = line.partition("=")
        if name != key or not math.isfinite(float(raw)) or key == "SCALE_FACTOR" and float(raw) <= 0:
            raise ValueError("Invalid Studio map scale.")
    with (stage / "data/map2lap_route.txt").open(encoding="utf-8") as route:
        header = route.readline(64).strip()
        _check_anchor(header, layout, original)
        count = 0
        for line in route:
            x, z = line.split()
            if not (math.isfinite(float(x)) and math.isfinite(float(z))):
                raise ValueError("Invalid Studio route coordinate.")
            count += 1
        if count < 2:
            raise ValueError("Missing Studio route points.")
    for path in ("map.png", "ui/outline.png", "ui/preview.png"):
        try:
            with Image.open(stage / path, formats=("PNG",)) as image:
                image.verify()
        except (OSError, SyntaxError, Image.DecompressionBombError) as exc:
            raise ValueError("Invalid Studio map image.") from exc


def _check_grid(points, lap, slots, most=SLOTS):
    """A complete matching pair of starts and pits per slot and both ends of each timing line. most: slots. Pure."""
    if not 1 <= slots <= most:
        raise ValueError("Invalid Studio grid size.")
    gates = ("TIME_0", "TIME_1", "TIME_2") if lap else ("AB_START", "AB_FINISH")
    required = {f"AC_{key}_{i}" for i in range(slots) for key in ("START", "PIT")}
    required.update(f"AC_{gate}_{side}" for gate in gates for side in "LR")
    required.add("AC_HOTLAP_START_0")
    if not required <= points.keys() or not all(math.isfinite(x) for key in required for x in points[key]):
        raise ValueError("Invalid grid or timing markers.")


def _check_traffic(path):
    """The number of lanes in a plan for traffic. Only its fixed names, switches and finite coordinates reach CSP."""
    plan = _json(path, 64*1024**2)
    lanes = plan["lanes"]
    if not (plan.keys() == {"lanes", "intersections", "areas", "songDivider", "rules"} and plan["intersections"] == plan["areas"] == []
            and plan["rules"] == dict(laneRoles=[dict(name="Road", priority=0, speedLimit=110)]) and isinstance(lanes, list) and lanes):
        raise ValueError("Invalid Studio traffic.")
    panels = set()
    for i, lane in enumerate(lanes, 1):
        name = PANEL.fullmatch(lane["name"])
        points = lane["points"]
        beside = lane.get("params", {})
        if not (lane.keys() - {"params"} == {"id", "name", "role", "points", "loop"} and isinstance(beside, dict)
                and beside.keys() <= {"songOpen", "songMerge"}
                and all(type(other) is int and 1 <= other <= len(lanes) and other != i for other in beside.values()) and type(lane["id"]) is int and lane["id"] == i and name and int(name[2]) == i
                and lane["role"] == 1 and type(lane["loop"]) is bool and isinstance(points, list) and len(points) >= 3
                and all(isinstance(p, list) and len(p) == 3 and _numbers(p) for p in points)):
            raise ValueError("Invalid Studio traffic lane.")
        panels.add(int(name[1]))
    count = len(panels)
    if panels != set(range(1, count+1)) or count > LANES or type(plan["songDivider"]) is not int or not 0 <= plan["songDivider"] < max(2, count):
        raise ValueError("Invalid Studio traffic lanes.")
    return count


def replaceable(ac, name):
    """Whether a new version may take the place of the installed track name: Studio made it, and nobody edited it or recorded a line on it since."""
    if not isinstance(name, str) or not NAME.fullmatch(name):
        return False
    root = Path(ac, "content/tracks", name)
    info = mytracks.load(root) if root.is_dir() else None
    if not info or not info.get("studio") or info.get("edits") or any(p.is_file() for folder in studioconvert.EDITED for p in (root / folder).rglob("*")):
        return False
    from app import draftstore, trackedits, tracknative, trackview
    try:
        return not trackedits.changes(ac, name)
    except tracknative.Stale:
        # The painted ground of an opened track comes without its record (studioconvert.RECIPE). The Editor refuses such a track, so only a
        # draft of an earlier one can hold work.
        return not draftstore.active(trackedits.path_of(name)).is_file()
    except (trackview.NotOurs, trackview.Unreadable, OSError, ValueError):
        return False        # (a damaged one: whether it holds work of the Editor is not known)


def _called(ac, source, title, replace=None):
    """The folder of a track and its name in the game, which has the number of the folder. source: the folder in the ZIP, made from title, the
    name of the drawing. replace: the folder whose place it takes, None for a free one."""
    base, name = source, replace
    if replace is None:
        numbered = NUMBERED.fullmatch(title)
        # A copy of "Ridge (2)" is "Ridge (3)", not "Ridge (2) (2)".
        if numbered and source.endswith("_"+numbered[2]) and Path(ac, "content/tracks", source).exists():
            base, title = source.removesuffix("_"+numbered[2]), numbered[1]
            name = mytracks.free_name(ac, base, after=source)
        else:
            name = mytracks.free_name(ac, source)
    number = name.removeprefix(base+"_")
    return name, title + (f" ({number})" if number.isdecimal() else "")


def _finish(ac, stage, layout, source, original=None, replace=None):
    """Resolve the name after validation, including the matching KN5 filename and display title. original: the folder of the opened track.
    replace: the folder whose place the track takes, None for a free one."""
    # The drawing of an opened track takes its landscape from there again at the next export.
    if replace is not None and (layout.get("source") == replace or not replaceable(ac, replace)):
        raise ValueError("The installed track was changed since or is gone. Add this one as a new track.")
    own = kn5.scan(original / (original.name+".kn5")) if original else None
    known = {}
    for mesh in own["meshes"] if own else ():
        known[mesh["name"]] = max(known.get(mesh["name"], 0), mesh["indices"])
    points = _check_meshes(stage / (source+".kn5"), known=known)["points"]
    if (stage / INDEX).exists():
        _check_scenery(stage / "extension")
    meta = _json(stage / "data/map2lap.json")
    lanes = _check_traffic(stage / TRAFFIC) if not original and (stage / TRAFFIC).exists() else None
    ui = _json(stage / "ui/ui_track.json")
    _check_map(stage, layout, original)
    length = meta["length_m"]
    # The road of an opened track or a song is a band, which has a shape of its own, so one point is enough for a lap with one.
    band = isinstance(layout["nodes"], list) and any((n.get("curve") or {}).get("kind") == "band" for n in layout["nodes"])
    if not (layout["version"] == 1 and isinstance(layout["nodes"], list) and len(layout["nodes"]) >= (1 if original or band else 2)
            and isinstance(layout["name"], str) and len(layout["name"]) <= 120 and 0 < length < 1e7
            and isinstance(layout["closed"], bool) and 3 <= layout["width"] <= 40):
        raise ValueError("Invalid Studio blueprint.")
    lap = layout["closed"] and (len(layout["nodes"]) >= 3 or band)
    slots = int(ui["pitboxes"])
    if not all(math.isfinite(x) for point in points.values() for x in point):
        raise ValueError("Invalid grid or timing markers.")
    if not original:
        _check_grid(points, lap, slots)
    elif points.keys() != own["points"].keys():
        # The road begins or ends elsewhere now. A start that stayed still has all slots of the track.
        _check_grid(points, lap, slots, most=max(SLOTS, sum(key.startswith("AC_START_") for key in own["points"])))
    name, title = _called(ac, source, layout["name"].strip() or "Untitled track", replace)
    if name != source:
        (stage / (source+".kn5")).rename(stage / (name+".kn5"))
    ui.update(name=title, author="Map2Lap", run="free" if lap else "point-to-point", pitboxes=str(slots))
    (stage / "ui/ui_track.json").write_text(json.dumps(ui, ensure_ascii=False), encoding="utf-8")
    mytracks.save(stage, dict(studio=True, title=title, built=time.time(), version=version.VERSION,
                              track_version=version.TRACK_VERSION, kind="circuit" if lap else "route",
                              length_m=length, width=layout["width"], points=[], line=None, area=None, area_m=None, tiles=1))
    extra = {key: value for key, value in (("lanes", lanes), ("season", None if original else studioseason.of(layout))) if value}
    if extra:
        path = stage / "data/map2lap.json"
        path.write_text(json.dumps({**json.loads(path.read_text(encoding="utf-8")), **extra}, ensure_ascii=False), encoding="utf-8")
    if original:
        studioconvert.finish(original, stage / (name+".kn5"))
    return {"name": name, "title": title}


def tidy(ac):
    """Remove interrupted Studio installs at startup, leaving other servers and unrelated folders alone."""
    if not ac:
        return
    for work in Path(ac, "content/tracks").glob(".studio-map2lap-*"):
        match = WORK.fullmatch(work.name)
        if match and not work.is_symlink() and not work.is_junction() and not system.is_python(int(match[1])):
            shutil.rmtree(work, ignore_errors=True)


def install(ac, stream, length, may_install=lambda: None, replace=None):
    """Read exactly one bounded ZIP from stream. The caller serialises AC launches, builds and saves. replace: the folder of the installed
    track whose place it takes (replaceable), None for a new track."""
    if not settings.is_ac(ac):
        raise ValueError("Set the Assetto Corsa folder in Settings first.")
    if not 0 < length <= MAX_UPLOAD:
        raise ValueError("The Studio ZIP is empty or too large.")
    tracks = Path(ac, "content/tracks")
    # Keep the upload on the track volume. The system temporary directory can be a RAM disk.
    with (tempfile.TemporaryDirectory(dir=tracks, prefix=f".studio-map2lap-{os.getpid()}-") as work,
          tempfile.TemporaryFile(dir=work) as temp):
        stage = Path(work) / "track"
        stage.mkdir()
        while length:
            block = stream.read(min(length, 1024*1024))
            if not block:
                raise ValueError("Incomplete Studio upload.")
            temp.write(block)
            length -= len(block)
        try:
            with zipfile.ZipFile(temp) as archive:
                project = _project(archive)
                parts = _converted(archive, stage, project, ac) if "source" in project else (_unpack(archive, stage, project),)
            result = _finish(ac, stage, project, *parts, replace=replace)
        except (zipfile.BadZipFile, zlib.error, struct.error, IndexError, KeyError, TypeError, AssertionError,
                OverflowError, RecursionError, RuntimeError) as exc:
            raise ValueError("Invalid Studio archive. Export the track again.") from exc
        may_install()
        destination = tracks / result["name"]
        if replace is not None:
            from app import ailanejobs, trackcopy
            with ailanejobs.changing(destination / (destination.name+".kn5")):
                trackcopy._replace(str(stage), str(destination))
            return result
        if destination.exists():
            raise ValueError("Another track has taken this name. Export again.")
        stage.rename(destination)
        return result
