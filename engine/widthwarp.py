"""The road widths marked along the route, put into the built track as a sideways move of everything near the route.

Each point moves away from (or towards) the route's centreline: inside the carriageway in proportion, so both edges
reach the marked width, beside it by as much as the edge, fading out over REACH_M. Terrain, asphalt, kerbs, sidewalks,
markings and rails move together, so no gap opens between them; heights and the centreline itself stay, so the route
and its gates are as before. The change along the road is spread over RAMP_M.

Nothing folds over: on each side the move ends before the place as near to another part of the route (the other leg of
a hairpin, the middle of a tight turn), and a widening is as much smaller as that room asks for.
"""
import numpy as np

STEP_M = 2.0            # m between the route's stations
RAMP_M = 20.0           # m over which one width goes into the next
REACH_M = 15.0          # m beside the carriageway within which the ground moves with its edge
EDGE_M = 0.3            # m beside the mapped width that is still carriageway (edge strip)
ON_ROUTE_M = 5.0        # m: a road or a marked stretch this near a station is the route there
LEAST_M = 0.05          # m: a smaller change is none
PARALLEL = 0.8          # cosine: a road running within 37 degrees of the route is the route's, not a crossing one
SAME_M = 0.5            # m: stretches this much alike in distance lie over the same place
CELL_M = 32.0           # m, the buckets the stations are looked up in
ROOM = 0.9              # of the way to another part of the route that a move may use
STRETCH = 0.7           # the most a widening is of the ground that gives way to it (1 would press it to nothing)
LEAST_REACH_M = 0.5
FACT_STEP_M = 4.0       # m between the points of a road line that says its width along it
WIDTH_STEP_M = 0.5      # m: widths nearer than this are one
SMOOTH = 5              # stations the line is smoothed over to see its turns: a map line's corners are no turns


def _resample(line, step):
    arc = np.r_[0.0, np.linalg.norm(np.diff(line, axis=0), axis=1).cumsum()]
    at = np.linspace(0.0, arc[-1], max(2, int(np.ceil(arc[-1] / step)) + 1))
    return np.column_stack([np.interp(at, arc, line[:, k]) for k in (0, 1)])


def _nearest(points, lines, headings=None):
    """For each point the distance to each of lines (len(lines), n): inf where farther than ON_ROUTE_M, or, with
    headings (n, 2), where the line runs another way there; and the nearest point of each. Pure."""
    far = np.full((len(lines), len(points)), np.inf)
    feet = np.zeros((len(lines), len(points), 2))
    for n, line in enumerate(lines):
        a, d = line[:-1], np.diff(line, axis=0)
        length = np.maximum((d * d).sum(1), 1e-12)
        near = ((points >= line.min(0) - ON_ROUTE_M) & (points <= line.max(0) + ON_ROUTE_M)).all(1)
        for i in np.flatnonzero(near):
            t = np.clip(((points[i] - a) * d).sum(1) / length, 0.0, 1.0)
            at = a + t[:, None] * d
            dist = np.linalg.norm(at - points[i], axis=1)
            if headings is not None:
                dist[np.abs(d @ headings[i]) / np.sqrt(length) < PARALLEL] = np.inf
            k = int(np.argmin(dist))
            if dist[k] <= ON_ROUTE_M:
                far[n, i], feet[n, i] = dist[k], at[k]
    return far, feet


def _room(s):
    """For each station and side (n, 2: left of the way, right) the radius of the largest circle touching the line there
    on that side that holds none of it: the way to where another part of the line is as near. Capped. Pure."""
    far = 2.0 * (REACH_M + 25.0)                                # (no circle wider than this limits anything)
    d = np.gradient(s, axis=0)
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    normal = np.column_stack((-d[:, 1], d[:, 0]))
    out = np.full((len(s), 2), far / 2)
    cells = np.floor(s / far).astype(int)
    for key in np.unique(cells, axis=0):
        mine = np.flatnonzero((cells == key).all(1))
        near = s[(np.abs(cells - key) <= 1).all(1)]
        v = near[None] - s[mine, None]
        square = (v * v).sum(2)
        along = (v * normal[mine, None]).sum(2)
        for side, a in enumerate((along, -along)):
            r = np.where(a > 0.05, square / np.maximum(2 * a, 1e-9), np.inf)
            out[mine, side] = np.minimum(out[mine, side], r.min(1))
    return out, normal


