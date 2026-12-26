"""Where a route probably has guard rails, proposed as rail marks (usermarks) for the user to keep, change or delete.

Two sources: rails in the map data (Overture's barriers), and ground that falls away beside the road, where roads are
given one. The second is a guess from the terrain: a fall behind a wall or a fence reads the same.
"""
import logging
import math
import os

import numpy as np

import usermarks

log = logging.getLogger("earthd.raildetect")

STEP_M = 4.0                        # m between stations
EDGE_M = 4.0                        # m beside the line: the road's edge ...
BEYOND_M = (5.5, 7.0, 9.0, 12.0)    # ... and where the ground past it is looked at
FALL_M = 2.0                        # m down from the edge: a car leaving the road would fall
NEAR_M = 8.0                        # m: a mapped rail this near is the route's
GAP_M = 16.0                        # m: breaks shorter than this are bridged ...
LEAST_M = 20.0                      # ... and stretches shorter than this are none
MAX_ROUTE_M = 30_000.0
M_PER_DEG = 111_320.0


def _stretches(here):
    """(first, last) stations of the runs of here (n,) bool: short breaks bridged, short runs dropped. Pure."""
    runs = []
    for i in np.flatnonzero(here):
        if runs and (i - runs[-1][1]) * STEP_M <= GAP_M:
            runs[-1][1] = i
        else:
            runs.append([i, i])
    return [(a, b) for a, b in runs if (b - a) * STEP_M >= LEAST_M]


def _near(points, line):
    """Each point's distance to the line (k, 2). Pure."""
    a, d = line[:-1], np.diff(line, axis=0)
    t = np.clip(((points[:, None] - a) * d).sum(2) / np.maximum((d * d).sum(1), 1e-12), 0.0, 1.0)
    return np.linalg.norm(a + t[..., None] * d - points[:, None], axis=2).min(1)


def find(route, height, mapped=()):
    """[{"kind": "rail", "start", "end", "side", "found": "map" | "drop"}, ...] along route [[lat, lon], ...].
    height(lat, lon) -> m is the terrain; mapped: the map data's guard rails, each [[lat, lon], ...]."""
    ll = np.asarray(route, np.float64)
    scale = np.array([M_PER_DEG, M_PER_DEG * math.cos(math.radians(ll[0, 0]))])     # (north, east)
    xy = (ll - ll[0]) * scale
    arc = np.r_[0.0, np.linalg.norm(np.diff(xy, axis=0), axis=1).cumsum()]
    if arc[-1] > MAX_ROUTE_M:
        raise ValueError(f"Guard rails are looked for on routes up to {MAX_ROUTE_M / 1000:.0f} km")
    stations = np.arange(0.0, arc[-1] + STEP_M / 2, STEP_M)
    at = np.column_stack([np.interp(stations, arc, xy[:, k]) for k in (0, 1)])
    ahead = np.gradient(at, axis=0)
    ahead /= np.maximum(np.linalg.norm(ahead, axis=1, keepdims=True), 1e-9)
    right = np.column_stack((-ahead[:, 1], ahead[:, 0]))                            # (in north, east)
    lines = [(np.asarray(line, np.float64) - ll[0]) * scale for line in mapped if len(line) > 1]
    marks = []
    for side, sign in (("left", -1.0), ("right", 1.0)):
        points = at[:, None] + sign * right[:, None] * np.r_[EDGE_M, BEYOND_M][None, :, None]
        geo = ll[0] + points / scale
        h = np.asarray(height(geo[..., 0], geo[..., 1]), np.float64)
        falls = h[:, 0] - h[:, 1:].min(1) > FALL_M
        on_map = np.zeros(len(at), bool)
        for line in lines:
            beside = at + sign * right * EDGE_M
            on_map |= (_near(beside, line) <= NEAR_M) & (_near(beside, line) <= _near(at - sign * right * EDGE_M, line))
        for found, here in (("map", on_map), ("drop", falls & ~on_map)):
            for a, b in _stretches(here):
                ends = [ll[0] + at[i] / scale for i in (a, b)]
                marks.append({"kind": "rail", "start": [round(float(v), 6) for v in ends[0]],
                              "end": [round(float(v), 6) for v in ends[1]], "side": side, "found": found})
    marks.sort(key=lambda m: float(np.linalg.norm((np.asarray(m["start"]) - ll[0]) * scale)))
    return marks[:usermarks.MAX_MARKS]


def for_route(route, cache):
    """find() for an API request, on the terrain and map data of the build; ValueError for what is no request."""
    try:
        points = [[float(a), float(b)] for a, b in route]
    except (TypeError, ValueError):
        raise ValueError("A route is needed") from None
    if not 2 <= len(points) <= 20_000 or not all(abs(a) <= 85 and abs(b) <= 180 for a, b in points):
        raise ValueError("A route is needed")
    import dem as demmod
    import netfetch
    net = netfetch.Fetcher(offline=False)
    terrain = demmod.Dem(os.path.join(cache, "dem"), fetcher=net)
    try:
        return {"rails": find(points, lambda lat, lon: terrain.sample(lat, lon, 15), _mapped(points, cache, net))}
    except OSError as error:
        raise ValueError(f"The terrain could not be downloaded: {error}") from None


def _mapped(points, cache, net):
    """The map data's guard rails near the route, [[lat, lon], ...] each; none where the data can't be had."""
    import geodesy
    import guardrails
    import mapcells
    import mapdata
    lines = []
    try:
        data = mapdata.MapData(cache, fetcher=net)
        lat, lon = np.asarray(points, np.float64).T
        for key in mapcells.cells_near_points(lat, lon, 0.0002, 0.0002):
            cell = data.cell(key, layers=("infrastructure",), kind="demand")
            features = cell.layers.get("infrastructure")
            for i in range(len(features) if features is not None else 0):
                if guardrails._barrier_kind(features, i) != "guard_rail":
                    continue
                xy = features.xy_in(cell.frame)
                for part in features.parts(i, xy):
                    if part and len(part[0]) > 1:
                        e, n = np.asarray(part[0], np.float64)[:, :2].T
                        la, lo, _ = cell.frame.enu_to_geodetic(e, n, np.zeros(len(e)))
                        lines.append(np.column_stack((la, lo)).tolist())
    except Exception:                   # (the terrain alone then)
        log.warning("mapped guard rails could not be read", exc_info=True)
    return lines
