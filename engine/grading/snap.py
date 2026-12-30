"""Where roads meet: ranks, junction heights, carriageways side by side."""
import numpy as np

import roads as roadsmod

from .settings import (
    CHAIN_JOIN_M, COARSE_EASE_ON, FORK_EASE_GRADE, FORK_EASE_MIN_M, FORK_HOLD, FORK_MIN_RUN, JUNCTION_END_M, JUNCTION_MAX_M, JUNCTION_PARALLEL_DEG, JUNCTION_RANK, JUNCTION_REACH_M,
    JUNCTION_TAPER_M, SHOULDER_M, SIDEWALK_MARGIN_M, T_MAX
)


def road_rank(spec):
    """Higher: the road that keeps its profile at a junction (snap_junctions); a link ranks just under its class."""
    cls = spec.cls or ""
    base = cls.removesuffix("_link")
    r = JUNCTION_RANK.get(base, 0) * 2
    return r - 1 if cls != base else r


def _parallel_at(p, end, q, x, y):
    """Does Plan p's end (0 / -1) at (x, y) run within JUNCTION_PARALLEL_DEG of Plan q's nearest
    segment, either way?"""
    if len(p.xy) < 2 or len(q.xy) < 2:
        return False
    u = p.xy[1, :2] - p.xy[0, :2] if end == 0 else p.xy[-1, :2] - p.xy[-2, :2]
    a, b = q.xy[:-1, :2], q.xy[1:, :2]
    d = b - a
    ll = np.maximum((d * d).sum(1), 1e-12)
    t = np.clip(((x - a[:, 0]) * d[:, 0] + (y - a[:, 1]) * d[:, 1]) / ll, 0.0, 1.0)
    i = int(np.argmin(np.hypot(a[:, 0] + d[:, 0] * t - x, a[:, 1] + d[:, 1] * t - y)))
    c = abs(float(u @ d[i])) / max(float(np.hypot(*u)) * float(np.sqrt(ll[i])), 1e-12)
    return c >= np.cos(np.radians(JUNCTION_PARALLEL_DEG))


def _nearest_on(p, x, y):
    """(distance, height, arc position from p's nearer end) of the point of Plan p's centreline nearest (x, y)."""
    a, b = p.xy[:-1, :2], p.xy[1:, :2]
    d = b - a
    ll = np.maximum((d * d).sum(1), 1e-12)
    t = np.clip(((x - a[:, 0]) * d[:, 0] + (y - a[:, 1]) * d[:, 1]) / ll, 0.0, 1.0)
    q = a + d * t[:, None]
    dist = np.hypot(q[:, 0] - x, q[:, 1] - y)
    i = int(dist.argmin())
    seg = np.sqrt(ll)
    s = float(seg[:i].sum() + seg[i] * t[i])
    return float(dist[i]), float(p.z[i] + (p.z[i + 1] - p.z[i]) * t[i]), min(s, float(seg.sum()) - s)


def near_portal(plan, xy):
    """Points near a connected floor row, within the approach grading reach. Pure."""
    xy = np.asarray(xy)
    mask = np.zeros(xy.shape[:-1], bool)
    for edge in plan.portals:
        if edge is not None:
            reach = plan.half + T_MAX + np.linalg.norm(edge[1]-edge[0])/2
            mask |= np.linalg.norm(xy-edge.mean(0), axis=-1) <= reach
    return mask


