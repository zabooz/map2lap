"""Road verge colour edits. Preview and Save use the same source triangles, decal UVs and edge opacity."""
from dataclasses import replace
from functools import lru_cache
import hashlib
import io
import json

import numpy as np
from PIL import Image

from app import roadfinishes, sidewalkcuts, tracksurfaces, trackwalls
from scenery import roadtex
from track import kn5
from track.textures import dds_mipmaps


@lru_cache(maxsize=12)
def _decal(original, colour_path, repeat):
    """Tile the chosen colour inside the original verge's cutout. The snapshot path is content-addressed."""
    from roads import EDGE_DECAL
    with Image.open(io.BytesIO(original)) as src:
        alpha = src.convert("RGBA").getchannel("A")
    w, h = alpha.size
    across = EDGE_DECAL["w"] / repeat[0]
    # The source UV wraps every strip length. Whole repeats along it keep the colour seamless at that wrap.
    along = max(1, round(EDGE_DECAL["tl"] / repeat[1]))
    with Image.open(colour_path) as colour:
        rgb = colour.convert("RGB")
        rgb.thumbnail((max(1, round(w / across)), max(1, round(h / along))), Image.Resampling.LANCZOS)
        raw = np.asarray(roadtex.verge_colour(rgb))
    x = ((np.arange(w) + .5) * across / w * rgb.width).astype(int) % rgb.width
    y = ((np.arange(h) + .5) * along / h * rgb.height).astype(int) % rgb.height
    image = Image.fromarray(raw[y[:, None], x])
    image.putalpha(alpha)
    return dds_mipmaps(image, alpha=True, smallest=1)


def legacy_textures(path, scan):
    """Dim baked verges from older KN5 sources on Save. New decals already carry the matte palette."""
    wanted = {tex for mat in scan["materials"]
              if mat.name == "edge_dirt" or mat.name.startswith("map2lap_verge_")
              for slot, _, tex in mat.maps if slot == "txDiffuse" and
              (tex == "edge_dirt.png" or (tex.startswith("map2lap_verge_") and not tex.startswith("map2lap_verge_matte_")))}
    images = {}
    if wanted:
        with open(path, "rb") as file:
            for name, offset, size in scan["textures"]:
                if name not in wanted or not offset:
                    continue
                file.seek(offset)
                with Image.open(io.BytesIO(file.read(size))) as original:
                    image = original.convert("RGBA")
                matte = roadtex.verge_colour(image)
                if matte is image:
                    continue
                if name.endswith(".dds"):
                    images[name] = dds_mipmaps(matte, alpha=True, smallest=1)
                else:
                    stream = io.BytesIO()
                    matte.save(stream, "PNG")
                    images[name] = stream.getvalue()
    return images


def _material(file, source, sources, key, asset, textures, images):
    """Reuse the source shader and other maps. Share each replacement diffuse across all matching strips."""
    diffuse = next((tex for slot, _, tex in source.maps if slot == "txDiffuse"), None)
    if diffuse not in sources:
        raise ValueError("The road verge has no source colour texture")
    offset, size = sources[diffuse]
    file.seek(offset)
    original = file.read(size)
    folder, meta = asset
    label = "map2lap_verge_matte_" + hashlib.sha256(original).hexdigest()[:16] + "_" + key
    tex = label + ".dds"
    if tex not in sources and tex not in images:
        images[tex] = _decal(original, folder / "colour.png", tuple(meta["repeat"]))
        textures.append((tex, 0, len(images[tex])))
    return replace(source, name=label, maps=[(s, j, tex if s == "txDiffuse" else t) for s, j, t in source.maps])


def _road_material(key, asset, textures, images, source):
    """Opaque road finish, independent of the source asphalt or ground tile shader."""
    folder, meta = asset
    label = "map2lap_road_" + key
    tex = label + ".dds"
    if all(name != tex for name, _, _ in textures):
        pixels = trackwalls._colour(str(folder / "colour.png"), meta.get("image", key))
        images[tex] = pixels
        textures.append((tex, 0, len(pixels)))
    props = [p for p in source.props if p[0] in ("ksAmbient", "ksDiffuse", "ksSpecular", "ksSpecularEXP")]
    return kn5.Material(label, "ksPerPixel", 0, 0, 0, props, [("txDiffuse", 0, tex)])


def _finish_piece(file, info, rows, name, material):
    """Copy the selected faces with their source vertex and triangle bindings."""
    vertices, faces = kn5.mesh_arrays(file, info)
    used, inverse = np.unique(faces[rows].ravel(), return_inverse=True)
    data = vertices[used], inverse.reshape(-1, 3).astype("<u2")
    ranges = sidewalkcuts._ranges(np.flatnonzero(rows))
    piece = {**info, "name": name, "copy": True, "material": material, "vertices": len(used), "indices": inverse.size,
             "data": data, "verge_source": {"mesh": info["name"], "faces": ranges}}
    return piece, used


