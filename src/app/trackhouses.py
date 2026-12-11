"""Per-house finishes on retained building meshes. The dialog, track preview and Save use the same geometry."""
from dataclasses import replace
import functools
import hashlib
import io
import json

import numpy as np
from PIL import Image, ImageDraw

import buildings
from scenery import building_surfaces, facades, propsmesh
from track import kn5, obj_to_kn5
from track.textures import dds_mipmaps

ROOF_TINTS = buildings.looks.ROOF_TINTS
ROOF_COLOURS = {name: ROOF_TINTS[material][i] for name, material, i in (
    ("terracotta", buildings.ROOF_SLATE, 4), ("red_brown", buildings.ROOF_SLATE, 5),
    ("orange", buildings.ROOF_SLATE, 6), ("slate_blue", buildings.ROOF_SLATE, 2),
    ("grey", buildings.ROOF_SLATE, 3), ("anthracite", buildings.ROOF_SLATE, 8),
    ("brown", buildings.ROOF_SLATE, 9), ("green", buildings.ROOF_METAL, 2),
    ("silver", buildings.ROOF_METAL, 0), ("cream", buildings.ROOF_FLAT, 2))}
FACADE_COLOURS = {name.removeprefix("bne_bld_fac_"): buildings.LOOKS[name][1]
                  for name in (*buildings.looks.FACADE_TINTS, *buildings.looks.PAINT_TINTS)}
FACADE_KINDS = {"plaster": "stu", "brick": "brw", "stone": "stw", "siding": "sid", "metal": "mtw",
                **buildings.FACADE_SURFACES}

OPTIONS = {
    "roof": {"flat": "Flat", "gabled": "Gabled", "hipped": "Hipped", "half_hipped": "Half-hipped",
             "skillion": "Single pitch", "pyramidal": "Pyramidal", "gambrel": "Gambrel", "mansard": "Mansard",
             "saltbox": "Saltbox", "round": "Round", "sawtooth": "Sawtooth", "dome": "Dome",
             "onion": "Onion", "spherical": "Spherical"},
    "roofColour": {k: k.replace("_", " ").capitalize() for k in ROOF_COLOURS},
    "facadeColour": {k: k.capitalize() for k in FACADE_COLOURS},
    "windows": {"cross": "Cross-frame", "glazed": "Glazed", "barred": "Barred"},
    "facade": {"plaster": "Plaster", "brick": "Brick", "stone": "Stone", "siding": "Timber siding",
               "metal": "Corrugated metal", "cement_block": "Concrete block", "clay": "Clay brick", "plastic": "Vinyl siding", "timber_framing": "Timber framing"},
    "door": {"wood": "Panelled wood", "single": "Glazed single", "double": "Glazed double"},
}
ROOFS = {"rsl", "rsh", "rme", "rfl", *buildings.ROOF_SURFACES.values()}
WALLS = {"fac", "stu", "sid", "pnl", "mtw", "stw", "brw", *buildings.FACADE_SURFACES.values()}


def problems(edits):
    """Validate per-house overrides. An omitted or empty choice uses the source part. Pure."""
    seen = set()
    if not isinstance(edits, list):
        return "Select a house"
    for e in edits:
        if not isinstance(e, dict) or not isinstance(e.get("id"), str) or e["id"] in seen or set(e) - {"id", *OPTIONS}:
            return "Each house needs a unique object ID"
        seen.add(e["id"])
        for field, choices in OPTIONS.items():
            value = e.get(field, "")
            if not isinstance(value, str) or value and value not in choices:
                return f"Unknown house {field}"
    return None


def roof_mesh(ring, eave, params, form):
    """Generator roof and wall caps above an existing ENU wall ring, returned as KN5 vertices. Pure."""
    spec = buildings.Spec(**{**params, "roof": form, "roof_mat": "roof", "facade": "wall",
                             "roof_height": params.get("roof_height") or None})
    mesh = buildings.Mesh()
    materials = {"roof": (0, (255,) * 4), "wall": (1, (255,) * 4)}
    buildings.mesh._roof(mesh, spec, ring, eave, materials)
    if form != "flat":
        buildings.mesh._roof_eaves(mesh, ring, 0, 0, materials["wall"])
    p, uv, tri, slots, _ = mesh.arrays()
    p = p[:, [0, 2, 1]] * [1, 1, -1]
    return [(kind, node.vertices, node.indices.reshape(-1, 3)) for i, kind in enumerate(("roof", "wall"))
            if (slots == i).any() for node in obj_to_kn5.mesh_nodes(kind, i, False, p, uv, tri[slots == i])]