def snap_junctions(plans, specs):
    """A side road's end at a junction takes the height of the road it joins, eased in over
    JUNCTION_TAPER_M along the side road (each road is smoothed on its own: a side road met the main road up to a metre
    off, blended over BLEND_R only: a bump at every turn-off). Plans are changed in place, the higher ranks first, so
    a residential street joining a tertiary road meets it at its already adjusted height. plans: [Plan], specs:
    their Specs."""
    order = sorted(range(len(plans)), key=lambda j: -road_rank(specs[j]))
    rank = np.array([road_rank(sp) for sp in specs])
    boxes = np.array([q.bbox for q in plans], np.float64).reshape(-1, 4)
    for j in order:
        p = plans[j]
        if len(p.xy) < 2:
            continue
        seg = np.hypot(*np.diff(p.xy[:, :2], axis=0).T)
        s = np.r_[0.0, np.cumsum(seg)]
        length = s[-1]
        dz = np.zeros(len(p.z))
        for end in (0, -1):
            if p.abut[end] or p.portals[end] is not None:
                continue            # a bridge abutment's end: the deck's height (dev)
            x, y = float(p.xy[end, 0]), float(p.xy[end, 1])
            best = None
            near = np.flatnonzero((rank >= rank[j]) & (boxes[:, 0] <= x) & (x <= boxes[:, 2]) & (boxes[:, 1] <= y)
                                  & (y <= boxes[:, 3]))
            for k in near:
                if k == j:
                    continue
                q = plans[k]
                dist, zq, from_end = _nearest_on(q, x, y)
                # At a portal only an actual adjoining endpoint shares this road's level.
                if (near_portal(q, [x, y]) or near_portal(p, [x, y])) and (
                        dist > CHAIN_JOIN_M or from_end > CHAIN_JOIN_M):
                    continue
                if dist > q.road_half + JUNCTION_REACH_M:
                    continue
                if rank[k] == rank[j] and from_end < JUNCTION_END_M:
                    continue        # the same class end to end: a road's continuation, not a junction
                if rank[k] == rank[j] and _parallel_at(p, end, q, x, y):
                    continue        # the other carriageway beside it
                if best is None or dist < best[0]:
                    best = (dist, zq)
            if best is None:
                continue
            delta = best[1] - p.z[end]
            if abs(delta) > JUNCTION_MAX_M:
                continue            # a ramp up to an overpass, or bad data: as it was
            taper = min(JUNCTION_TAPER_M, 0.5 * length)
            u = (s if end == 0 else length - s) / max(taper, 1e-6)
            dz += delta * np.where(u < 1.0, 0.5 * (1.0 + np.cos(np.pi * np.clip(u, 0.0, 1.0))), 0.0)
        # crossings (Perm: service roads crossing a primary at a shared node stood as 4-5 m walls across
        # it): where this road runs over a higher-ranked road's carriageway away from its own ends, it takes that
        # road's height there, eased in over JUNCTION_TAPER_M either side (with the coarse easing: BNE_COARSE_EASE=1)
        for k in ([] if not COARSE_EASE_ON else np.flatnonzero((rank > rank[j]) & (boxes[:, 0] <= p.bbox[2]) & (boxes[:, 2] >= p.bbox[0])
                                & (boxes[:, 1] <= p.bbox[3]) & (boxes[:, 3] >= p.bbox[1]))):
            q = plans[k]
            if len(q.xy) < 2:
                continue
            inner = np.flatnonzero((s > JUNCTION_END_M) & (s < length - JUNCTION_END_M))
            if not len(inner):
                continue
            a, b = q.xy[:-1, :2], q.xy[1:, :2]
            d = b - a
            ll = np.maximum((d * d).sum(1), 1e-12)
            P = p.xy[inner, :2]
            t = np.clip(((P[:, None, 0] - a[None, :, 0]) * d[None, :, 0] + (P[:, None, 1] - a[None, :, 1]) * d[None, :, 1])
                        / ll[None, :], 0.0, 1.0)
            dist = np.hypot(a[None, :, 0] + t * d[None, :, 0] - P[:, None, 0], a[None, :, 1] + t * d[None, :, 1] - P[:, None, 1])
            si = dist.argmin(1)
            dmin = dist[np.arange(len(inner)), si]
            hit = (dmin <= q.road_half) & ~near_portal(p, P) & ~near_portal(q, P)
            if not hit.any():
                continue
            h = int(np.argmin(np.where(hit, dmin, np.inf)))       # the crossing point (nearest the other's line)
            i_, sg = int(inner[h]), int(si[h])
            zq = float(q.z[sg] + (q.z[sg + 1] - q.z[sg]) * t[h, sg])
            delta = zq - (p.z[i_] + dz[i_])
            if abs(delta) > JUNCTION_MAX_M or abs(delta) < 0.05:
                continue
            u = np.abs(s - s[i_]) / max(min(JUNCTION_TAPER_M, 0.5 * length), 1e-6)
            dz += delta * np.where(u < 1.0, 0.5 * (1.0 + np.cos(np.pi * np.clip(u, 0.0, 1.0))), 0.0)
        if dz.any():
            p.z = p.z + dz


