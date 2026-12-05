"""Constrain terrain triangles where a hillside between road levels cuts into the pavement."""
import math

import numpy as np

from .rows import road_strip_faces
from .specs import DUAL_ANGLE_DEG


def _unit(values):
    """Unit vectors of the rows of values, leaving zero vectors zero. Pure."""
    return values / np.maximum(np.linalg.norm(values, axis=1)[:, None], 1e-12)


def _neighbours(plans, bounds, margin):
    """Nearby grading samples as XY, elevation, carriageway half-width and unit tangent. Pure."""
    peers = []
    for plan in plans:
        xy = plan.xy[:, :2]
        keep = np.ones(len(xy), bool)
        if bounds is not None:
            keep = ((xy >= np.asarray(bounds[:2]) - margin) & (xy <= np.asarray(bounds[2:]) + margin)).all(axis=1)
        if keep.any():
            peers.append(np.c_[xy[keep], plan.z[keep], np.full(keep.sum(), plan.road_half),
                               _unit(np.gradient(xy, axis=0)[keep]), np.full(keep.sum(), plan.rid)])
    return np.vstack(peers) if peers else np.empty((0, 7))


def _facing_segments(plan, peers, cell, bounds):
    """Runs beside a parallel road at another level, including the other leg of the same switchback. Pure."""
    from grading.settings import BESIDE_LEVEL_FROM_M, VERTEX_STEP

    xy = plan.xy[:, :2]
    direction = _unit(np.diff(xy, axis=0))
    keep = (direction != 0.).any(axis=1)
    if bounds is not None:
        margin = plan.road_half + 2. * cell + VERTEX_STEP
        lo, hi = np.asarray(bounds[:2]) - margin, np.asarray(bounds[2:]) + margin
        keep &= ((np.maximum(xy[1:], xy[:-1]) >= lo) & (np.minimum(xy[1:], xy[:-1]) <= hi)).all(axis=1)
    indices = np.flatnonzero(keep)
    facing = np.zeros(len(keep), bool)
    cosine = math.cos(math.radians(DUAL_ANGLE_DEG))
    # A lattice corner can lie one triangle diagonal outside either pavement. The
    # candidate search also allows one plan sample on each curve for its tangent.
    reach = plan.road_half + peers[:, 3] + 2. * np.sqrt(2.) * cell + VERTEX_STEP
    for start in range(0, len(indices), 32):  # bound the segment × neighbour array on dense urban tiles
        i = indices[start:start + 32]
        u = direction[i]
        mid = (xy[i] + xy[i+1]) / 2.
        delta = peers[None, :, :2] - mid[:, None, :]
        along = abs((delta * u[:, None, :]).sum(axis=2))
        across = abs(delta[:, :, 0] * u[:, 1, None] - delta[:, :, 1] * u[:, 0, None])
        dz = abs((plan.z[i] + plan.z[i+1])[:, None] / 2. - peers[:, 2])
        same_road = (peers[:, 6] == plan.rid) & (plan.rid >= 0)
        # For two independently mapped roads, a between-roads cut records the
        # separating wall or terrain step verified by the planner. A steep crossing
        # or parallel roads which grade together can otherwise resemble a switchback.
        cut = np.zeros((len(i), 2), bool) if plan.cut is None else (
            np.isfinite(plan.cut[i][:, [0, 3]]) & ~np.isfinite(plan.cut[i][:, [1, 4]]))
        left = delta[:, :, 1]*u[:, 0, None] - delta[:, :, 0]*u[:, 1, None] > 0.
        evidenced = same_road[None, :] | np.where(left, cut[:, 0, None], cut[:, 1, None])
        facing[i] = (evidenced & (abs(u @ peers[:, 4:6].T) >= cosine) & (dz >= BESIDE_LEVEL_FROM_M)
                     & (along <= VERTEX_STEP) & (across > np.minimum(plan.road_half, peers[:, 3]))
                     & (across <= reach)).any(axis=1)
    # Include the last cell at the end of a shared bank as the roads turn away.
    near = facing.copy()
    near[1:] |= facing[:-1]
    near[:-1] |= facing[1:]
    selected = np.flatnonzero(near & keep)
    return np.split(selected, np.flatnonzero(np.diff(selected) != 1) + 1) if len(selected) else []