@functools.lru_cache(maxsize=8)
def _stock(kind):
    return building_surfaces.texture(kind, (1., 1., 1.), 512)


@functools.lru_cache(maxsize=32)
def roof_texture(kind, colour):
    """The generator's original roof pattern with one of its regional roof colours. Pure."""
    from track import make_obj
    return make_obj.bld_texture(kind, ROOF_COLOURS[colour], False, 512)


@functools.lru_cache(maxsize=24)
def _facade_texture(facade, colour):
    from track import make_obj
    kind = FACADE_KINDS[facade]
    return make_obj.bld_texture(kind, FACADE_COLOURS.get(colour, (1., 1., 1.)), False, 512)


@functools.lru_cache(maxsize=2)
def _window_panel(style):
    if style == "barred":
        return _stock("utl").crop((0, 256, 256, 512))
    # A stock shopfront pane cropped below its awning.
    bounds = facades.shop_windows()[0]
    return facades.shopfront(Image.new("RGB", (facades.PX, facades.PX))).crop(bounds)


def _tint(image, colour, old_tint):
    ratio = np.array(FACADE_COLOURS[colour]) / np.maximum(old_tint, .01)
    return Image.fromarray(np.clip(np.asarray(image.convert("RGB")) * ratio, 0, 255).astype(np.uint8))


def sheet(source, facade, windows, colour="", old_tint=(1., 1., 1.)):
    """Change the wall repeat and window panels independently in the generator's residential UV bands. Pure."""
    source = source.convert("RGB").resize((facades.PX, facades.PX))
    if facade:
        result = _facade_texture(facade, colour).resize(source.size)
    else:
        result = _tint(source, colour, old_tint) if colour else source.copy()
    draw = ImageDraw.Draw(result)
    for x, y, right, bottom, shutter in facades.sheet_windows():
        # Preserve frame, sill and any painted shutters when changing the wall behind them.
        box = (x - 8, y, right + 9, bottom + 13)
        if facade or colour:
            result.paste(source.crop(box), box)
            if shutter:
                for left in (x - 28, right + 4):
                    strip = (left, y, left + 25, bottom + 1)
                    sample = np.asarray(source.crop(strip), float)
                    green = (sample[:,:,1] > sample[:,:,0] * 1.3) & (sample[:,:,1] > sample[:,:,2] * 1.2)
                    result.paste(source.crop(strip), strip, Image.fromarray(green))
        if windows == "cross":
            facades._window(draw, x, y, right, bottom, False)
        elif windows:
            panel = _window_panel(windows)
            result.paste(panel.resize((right-x+1, bottom-y+1)), (x, y))
    return result


@functools.lru_cache(maxsize=3)
def _door(style):
    if style == "wood":
        x, y = propsmesh._cell_box(propsmesh.DOOR)
        return propsmesh.atlas().crop((x, y, x + propsmesh.CELL, y + propsmesh.CELL))
    left = 256 if style == "single" else 0
    return _stock("ent").crop((left, 0, left + 256, 256))


def _image(f, scan, slot):
    """Read the diffuse map for one material, including draft textures from the same scan."""
    material = scan["materials"][slot]
    name = next((name for key, _, name in material.maps if key == "txDiffuse"), None)
    if not name:
        return Image.new("RGB", (1, 1), "white")
    raw = scan.get("wall_images", {}).get(name)
    if raw is None:
        _, offset, size = next(t for t in scan["textures"] if t[0] == name)
        f.seek(offset)
        raw = f.read(size)
    with Image.open(io.BytesIO(raw)) as img:
        return img.convert("RGBA" if material.alpha_tested or material.blend else "RGB")


def _members(objects, target):
    """Find a listed house, its visible signs and door children. Pure."""
    tile, sep, number = target.rpartition("#")
    entry = objects.get(tile, {})
    if not sep or not number.isdigit() or int(number) >= len(entry.get("kinds", ())):
        raise ValueError("Select a generated house")
    root = int(number)
    if entry["kinds"][root] != "house" or not entry["faces"][root] or tile.startswith("instance_"):
        raise ValueError("Select a generated house")
    return tile, entry, root, [root, *(k for k, parent in enumerate(entry["parents"]) if parent == root)]