class Warp:
    def __init__(self, stations, delta, half, reach, normal):
        """stations (n, 2) along the route, delta (n, 2) m the left and right edge move out, half (n,) the carriageway's
        half width as built, reach (n, 2) m beside it that gives way on each side, normal (n, 2) to the left."""
        self.stations, self.delta, self.half, self.beside, self.normal = stations, delta, half, reach, normal
        self.reach = float(half.max() + EDGE_M + REACH_M)
        cells = {}
        moving = (np.abs(delta) > 1e-6).any(1)
        for i, key in enumerate(map(tuple, np.floor(stations / CELL_M).astype(int))):
            cells.setdefault(key, []).append(i)
        self.cells = {k: np.asarray(v) for k, v in cells.items()}
        lo, hi = stations[moving].min(0) - self.reach, stations[moving].max(0) + self.reach
        self.box = (lo, hi)

    def apply(self, P):
        """P (n, 2 or 3), ENU metres: a copy with x and y moved."""
        out = np.array(P, np.float64)
        lo, hi = self.box
        todo = np.flatnonzero(((out[:, :2] >= lo) & (out[:, :2] <= hi)).all(1))
        if not len(todo):
            return out
        ring = int(np.ceil(self.reach / CELL_M))
        keys = np.floor(out[todo, :2] / CELL_M).astype(int)
        for key in np.unique(keys, axis=0):
            near = [self.cells[c] for dx in range(-ring, ring + 1) for dy in range(-ring, ring + 1)
                    if (c := (key[0] + dx, key[1] + dy)) in self.cells]
            if not near:
                continue
            near = np.sort(np.concatenate(near))
            rows = todo[(keys == key).all(1)]
            out[rows, :2] = self._move(out[rows, :2], near)
        return out

    def widths(self, line, width):
        """(line (m, 2) with a point every FACT_STEP_M, its width (m,) after the move) of a road of width along line;
        None where the move leaves it as it was."""
        dense = [line[0, :2]]
        for a, b in zip(line[:-1, :2], line[1:, :2]):
            count = max(1, int(np.ceil(np.linalg.norm(b - a) / FACT_STEP_M)))
            dense += [a + (b - a) * (i / count) for i in range(1, count + 1)]
        dense = np.array(dense)
        ahead = np.gradient(dense, axis=0)
        ahead /= np.maximum(np.linalg.norm(ahead, axis=1, keepdims=True), 1e-9)
        side = np.column_stack((-ahead[:, 1], ahead[:, 0])) * (width / 2)
        got = np.linalg.norm(self.apply(dense + side) - self.apply(dense - side), axis=1)
        return (dense, got) if (np.abs(got - width) > WIDTH_STEP_M / 2).any() else None

    def _move(self, p, near):
        s = self.stations
        # the nearest point of the route: on the segment before or after the nearest station
        k = near[np.argmin(((p[:, None] - s[near]) ** 2).sum(2), axis=1)]
        foot, dist = s[k].copy(), np.linalg.norm(p - s[k], axis=1)
        side = (((p - foot) * self.normal[k]).sum(1) < 0).astype(int)
        delta, half, reach = self.delta[k, side], self.half[k].copy(), self.beside[k, side]
        # On a turn's inner side the nearest point jumps at each corner of the line, which would fold the ground there.
        # So the foot is where p stands square to the direction, turning evenly from station to station.
        ahead = np.column_stack((self.normal[:, 1], -self.normal[:, 0]))
        best = np.full(len(p), np.inf)
        for n in (-2, -1, 0, 1):
            i = np.clip(k + n, 0, len(s) - 2)
            j = i + 1
            f0, f1 = ((p - s[i]) * ahead[i]).sum(1), ((p - s[j]) * ahead[j]).sum(1)
            square = (f0 >= 0) & (f1 <= 0) & (f0 - f1 > 1e-9)
            t = np.where(square, f0 / np.where(square, f0 - f1, 1.0), 0.0)
            at = s[i] + t[:, None] * (s[j] - s[i])
            far = np.where(square, np.linalg.norm(p - at, axis=1), np.inf)
            better = far < best - 1e-9
            best[better] = far[better]
            foot[better], dist[better] = at[better], far[better]
            delta[better] = (self.delta[i, side] + t * (self.delta[j, side] - self.delta[i, side]))[better]
            half[better] = (self.half[i] + t * (self.half[j] - self.half[i]))[better]
            reach[better] = (self.beside[i, side] + t * (self.beside[j, side] - self.beside[i, side]))[better]
        inside = delta * np.minimum(dist / half, 1.0)
        outside = np.clip(1.0 - (dist - half - EDGE_M) / reach, 0.0, 1.0)
        move = np.where(dist <= half, inside, delta * outside)
        return p + (p - foot) * (move / np.maximum(dist, 1e-9))[:, None]


