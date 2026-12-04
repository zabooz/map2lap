"""Terraces and open canopies for mapped spectator stands."""
import math
from dataclasses import dataclass, replace

import numpy as np

from .looks import CONCRETE, ROOF_METAL, ROOF_SURFACES, ROOF_UV_M, SURFACE_MATERIALS, custom_look, parse_color
from .styles import Spec, _area2, mapped_roof_direction, oriented_box, roof_box, triangulate
from .mesh import _box, base_z
from .garages import _clip_half
from .sites import road_through, stand_over_way


ROW_DEPTH_M = .85   # A row shares its depth between a seat and the passage in front of it.
ROW_RISE_M = .38    # Typical sightline rise where the source gives no overall rise.
SEAT_TOP_M = .58    # Seat back above the tread, including the bench's raised pan.
SEAT_PAN_M = .38
SEAT_SLAB_M = .07    # The visible thickness of the pan, including when seen from the track below.
ROOF_CLEAR_M = 2.4  # Headroom above the rear tread for a spectator standing under the canopy.
CANOPY_SLAB_M = .16
MAX_ROWS = 36       # Large stadium stands keep a bounded mesh; their deepest terraces are wider.
AISLE_M = 1.15      # Break seat blocks at regular gaps wide enough for a person to walk through.
BLOCK_M = 8.0
VIEW_REACH_M = 120.0  # Spectators can be beyond gravel run-off, but a distant road is no venue.
SECTION_M = 4.0    # Support the surface along its length, with terrain probes every metre within each section.
GROUND_CLEAR_M = .16    # Small overlap allowance between the fitted tiers and the triangulated terrain grid.
EPS = 1e-7

def _positive(value):
    """Finite positive dimension from a map attribute, or zero. Pure."""
    return float(value) if value is not None and np.isfinite(value) and value > 0 else 0.


def plan_grandstand(ring, attrs, seed):
    """A stadium or circuit stand from its footprint and mapped dimensions. Pure."""
    ring = np.asarray(ring, np.float64)
    if _area2(ring) < 0:
        ring = ring[::-1].copy()
    _, axis, half_length, _ = oriented_box(ring)
    depth = _area2(ring) / (4 * half_length)
    rows = min(MAX_ROWS, max(1, round(depth / ROW_DEPTH_M)))
    roof = str(attrs.get("roof_shape") or "").lower()
    material = str(attrs.get("roof_material") or "").lower()
    rise = _positive(attrs.get("roof_height"))
    covered_tag = str(attrs.get("covered") or "").lower()
    covered = covered_tag != "no" and roof not in ("no", "none") and bool(
        roof or material or rise or covered_tag == "yes")
    roof = roof if roof in ("skillion", "gabled") else "flat"
    if covered and roof != "flat" and not rise:
        rise = depth * (.15 if roof == "skillion" else .11)
    mapped_height = _positive(attrs.get("height"))
    height = mapped_height or (rows * ROW_RISE_M + SEAT_TOP_M +
                                                 (ROOF_CLEAR_M + rise if covered else 0.))
    roof_mat = SURFACE_MATERIALS[ROOF_SURFACES[material]] if material in ROOF_SURFACES else ROOF_METAL
    paint = parse_color(attrs.get("roof_color"))
    facade = parse_color(attrs.get("facade_color"))
    return Spec(ring=ring, cls="grandstand", seed=seed, height=height, floors=0, floor_h=0., min_h=0.,
                roof=roof if covered else None, roof_height=min(rise, height / 3) if covered and roof != "flat" else 0.,
                roof_direction=mapped_roof_direction(attrs.get("roof_direction")), roof_orientation=attrs.get("roof_orientation"),
                roof_mat=custom_look(roof_mat, paint or (.75, .77, .77)),
                facade=custom_look(CONCRETE, facade or (.88, .88, .86)), plain=True, windows=False,
                shop=False, house=False, deck=False, grandstand_axis=axis, grandstand_rows=rows,
                grandstand_height_mapped=bool(mapped_height))