def _beside(p, q):
    """For each vertex of Plan p: (its distance to Plan q's centre line, q's height there). Pure."""
    a, b = q.xy[:-1, :2], q.xy[1:, :2]
    d = b - a
    ll = np.maximum((d * d).sum(1), 1e-12)
    P = p.xy[:, :2]
    t = np.clip(((P[:, None] - a[None]) * d[None]).sum(2) / ll[None], 0.0, 1.0)
    c = a[None] + t[..., None] * d[None]
    dist = np.hypot(c[..., 0] - P[:, None, 0], c[..., 1] - P[:, None, 1])
    k, r = dist.argmin(1), np.arange(len(P))
    return dist[r, k], q.z[k] + (q.z[k + 1] - q.z[k]) * t[r, k]


def _leaves_with(p, end, q, q_end):
    """Do Plans p and q leave their shared node (p's end, q's q_end: 0 / -1) the same way: their lines over the
    first JUNCTION_END_M within a right angle? (A road going on through the node leaves it the other way.) Pure."""
    def heading(plan, at):
        xy = plan.xy[:, :2] if at == 0 else plan.xy[::-1, :2]
        far = xy[min(int(np.searchsorted(np.hypot(*(xy - xy[0]).T), JUNCTION_END_M)), len(xy) - 1)]
        return far - xy[0]
    return float(heading(p, end) @ heading(q, q_end)) > 0.0


def _fork_run(p, end, q, share):
    """Plan p as a fork's arm beside Plan q from p's end (0 / -1): (n, delta (n,)): its first n vertices from that
    end, whose carriageway overlaps q's from the node on without a gap, and their height change, share x the
    difference to q's height beside them. None where they are no fork (FORK_MIN_RUN). Pure."""
    order = np.arange(len(p.xy)) if end == 0 else np.arange(len(p.xy))[::-1]
    dist, zq = _beside(p, q)
    reach = p.road_half + q.road_half
    over = dist[order] < reach
    n = len(over) if over.all() else int(np.argmin(over))
    s = np.r_[0.0, np.cumsum(np.hypot(*np.diff(p.xy[order, :2], axis=0).T))]
    if n < 2 or s[n - 1] < FORK_MIN_RUN * reach:
        return None
    return n, share * (zq[order[:n]] - p.z[order[:n]])


def _fork_change(p, first, last):
    """The height change (n,) of Plan p's vertices from its forks' runs (_fork_run's, or None) at its first and its
    last end: the runs' own, and after a run eased out at FORK_EASE_GRADE. Between two runs less than FORK_HOLD x
    their easings apart it goes from the one's last change to the other's (a short divided stretch: eased to
    nothing between its forks, a carriageway lifted at both sagged there). Pure."""
    s = np.r_[0.0, np.cumsum(np.hypot(*np.diff(p.xy[:, :2], axis=0).T))]
    out = np.zeros(len(s))
    ends = []                               # (vertex the run ends at, its change there, its easing's length)
    for run, at in ((first, 0), (last, -1)):
        if run is None:
            ends.append(None)
            continue
        n, delta = run
        n = min(n, len(s) - 1)              # (a run over the whole plan: its last vertex is the other end's)
        idx = np.arange(n) if at == 0 else len(s) - 1 - np.arange(n)
        out[idx] = delta[:n]
        ends.append((int(idx[-1]), float(delta[n - 1]),
                     max(abs(float(delta[n - 1])) * np.pi / (2.0 * FORK_EASE_GRADE), FORK_EASE_MIN_M)))
    a, b = ends
    if a is not None and b is not None:
        if a[0] >= b[0]:                    # (beside each other all along)
            return out
        mid = np.arange(a[0] + 1, b[0])
        if s[b[0]] - s[a[0]] < FORK_HOLD * (a[2] + b[2]):
            u = (s[mid] - s[a[0]]) / (s[b[0]] - s[a[0]])
            out[mid] = a[1] + (b[1] - a[1]) * 0.5 * (1.0 - np.cos(np.pi * u))
            return out
    if a is not None:
        after = np.arange(a[0] + 1, len(s)) if b is None else mid
        out[after] += a[1] * 0.5 * (1.0 + np.cos(np.pi * np.clip((s[after] - s[a[0]]) / a[2], 0.0, 1.0)))
    if b is not None:
        before = np.arange(0, b[0]) if a is None else mid
        out[before] += b[1] * 0.5 * (1.0 + np.cos(np.pi * np.clip((s[b[0]] - s[before]) / b[2], 0.0, 1.0)))
    return out