def build(route, stretches, roads):
    """The Warp that gives the route (k, >= 2) the widths of stretches ((line (m, 2), metres), ...) where the roads
    ((centreline (j, >= 2), width), ...) are built otherwise; None where nothing changes."""
    route = np.asarray(route, np.float64)[:, :2]
    if len(route) < 2 or not stretches or not roads:
        return None
    s = _resample(route, STEP_M)
    closed = np.linalg.norm(s[0] - s[-1]) < STEP_M
    heading = np.gradient(s, axis=0)
    heading /= np.maximum(np.linalg.norm(heading, axis=1, keepdims=True), 1e-9)
    lines = [np.asarray(line, np.float64)[:, :2] for line, _ in roads if len(line) > 1]
    widths = np.asarray([w for line, w in roads if len(line) > 1], np.float64)
    if not lines:
        return None
    off, feet = _nearest(s, lines, heading)
    road = np.argmin(off, axis=0)
    known = np.isfinite(off.min(0))
    if not known.any():
        return None
    index = np.arange(len(s))
    base = np.interp(index, index[known], widths[road[known]])
    # of the marked stretches lying over a station the first one listed has it
    marked, _ = _nearest(s, [np.asarray(line, np.float64)[:, :2] for line, _ in stretches])
    over = np.isfinite(marked.min(0))
    first = np.argmax(marked <= marked.min(0) + SAME_M, axis=0)
    target = np.where(over, np.asarray([m for _, m in stretches])[first], base)
    delta = (target - base) / 2
    delta[np.abs(delta) < LEAST_M] = 0.0
    if not delta.any():
        return None
    window = int(RAMP_M / STEP_M) | 1
    pad = window // 2
    kernel = np.ones(window) / window

    def spread(values):     # (a lap's ends are one place)
        padded = np.pad(values[:-1], (pad, pad + 1), mode="wrap") if closed else np.pad(values, pad, mode="edge")
        return np.convolve(padded, kernel, mode="valid")
    # the road widens about its own middle, which the route's line may run beside
    shift = np.where(known[:, None], feet[road, index] - s, 0.0)
    for k in (0, 1):
        shift[:, k] = spread(np.interp(index, index[known], shift[known, k]))
    line, half, delta = s + shift, spread(base / 2), spread(delta)

    def lowest(values):     # (the least within a ramp, then spread: never more than the station itself allows)
        padded = np.pad(values[:-1], (pad, pad + 1), mode="wrap") if closed else np.pad(values, pad, mode="edge")
        return spread(np.min([padded[i:i + len(values)] for i in range(window)], axis=0))
    smooth = np.column_stack([np.convolve(np.pad(line[:, k], SMOOTH // 2, mode="reflect", reflect_type="odd"),
                                          np.ones(SMOOTH) / SMOOTH, mode="valid") for k in (0, 1)])
    room, normal = _room(smooth)
    reach, deltas = np.empty((len(s), 2)), np.empty((len(s), 2))
    for side in (0, 1):
        free = room[:, side] * ROOM - half - EDGE_M
        # ground two legs share has nowhere to go: the width stays there
        most = np.where(free > -EDGE_M, np.maximum(free, 0.0) * STRETCH, 0.0)
        deltas[:, side] = np.sign(delta) * np.minimum(np.abs(delta), np.where(delta > 0, lowest(most), np.inf))
        deltas[:, side] = np.where(lowest(np.where(free > -EDGE_M, 1.0, 0.0)) < 0.5, 0.0, deltas[:, side])
        reach[:, side] = np.maximum(lowest(np.clip(free, 0.0, REACH_M)), LEAST_REACH_M)
    return Warp(line, deltas, half, reach, normal)
