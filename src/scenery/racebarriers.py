"""Mapped motorsport barriers missing from the Overture infrastructure layer."""
from functools import lru_cache
import json
from pathlib import Path

import numpy as np

TYRES = {"tyres", "tires", "tire_barrier", "tyre_barrier"}
TYRE_DATA = Path(__file__).resolve().parents[2] / "assets" / "osm-tyre-barriers.jsonl"


def tyre_type(cls, tags):
    """Whether the class or OSM wall/material tags describe stacked tyres. Pure."""
    return cls in TYRES or cls == "wall" and any(str(tags.get(k, "")).lower() in TYRES for k in ("wall", "material"))


@lru_cache(maxsize=1)
def _tyre_data():
    """Shipped OSM rows and their geographic bounds for a local spatial scan."""
    try:
        with TYRE_DATA.open(encoding="utf-8") as f:
            next(f)  # source, licence and snapshot date
            rows = [(fid, tags, np.asarray(coords, np.float64)) for fid, tags, coords in map(json.loads, f)]
    except FileNotFoundError:
        rows = []
    bounds = np.asarray([np.r_[p.min(axis=0), p.max(axis=0)] for _, _, p in rows], np.float64).reshape(-1, 4)
    return rows, bounds


def tyre_lines(frame, box):
    """Tyre ways whose bounds touch the ENU tile. Geometry stays whole for consistent panel spacing."""
    x0, y0, x1, y1 = box
    lat, lon, _ = frame.enu_to_geodetic(np.array([x0, x0, x1, x1]), np.array([y0, y1, y0, y1]), 0.)
    rows, bounds = _tyre_data()
    west, east = lon.min(), lon.max()
    if east - west > 180.:
        west, east = east, west + 360.
    width = bounds[:, 2] - bounds[:, 0]
    centre = (west + east) / 2.
    mid = centre + ((bounds[:, 0] + bounds[:, 2]) / 2. - centre + 180.) % 360. - 180.
    near = ((bounds[:, 1] <= lat.max()) & (bounds[:, 3] >= lat.min()) &
            (mid - width / 2. <= east) & (mid + width / 2. >= west))
    for i in np.flatnonzero(near):
        fid, tags, p = rows[i]
        e, n, _ = frame.geodetic_to_enu(p[:, 1], p[:, 0], 0.)
        yield "tyres", f"w{fid}", tags, np.c_[e, n]
