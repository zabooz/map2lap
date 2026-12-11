"""Read the installed CSP parking bank and its AC transforms for the Multiplayer 3D view."""
import io
import math
import os

from PIL import Image

from app import builtinobjects, parkedmodels, trackview
from track import kn5


def index(track):
    """Model URLs and instance matrices from the installed track's generated placement list."""
    bank = track / parkedmodels.FOLDER / "models.kn5"
    script = track / "extension" / parkedmodels.SCRIPT
    if not bank.is_file() or not script.is_file():
        return {}
    revision = trackview._revision(bank.stat())
    models, assets, matrices = [], {}, {}
    for i, row in enumerate(parkedmodels.placement_rows(script.read_text(encoding="utf-8")) or []):
        variant = int(row[0])
        pose = list(map(float, row[1:13]))
        if variant < 0 or not all(map(math.isfinite, pose)):
            raise ValueError("Invalid parked car placement")
        ident, asset = f"parked_{i}", f"car_{variant}"
        models.append(dict(id=ident, asset=asset, at=pose[9:], collision="none", replaces=None))
        # CSP side, up, look and translation are the columns of the Three.js instance matrix.
        matrices[ident] = [*pose[:3], 0, *pose[3:6], 0, *pose[6:9], 0, *pose[9:], 1]
        assets[asset] = dict(url=f"/api/multiplayer/track/{track.name}/parked/{variant}?r={revision}", native_car=True)
    return dict(models=models, model_assets=assets, model_matrices=matrices)


def _paint(material, slot):
    """glTF finish for the native car material using its diffuse image at slot. Pure."""
    pbr = {"baseColorTexture": {"index": slot},
           "metallicFactor": trackview._prop(material, "m2lMetallic", 0),
           "roughnessFactor": trackview._prop(material, "m2lRoughness", 1)}
    paint = {"name": material.name, "doubleSided": bool(trackview._prop(material, "m2lDoubleSided", 0)),
             "pbrMetallicRoughness": pbr}
    if material.alpha_tested:
        paint.update(alphaMode="MASK", alphaCutoff=trackview._prop(material, "ksAlphaRef", .5))
    elif material.blend:
        paint["alphaMode"] = "BLEND"
    return paint


def model(track, variant, revision):
    """One local-space GLB for all placements of variant in the track's revision of the CSP model bank."""
    path, scan, current = trackview.scan_file(track / parkedmodels.FOLDER / "models.kn5")
    if revision != current:
        raise trackview.Unreadable("The installed parking bank changed. Reopen the 3D view.")
    parts, images, slots = [], [], {}
    textures = {name: (offset, size) for name, offset, size in scan["textures"]}
    prefix = f"nocol_m2lcar_{variant}_"
    with path.open("rb") as file:
        for mesh in scan["meshes"]:
            if not (mesh["name"].startswith(prefix) and mesh["active"] and mesh["renderable"]):
                continue
            vertices, faces = kn5.mesh_arrays(file, mesh)
            material = scan["materials"][mesh["material"]]
            name = next((tex for slot, _, tex in material.maps if slot == "txDiffuse"), None)
            if name not in slots:
                slots[name] = len(images)
                offset, size = textures[name]
                file.seek(offset)
                with Image.open(io.BytesIO(file.read(size))) as image:
                    images.append(image.convert("RGBA"))
            parts.append((vertices["pos"], vertices["uv"], faces, _paint(material, slots[name]), vertices["normal"]))
        if trackview._revision(os.fstat(file.fileno())) != current:
            raise trackview.Unreadable("The installed parking bank changed. Reopen the 3D view.")
    if not parts:
        raise KeyError(variant)
    return builtinobjects._glb(parts, images)