def level_forks(plans, specs):
    """Roads leaving one node the same way lie on one surface while their carriageways overlap (settings' FORK_ON):
    two of one rank meet half way between their heights there, a smaller road takes the bigger one's, which keeps its
    profile. Past the overlap each eases back to its own height (_fork_change). An end onto a bridge or into a tunnel
    keeps the structure's height. Plans are changed in place, all from the heights they came with. plans: [Plan],
    specs: their Specs."""
    # (Overture's slip roads keep their road's class, Spec.link: one leaving a motorway follows it, not half way)
    rank = np.array([road_rank(sp) - (1 if sp.link and not (sp.cls or "").endswith("_link") else 0) for sp in specs])
    # the ends that can fork: (plan, end), on the ground and not a structure's
    free = [(j, end) for j, p in enumerate(plans) if len(p.xy) >= 2 and not p.tunnel
            for end in (0, -1) if not p.abut[end] and p.portals[end] is None]
    if len(free) < 2:
        return
    tips = np.array([plans[j].xy[end, :2] for j, end in free], np.float64)
    runs = {}                               # plan -> its (first, last) end's run
    for (j, end), tip in zip(free, tips):
        p, best = plans[j], None
        for at in np.flatnonzero(np.hypot(*(tips - tip).T) <= CHAIN_JOIN_M):
            k, q_end = free[at]
            if k == j or rank[k] < rank[j] or not _leaves_with(p, end, plans[k], q_end):
                continue
            run = _fork_run(p, end, plans[k], 0.5 if rank[k] == rank[j] else 1.0)
            if run is not None and (best is None or np.abs(run[1]).max() > np.abs(best[1]).max()):
                best = run
        if best is not None:
            runs.setdefault(j, [None, None])[end] = best
    for j, (first, last) in runs.items():
        plans[j].z = plans[j].z + _fork_change(plans[j], first, last)


def settle_short_crossings(feats, plans, specs, frame):
    """Continue the through pavement across a mapped side road ending just beyond its junction."""
    nodes = feats.rules.get("connectors")
    if nodes is None:
        return
    by_id = {}
    for (fid, plan), spec in zip(plans, specs):
        by_id.setdefault(fid, []).append((plan, road_rank(spec)))
    peers = {}
    candidates = []
    for i, fid in enumerate(feats.ids):
        if fid not in by_id:
            continue
        rings = feats.parts(i)
        if len(rings) != 1 or len(rings[0]) != 1:
            continue
        ll = rings[0][0]
        if len(ll) < 2:
            continue
        inner = [(node, frac) for node, frac, _ in nodes.for_feature(i) if 0. < frac < 1.]
        for node, _ in inner:
            peers.setdefault(node, []).append(fid)
        if not inner:
            continue
        east, north, _ = frame.geodetic_to_enu(ll[:, 1], ll[:, 0], 0.)
        xy = np.column_stack((east, north))
        length = np.linalg.norm(np.diff(xy, axis=0), axis=1).sum()
        for node, frac in inner:
            if min(frac, 1. - frac) * length >= JUNCTION_END_M:
                continue
            lon, lat = roadsmod.sub_polyline(ll, frac, frac)[0, :2]
            e, n, _ = frame.geodetic_to_enu(lat, lon, 0.)
            candidates.append((fid, node, float(e), float(n), 0 if frac < .5 else -1))
    for fid, node, x, y, end in candidates:
        for tip, rank in by_id[fid]:
            if tip.tunnel or any(tip.abut) or any(row is not None for row in tip.portals):
                continue
            if np.linalg.norm(tip.xy[end] - [x, y]) > JUNCTION_END_M:
                continue
            if _nearest_on(tip, x, y)[0] > CHAIN_JOIN_M:
                continue
            neighbours = [(r, q) for other in peers[node] if other != fid for q, r in by_id[other]
                          if r > rank and not q.tunnel and _nearest_on(q, x, y)[0] < CHAIN_JOIN_M]
            if not neighbours:
                continue
            _, main = max(neighbours, key=lambda pair: (pair[0], pair[1].road_half))
            _settle_crossing_tip(tip, main, end, x, y)


