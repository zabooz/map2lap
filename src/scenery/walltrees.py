"""Keep TreeFX trunks outside the solid volumes of generated and mapped masonry."""
from functools import cache

import numpy as np

import roadmesh
from scenery import treefx
from track import aicorridor


def wall_panels(profile):
    """Four (east, north, bottom, top) corners per section of the exported wall profile. Pure."""
    front = np.asarray(profile["base"])
    top, foot = np.asarray(profile["top"]), np.asarray(profile["foot"])
    back = front - np.asarray(profile["toward"]) * np.asarray(profile["thick"])[:, None]
    rear_foot = foot if profile["parapet"] else top - roadmesh.WALL_SKIRT_M
    front = np.column_stack((front, foot, top))
    back = np.column_stack((back, rear_foot, top))
    return np.stack((front[:-1], front[1:], back[1:], back[:-1]), axis=1)


@cache
def _stem(model):
    """The base model's bark faces and their bounding radius about the foot. Pure."""
    if model in treefx.BUSHES:
        # Leaf-card bushes have no modelled stem. Only their root occupies the wall.
        return np.zeros((1, 3, 3)), 0.
    mesh = treefx.base_model(model)[1][0]
    faces = np.asarray(mesh.t)
    # The bark atlas quadrant is shared by the tree exporter and the wind mesh.
    wood = (np.asarray(mesh.uv)[faces] >= .5).all(axis=(1, 2))
    bark = np.asarray(mesh.p)[faces[wood]]
    radius = np.hypot(bark[:, :, 0], bark[:, :, 2]).max(initial=0.)
    return bark, radius


def blocked(plants, panels):
    """Indices of placements whose woody mesh intersects a wall at its own elevation. Pure."""
    if not plants or not len(panels):
        return set()
    points = np.asarray([p["pos"] for p in plants])
    blocked_ids = set()
    for model in {p["model"] for p in plants}:
        if model not in treefx.MODELS:
            continue
        bark, radius = _stem(model)
        if not len(bark):
            continue
        ids = np.asarray([i for i, p in enumerate(plants) if p["model"] == model])
        scales = np.asarray([plants[i]["size"] for i in ids])
        widths = scales * [plants[i]["width"] for i in ids]
        tips = points[ids, 1] + scales * bark[:, :, 1].max()
        xy = points[ids][:, [0, 2]] * [1, -1]
        reach = (radius * widths)[:, None]
        lower, upper = xy - reach, xy + reach
        # Reject whole wall sections outside this tile's trees before transforming any trunk.
        lo, hi = panels[:, :, :2].min(1), panels[:, :, :2].max(1)
        nearby = ((hi >= lower.min(0)) & (lo <= upper.max(0))).all(1)
        for panel, pmin, pmax in zip(panels[nearby], lo[nearby], hi[nearby]):
            near = ((upper >= pmin) & (lower <= pmax)).all(1)
            near &= (tips >= panel[:, 2].min()) & (points[ids, 1] <= panel[:, 3].max())
            for j in np.flatnonzero(near):
                i = ids[j]
                if i in blocked_ids:
                    continue
                angle = np.deg2rad(plants[i]["angle"])
                c, s = np.cos(angle) * widths[j], np.sin(angle) * widths[j]
                world = bark @ np.array([[c, 0, -s], [0, scales[j], 0], [s, 0, c]]) + points[i]
                if _intersects(world, panel):
                    blocked_ids.add(i)
    return blocked_ids


def _intersects(bark, panel):
    """Whether any bark face enters the sloping masonry between the bottom and cap. Pure."""
    for corners in ([0, 1, 2], [0, 2, 3]):
        section = panel[corners]
        floor = section[:, [0, 2, 1]] * [1, 1, -1]
        depth = section[:, 3] - section[:, 2]
        hits, _ = aicorridor.prism_contacts(floor, bark, 0., depth, sloping_top=True)
        if len(hits):
            return True
    return False
