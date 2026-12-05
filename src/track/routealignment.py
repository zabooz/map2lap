"""Reconcile a routed road with its built map geometry between shared survey vertices."""
import numpy as np


# OSRM returns six decimal degrees (up to 8 cm of rounding), the exported road millimetres.
# Distinct nearby lane centres must never be treated as the same survey vertex.
NODE_M = .15


def _metres(line):
    return np.r_[0., np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]


def _at(line, metres, at):
    return np.column_stack([np.interp(at, metres, v) for v in line.T])


def _matches(path, order, line):
    """Pairs of route and mapped vertex indices at the same surveyed point. Pure."""
    xs = path[order, 0]
    starts = np.searchsorted(xs, line[:, 0] - NODE_M)
    counts = np.searchsorted(xs, line[:, 0] + NODE_M, side="right") - starts
    road = np.repeat(np.arange(len(line)), counts)
    route = order[np.arange(len(road)) + np.repeat(starts - np.cumsum(counts) + counts, counts)]
    keep = np.linalg.norm(path[route] - line[road], axis=1) <= NODE_M
    return sorted(zip(route[keep], road[keep]))


def _survey_runs(path, roads):
    """Matched map features and continuations across a shared endpoint. Pure."""
    order = np.argsort(path[:, 0])
    seen = set()
    junctions = {}
    for line, width in roads:
        key = line.tobytes()
        if key in seen:
            continue
        seen.add(key)
        nodes = _matches(path, order, line)
        yield line, width, nodes, range(len(nodes)-1)
        if len(nodes) < 2:
            continue
        # A map feature can end inside the realigned section. Each adjoining
        # feature must still have two survey witnesses on its own side.
        by_vertex = sorted(nodes, key=lambda pair: pair[1])
        for incoming, outward in ((line, by_vertex[-2:]), (line[::-1], by_vertex[1::-1])):
            (h, a), (i, b) = outward
            if incoming is not line:
                a, b = len(line)-1-a, len(line)-1-b
            if h == i or a == b:
                continue
            joint = tuple(incoming[-1])
            junctions.setdefault(joint, []).append((incoming[a:], width, h, i, b-a))
    for legs in junctions.values():
        for left, width, h, i, a in legs:
            for right, other_width, k, j, b in legs:
                if h < i < j < k:
                    line = np.vstack((left, right[-2::-1]))
                    last = len(line)-1
                    nodes = [(h, 0), (i, a), (j, last-b), (k, last)]
                    # The outside intervals already belong to the individual features.
                    yield line, min(width, other_width), nodes, (1,)


def follow(path, roads):
    """Routed path on the built roads and each output vertex's original route metre. Pure."""
    path = np.asarray(path)
    metres = _metres(path)
    count = np.zeros(len(path) - 1, int)
    options = []
    for line, width, nodes, intervals in _survey_runs(path, roads):
        for n in intervals:
            (i, a), (j, b) = nodes[n:n+2]
            if i == j or a == b:
                continue
            if j == i + 1 and abs(b - a) == 1:
                count[i] += 1
                continue
            segment = line[min(a, b):max(a, b) + 1]
            if b < a:
                segment = segment[::-1]
            s = _metres(segment)
            if s[-1] == 0 or metres[j] <= metres[i]:
                continue
            stations = metres[i] + s / s[-1] * (metres[j] - metres[i])
            samples = np.union1d(metres[i:j+1], stations)
            delta = _at(segment, stations, samples) - _at(path[i:j+1], metres[i:j+1], samples)
            gap = np.linalg.norm(delta, axis=1).max()
            # Allow a realigned road beside its old footprint with up to a carriageway
            # of verge between them. Wider divergences can be different routes.
            if gap > 2 * width:
                continue
            count[i:j] += 1
            if gap <= width / 2 or n == 0 or n + 2 >= len(nodes):
                continue
            # A parallel side road can share both junctions. Require the same mapped
            # road to carry the route into and out of the changed survey section.
            (h, prev), (k, after) = nodes[n - 1], nodes[n + 2]
            direction = np.sign(b - a)
            if h < i and k > j and direction * (a - prev) > 0 and direction * (after - b) > 0:
                options.append((i, j, segment[1:-1], stations[1:-1]))
    corrected, positions, first = [], [], 0
    for i, j, inner, at in sorted(options, key=lambda v: v[0]):
        if not (count[i:j] == 1).all():
            continue
        corrected.extend((path[first:i+1], inner))
        positions.extend((metres[first:i+1], at))
        first = j
    if not corrected:
        return path, metres
    return np.vstack([*corrected, path[first:]]), np.concatenate([*positions, metres[first:]])


def stage(xy, pin_count, frame, timing, roads):
    """Correct an automatically routed stage and carry its last pin and finish onto the same road. Pure given roads."""
    path = xy * [1., -1.]
    aligned, at = follow(path, roads)
    if aligned is path:
        return None
    pin = _metres(path[:pin_count])[-1]
    end = int(np.searchsorted(at, pin))
    if at[end] != pin:
        aligned = np.insert(aligned, end, _at(aligned, at, [pin])[0], axis=0)
        at = np.insert(at, end, pin)
    result = aligned * [1., -1.]
    lat, lon, _ = frame.enu_to_geodetic(*result[:end+1].T, 0.)
    timing = dict(timing, finish_m=float(np.interp(timing["finish_m"], at, _metres(result))))
    return result, np.column_stack((lat, lon)).tolist(), timing
