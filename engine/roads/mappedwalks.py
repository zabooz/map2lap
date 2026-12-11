"""Raised ground-level sidewalks whose own OSM line locates them beside a carriageway."""
import numpy as np

import mapgeom

from .tags import _osm, _rule_value
from .specs import unbuilt
from .levels import ground_parts
from .walks import clip_polyline, densify


# Beyond a broad verge and parking strip, a nearby road no longer reliably tells which edge faces traffic.
MAX_VERGE_M = 12.0
# A sample every car length follows a curb around a corner without associating a long bend from its midpoint.
STEP_M = 5.0


def _road_segments(roads, box):
    """Nearby carriageway segment starts, vectors, lengths, half widths and owners. Pure."""
    starts, ends, half, owners = [], [], [], []
    for index, (_, spec, line, _) in enumerate(roads):
        a, b = line[:-1, :2], line[1:, :2]
        reach = spec.width / 2 + MAX_VERGE_M
        keep = ((np.maximum(a, b) >= np.array(box[:2]) - reach).all(axis=1) &
                (np.minimum(a, b) <= np.array(box[2:]) + reach).all(axis=1) & (a != b).any(axis=1))
        if keep.any():
            starts.extend(a[keep])
            ends.extend(b[keep])
            half.extend([spec.width / 2] * int(keep.sum()))
            owners.extend([index] * int(keep.sum()))
    start = np.asarray(starts).reshape(-1, 2)
    v = np.asarray(ends).reshape(-1, 2) - start
    return start, v, np.linalg.norm(v, axis=1), np.array(half), np.array(owners, dtype=int)


def _beside(line, segments):
    """Associate each path segment with a parallel road edge and return both sides and its projected ends. Pure."""
    starts, vectors, lengths, half, owners = segments
    for a, b in zip(line[:-1, :2], line[1:, :2]):
        direction = b - a
        delta = (a + b) / 2 - starts
        t = np.clip((delta * vectors).sum(axis=1) / lengths**2, 0, 1)
        outward = delta - vectors * t[:, None]
        dist = np.linalg.norm(outward, axis=1) - half
        # A crossing branch at a junction cannot determine which edge of the sidewalk has the curb.
        parallel = abs(vectors @ direction) > lengths * np.linalg.norm(direction) / np.sqrt(2)
        candidates = np.flatnonzero(parallel & (dist >= 0) & (dist <= MAX_VERGE_M))
        if not len(candidates):
            yield None
            continue
        j = candidates[np.argmin(dist[candidates])]
        tangent = vectors[j] / lengths[j]
        normal = np.array([-tangent[1], tangent[0]])
        side = 1 if normal @ outward[j] >= 0 else -1
        path_side = side if tangent @ direction > 0 else -side
        projected = starts[j] + np.clip((np.array([a, b]) - starts[j]) @ tangent, 0, lengths[j])[:, None] * tangent
        yield owners[j], side, path_side, projected, normal * side


def _mapped_paths(frame, cells, box):
    """Confirmed ground-level sidewalk centrelines, with their mapped or default widths, inside box. Pure."""
    seen = set()
    for feats in cells:
        if feats is None or "osm_footway" not in feats.attrs:
            continue
        supported = (feats.attrs["osm_footway"] == "sidewalk") & (feats.attrs["class"] == "footway")
        bounds = feats.boxes(frame)
        nearby = (bounds[:, :2] <= box[2:]).all(axis=1) & (bounds[:, 2:] >= box[:2]).all(axis=1)
        for i in np.flatnonzero(supported & nearby):
            fid = str(feats.ids[i])
            if fid in seen or unbuilt(feats, i):
                continue
            seen.add(fid)
            width = _rule_value(feats.rules.get("width"), i)
            if width is None or not 0.5 <= float(width) <= 20:
                width = _osm(feats, "width", i, 0.5, 20)
            width = float(width or 1.8)  # two pedestrians abreast, also the ground painter's footway default
            for ring in ground_parts(feats, i):
                east, north = mapgeom.enu_xy(feats, frame, ring)
                line = np.column_stack((east, north, np.zeros(len(east))))
                for piece in clip_polyline(line, *box):
                    yield fid, piece, width


def _add_path(walks, cuts, fid, piece, width, segments, roads, box):
    """Append the raised sections of one clipped path and the road-side spans they replace."""
    run = densify(piece, STEP_M)
    matches = list(_beside(run, segments))
    sides = np.array([match[2] if match is not None else 0 for match in matches])
    for match in matches:
        if match is None:
            continue
        owner, side, _, projected, normal = match
        road, spec, _, _ = roads[owner]
        # Cut only the span alongside the mapped sidewalk, including a separated path across a grass verge.
        centre = projected + normal * (spec.width + spec.walk) / 2
        cuts.setdefault((road, side), []).append((centre, spec.walk / 2))
    changes = np.r_[0, np.flatnonzero(np.diff(sides)) + 1, len(sides)]
    for a, b in zip(changes[:-1], changes[1:]):
        if b <= a or not sides[a]:
            continue
        pts = run[a:b + 1]
        ends = pts[[0, -1], :2]
        on_border = np.isclose(ends, box[:2], atol=1e-6, rtol=0) | np.isclose(ends, box[2:], atol=1e-6, rtol=0)
        # A separately surveyed line can overlap the carriageway. Its facing street must clip the whole
        # profile, including the curb nose, just like any other road it crosses.
        walks.append(dict(fid=fid, pts=pts, w=width, side=int(sides[a]),
                          caps=tuple((~on_border.any(axis=1)).tolist()), ramps=[]))


def mapped_walks(frame, cells, roads, box):
    """Sidewalk runs inside box and the corresponding automatic road-edge runs to suppress. Pure."""
    paths = sorted(_mapped_paths(frame, cells, box), key=lambda path: path[0])
    walks, cuts = [], {}
    if paths:
        segments = _road_segments(roads, box)
        if len(segments[0]):
            for fid, piece, width in paths:
                _add_path(walks, cuts, fid, piece, width, segments, roads, box)
    return walks, cuts
