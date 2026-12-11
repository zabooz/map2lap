"""Appearance of a stitched driving surface across ground tiles and structure spans."""
import math

import numpy as np

from app import trackground, trackview
from track import editorinfo, groundmaterial, obj_to_kn5


def _clip(vertices, faces, coordinates, bounds):
    """The mesh inside bounds in the given coordinates, preserving interpolation at shared edges. Pure."""
    if np.all(coordinates >= bounds[:2]) and np.all(coordinates <= bounds[2:]):
        return vertices, faces
    clipped = trackground.clip_region(vertices, faces, bounds, None, coordinates)
    unique, indices = np.unique(clipped, return_inverse=True)
    return unique, indices.reshape(-1, 3)


def surfaces(vertices, faces, stitch, materials, asphalt, uv_along):
    """Yield material, vertices and faces. Ground spans sample the original tile at the same world location. Pure."""
    tiles = {tuple(map(int, m.name.split("_")[1:])): i for i, m in enumerate(materials) if groundmaterial.is_ground(m.name)}
    levels = stitch.get("levels", [])
    if not tiles or not any(not kind for _, _, kind in levels):
        yield asphalt, vertices, faces
        return
    # Surface UV v records metres along the road, including across chunk boundaries.
    along = np.column_stack((-vertices["uv"][:, 1].astype(float) * uv_along, np.zeros(len(vertices))))
    for k, (start, end, kind) in enumerate(levels):
        v, tri = _clip(vertices, faces, along, [start if k else -math.inf, -math.inf,
                                                end if k + 1 < len(levels) else math.inf, math.inf])
        if not len(tri):
            continue
        if kind:
            yield asphalt, v, tri
            continue
        # AC z points south; ground tile numbers increase northward.
        coordinates = v["pos"][:, [0, 2]].astype(float) * [1, -1] / editorinfo.TILE_M
        lo = np.floor(coordinates.min(axis=0)).astype(int)
        hi = np.ceil(coordinates.max(axis=0)).astype(int)
        for tx in range(lo[0], hi[0]):
            for ty in range(lo[1], hi[1]):
                part, indices = _clip(v, tri, coordinates, [tx, ty, tx + 1, ty + 1])
                if not len(indices):
                    continue
                number = tiles.get((tx, ty))
                if number is None:
                    yield asphalt, part, indices
                    continue
                m = materials[number]
                uv = part["pos"][:, [0, 2]].astype(float) / editorinfo.TILE_M
                if not trackview._prop(m, "m2lUVGlobal", 0):
                    uv -= [tx, -ty]
                guard = trackview._prop(m, "m2lUVGuard", 0.)
                uv = (uv * (1 - 2 * guard) + [guard, -guard] if guard else uv * trackview.uv_scale(m))
                part = part.copy()
                part["uv"] = uv / trackview._mask_extent(m)
                part["tangent"] = obj_to_kn5.tangents(part["pos"].astype(float), part["uv"] * [1, -1], indices,
                                                       part["normal"].astype(float))
                yield number, part, indices
