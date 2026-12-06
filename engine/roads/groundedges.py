"""Constrain terrain triangles where a hillside between road levels cuts into the pavement."""
import math

import numpy as np

from .rows import road_strip_faces
from .specs import DUAL_ANGLE_DEG
from .style import EDGE_LINE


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


def _return_edges(plan, run, cell, xy, mid, stations, anchors, roads):
    """Usable half-width toward each facing leg of this same road, along the sampled normals. Pure."""
    from grading.settings import BESIDE_LEVEL_FROM_M

    centre = xy[:, mid]
    normal = _unit(xy[:, -1] - centre)
    forward = np.column_stack((normal[:, 1], -normal[:, 0]))
    indices = np.r_[run, run[-1]+1]
    own_z = np.interp(stations, stations[anchors], plan.z[indices])
    nearest = np.full((len(centre), 2), np.inf)
    limits = np.zeros_like(nearest)
    bank_middle = np.zeros_like(nearest)
    cosine = math.cos(math.radians(DUAL_ANGLE_DEG))
    # Intersect the actual opposite segments. Their nearest sampled vertex can miss
    # a stripe by several metres on a bend. Two pieces may share one road ID.
    for peer in roads:
        if plan.rid < 0 or peer.rid != plan.rid:
            continue
        a, b = peer.xy[:-1, :2], peer.xy[1:, :2]
        # One lattice diagonal at either edge can still span the separating bank.
        reach = plan.road_half + peer.road_half + 2.*np.sqrt(2.)*cell
        local = np.flatnonzero(((np.maximum(a, b) >= centre.min(axis=0)-reach) &
                               (np.minimum(a, b) <= centre.max(axis=0)+reach)).all(axis=1))
        if not len(local):
            continue
        for start in range(0, len(local), 64):
            k = local[start:start+64]
            segments = b[k] - a[k]
            along = forward @ segments.T
            opposite = along < -cosine*np.linalg.norm(segments, axis=1)
            dot = ((centre[:, None] - a[k]) * forward[:, None]).sum(axis=2)
            fraction = np.divide(dot, along, out=np.zeros_like(dot), where=along != 0.)
            cross = a[k] + fraction[:, :, None]*segments
            across = ((cross-centre[:, None])*normal[:, None]).sum(axis=2)
            dz = peer.z[k] + fraction*(peer.z[k+1]-peer.z[k]) - own_z[:, None]
            valid = (opposite & (fraction >= 0.) & (fraction <= 1.) &
                     (abs(dz) >= BESIDE_LEVEL_FROM_M) & (abs(across) <= reach) &
                     (abs(across) > max(plan.road_half, peer.road_half)))
            for side, sign in enumerate((-1, 1)):
                gap = np.min(np.where(valid & (sign*across > 0.), sign*across, np.inf), axis=1)
                nearer = gap < nearest[:, side]
                nearest[nearer, side] = gap[nearer]
                # Share overlapping shoulders between the two axes. Keep half the
                # space outside the paint for the separating face, half for the
                # pavement at its lips; the face never needs more than a stripe width.
                widths = plan.road_half + peer.road_half
                spare = gap[nearer] - widths + 2*EDGE_LINE["inset"] - EDGE_LINE["w"]
                seam = np.minimum(spare/2., EDGE_LINE["w"])
                # Each side sacrifices the same shoulder beyond its stripe.
                # A wider road does not have a wider verge outside the paint.
                shoulder_loss = np.maximum(0., widths+seam-gap[nearer])/2.
                # Superposed edge stripes cannot both be supported by one terrain
                # surface. Keep their graded transition until the mapped widths fit.
                limits[nearer, side] = np.where(spare > 0., plan.road_half-shoulder_loss, 0.)
                bank_middle[nearer, side] = (gap[nearer]+plan.road_half-peer.road_half)/2.
    return limits, bank_middle


def _apex_ends(sections, segments, centres, anchors, stations, sign, half, cell, terrain):
    """Meet the lattice where the inside shelf ends at the apex of a tight return. Pure given terrain."""
    diagonal = np.sqrt(2.)*cell
    # Signed curvature at a plan knot is the reciprocal of the circle through
    # its two neighbours. Only an inside edge turning within one cell diagonal
    # of the apex can be reached by the same source triangle across that apex.
    legs = np.diff(centres[anchors], axis=0)
    a, b = legs[:-1], legs[1:]
    turn = sign*(a[:, 0]*b[:, 1]-a[:, 1]*b[:, 0])
    product = np.linalg.norm(a, axis=1)*np.linalg.norm(b, axis=1)*np.linalg.norm(a+b, axis=1)
    bends = stations[anchors[1:-1][(turn > 0.) & (2.*turn*(half+diagonal) >= product)]]
    if not len(bends):
        return sections
    weight = np.ones(len(sections))
    for run in np.split(segments, np.flatnonzero(np.diff(segments) != 1)+1):
        a, b = run[0], run[-1]+1
        span = stations[a:b+1]
        for end in (a, b):
            if np.min(abs(bends-stations[end])) <= half+diagonal:
                weight[a:b+1] = np.minimum(weight[a:b+1], abs(span-stations[end])/diagonal)
    ends = weight < 1.
    if ends.any():
        grid, _ = _grid_heights(sections[ends, :, :2], cell, terrain)
        sections = sections.copy()
        sections[ends, :, 2] = grid + weight[ends, None]*(sections[ends, :, 2]-grid)
    return sections