def _pieces(f, scan, entry, members):
    """Only vertices owned by each selected member, independent of neighbouring houses in merged meshes."""
    pieces = []
    for k in members:
        for i, first, count in entry["faces"][k]:
            info = scan["meshes"][i]
            vertices, faces = kn5.mesh_arrays(f, info)
            used, inv = np.unique(faces[first:first+count].ravel(), return_inverse=True)
            pieces.append((k, [i, first, count], vertices[used], inv.reshape(-1, 3).astype("<u2")))
    return pieces


def _family(scan, i):
    return scan["materials"][scan["meshes"][i]["material"]].name.split("_")[0]


def _roof_frame(scan, pieces, details, root):
    """Recover the generator's wall-top plane from its collision lid and the recorded drawn footprint. Pure."""
    ring = details.get("footprint")
    if not ring:
        return None
    params = details.get("parameters", {})
    ring = np.asarray(ring) * [1, -1]
    if buildings._area2(ring) < 0:
        ring = ring[::-1]
    ring = np.asarray(buildings.mesh.drawn_ring(buildings.Spec(ring=ring, **params)))
    tops = [v["pos"][:,1].max() for k, (i, _, _), v, _ in pieces
            if k == root and not scan["meshes"][i]["renderable"]]
    roof = [v["pos"][:,1] for k, (i, _, _), v, _ in pieces if k == root and _family(scan, i) in ROOFS]
    if not roof:
        return None
    if tops:
        return ring, max(tops)
    if params.get("roof") == "flat":
        return ring, max(float(y.max()) for y in roof)
    return None


def _finish(f, scan, slot, kind, edit):
    """Create the selected stock finish, keeping the source atlas for unchanged parts. Pure apart from reading f."""
    if kind == "door":
        return _door(edit["door"])
    if kind in ROOFS:
        return roof_texture(kind, edit["roofColour"])
    facade, colour = edit.get("facade"), edit.get("facadeColour")
    if kind != "fac" and facade:
        return _facade_texture(facade, colour)
    source = _image(f, scan, slot)
    name = scan["materials"][slot].name.split("_")
    index = int(name[1]) if len(name) > 1 and name[1].isdigit() else 0
    from track import make_obj
    palette = make_obj.BLD_PALETTES[kind]
    old = palette[index] if index < len(palette) else (1., 1., 1.)
    if kind == "fac":
        return sheet(source, facade, edit.get("windows"), colour, old)
    return _tint(source, colour, old)


def _material(f, scan, slot, kind, edit):
    source = scan["materials"][slot]
    if kind == "door":
        choices = (edit["door"],)
    elif kind in ROOFS:
        choices = (edit["roofColour"],)
    else:
        choices = (edit.get("facade", ""), edit.get("facadeColour", ""), edit.get("windows", "") if kind == "fac" else "")
    name = "_".join([source.name, "house", kind, *choices])
    if kind == "fac":
        # Both CSP and the Editor select the night mask by the last brightness digit of the facade material.
        family, _, level = source.name.rpartition("_")
        name = f"{family}_house_{'_'.join(choices)}_{level}"
    for i, mat in enumerate(scan["materials"]):
        if mat.name == name:
            return i
    texture = name + ".dds"
    raw = dds_mipmaps(_finish(f, scan, slot, kind, edit).convert("RGB"), smallest=1)
    maps = [(key, n, texture if key == "txDiffuse" else old) for key, n, old in source.maps]
    scan["materials"].append(replace(source, name=name, maps=maps or [("txDiffuse", 0, texture)]))
    scan["textures"].append((texture, 0, len(raw)))
    scan["wall_images"][texture] = raw
    return len(scan["materials"]) - 1


def _append(scan, faces, info, slot, vertices, tri):
    if not len(tri):
        return
    used, inv = np.unique(tri.ravel(), return_inverse=True)
    v = vertices[used]
    centre = (v["pos"].min(0).astype(float) + v["pos"].max(0)) / 2
    number = len(scan["meshes"])
    prefix = info["name"].split("_")[0]
    scan["meshes"].append({**info, "name": f"{prefix}_bld_house_{number}", "copy": True, "vertices": len(v), "indices": inv.size,
                           "data": (v, inv.reshape(-1, 3).astype("<u2")), "material": slot, "center": centre.tolist(),
                           "radius": float(np.linalg.norm(v["pos"] - centre, axis=1).max())})
    faces.append([number, 0, len(tri)])


