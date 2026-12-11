"""Winter-only translucent snow on the exposed upper faces of saved hay bales."""
from collections import defaultdict
import json
from pathlib import Path
from tempfile import NamedTemporaryFile

import numpy as np

from app import builtinobjects, seasons, trackmodels, trackview
from track import kn5, textures

FILE = "map2lap_bale_snow.kn5"
# A dusting four millimetres above the hay keeps the two surfaces apart at normal viewing distances.
LIFT = .004


def _dust_material():
    """A matte cap fading from clear on steep sides to 45% opaque on a level top. Pure."""
    # The horizontal texture coordinate records the upward normal. Fade between 57° and 18° from level,
    # leaving the rounded shoulder partly covered and straw visible even on the flat top.
    up = np.linspace(0, 1, 64)
    t = np.clip((up - .55) / (.95 - .55), 0, 1)
    pixels = np.full((4, len(up), 4), (222, 231, 236, 255), np.uint8)
    pixels[:, :, 3] = np.rint(255 * .45 * t**2 * (3 - 2 * t))
    texture = "m2l_hay_dust.dds"
    props = [(key, value, (0., 0.), (0., 0., 0.), (0., 0., 0., 0.)) for key, value in trackmodels.light("prop").items()]
    material = kn5.Material("m2l_hay_dust", "ksPerPixel", 1, 0, 0, props, [("txDiffuse", 0, texture)])
    return material, (texture, textures.dds_colour(pixels, "BLEND"))


def _caps(model, bale_assets):
    """Read final face ranges of selected bales and keep their visible upward triangles in world coordinates."""
    ranges = defaultdict(list)
    for entry in trackview.list_of(model).values():
        for detail, at, faces in zip(entry.get("details", ()), entry["at"], entry["faces"]):
            if detail.get("model") in bale_assets and seasons.snowy_spot(at[0], at[2]):
                for index, first, count in faces:
                    ranges[index].append(slice(first, first + count))
    if not ranges:
        return []
    meshes = trackview.scan_file(str(model))[1]["meshes"]
    caps = []
    with model.open("rb") as file:
        for index, spans in sorted(ranges.items()):
            mesh = meshes[index]
            if not mesh["visible"] or not mesh["renderable"]:
                continue
            vertices, faces = kn5.mesh_arrays(file, mesh)
            faces = np.concatenate([faces[span] for span in spans])
            faces = faces[(vertices["normal"][faces, 1] > .55).any(axis=1)]
            if not len(faces):
                continue
            # The source mesh already fits KN5's 16-bit vertex limit. Keep only the cap's referenced vertices.
            used, inverse = np.unique(faces.ravel(), return_inverse=True)
            cap = vertices[used]
            cap["pos"][:, 1] += LIFT
            cap["uv"][:, 0] = (.5 + 63 * np.clip(cap["normal"][:, 1], 0, 1)) / 64
            cap["uv"][:, 1] = .5
            center = (cap["pos"].min(axis=0) + cap["pos"].max(axis=0)) / 2
            caps.append(kn5.Node(2, f"nocol_bale_snow_{index}", 1, visible=1, transparent=1, vertices=cap,
                                 indices=inverse.astype("<u2"), bs_center=tuple(center),
                                 bs_radius=float(np.linalg.norm(cap["pos"] - center, axis=1).max()),
                                 lod_out=mesh["lod_out"]))
    return caps


def export(model, bale_assets):
    """Write the portable snow caps beside the track config, removing stale caps after edits."""
    target = model.parent / "extension" / FILE
    caps = _caps(model, bale_assets) if bale_assets else []
    if not caps:
        target.unlink(missing_ok=True)
        return
    root = kn5.Node(1, "bale_snow", 1, matrix=tuple(np.eye(4).ravel()), children=caps)
    material, texture = _dust_material()
    target.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=target.parent, delete=False) as out:
        temporary = Path(out.name)
    try:
        kn5.write(temporary, [texture], [material], root)
        temporary.replace(target)
    finally:
        temporary.unlink(missing_ok=True)


def prepare(track):
    """Derive caps for earlier saves from their portable model snapshots on first winter Play."""
    target = track / "extension" / FILE
    model = track / (track.name + ".kn5")
    if target.is_file() or not model.is_file():
        return target.is_file()
    assets = set()
    for path in (track / trackmodels.BUNDLE / "assets").glob("*/asset.json"):
        try:
            if json.loads(path.read_bytes())["builtin"]["name"] in builtinobjects.HAY_BALES:
                assets.add(path.parent.name)
        except (OSError, ValueError, TypeError, KeyError):
            continue  # Imported models and incomplete Editor snapshots do not supply winter hay.
    if assets:
        export(model, assets)
    return target.is_file()
