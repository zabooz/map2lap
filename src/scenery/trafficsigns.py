"""Country-specific traffic sign models, shared by generated props and the Editor library."""
from functools import lru_cache
import math
from pathlib import Path

import numpy as np

PACK = Path(__file__).resolve().parents[2] / "assets/traffic-signs"
MODELS = {"giveway": {"AT": "at-giveway.glb"}}


def asset(sign, country=None):
    """Path of the sign's variant for the build country, defaulting per sign to Austria. Pure."""
    variants = MODELS[sign]
    return PACK / variants.get(country, variants["AT"])


@lru_cache(maxsize=32)
def _parts(path):
    """Read the Blender export as ENU geometry, with the shared furniture atlas UVs and post collision."""
    from app import modeldata, modelmesh
    model = modeldata.load(path.read_bytes())
    pieces = []
    for part in modelmesh.geometry(model, {"anchor": [0, 0, 0], "metres_per_unit": 1.}):
        vertices = part["vertices"]
        points = vertices["pos"][:, [0, 2, 1]].astype(float) * [1, -1, 1]
        uv = vertices["uv"] * [1, -1] + [0, 1]
        collides = model.materials[part["material"]]["extras"]["map2lapCollision"]
        pieces.append((collides, points, uv, part["faces"]))
    return pieces, model.bounds[1][1]


def place(path, solid, deco, x, y, z, yaw, height):
    """Add the GLB to the tile builders at the prop row's foot, yaw and mounting height."""
    parts, top = _parts(path)
    c, s = math.cos(yaw), math.sin(yaw)
    for collides, local, uv, faces in parts:
        target = solid if collides else deco
        points = local.copy()
        points[:, :2] = local[:, :2] @ [[c, s], [-s, c]]
        # Adjust the mounting height by extending the post from its buried foot. The sign face keeps its size.
        points[local[:, 2] > 0, 2] += height - top
        points += [x, y, z]
        target.T.extend(faces.astype(np.int64) + len(target.P))
        target.P.extend(points)
        target.UV.extend(uv)