def face_grandstand(spec, venue_segments):
    """Point the low side toward a nearby raceway or playing area, in the ring's frame."""
    if not len(venue_segments):
        return
    a, b = np.asarray(venue_segments, np.float64).transpose(1, 0, 2)
    d = b - a
    length2 = np.maximum(np.einsum("ij,ij->i", d, d), 1e-12)
    centre, axis, half_length, half_width = oriented_box(spec.ring)
    across = np.array([-axis[1], axis[0]])
    # Compare several points along both sides so a track turning past the end does not turn the stand sideways.
    distances = []
    for sign in (-1, 1):
        samples = centre + np.linspace(-.75, .75, 5)[:, None] * half_length * axis + sign * half_width * across
        rel = samples[:, None, :] - a
        fraction = np.clip(np.einsum("sij,ij->si", rel, d) / length2, 0., 1.)
        near = np.linalg.norm(rel - fraction[..., None] * d, axis=2).min(axis=1)
        distances.append(float(np.median(near)))
    if min(distances) < VIEW_REACH_M:
        spec.grandstand_axis = axis if distances[0] <= distances[1] else -axis


@dataclass(frozen=True)
class Terrace:
    """Footprint strips in longitudinal station and depth behind the seating front."""
    basis: np.ndarray
    stations: np.ndarray
    front: np.ndarray
    datum: float
    strips: tuple
    rows: int
    run: float
    rise: float
    seats: bool
    excavate: bool = False
    grade: float = 0.
    cuts: tuple = ()

    def xy(self, points):
        x, depth = np.asarray(points).T
        return np.column_stack((x, np.interp(x, self.stations, self.front) + depth)) @ self.basis.T

    def slope(self, points):
        depth = np.asarray(points)[:, 1]
        return self.level(points) + self.rise * np.clip(depth / (self.run * self.rows), 1 / self.rows, 1)

    def level(self, points):
        return self.datum + self.grade * (np.asarray(points)[:, 0] - (self.stations[0] + self.stations[-1]) / 2.)