def _roof_bottom(scan, pieces, root, eave, original):
    """Lowest edge of roof faces reaching the wall top, excluding lower porch roofs in the same material. Pure."""
    low = eave
    for k, (i, _, _), v, tri in pieces:
        if k == root and _family(scan, i) in ROOFS:
            y = v["pos"][tri, 1]
            main = y[y.max(1) >= np.nextafter(np.float32(eave), -np.float32(np.inf))]
            if len(main):
                low = min(low, main.min())
    trim = buildings.looks.CORNICE_DOWN_M if original == "flat" else buildings.mesh.ROOF_EDGE_DEPTH_M
    return np.nextafter(np.float32(low - trim), -np.float32(np.inf))


def _entry_panels(family, vertices, triangles, cls):
    """Faces sampling a personnel entrance within the public, industrial or shed atlas. Pure."""
    uv = vertices["uv"][triangles].mean(1) % 1
    if family == "ent":
        return uv[:, 1] < .5
    if family == "ind":
        return (uv[:, 0] < .5) & (uv[:, 1] >= .5)
    if family == "utl" and cls in ("shed", "hut", "cabin"):
        return (uv[:, 0] >= .5) & (uv[:, 1] < .5)
    return np.zeros(len(triangles), bool)


def _house(f, scan, objects, edit):
    _, entry, root, members = _members(objects, edit["id"])
    pieces = _pieces(f, scan, entry, members)
    details = entry.get("details", [{}] * len(entry["kinds"]))[root]
    frame = _roof_frame(scan, pieces, details, root)
    roof_info = wall_info = None
    families = {_family(scan, i) for k, (i, _, _), _, _ in pieces if k == root and scan["meshes"][i]["renderable"]}
    options = {k: dict(v) for k, v in OPTIONS.items()}
    if not frame:
        options["roof"] = {}
    else:
        ring, eave = frame
        _, _, half_a, half_b = buildings.oriented_box(ring)
        # Same footprint requirement as the planner: a pitched box on an L-shaped house would cover its courtyard.
        if abs(buildings._area2(ring)) / (8 * half_a * half_b) < .8:
            options["roof"] = {"flat": "Flat"}
    if "fac" not in families:
        options["windows"] = {}
    if not families.intersection(WALLS):
        options["facade"] = {}
        options["facadeColour"] = {}
    if not families.intersection(ROOFS):
        options["roofColour"] = {}
    cls = details.get("parameters", {}).get("cls")
    if not any(entry["kinds"][k] == "door" or
               _entry_panels(_family(scan, i), v, tri, cls).any() for k, (i, _, _), v, tri in pieces):
        options["door"] = {}
    for key, choices in options.items():
        if edit.get(key) and edit[key] not in choices:
            raise ValueError(f"This house has no editable {key} of that type")
    if not any(edit.get(key) for key in OPTIONS):
        return options
    rewritten = {k: [] for k in members}
    if edit.get("roof"):
        floor = _roof_bottom(scan, pieces, root, eave, details.get("parameters", {}).get("roof"))
    for k, span, v, tri in pieces:
        i = span[0]
        info = scan["meshes"][i]
        slot = info["material"]
        family = _family(scan, i)
        change = False
        if info["renderable"] and k == root:
            if family in WALLS:
                if wall_info is None or family != "fac":
                    wall_info = info
                if edit.get("facade") or edit.get("facadeColour") or (edit.get("windows") and family == "fac"):
                    slot = _material(f, scan, slot, family, edit)
                    change = True
            if family in ROOFS and edit.get("roofColour"):
                slot = _material(f, scan, slot, family, edit)
                change = True
            if edit.get("roof"):
                if family in ROOFS:
                    roof_info = info
                # Roof caps, fascia and equipment sit above the eave. Full storey wall triangles start below it.
                keep = v["pos"][tri, 1].min(1) < floor
                if not keep.all():
                    tri, change = tri[keep], True
        if edit.get("door") and info["renderable"] and entry["kinds"][k] == "door":
            # A generated residential door is a panel, including both windings, within the furniture atlas.
            uv = v["uv"]
            uv[:] = (uv - uv.min(0)) / np.maximum(np.ptp(uv, axis=0), 1e-8)
            slot = _material(f, scan, slot, "door", edit)
            change = True
        if edit.get("door") and family in {"ent", "ind", "utl"} and k == root:
            # Personnel and public entries occupy the top two cells. Keep fire-engine gates in the lower row.
            choose = _entry_panels(family, v, tri, cls)
            if choose.any():
                panel = v.copy()
                panel["uv"] = (panel["uv"] * 2) % 1
                _append(scan, rewritten[k], info, _material(f, scan, slot, "door", edit), panel, tri[choose])
                tri, change = tri[~choose], True
        if change:
            scan["wall_hidden"].append(span)
            _append(scan, rewritten[k], info, slot, v, tri)
        else:
            rewritten[k].append(span)
    if edit.get("roof"):
        for kind, v, tri in roof_mesh(ring, eave, details.get("parameters", {}), edit["roof"]):
            info = roof_info if kind == "roof" else wall_info or roof_info
            slot = info["material"]
            if kind == "roof" and edit.get("roofColour"):
                slot = _material(f, scan, slot, scan["materials"][slot].name.split("_")[0], edit)
            if kind == "wall" and wall_info and (edit.get("facade") or edit.get("facadeColour")):
                slot = _material(f, scan, slot, scan["materials"][slot].name.split("_")[0], edit)
            _append(scan, rewritten[root], info, slot, v, tri)
        # On transferred tracks the baked shell becomes the source for subsequent edits.
        entry["details"][root] = {**details, "footprint": (ring * [1, -1]).tolist(),
                                  "parameters": {**details["parameters"], "roof": edit["roof"]}}
    for k, spans in rewritten.items():
        entry["faces"][k] = spans
    return options