def _settle_crossing_tip(tip, main, end, x, y):
    """Match the side road to the through pavement across their shared junction, easing in on its approach."""
    if near_portal(main, [x, y]) or near_portal(tip, [x, y]):
        return
    arc = np.r_[0., np.linalg.norm(np.diff(tip.xy, axis=0), axis=1).cumsum()]
    inward = arc if end == 0 else arc[-1] - arc
    # The mapped junction can lie several metres before a side road's last point.
    # Through the crossing, a steep driveway must meet the trunk across its width.
    # Beyond it the side road returns to its own profile before its other end.
    crossing = min(np.linalg.norm(tip.xy[end] - [x, y]) + main.half, arc[-1] / 2)
    reach = min(JUNCTION_TAPER_M, arc[-1] - crossing)
    if reach <= 0.:
        return
    for i in np.flatnonzero(inward < crossing + reach):
        gap, pavement, _ = _nearest_on(main, *tip.xy[i])
        if abs(tip.z[i] - pavement) > JUNCTION_MAX_M:
            continue
        fade = np.clip(max(inward[i] - crossing, gap - main.half) / reach, 0., 1.)
        tip.z[i] += (pavement - tip.z[i]) * (.5 + .5 * np.cos(np.pi * fade))


def shoulder(spec):
    """m of flat ground beyond the carriageway edge, each side. Like the core width, never from the land
    cover: a road class that gets sidewalks in towns keeps a sidewalk-wide verge everywhere."""
    if spec.kind not in roadsmod.BUILT:
        return 0.0
    if spec.cls in roadsmod.SIDEWALK_CLASSES or (spec.cls == "trunk" and (not spec.oneway
                                                                          or roadsmod._arterial(spec))):
        return spec.walk + SIDEWALK_MARGIN_M
    return SHOULDER_M


def _with_lows(obs, lows):
    """plan_roads' obs with the tunnels' approaches held at their hulls (lows: Grader._portal_lows) where no source
    measured the road (roads.approach_heights). Pure given obs."""
    if not lows:
        return obs

    def got(xy, spec):
        o = obs(xy, spec) if obs is not None else None
        low = roadsmod.approach_heights(xy, lows)
        if o is None or len(o) != len(xy):
            return low
        return np.where(np.isfinite(o), o, low)
    return got


def _twin_trimmed(secs):
    """secs ([(fid, spec, xy, z, kind)]) with the covered sections of twin tunnels (roads.twin_tunnels: side by side,
    one tube round both) cut to the stretch they share: one twin's portal a few metres deeper than the other's, the
    other's ground kept as it is over it (TUNNEL_KEEP_M wide) left the deeper one's approach on the hill there, its road
    mesh a wedge up into their shared mouth (Réunion's Route des Tamarins). Pure."""
    cov = [n for n, sec in enumerate(secs) if sec[4] and len(sec[2]) >= 2]
    if len(cov) < 2:
        return secs
    parts = [(secs[n][0], secs[n][1], np.asarray(secs[n][2], np.float64), np.asarray(secs[n][3], np.float64), 0.0)
             for n in cov]
    out = list(secs)
    for plan in roadsmod.twin_tunnels(parts):
        for j, i in enumerate(plan.indices):
            fid, spec, _, _, kind = secs[cov[i]]
            axis = plan.rows[:,j,1]
            if plan.reversed[j]:
                axis = axis[::-1]
            out[cov[i]] = (fid, spec, axis[:,:2], axis[:,2], kind)
    return out