def _strips(ring, stations):
    """Trapezoids filling a simple polygon, with absent intervals left open. Pure."""
    x0 = ring[:, 0].round(7)
    x1 = np.roll(x0, -1)
    y0 = ring[:, 1]
    y1 = np.roll(y0, -1)
    for k, (left, right) in enumerate(zip(stations[:-1], stations[1:])):
        mid = (left + right) / 2
        idx = np.flatnonzero((np.minimum(x0, x1) < mid) & (mid < np.maximum(x0, x1)))
        slope = (y1[idx] - y0[idx]) / (x1[idx] - x0[idx])
        middle = y0[idx] + (mid - x0[idx]) * slope
        order = np.argsort(middle, kind="stable")
        for a, b in order[:len(order) // 2 * 2].reshape(-1, 2):
            lo = middle[[a, b]] + (left - mid) * slope[[a, b]]
            hi = middle[[a, b]] + (right - mid) * slope[[a, b]]
            yield k, np.array([[left, lo[0]], [right, hi[0]], [right, hi[1]], [left, lo[1]]])


def _fit_datum(layout, terrain_at, excavate, height_mapped):
    """Fit a straight grade to the front of the stand and size unmapped tiers to the bank. Pure given terrain_at."""
    points, sections = [], []
    for _, p in layout.strips:
        for t in (0., .25, .5, .75, 1.):
            front = p[0] + t * (p[1] - p[0])
            back = p[3] + t * (p[2] - p[3])
            # Also check the interiors of the strips. A hill inside the footprint can be higher than its vertices.
            count = max(2, 1 + math.ceil(back[1] - front[1]))
            sections.append((len(points), len(points) + count - 1))
            points.extend(np.linspace(front, back, count))
    points = np.asarray(points)
    ground = np.asarray(terrain_at(layout.xy(points)), np.float64)
    valid = np.isfinite(ground)
    if not valid.any():
        return layout
    front, back = np.asarray(sections).T
    width = points[back, 1] - points[front, 1]
    # Tapered ends and returns are often at the back of a stand; they cannot set the front grade.
    regular = (width >= layout.run * layout.rows / 2) & valid[front] & valid[back]
    if excavate and not height_mapped and regular.any():
        bank = (ground[back[regular]] - ground[front[regular]]) / width[regular]
        # A low bench tier still needs room for legs. On a bank the rise can reach a high terrace step.
        riser = np.clip(np.median(bank) * layout.run, .24, .52)
        layout = replace(layout, rise=float(riser) * layout.rows)
    required = ground - (layout.slope(points) - layout.datum)
    clear = float(required[valid].max()) + GROUND_CLEAR_M
    if not excavate or not valid[front].any():
        return replace(layout, datum=clear)
    front = front[regular] if regular.any() else front[valid[front]]
    along = points[front, 0] - (layout.stations[0] + layout.stations[-1]) / 2.
    z = required[front]
    dx = along[:, None] - along
    apart = dx > (layout.stations[-1] - layout.stations[0]) / 4.
    grade = float(np.median((z[:, None] - z)[apart] / dx[apart])) if apart.any() else 0.
    datum = float(np.median(z - grade * along)) + GROUND_CLEAR_M
    return replace(layout, datum=datum, grade=grade, excavate=True)


def fit_grandstand(spec, gmin, gmax, terrain_at=None, *, excavate=False, corridors=()):
    """Fit tiers to a footprint and tile-local terrain samples."""
    axis = spec.grandstand_axis
    basis = np.column_stack((axis, [-axis[1], axis[0]]))
    ring = spec.ring @ basis
    lo, hi = ring[:, 0].min(), ring[:, 0].max()
    samples = np.linspace(lo, hi, max(2, min(320, math.ceil((hi - lo) / SECTION_M) + 1))).round(7)
    xs = np.unique(np.r_[ring[:, 0].round(7), samples])
    strips = tuple(_strips(ring, xs))
    front = np.full(len(xs), np.inf)
    for k, p in strips:
        front[k:k + 2] = np.minimum(front[k:k + 2], p[:2, 1])
    # Each strip uses the same frontage at a shared station. Round off abrupt offsets at stairs and entrances.
    frontage = front[np.searchsorted(xs, samples)]
    frontage = np.convolve(np.pad(frontage, 1, mode="edge"), [.25, .5, .25], mode="valid")
    front = np.interp(xs, samples, frontage)
    local = tuple((k, p - np.c_[np.zeros(4), front[[k, k + 1, k + 1, k]]]) for k, p in strips)
    base = base_z(spec, gmin, gmax) + (spec.min_h or 0.)
    available = spec.height - spec.roof_height
    if spec.roof is not None:
        available -= min(ROOF_CLEAR_M, available * .55)
    seats = available >= .85
    rise = max(.03, available - (SEAT_TOP_M if seats else 0.))
    # The strip and seat limits keep one stand below the exported shape's 16-bit index limit.
    rows = min(spec.grandstand_rows, max(1, 34_000 // max(1, 26 * len(strips))))
    run = _area2(ring) / (2 * (hi - lo) * rows)
    layout = Terrace(basis, xs, front, base, local, rows, run, rise, seats)
    if terrain_at is not None and (spec.min_h or 0.) <= .5 and local:
        # A carriageway crossing the seating itself keeps the original ground and needs deck clearance.
        excavate = excavate and not road_through(spec.ring, [line for line, _ in corridors])
        layout = _fit_datum(layout, terrain_at, excavate, spec.grandstand_height_mapped)
        spec.height += layout.rise - rise
        if layout.excavate:
            cuts = _deck_cuts(spec.ring, layout, corridors) + _cut_apron(spec.ring, layout, terrain_at, corridors)
            layout = replace(layout, cuts=cuts)
    spec.grandstand_layout = layout


def _clip(ring, axis, bound, above):
    """Clip a convex band piece in station/depth coordinates. Pure."""
    if ring is None or not np.isfinite(bound):
        return ring
    signed = ring[:, axis] - bound
    if np.all(signed >= -EPS if above else signed <= EPS):
        return ring
    direction = np.eye(2)[axis]
    cut = _clip_half(np.r_[ring, ring[:1]], direction * bound, direction, above, min_area=1e-8)
    return cut[:-1] if cut is not None else None


def _band(poly, lower, upper):
    return _clip(_clip(poly, 1, lower, True), 1, upper, False)


def _points(xy, height):
    return np.c_[xy, np.broadcast_to(height, (len(xy),))]


def _surface(m, xy, height, mat, *, underside=False):
    """Append a top or underside surface using the same projected texture coordinates."""
    keep = np.linalg.norm(xy - np.roll(xy, 1, axis=0), axis=1) > EPS
    if keep.sum() < 3 or _area2(xy) < 1e-8:
        return
    points, uv = _points(xy, height)[keep], xy[keep] / ROOF_UV_M
    if underside:
        points, uv = points[::-1], uv[::-1]
    m.poly(points, uv, mat)


def _wall(m, ends, lower, upper, mat):
    """A fascia wound outward along the edge of a counter-clockwise top face."""
    p = np.r_[_points(ends, lower), _points(ends, upper)[::-1]]
    p = p[np.linalg.norm(p - np.roll(p, 1, axis=0), axis=1) > EPS]
    if len(p) < 3 or np.linalg.norm(np.cross(p[1] - p[0], p[-1] - p[0])) < 1e-8:
        return
    uv = np.c_[np.linalg.norm(p[:, :2] - p[0, :2], axis=1), p[:, 2]] / ROOF_UV_M
    if len(p) == 3:
        m.tri(*p, *uv, mat)
    else:
        m.quad(*p, *uv, mat)


def _boundary_test(ring):
    """Whether an XY edge is part of the footprint boundary, rather than a construction seam. Pure."""
    edges = np.roll(ring, -1, axis=0) - ring
    length = np.maximum(np.linalg.norm(edges, axis=1), EPS)
    unit = edges / length[:, None]
    normal = np.column_stack((-unit[:, 1], unit[:, 0]))

    def boundary(points):
        offset = points[:, None] - ring
        distance = np.abs(np.einsum("sij,ij->si", offset, normal))
        along = np.einsum("sij,ij->si", offset, unit)
        return bool(np.any(np.all((distance < 1e-6) & (along >= -1e-6) & (along <= length + 1e-6), axis=0)))

    return boundary


def _edges(poly):
    for a, b in zip(poly, np.roll(poly, -1, axis=0)):
        if np.linalg.norm(b - a) > EPS:
            yield np.array([a, b])


def _seat(m, layout, piece, row_height, back_depth, ends, boundary, mat):
    """A thin bench with closed edges and an opaque underside."""
    xy = layout.xy(piece)
    z = layout.level(piece) + row_height + SEAT_PAN_M
    _surface(m, xy, z, mat)
    _surface(m, xy, z - SEAT_SLAB_M, mat, underside=True)
    for edge in _edges(piece):
        edge_xy = layout.xy(edge)
        if abs(edge[0, 0] - edge[1, 0]) < EPS and not any(abs(edge[0, 0] - end) < EPS for end in ends):
            if not boundary(edge_xy):
                continue
        z_edge = layout.level(edge) + row_height + SEAT_PAN_M
        _wall(m, edge_xy, z_edge - SEAT_SLAB_M, z_edge, mat)
        if np.all(np.abs(edge[:, 1] - back_depth) < EPS):
            back = z_edge + SEAT_TOP_M - SEAT_PAN_M
            _wall(m, edge_xy, z_edge, back, mat)
            _wall(m, edge_xy[::-1], z_edge[::-1], back[::-1], mat)


def _benches(m, layout, poly, row_height, row, boundary, mat):
    """Bench segments between aligned longitudinal aisles."""
    back = (row + .9) * layout.run
    piece = _band(poly, (row + .48) * layout.run, back)
    if piece is None:
        return
    start, stop = piece[:, 0].min(), piece[:, 0].max()
    origin = layout.stations[0]
    for i in range(math.floor((start - origin) / BLOCK_M), math.floor((stop - origin) / BLOCK_M) + 1):
        left = origin + BLOCK_M * i
        ends = left + AISLE_M / 2, left + BLOCK_M - AISLE_M / 2
        segment = _clip(_clip(piece, 0, ends[0], True), 0, ends[1], False)
        if segment is not None:
            _seat(m, layout, segment, row_height, back, ends, boundary, mat)


DECK_SLAB_M = .34   # Slim structural deck below a stepped stand, carried by steel columns where it clears the ground.
STAND_CUT_DEPTH_M = DECK_SLAB_M + .04  # Leave a little air under the visible slab, including at a cut rim.


def _ramp_pieces(layout):
    """Pieces of the continuous deck plane, split at its front and rear landings. Pure."""
    run = layout.run
    depth = run * layout.rows
    for _, poly in layout.strips:
        for lower, upper in ((-np.inf, run), (run, depth), (depth, np.inf)):
            piece = _band(poly, lower, upper)
            if piece is not None:
                yield piece


def _perimeter(ring, layout):
    """Oriented edges of the ramp on the mapped outline, with sampled deck heights. Pure."""
    boundary = _boundary_test(ring)
    edges = []
    for piece in _ramp_pieces(layout):
        for edge in _edges(piece):
            xy = layout.xy(edge)
            if not boundary(xy):
                continue
            # A wide end needs the same close spacing as the frontage to grade around nearby roads.
            count = 1 + math.ceil(np.linalg.norm(xy[1] - xy[0]))
            line = np.linspace(*np.c_[xy, layout.slope(edge)], count)
            edges.extend(np.stack([line[:-1], line[1:]], axis=1))
    return edges


def _apron_width(xy, corridors, needed):
    """Room to grade a short shoulder before the closest carriageway edge. Pure."""
    # A 3:2 side slope fits ordinary soil cuts. Stop within a short site shoulder, even on a large bank.
    width = np.clip(1.5 * needed, 0., 6.)
    for line, half in corridors:
        a, b = line[:-1], line[1:]
        reach = half + width.max() + GROUND_CLEAR_M
        lo, hi = xy.min(0) - reach, xy.max(0) + reach
        near = ((np.maximum(a, b) >= lo) & (np.minimum(a, b) <= hi)).all(axis=1)
        if not near.any():
            continue
        d = b[near] - a[near]
        offset = xy[:, None] - a[near]
        t = np.clip((offset * d).sum(2) / np.maximum((d * d).sum(1), EPS), 0., 1.)
        distance = np.linalg.norm(offset - t[..., None] * d, axis=2).min(axis=1)
        width = np.minimum(width, np.maximum(0., distance - half - GROUND_CLEAR_M))
    return width


def _cut_apron(ring, layout, terrain_at, corridors):
    """Blend a cut back to the adjacent ground around the terrace. Pure given terrain_at."""
    edges = np.asarray(_perimeter(ring, layout))
    if not len(edges):
        return ()
    # Adjacent edges share outside corners so the cut leaves a continuous finished slope.
    ends = edges.reshape(-1, 3)
    _, first, indices = np.unique(ends.round(7), axis=0, return_index=True, return_inverse=True)
    points = ends[first]
    edges = indices.reshape(-1, 2)
    delta = points[edges[:, 1], :2] - points[edges[:, 0], :2]
    normals = np.c_[delta[:, 1], -delta[:, 0]] / np.maximum(np.linalg.norm(delta, axis=1), EPS)[:, None]
    direction = np.zeros((len(points), 2))
    np.add.at(direction, edges.ravel(), np.repeat(normals, 2, axis=0))
    direction /= np.maximum(np.linalg.norm(direction, axis=1), EPS)[:, None]
    xy = points[:, :2]
    ground = terrain_at(xy)
    protrudes = ground - points[:, 2]
    need = np.where(protrudes > GROUND_CLEAR_M, protrudes + STAND_CUT_DEPTH_M, 0.)
    width = _apron_width(xy, corridors, need)
    outside = xy + direction * width[:, None]
    # A concave notch can be narrower than the apron. End the blend at that corner.
    from polygon import Path
    inside = Path(ring).contains_points(outside)
    outside[inside] = xy[inside]
    z = np.where(np.isfinite((surface := terrain_at(outside))), surface, points[:, 2])
    outer = np.c_[outside, z + STAND_CUT_DEPTH_M + GROUND_CLEAR_M]
    floors = []
    for a, b in edges:
        poly = np.array([points[b], points[a], outer[a], outer[b]])
        if _area2(poly[:, :2]) <= EPS or stand_over_way(poly[:, :2], corridors):
            continue
        for tri in poly[np.array([[0, 1, 2], [0, 2, 3]])]:
            if _area2(tri[:, :2]) > EPS:
                floors.append(tri)
    return tuple(floors)


def _carriageway_rectangles(ring, corridors):
    """Square-ended carriageway pieces that can constrain a cut inside the footprint. Pure."""
    low, high = ring.min(0), ring.max(0)
    out = []
    for line, half in corridors:
        half += GROUND_CLEAR_M
        for a, b in zip(line[:-1], line[1:]):
            if not ((np.maximum(a, b) + half >= low) & (np.minimum(a, b) - half <= high)).all():
                continue
            delta = b - a
            length = np.linalg.norm(delta)
            if length <= EPS:
                continue
            u = delta / length
            v = np.array([-u[1], u[0]])
            normals = np.array([u, v, -u, -v])
            bounds = [a @ u - half, a @ v - half, -b @ u - half, -a @ v - half]
            out.append((normals, bounds))
    return out


def _outside_carriageways(xy, corridors):
    """Subset of a convex piece left after subtracting rectangular carriageway strips. Pure."""
    pieces = [np.r_[xy, xy[:1]]]
    for normals, bounds in corridors:
        outside = []
        for piece in pieces:
            side = piece @ normals.T - bounds
            if np.any(np.max(side, axis=0) <= EPS):
                outside.append(piece)
                continue
            for normal, offset in zip(normals, bounds):
                cut = _clip_half(piece, normal * offset, normal, False, min_area=EPS)
                if cut is not None:
                    outside.append(cut)
                piece = _clip_half(piece, normal * offset, normal, True, min_area=EPS)
                if piece is None:
                    break
        pieces = outside
    return [piece[:-1] for piece in pieces]


def _deck_cuts(ring, layout, corridors):
    """Floor triangles beneath the seating deck, stopping at an overlapping road edge. Pure."""
    roads = _carriageway_rectangles(ring, corridors)
    floors = []
    for piece in _ramp_pieces(layout):
        xy = layout.xy(piece)
        keep = np.linalg.norm(xy - np.roll(xy, 1, axis=0), axis=1) > EPS
        if keep.sum() < 3 or _area2(xy) <= EPS:
            continue
        for floor in _outside_carriageways(xy[keep], roads):
            local = floor @ layout.basis
            local[:, 1] -= np.interp(local[:, 0], layout.stations, layout.front)
            floors.extend(np.c_[floor, layout.slope(local)][triangulate(floor)])
    return tuple(floors)


def stand_earthwork(items, x0, y0):
    """Upper bound triangles for soil under a stand, in the anchor frame. Pure."""
    floors = [f for spec, _, _ in items if spec.grandstand_layout is not None for f in spec.grandstand_layout.cuts]
    return np.asarray(floors, np.float64).reshape(-1, 3, 3) + [x0, y0, 0.]


def _tier_mesh(m, layout, boundary, deck, bench, *, lite, collision):
    """The terrace treads, their shallow fascia and a closed underside."""
    rows, run, rise = layout.rows, layout.run, layout.rise
    breaks = sorted({0, rows, *range(1, rows)})
    for _, poly in layout.strips:
        for lower, upper in ((-np.inf, run), (run, rows * run), (rows * run, np.inf)):
            piece = _band(poly, lower, upper)
            if piece is None:
                continue
            xy = layout.xy(piece)
            _surface(m, xy, layout.slope(piece) - DECK_SLAB_M, deck, underside=True)
            if collision or lite:
                _surface(m, xy, layout.slope(piece), deck)
                for edge in _edges(piece):
                    edge_xy = layout.xy(edge)
                    if boundary(edge_xy):
                        z = layout.slope(edge)
                        _wall(m, edge_xy, z - DECK_SLAB_M, z, deck)
        if collision or lite:
            continue
        for first, last in zip(breaks[:-1], breaks[1:]):
            lower = first * run if first else -np.inf
            upper = last * run if last < rows else np.inf
            piece = _band(poly, lower, upper)
            if piece is None:
                continue
            row_height = rise * (first + 1) / rows
            z = layout.level(piece) + row_height
            _surface(m, layout.xy(piece), z, deck)
            for edge in _edges(piece):
                xy = layout.xy(edge)
                z = layout.level(edge) + row_height
                if boundary(xy):
                    _wall(m, xy, np.minimum(z - .08, layout.slope(edge) - DECK_SLAB_M), z, deck)
                elif first and np.all(np.abs(edge[:, 1] - lower) < EPS):
                    prior = breaks[breaks.index(first) - 1]
                    _wall(m, xy, layout.level(edge) + rise * (prior + 1) / rows, z, deck)
            if layout.seats:
                _benches(m, layout, piece, row_height, first, boundary, bench)


def _canopy(m, spec, layout, boundary, mat):
    """Thin roof with its original outline, including the underside seen from the seating."""
    ring = spec.ring
    _, axis, _, _ = roof_box(ring, spec.roof_direction if spec.roof == "gabled" else None, spec.roof_orientation)
    across = np.array([-axis[1], axis[0]])
    direction = spec.roof_direction
    if spec.roof == "skillion" and direction is not None:
        angle = math.radians(direction)
        across = np.array([math.sin(angle), math.cos(angle)])
    y = ring @ across
    lo, hi = float(y.min()), float(y.max())
    ridge = (lo + hi) / 2
    slab = min(CANOPY_SLAB_M, spec.height / 4)

    def roof_at(xy):
        t = (xy @ across - lo) / max(hi - lo, 1e-6)
        factor = (1 - 2 * abs(t - .5)) if spec.roof == "gabled" else 1 - t
        return layout.level(xy @ layout.basis) + spec.height - spec.roof_height * (1 - factor)

    for _, poly in layout.strips:
        xy = layout.xy(poly)
        if np.array_equal(xy[0], xy[-1]):
            xy = xy[:-1]
        if spec.roof == "gabled":
            closed = np.r_[xy, xy[:1]]
            pieces = [_clip_half(closed, across * ridge, across, side, min_area=1e-8) for side in (False, True)]
            pieces = [p[:-1] for p in pieces if p is not None]
        else:
            pieces = [xy]
        for piece in pieces:
            if _area2(piece) <= 1e-8:
                continue
            z = roof_at(piece)
            _surface(m, piece, z, mat)
            _surface(m, piece, z - slab, mat, underside=True)
            for edge in _edges(piece):
                if boundary(edge):
                    top = roof_at(edge)
                    _wall(m, edge, top - slab, top, mat)
    return roof_at, slab


def _supports(m, spec, layout, gmin, mat, roof, slab):
    """Steel columns beneath the seating deck and at the rear edge of a covered stand."""
    left, right = layout.stations[[0, -1]]
    spacing = max(BLOCK_M, (right - left) / 64)
    posts = np.arange(left + min(.7, (right - left) / 3), right - .2, spacing)
    for x in posts:
        k = np.searchsorted(layout.stations, x, side="right") - 1
        candidates = [p for i, p in layout.strips if i == k]
        if not candidates:
            continue
        t = (x - layout.stations[k]) / (layout.stations[k + 1] - layout.stations[k])
        p = max(candidates, key=_area2)
        low = p[0, 1] + t * (p[1, 1] - p[0, 1])
        high = p[3, 1] + t * (p[2, 1] - p[3, 1])
        if high - low <= 1.:
            continue
        positions = np.c_[[x, x], low + (high - low) * np.array([.18, .89])]
        xy = layout.xy(positions)
        top = layout.slope(positions) - .06
        bottom = np.full(len(positions), gmin - .35)
        if layout.excavate:
            bottom = np.minimum(bottom, layout.slope(positions) - STAND_CUT_DEPTH_M - .35)
        for point, foot, head in zip(xy, bottom, top):
            if head > foot + .35:
                _box(m, point, spec.grandstand_axis, .12, .12, foot, head, mat)
        if roof is not None:
            canopy = float(roof(xy[1:])[0]) - slab
            if canopy > top[1]:
                _box(m, xy[1], spec.grandstand_axis, .13, .13, top[1], canopy, mat)


def draw_grandstand(m, spec, gmin, gmax, mat_idx, *, lite=False, collision=False):
    """Draw footprint-shaped tiers, steel supports, and any mapped canopy."""
    if spec.grandstand_layout is None:
        fit_grandstand(spec, gmin, gmax)
    layout = spec.grandstand_layout
    boundary = _boundary_test(spec.ring)
    deck = mat_idx[spec.facade]
    bench = mat_idx["bne_grandstand_seats"]
    _tier_mesh(m, layout, boundary, deck, bench, lite=lite, collision=collision)
    roof, slab = (None, 0.) if spec.roof is None else _canopy(m, spec, layout, boundary, mat_idx[spec.roof_mat])
    _supports(m, spec, layout, gmin, mat_idx["bne_bridge_steel"], roof, slab)