def _grid_heights(xy, cell, terrain):
    """Original terrain triangle height and the span of its source cell at each XY. Pure given terrain."""
    grid = xy / cell
    lower = np.floor(grid).astype(np.int64)
    fx, fy = (grid - lower).transpose(2, 0, 1)
    corners = np.array([[0, 0], [1, 0], [0, 1], [1, 1]])
    samples, inv = np.unique((lower[:, :, None, :] + corners).reshape(-1, 2), axis=0, return_inverse=True)
    heights = terrain(samples * cell)[inv.reshape((*grid.shape[:2], 4))]
    a, b, c, d = heights.transpose(2, 0, 1)
    # scenery.ground.terrain_mesh lays the diagonal from south-west to north-east.
    z = np.where(fy > fx, a + fy*(c-a) + fx*(d-c), a + fx*(b-a) + fy*(d-b))
    return z, np.ptp(heights, axis=2)


def _sections(plan, run, cell):
    """XY samples, centre column and planned cross slope at sections along this run. Pure."""
    ix = np.r_[run, run[-1]+1]
    xy = plan.xy[:, :2]
    arc = np.r_[0., np.cumsum(np.linalg.norm(np.diff(xy[ix], axis=0), axis=1))]
    # Segment-relative stations keep both tiles on the same road rows at a tile edge.
    stations = np.r_[np.concatenate([np.linspace(a, b, max(1, math.ceil((b-a)/(cell/2.))), endpoint=False)
                                      for a, b in zip(arc[:-1], arc[1:])]), arc[-1]]
    centre = np.stack([np.interp(stations, arc, x) for x in xy[ix].T], axis=1)
    tangents = _unit(np.gradient(xy, axis=0))[ix]
    forward = _unit(np.stack([np.interp(stations, arc, t) for t in tangents.T], axis=1))
    normal = np.c_[-forward[:, 1], forward[:, 0]]
    # Locate the graded pavement's inner edge to a quarter metre on the 2 m terrain
    # lattice, even where wall and nominal carriageway widths overlap.
    mid = max(1, math.ceil(plan.road_half / (cell/8.)))
    offsets = np.linspace(-plan.road_half, plan.road_half, 2*mid+1)
    samples = centre[:, None, :] + normal[:, None, :] * offsets[None, :, None]
    bank = 0. if plan.bank is None else np.interp(stations, arc, plan.bank[ix])[:, None]
    return samples, mid, bank * offsets[None, :], stations, np.searchsorted(stations, arc)


def _strip_faces(rows, segments, stations, anchors, tolerance):
    """Triangles in the changed strips, retaining plan knots and curved sections. Pure."""
    strips = []
    for run in np.split(segments, np.flatnonzero(np.diff(segments) != 1)+1):
        a, b = run[0], run[-1]+1
        knots = np.r_[a, anchors[(anchors>a)&(anchors<b)], b]
        keep = [a]
        for first, last in zip(knots[:-1], knots[1:]):
            middle = np.arange(first+1, last)
            if len(middle):
                t = (stations[middle]-stations[first])/(stations[last]-stations[first])
                line = rows[first] + t[:, None, None]*(rows[last]-rows[first])
                if np.max(np.linalg.norm(line-rows[middle], axis=2)) > tolerance:
                    keep.extend(middle)
            keep.append(last)
        strip = rows[keep]
        edge = strip[:, 2] - strip[:, 0]
        middle = strip[:, 1] - strip[:, 0]
        ratio = (middle*edge).sum(axis=1)/np.maximum((edge*edge).sum(axis=1), 1e-12)
        if np.max(np.linalg.norm(middle - ratio[:, None]*edge, axis=1)) <= tolerance:
            strip = strip[:, [0, 2]]
        strips.append(road_strip_faces(strip, np.arange(len(strip)-1)))
    return np.vstack(strips)