def extend(ac, name, path, scan, surfaces, *, for_save=False):
    """Append one mesh per source verge and applied material, with a map back to the original face numbers."""
    painted = [s for s in surfaces if "material" in s]
    stitch_tops = scan.get("painted_stitch_tops", {})
    if not painted and not stitch_tops:
        return scan
    if any(tracksurfaces.ROAD_TOP.match(s["mesh"]) or tracksurfaces.GROUND_PART.fullmatch(s["mesh"]) for s in painted):
        surfaces = [s for s in surfaces if "material" not in s] + roadfinishes.expand(painted, roadfinishes.groups(path, scan))
        painted = [s for s in surfaces if "material" in s]
    selected_names = {s["mesh"] for s in painted}
    surfaces = tracksurfaces.checked([s for s in surfaces if s["mesh"] in selected_names], scan)
    painted = [s for s in surfaces if "material" in s]
    meshes, materials, textures = (list(scan[k]) for k in ("meshes", "materials", "textures"))
    numbers = {m["name"]: i for i, m in enumerate(meshes)}
    hidden = list(scan.get("wall_hidden", []))
    excluded = tracksurfaces.going(scan, surfaces)
    for i, a, n in hidden:
        if meshes[i]["name"] in selected_names:
            if i not in excluded:
                excluded[i] = np.zeros(meshes[i]["indices"] // 3, bool)
            excluded[i][a:a + n] = True
    images = dict(scan.get("wall_images", {}))
    slots, assets, bindings = {}, {}, {}
    finish_rows = {}
    sources = {tex: (offset, size) for tex, offset, size in textures}
    road_light = next((m for m in materials if m.name == "asphalt"), materials[0])
    def road_slot(key):
        pair = ("road", key)
        if pair not in slots:
            assets[key] = trackwalls.asset_files(ac, name, key)
            slots[pair] = len(materials)
            materials.append(_road_material(key, assets[key], textures, images, road_light))
        return slots[pair]

    for i, key in stitch_tops.items():
        slot = road_slot(key)
        vertices, faces = meshes[i]["data"]
        v = vertices.copy()
        v["uv"] = v["pos"][:, [0, 2]] / assets[key][1]["repeat"]
        meshes[i] = {**meshes[i], "material": slot, "data": (v, faces)}

    with open(path, "rb") as file:
        for entry in painted:
            i, key = numbers[entry["mesh"]], entry["material"]
            info = meshes[i]
            rows = np.zeros(info["indices"] // 3, bool)
            for a, n in entry["faces"]:
                rows[a:a + n] = True
            if i in excluded:
                rows &= ~excluded[i]
            if not rows.any():
                continue
            pair = (info["material"], key)
            road = tracksurfaces.ROAD_TOP.match(info["name"])
            road = road or tracksurfaces.is_strip(scan, info)
            if road:
                slot = road_slot(key)
            elif pair not in slots:
                slots[pair] = len(materials)
                if key not in assets:
                    assets[key] = trackwalls.asset_files(ac, name, key)
                materials.append(_material(file, materials[pair[0]], sources, key, assets[key], textures, images))
            if not road:
                slot = slots[pair]
            suffix = "finish" if road else "verge"
            piece_name = f'{info["name"]}_{suffix}_{key}'
            preserve_collision = for_save and road and not info["name"].startswith("nocol_")
            if preserve_collision:
                # The AI reads the connected deck and its edges. Only the visible finish splits by colour.
                if i not in finish_rows:
                    finish_rows[i] = rows.copy()
                else:
                    finish_rows[i] |= rows
                piece_name = "nocol_" + piece_name
            piece, used = _finish_piece(file, info, rows, piece_name, slot)
            if road:
                vertices = piece["data"][0]
                vertices["uv"] = vertices["pos"][:, [0, 2]] / assets[key][1]["repeat"]
            if tracksurfaces.is_strip(scan, info):
                piece["approach_strip"] = True
            if not preserve_collision:
                hidden.extend([i, a, n] for a, n in piece["verge_source"]["faces"])
            bindings[len(meshes)] = (i, used)
            meshes.append(piece)
        for i, rows in finish_rows.items():
            info = meshes[i]
            meshes[i] = {**info, "renderable": 0}
            remaining = ~rows
            if i in excluded:
                remaining &= ~excluded[i]
            if remaining.any():
                piece, used = _finish_piece(file, info, remaining, "nocol_" + info["name"] + "_unpainted", info["material"])
                bindings[len(meshes)] = (i, used)
                meshes.append(piece)
    revision = hashlib.sha256(json.dumps([scan.get("copy_key"), surfaces], sort_keys=True).encode()).hexdigest()
    return {**scan, "meshes": meshes, "materials": materials, "textures": textures, "wall_images": images,
            "wall_hidden": hidden, "verge_vertices": bindings, "finish_renderable": dict.fromkeys(finish_rows, 0), "copy_key": revision}