def extend(path, scan, objects, edits, *, preview=False):
    """Extend the scan with edited house triangles and preserve each member's ownership and collision."""
    if not edits:
        return scan, objects
    if wrong := problems(edits):
        raise ValueError(wrong)
    out = {**scan, **{k: list(scan.get(k, [])) for k in ("meshes", "materials", "textures", "wall_hidden")},
           "wall_images": dict(scan.get("wall_images", {}))}
    listed = dict(objects)
    with open(path, "rb") as f:
        for edit in edits:
            tile = edit["id"].rpartition("#")[0]
            if tile in objects and listed[tile] is objects[tile]:
                entry = objects[tile]
                listed[tile] = {**entry, "faces": list(entry["faces"]),
                                "details": list(entry.get("details", [{}] * len(entry["kinds"])))}
            options = _house(f, out, listed, edit)
    out["copy_key"] = hashlib.sha256(json.dumps([scan.get("copy_key"), edits], sort_keys=True).encode()).hexdigest()
    out["house_tiles"] = {edit["id"].rpartition("#")[0] for edit in edits}
    if preview:
        out["house_options"] = options
    return out, listed


def preview(ac, name, revision, edit):
    """A textured GLB of the selected house including signs and doors, before committing any changes."""
    from app import builtinobjects, trackcopies, trackedits, trackview
    path, source = trackview._scan_of(ac, name, revision)
    stored = trackedits.load(ac, name)
    if stored["base"] != revision:
        raise trackedits.Conflict(name)
    scan, listed = trackcopies.build(path, source, trackview.list_of(path), stored["copies"])
    scan, listed = extend(path, scan, listed, [edit], preview=True)
    _, entry, root, members = _members(listed, edit["id"])
    parts, images, slots = [], [], {}
    with open(path, "rb") as f:
        for _, (i, _, _), v, tri in _pieces(f, scan, entry, members):
            info = scan["meshes"][i]
            if not info["renderable"]:
                continue
            slot = info["material"]
            if slot not in slots:
                img = _image(f, scan, slot)
                img.thumbnail((1024, 1024))
                slots[slot] = len(images)
                images.append(img)
            mat = {"doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": slots[slot]}, "metallicFactor": 0.}}
            if scan["materials"][slot].alpha_tested:
                mat["alphaMode"] = "MASK"
            parts.append((v["pos"] - entry["at"][root], v["uv"], tri, mat, v["normal"]))
    if not parts:
        raise ValueError("The house has no visible geometry")
    return builtinobjects._glb(parts, images), scan["house_options"]