def _pavement_faces(plan, run, cell, terrain):
    """Cross sections on the continuous pavement affected by a source cell spanning two levels. Pure given terrain."""
    from grading.settings import BESIDE_LEVEL_FROM_M, ROAD_LIFT
    import roadmesh

    xy, mid, bank, stations, anchors = _sections(plan, run, cell)
    grid, span = _grid_heights(xy, cell, terrain)
    if not (span >= BESIDE_LEVEL_FROM_M).any():
        return []
    exact = terrain(xy.reshape(-1, 2)).reshape(grid.shape)
    residual = exact - bank
    rows = np.arange(len(xy))
    strips = []
    for sign in (-1, 1):
        col = mid + sign*np.arange(mid+1)
        # A break larger than the pavement's vertical allowance in one lateral
        # sample belongs to the slope or the other road across it. Bank is already removed.
        continuous = np.c_[np.ones(len(rows), bool), abs(np.diff(residual[:, col], axis=1)) <= ROAD_LIFT]
        continuous = np.logical_and.accumulate(continuous, axis=1)
        error = abs(grid[:, col] - exact[:, col])
        damaged = continuous & (error > roadmesh.FOLLOW_MAX_UP) & (span[:, col] >= BESIDE_LEVEL_FROM_M)
        if not damaged.any():
            continue
        # The existing 2 m triangle can reach another cross-section in front or behind.
        beside = damaged.copy()
        for d in (1, 2):
            beside[d:] |= damaged[:-d]
            beside[:-d] |= damaged[d:]
        # Keep the original ground on the undisturbed inner part of the carriageway.
        # Extend past the measured error until the road and original triangle agree.
        off = np.arange(mid+1)
        low = np.where(beside, off, mid).min(axis=1)
        high = np.where(beside, off, 0).max(axis=1)
        for i in np.flatnonzero(beside.any(axis=1)):
            ok = continuous[i] & (error[i] <= ROAD_LIFT)
            inner = np.flatnonzero(ok & (off < low[i]))
            outer = np.flatnonzero(ok & (off > high[i]))
            low[i] = inner[-1] if len(inner) else 0
            high[i] = outer[0] if len(outer) else continuous[i].sum()-1
        high = np.minimum(high, continuous.sum(axis=1)-1)
        width = high-low
        segment = np.flatnonzero((width[1:]>0)&(width[:-1]>0))
        if len(segment):
            corners = [mid + sign*i for i in (low, (low+high)//2, high)]
            nodes = [np.c_[xy[rows, c], exact[rows, c]] for c in corners]
            strips.append(_strip_faces(np.stack(nodes, axis=1), segment, stations, anchors, ROAD_LIFT/4.))
    return strips


def road_edge_faces(plans, cell, terrain, bounds=None):
    """Road pavement triangles for mapped neighbouring levels inside tile bounds. Pure given terrain."""
    from grading.settings import VERTEX_STEP

    roads = [p for p in plans if not p.tunnel and len(p.xy) > 1 and p.road_half > 0.]
    max_half = max((p.road_half for p in roads), default=0.)
    peers = _neighbours(roads, bounds, 3*max_half + 3*np.sqrt(2.)*cell + 2*VERTEX_STEP)
    faces = []
    for plan in roads:
        # The paired one-way structure approaches already have a joint median surface.
        if any(f is not None and len(f) == 3 for f in plan.fork_peers):
            continue
        for run in _facing_segments(plan, peers, cell, bounds):
            faces.extend(_pavement_faces(plan, run, cell, terrain))
    return np.vstack(faces) if faces else np.empty((0, 3))
