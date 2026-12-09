"""Reconcile a routed road with its built map geometry between shared survey vertices.

The router follows OpenStreetMap as it is now, the build a frozen Overture release: a road redrawn since lies apart
(Le Dévoluy, D 117: up to 7.3 m on an 8 m road). A stretch beside the asphalt that stays gets a note saying why.
"""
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


def _feature_ends(runs):
    """{endpoint bytes: [(feature line, its anchors' route indices)]} of the mapped features. Pure."""
    ends = {}
    for line, _, nodes, intervals in runs:
        if isinstance(intervals, range) and nodes:
            for end in (line[0], line[-1]):
                ends.setdefault(end.tobytes(), []).append((line, [i for i, _ in nodes]))
    return ends


def _carried(ends, line, end, beyond):
    """Whether another feature that starts where line ends (at its vertex end, 0 or -1) has an anchor whose route
    index passes beyond. The shared endpoint joins the two drawn roads as surely as an anchor. Pure."""
    return any(other is not line and any(map(beyond, anchors)) for other, anchors in ends.get(line[end].tobytes(), ()))


def _note(metres, i, j, gap, why):
    return f"Route {metres[i]:.0f}-{metres[j]:.0f} m lies up to {gap:.1f} m beside the drawn road, not corrected: {why}"


def follow(path, roads, *, car_half_width):
    """(routed path on the built roads, each output vertex's original route metre, notes on stretches beside the
    asphalt that stay). car_half_width: the room the AI line needs on each side of the route (m). Pure."""
    path = np.asarray(path)
    metres = _metres(path)
    count = np.zeros(len(path) - 1, int)
    on_road = np.zeros(len(path) - 1, bool)
    options, stays = [], {}
    runs = list(_survey_runs(path, roads))
    ends = _feature_ends(runs)
    for line, width, nodes, intervals in runs:
        for n in intervals:
            (i, a), (j, b) = nodes[n:n+2]
            if i == j or a == b:
                continue
            if j == i + 1 and abs(b - a) == 1:
                count[i] += 1
                on_road[i] = True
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
                stays.setdefault((i, j), []).append((2, gap, "the drawn road lies too far to be the same road"))
                continue
            count[i:j] += 1
            # The route is on the road where the car still fits beside it: Le Dévoluy, 6382 m, lay 2.8 m beside the
            # centreline of a 6.5 m road, 0.4 m from its edge, and the AI line found no room for the car.
            if gap <= max(width / 2 - car_half_width, NODE_M):
                on_road[i:j] = True
                continue
            # A parallel side road can share both junctions. Require the same mapped
            # road to carry the route into and out of the changed survey section. Where the feature has no anchor
            # beyond the section, the feature joined at its end carries it (Dévoluy: the D 117 ends 30 m after its
            # last anchor, the road it joins has the next one).
            direction = np.sign(b - a)
            if n > 0:
                h, prev = nodes[n - 1]
                into = h < i and direction * (a - prev) > 0
            else:
                into = _carried(ends, line, 0 if direction > 0 else -1, lambda r: r < i)
            if n + 2 < len(nodes):
                k, after = nodes[n + 2]
                out = k > j and direction * (after - b) > 0
            else:
                out = _carried(ends, line, -1 if direction > 0 else 0, lambda r: r > j)
            if into and out:
                options.append((i, j, segment[1:-1], stations[1:-1], gap))
            else:
                why = "no drawn road carries the route " + ("into it" if not into else "on from it")
                stays.setdefault((i, j), []).append((1, gap, why))
    corrected, positions, first = [], [], 0
    for i, j, inner, at, gap in sorted(options, key=lambda v: v[0]):
        if not (count[i:j] == 1).all():
            stays.setdefault((i, j), []).append((0, gap, "two drawn roads join its anchors"))
            continue
        corrected.extend((path[first:i+1], inner))
        positions.extend((metres[first:i+1], at))
        first = j
        stays.pop((i, j), None)
    # Only a stretch beside every drawn road is an error: a road sharing two anchors that goes elsewhere is not.
    notes = [_note(metres, i, j, gap, why) for (i, j), reasons in sorted(stays.items()) if not on_road[i:j].all()
             for _, gap, why in [min(reasons)]]
    if not corrected:
        return path, metres, notes
    return np.vstack([*corrected, path[first:]]), np.concatenate([*positions, metres[first:]]), notes


def stage(xy, pin_count, frame, timing, roads, *, car_half_width):
    """((route, [lat, lon] up to the end pin, timing) or None when unchanged, notes) for an automatically routed stage,
    its last pin and finish carried onto the same road. Pure given roads."""
    path = xy * [1., -1.]
    aligned, at, notes = follow(path, roads, car_half_width=car_half_width)
    if aligned is path:
        return None, notes
    pin = _metres(path[:pin_count])[-1]
    end = int(np.searchsorted(at, pin))
    if at[end] != pin:
        aligned = np.insert(aligned, end, _at(aligned, at, [pin])[0], axis=0)
        at = np.insert(at, end, pin)
    result = aligned * [1., -1.]
    lat, lon, _ = frame.enu_to_geodetic(*result[:end+1].T, 0.)
    timing = dict(timing, finish_m=float(np.interp(timing["finish_m"], at, _metres(result))))
    return (result, np.column_stack((lat, lon)).tolist(), timing), notes