def _return_strip(xy, exact, grid, bank, col, width, middle, mid, half, stations, anchors, cell, terrain, bank_faces):
    """Banked strip up to the inside edge where a switchback's terrain occupies its stripe. Pure."""
    from grading.settings import ROAD_LIFT
    import roadmesh

    if not width.any():
        return None
    residual = exact - bank
    rows = np.arange(len(xy))
    # The grader blends between nearby axes. On a tight return its hillside can
    # already occupy the painted stripe in the plan itself (Serra do Rio do Rastro).
    # Anchor the missing sliver to the bank of this leg, up to its share of the gap.
    offsets = np.arange(mid+1)*half/mid
    stripe = max(0., half - EDGE_LINE["inset"])
    stripe_column = int(np.argmin(abs(offsets-stripe)))
    paved = np.logical_and.accumulate(abs(residual[:, col]-residual[:, mid, None]) <= ROAD_LIFT, axis=1)
    inner = np.maximum(0, paved.sum(axis=1)-2)
    outer = col[stripe_column:]
    level = residual[:, mid, None]
    step = np.maximum(abs(residual[:, outer] - level),
                      abs(grid[:, outer] - bank[:, outer] - level))
    damaged_edge = (step > roadmesh.FOLLOW_MAX_UP).any(axis=1)
    affected = damaged_edge.copy()
    for d in (1, 2):
        affected[d:] |= damaged_edge[:-d]
        affected[:-d] |= damaged_edge[d:]
    exposed = (width > offsets[inner]) & affected
    segments = np.flatnonzero(exposed[:-1] & exposed[1:])
    if len(segments):
        n = (xy[:, col[-1]]-xy[:, mid])/half
        start = offsets[inner]
        z = exact[rows, col[inner]]
        slope = bank[:, col[-1]] / half
        cross = [np.column_stack((xy[:, mid]+n*w[:, None], z+slope*(w-start)))
                 for w in (start, (start+width)/2., width)]
        # Carry each corrected lip into the bank. Corners of the original terrain
        # cell otherwise alternate between the new pavement and its old sloping
        # edge along the ribbon (Irohazaka). Both legs meet the existing grading
        # halfway across the space between their paved edges.
        centre_xy = xy[:, mid]+n*middle[:, None]
        centre = np.column_stack((centre_xy, terrain(centre_xy)))
        lip = cross[-1]
        sections = np.stack([*cross, (lip+centre)/2., centre], axis=1)
        sections = _apex_ends(sections, segments, xy[:, mid], anchors, stations,
                              np.sign(col[-1]-mid), half, cell, terrain)
        pavement = _strip_faces(sections[:, :3], segments, stations, anchors, ROAD_LIFT/4.)
        bank_strip = _strip_faces(sections[:, 2:], segments, stations, anchors, ROAD_LIFT/4.)
        bank_faces.append(bank_strip)
        return pavement
    return None


def _pavement_faces(plan, run, cell, terrain, roads, bank_faces):
    """Cross sections on the continuous pavement affected by a source cell spanning two levels. Pure given terrain."""
    from grading.settings import BESIDE_LEVEL_FROM_M, ROAD_LIFT
    import roadmesh

    xy, mid, bank, stations, anchors = _sections(plan, run, cell)
    grid, span = _grid_heights(xy, cell, terrain)
    if not (span >= BESIDE_LEVEL_FROM_M).any():
        return []
    exact = terrain(xy.reshape(-1, 2)).reshape(grid.shape)
    bank = np.broadcast_to(bank, grid.shape)
    residual = exact - bank
    rows = np.arange(len(xy))
    strips = []
    limits, bank_middle = _return_edges(plan, run, cell, xy, mid, stations, anchors, roads)
    for side, sign in enumerate((-1, 1)):
        col = mid + sign*np.arange(mid+1)
        # A break larger than the pavement's vertical allowance in one lateral
        # sample belongs to the slope or the other road across it. Bank is already removed.
        continuous = np.c_[np.ones(len(rows), bool), abs(np.diff(residual[:, col], axis=1)) <= ROAD_LIFT]
        continuous = np.logical_and.accumulate(continuous, axis=1)
        strip = _return_strip(xy, exact, grid, bank, col, limits[:, side], bank_middle[:, side], mid,
                              plan.road_half, stations, anchors, cell, terrain, bank_faces)
        if strip is not None:
            strips.append(strip)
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


def road_edge_faces(plans, cell, terrain, bounds=None, *, bank_faces=None):
    """Road and bank triangles for mapped neighbouring levels in bounds. Append the banks to bank_faces if given."""
    from grading.settings import VERTEX_STEP

    roads = [p for p in plans if not p.tunnel and len(p.xy) > 1 and p.road_half > 0.]
    max_half = max((p.road_half for p in roads), default=0.)
    peers = _neighbours(roads, bounds, 3*max_half + 3*np.sqrt(2.)*cell + 2*VERTEX_STEP)
    faces, banks = [], []
    for plan in roads:
        # The paired one-way structure approaches already have a joint median surface.
        if any(f is not None and len(f) == 3 for f in plan.fork_peers):
            continue
        for run in _facing_segments(plan, peers, cell, bounds):
            faces.extend(_pavement_faces(plan, run, cell, terrain, roads, banks))
    if bank_faces is not None:
        bank_faces.extend(banks)
    # The cutter uses the first face covering a point. Preserve both road lips
    # where the projected bank of a tight bend overlaps a pavement corner.
    return np.vstack(faces+banks) if faces else np.empty((0, 3))
