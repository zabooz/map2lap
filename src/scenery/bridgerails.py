"""Portable bridge railing models swept along the selected deck edge."""
import functools
from pathlib import Path

import numpy as np
from PIL import Image

from app import paths

paths.include_engine()
import roadmesh  # noqa: E402
from scenery import facades, propsmesh

TITLES = {"bridge_concrete": "Concrete parapet", "bridge_steel": "Steel guardrail", "bridge_steel_red": "Red steel guardrail", "bridge_wood": "Wooden railing"}
# AC outer foot, horizontal inward normal and concrete profile height at each station.
SAMPLE = [[-1.5, 0, 0, 0, -1, roadmesh.PARAPET_H], [1.5, 0, 0, 0, -1, roadmesh.PARAPET_H]]


def build(style, stations):
    """Build an ENU railing along AC stations, using the generator's concrete profile or a steel or wood rail. Pure."""
    rows = np.asarray(stations, dtype=float)
    edge = rows[:, [0, 2]] * [1, -1]
    normal = rows[:, [3, 4]] * [1, -1]
    base = rows[:, 1]
    b = propsmesh.Builder()
    if style == "bridge_concrete":
        p, t, uv = roadmesh.barrier_solid(edge, normal, base, rows[:, 5])
        return p, uv, t

    # Place the posts on the original parapet footprint, sharing each joint along a curve.
    centre = edge + normal * (roadmesh.JERSEY_HALF_W / 2)
    distance = np.r_[0., np.cumsum(np.linalg.norm(np.diff(centre, axis=0), axis=1))]
    wood = style == "bridge_wood"
    cell = {"bridge_wood": propsmesh.WOOD, "bridge_steel": propsmesh.METAL, "bridge_steel_red": propsmesh.RED}[style]
    width, height = (.14, 1.05) if wood else (.10, .76)
    # Typical two-metre post bays, with a post at both ends of a short span.
    for s in np.linspace(0, distance[-1], int(np.ceil(distance[-1] / 2)) + 1):
        i = min(np.searchsorted(distance[1:], s), len(distance) - 2)
        yaw = np.arctan2(*(centre[i + 1] - centre[i])[::-1])
        x, y = [np.interp(s, distance, a) for a in centre.T]
        b.box(x, y, np.interp(s, distance, base), width, width, height, yaw, cell)

    def band(profile):
        rings = [np.column_stack((centre + normal * offset, base + z)) for offset, z in profile]
        for a, c in zip(rings, rings[1:]):
            for i in range(len(rows) - 1):
                b.quad(a[i], a[i + 1], c[i + 1], c[i], cell)
        if wood:
            for i in (0, -1):
                b.quad(*(r[i] for r in rings[:4]), cell)
    if wood:
        for bottom in (.38, .89):
            band([(.05, bottom), (.14, bottom), (.14, bottom + .13), (.05, bottom + .13), (.05, bottom)])
    else:
        # Two corrugations in the pressed steel W-beam, on the traffic-facing side.
        band([(.06, .46), (.13, .52), (.07, .60), (.13, .68), (.06, .76)])
    return b.mesh()


def material(style):
    return {"name": style, "doubleSided": True}

@functools.lru_cache(maxsize=len(facades.CONCRETE_TONES))
def concrete_texture(tone=0):
    """The same tinted concrete artwork and four-metre repeat as the generated deck."""
    path = Path(__file__).resolve().parents[2] / "assets/textures/Concrete034"
    with Image.open(next(path.glob("*_Color.jpg"))) as base:
        return facades.tinted(base, facades.CONCRETE_TONES[tone], contrast=3., px=512)
