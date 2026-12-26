"""The road's width along a route, read from aerial photos.

Map tiles draw roads at symbolic widths, so they can't be measured; a national orthophoto (imagery_regional) has a known
size per pixel. A small classifier (logistic regression) learns for this route what its road looks like, from the pixels
on the map's line, against what lies well beside it. Every STEP_M a cross-section is classified and the run of road
pixels at the line measured; a division of the route, cut where its road opens up, takes the median of its
readable sections, and says how much of it they are (trees, shadows and junctions hide a road).
"""
import io
import math
import os
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

import imagery_regional
import usermarks
import widthwarp

STEP_M = 3.0                # m between cross-sections
ACROSS_M = 0.25             # m between the samples of one (a photo's pixel is 0.2-0.3 m)
HALF_M = 15.0               # m sampled either side of the map's line
SEED_M = 1.0                # the line's surroundings: taken as road while learning ...
BESIDE_M = 10.0             # ... and everything farther than this as not
OFF_LINE_M = 4.0            # m the road's middle may lie beside the map's line
GAP_M = 1.0                 # m of not-road within a road: a painted line, a manhole, a shadow's edge
LEAST_M, MOST_M = 2.5, 20.0
GREY = 0.14                 # the most the colour channels of asphalt differ (of 1)
TOLD_APART = 0.4            # how much surer of road the classifier is on the line than beside it
ENOUGH = 0.3                # share of readable cross-sections below which a division takes its neighbours' width
SURE = 0.5                  # ... and so do readings that scatter
WIDER_M = 1.5               # m over the route's usual width, held ...
PIECE = 4                   # ... over this many cross-sections (12 m): a bend opening up, and its division is cut
MAX_ROUTE_M = 30_000.0
ESTIMATE = 0.2              # the confidence of a width from the map data: nothing was seen
M_PER_DEG = 111_320.0


def source_at(lat, lon, cache=None):
    """The XYZ orthophoto (imagery_regional.REGIONAL) for the point, or None. The sources' boxes overlap (France's holds
    Barcelona, black there): with cache, of several the first whose tile there shows something."""
    names = [name for name, (_url, _who, (south, west, north, east), kind, *_) in imagery_regional.REGIONAL.items()
             if kind == "xyz" and south <= lat <= north and west <= lon <= east]
    if len(names) > 1 and cache is not None:
        for name in names:
            seen = photo(name, cache, zoom=17)(np.array([lat]), np.array([lon])).mean()
            if 5 < seen < 250:
                return name
    return names[0] if names else None


def photo(name, cache, zoom=19, user_agent="map2lap"):
    """sample(lat, lon) -> rgb (..., 3) from that source's tiles, kept under cache; a missing tile is black."""
    url = imagery_regional.REGIONAL[name][0]
    tiles = {}

    def fetch(z, x, y):
        path = os.path.join(cache, name, str(z), str(x), f"{y}.jpg")
        try:
            if not os.path.exists(path):
                request = urllib.request.Request(url.format(z=z, x=x, y=y, ty=(1 << z) - 1 - y),
                                                 headers={"User-Agent": user_agent})
                with urllib.request.urlopen(request, timeout=20) as answer:
                    raw = answer.read()
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path + ".part", "wb") as f:
                    f.write(raw)
                os.replace(path + ".part", path)
            with open(path, "rb") as f:
                return np.asarray(Image.open(io.BytesIO(f.read())).convert("RGB"), np.float32)
        except OSError:
            return np.zeros((256, 256, 3), np.float32)

    def load(x, y):
        """The tile, or where the source has none that sharp (all white, or missing) its quarter of the one above."""
        tile = fetch(zoom, x, y)
        if not (tile.mean() > 250 or not tile.any()):
            return tile
        half = fetch(zoom - 1, x // 2, y // 2)[(y % 2) * 128:(y % 2) * 128 + 128, (x % 2) * 128:(x % 2) * 128 + 128]
        return half.repeat(2, 0).repeat(2, 1)

    def sample(lat, lon):
        n = 256 * (1 << zoom)
        px = (np.asarray(lon) + 180.0) / 360.0 * n
        py = (1.0 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2.0 * n
        px, py = px.astype(np.int64), py.astype(np.int64)
        keys = set(zip((px // 256).ravel().tolist(), (py // 256).ravel().tolist()))
        with ThreadPoolExecutor(6) as pool:
            missing = [k for k in keys if k not in tiles]
            tiles.update(zip(missing, pool.map(lambda k: load(*k), missing)))
        out = np.zeros(px.shape + (3,), np.float32)
        for x, y in keys:
            here = (px // 256 == x) & (py // 256 == y)
            out[here] = tiles[x, y][py[here] % 256, px[here] % 256]
        return out
    return sample


def _features(rgb):
    """Per sample of the sections (s, a, 3): colour, its square, greyness and the roughness around it."""
    c = rgb / 255.0
    grey = c.mean(-1)
    padded = np.pad(grey, 1, mode="edge")
    around = np.stack([padded[i:i + grey.shape[0], j:j + grey.shape[1]] for i in range(3) for j in range(3)])
    return np.concatenate([c, c * c, (c.max(-1) - c.min(-1))[..., None], around.std(0)[..., None]], axis=-1)


def _learn(x, road, rounds=300, rate=0.5):
    """Logistic regression: weights of standardised features, the two classes weighing the same. Pure."""
    mean, std = x.mean(0), x.std(0) + 1e-6
    z = np.c_[(x - mean) / std, np.ones(len(x))]
    weigh = np.where(road, 0.5 / road.sum(), 0.5 / (~road).sum())
    w = np.zeros(z.shape[1])
    for _ in range(rounds):
        p = 1.0 / (1.0 + np.exp(-np.clip(z @ w, -30, 30)))
        w -= rate * (z.T @ ((p - road) * weigh) + 1e-3 * w)
    return lambda f: 1.0 / (1.0 + np.exp(-np.clip(((f - mean) / std) @ w[:-1] + w[-1], -30, 30)))


def _run(road, offsets):
    """The width of the run of road samples at the line, NaN when there is none or it is no readable road. Pure."""
    gap = int(round(GAP_M / ACROSS_M))
    on = np.flatnonzero(road)
    if not len(on):
        return np.nan
    runs = np.split(on, np.flatnonzero(np.diff(on) > gap + 1) + 1)
    near = [r for r in runs if offsets[r[0]] <= OFF_LINE_M and offsets[r[-1]] >= -OFF_LINE_M]
    if not near:
        return np.nan
    run = max(near, key=len)
    if run[0] == 0 or run[-1] == len(road) - 1:
        return np.nan                           # (it goes on past the sample: a car park, a bare field)
    width = (run[-1] - run[0] + 1) * ACROSS_M
    return width if LEAST_M <= width <= MOST_M else np.nan


def _trend(widths):
    """Each cross-section's width as its neighbourhood reads it (median of five), NaN where none is read. Pure."""
    out = np.full(len(widths), np.nan)
    for i in range(len(widths)):
        near = widths[max(i - 2, 0):i + 3]
        near = near[np.isfinite(near)]
        if len(near):
            out[i] = np.median(near)
    return out


def _pieces(wide):
    """Cuts a division where its road opens up and closes again: [(first, end), ...], wide (n,) bool per cross-section.
    Only widening cuts: what hides part of a road (a tree, its shadow) makes it read narrow, never wide. Pure."""
    edges = np.flatnonzero(np.diff(wide.astype(int))) + 1
    runs = [(a, b) for a, b in zip(np.r_[0, edges], np.r_[edges, len(wide)]) if wide[a] and b - a >= PIECE]
    cuts = [0]
    for a, b in runs:
        cuts += [c for c in (a, b) if c - cuts[-1] >= PIECE and len(wide) - c >= PIECE]
    return list(zip(cuts, cuts[1:] + [len(wide)]))


def _arc(route):
    """The route in metres about its first point, and each point's distance along it. Pure."""
    ll = np.asarray(route, np.float64)
    scale = np.array([M_PER_DEG, M_PER_DEG * math.cos(math.radians(ll[0, 0]))])
    xy = (ll - ll[0]) * scale
    return ll, xy, np.r_[0.0, np.linalg.norm(np.diff(xy, axis=0), axis=1).cumsum()], scale


def measure(route, division_m, sample, progress=None):
    """[{"start": [lat, lon], "end": [lat, lon], "metres": width, "confidence": 0..1}, ...] of the route's divisions of
    about division_m. sample(lat, lon) -> rgb is the photo (photo()). ValueError where no road can be read."""
    ll, xy, arc, scale = _arc(route)
    length = float(arc[-1])
    if length < 2 * STEP_M:
        raise ValueError("The route is too short")
    if length > MAX_ROUTE_M:
        raise ValueError(f"Widths are measured on routes up to {MAX_ROUTE_M / 1000:.0f} km")
    stations = np.arange(STEP_M / 2, length, STEP_M)
    at = np.column_stack([np.interp(stations, arc, xy[:, k]) for k in (0, 1)])
    ahead = np.column_stack([np.interp(np.minimum(stations + 4, length), arc, xy[:, k])
                             - np.interp(np.maximum(stations - 4, 0), arc, xy[:, k]) for k in (0, 1)])
    ahead /= np.maximum(np.linalg.norm(ahead, axis=1, keepdims=True), 1e-9)
    normal = np.column_stack((-ahead[:, 1], ahead[:, 0]))
    offsets = np.arange(-HALF_M, HALF_M + ACROSS_M / 2, ACROSS_M)
    points = at[:, None] + normal[:, None] * offsets[None, :, None]          # (s, a, north and east)
    geo = ll[0] + points / scale
    features = _features(sample(geo[..., 0], geo[..., 1]))
    far = np.abs(offsets) >= BESIDE_M
    seed = np.abs(offsets) <= SEED_M
    centre = features[:, seed].reshape(-1, features.shape[-1])
    # Asphalt and concrete are grey: the line's pixels under leaves or on a verge teach nothing. A road with little
    # grey on it (gravel, earth) is learned from whatever lies nearest its usual colour.
    on_line = centre[:, 6] < GREY
    if on_line.mean() < 0.3:
        off = np.linalg.norm(centre[:, :3] - np.median(centre[:, :3], axis=0), axis=1)
        on_line = off <= np.percentile(off, 60)
    centre = centre[on_line]
    train = np.concatenate((centre, features[:, far].reshape(-1, features.shape[-1])))
    label = np.zeros(len(train), bool)
    label[:len(centre)] = True
    pick = np.random.default_rng(0).choice(len(train), min(len(train), 20000), replace=False)
    road_at = _learn(train[pick], label[pick])
    # a road the classifier cannot tell from the fields beside it is none
    if road_at(centre).mean() - road_at(train[~label]).mean() < TOLD_APART:
        raise ValueError("The road cannot be told from the ground beside it on the aerial photo")
    probability = road_at(features)
    # a section is read with its two neighbours: one odd row of pixels changes nothing
    smooth = probability.copy()
    smooth[1:-1] = (probability[:-2] + probability[1:-1] + probability[2:]) / 3
    widths = np.array([_run(row > 0.5, offsets) for row in smooth])
    # the line itself must look like road where a width is read
    widths[smooth[:, seed].mean(1) < 0.5] = np.nan
    if np.isfinite(widths).mean() < 0.15:
        raise ValueError("No road can be read from the aerial photo here")
    count = max(1, int(round(length / max(float(division_m), 10.0))))
    trend = _trend(widths)
    edges = np.linspace(0.0, length, count + 1)
    whole = [np.flatnonzero((stations >= a) & (stations < b)) for a, b in zip(edges, edges[1:])]
    wide = trend > np.nanmedian(widths) + WIDER_M
    cut = [here[a:b] for here in whole for a, b in _pieces(wide[here])]
    if count < len(cut) <= usermarks.MAX_MARKS:
        edges = np.r_[0.0, [stations[here[0]] - STEP_M / 2 for here in cut[1:]], length]
        whole = cut
    count = len(whole)
    found, sure = np.full(count, np.nan), np.zeros(count)
    for i, here in enumerate(whole):
        read = widths[here][np.isfinite(widths[here])]
        if not len(read):
            continue
        share = len(read) / len(here)
        spread = float(np.subtract(*np.percentile(read, [75, 25]))) / float(np.median(read))
        sure[i] = share * max(0.0, 1.0 - spread)
        if share >= ENOUGH and sure[i] >= SURE:         # (few or scattered readings: a junction, a yard)
            found[i] = np.median(read)
    known = np.flatnonzero(np.isfinite(found))
    if not len(known):
        raise ValueError("No road can be read from the aerial photo here")
    middle = (edges[:-1] + edges[1:]) / 2
    guessed = np.interp(middle, middle[known], found[known])
    ends = [ll[0] + np.array([np.interp(e, arc, xy[:, 0]), np.interp(e, arc, xy[:, 1])]) / scale for e in edges]
    lo, hi = usermarks.WIDTH_M
    out = [{"start": ends[i].tolist(), "end": ends[i + 1].tolist(),
            "metres": round(float(np.clip(guessed[i], lo, hi)) * 2) / 2,
            "confidence": round(float(sure[i] if np.isfinite(found[i]) else min(sure[i], ENOUGH - 0.01)), 2)}
           for i in range(count)]
    out[0]["start"] = [float(v) for v in route[0]]
    return out


def estimate(route, division_m, roads):
    """measure()'s parts from the map's roads ((line [[lat, lon], ...], width m), ...) instead of a photo: each division
    takes the usual width of the road it runs along. ValueError where the map has none."""
    ll, xy, arc, scale = _arc(route)
    length = float(arc[-1])
    if length < 2 * STEP_M or length > MAX_ROUTE_M:
        raise ValueError(f"Widths are found on routes up to {MAX_ROUTE_M / 1000:.0f} km")
    stations = np.arange(STEP_M / 2, length, STEP_M)
    at = np.column_stack([np.interp(stations, arc, xy[:, k]) for k in (0, 1)])
    ahead = np.gradient(at, axis=0) if len(at) > 1 else np.diff(xy[[0, -1]], axis=0)
    ahead /= np.maximum(np.linalg.norm(ahead, axis=1, keepdims=True), 1e-9)
    lines = [(np.asarray(line, np.float64) - ll[0]) * scale for line, _ in roads]
    if not lines:
        raise ValueError("The map data has no road along this route. Set the widths by hand.")
    far, _ = widthwarp._nearest(at, lines, ahead)
    known = np.isfinite(far.min(0))
    if not known.any():
        raise ValueError("The map data has no road along this route. Set the widths by hand.")
    widths = np.full(len(stations), np.nan)
    widths[known] = np.asarray([w for _, w in roads], np.float64)[np.argmin(far, axis=0)[known]]
    count = max(1, int(round(length / max(float(division_m), 10.0))))
    edges = np.linspace(0.0, length, count + 1)
    found = np.full(count, np.nan)
    for i, (a, b) in enumerate(zip(edges, edges[1:])):
        here = widths[(stations >= a) & (stations < b)]
        here = here[np.isfinite(here)]
        if len(here):
            found[i] = np.median(here)
    middle = (edges[:-1] + edges[1:]) / 2
    have = np.isfinite(found)
    found = np.interp(middle, middle[have], found[have])
    ends = [ll[0] + np.array([np.interp(e, arc, xy[:, 0]), np.interp(e, arc, xy[:, 1])]) / scale for e in edges]
    lo, hi = usermarks.WIDTH_M
    out = [{"start": ends[i].tolist(), "end": ends[i + 1].tolist(), "metres": round(float(np.clip(found[i], lo, hi)) * 2) / 2,
            "confidence": ESTIMATE} for i in range(count)]
    out[0]["start"] = [float(v) for v in route[0]]
    return out


def _map_roads(points, cache):
    """The map data's carriageways near the route with the widths the generator builds them: (line [[lat, lon]], m)."""
    import mapcells
    import mapdata
    import netfetch
    import roads
    data = mapdata.MapData(cache, fetcher=netfetch.Fetcher(offline=False))
    lat, lon = np.asarray(points, np.float64).T
    out = []
    for key in mapcells.cells_near_points(lat, lon, 0.0002, 0.0002):
        cell = data.cell(key, layers=("roads",), kind="demand")
        features = cell.layers.get("roads")
        if features is None or not len(features):
            continue
        xy = features.xy_in(cell.frame)
        for i, spec in enumerate(roads.road_specs(features)):
            if spec is None or spec.kind not in ("paved", "cobble", "gravel", "dirt"):
                continue
            for part in features.parts(i, xy):
                if part and len(part[0]) > 1:
                    e, n = np.asarray(part[0], np.float64)[:, :2].T
                    la, lo, _ = cell.frame.enu_to_geodetic(e, n, np.zeros(len(e)))
                    out.append((np.column_stack((la, lo)).tolist(), float(spec.width)))
    return out


def aerial(at, cache=None):
    """{"tiles": url, "photo": attribution} of the orthophoto at [lat, lon], to lay under the map; ValueError without one."""
    try:
        lat, lon = float(at[0]), float(at[1])
    except (TypeError, ValueError, IndexError):
        raise ValueError("A place is needed") from None
    name = source_at(lat, lon, cache and os.path.join(cache, "width"))
    if name is None:
        raise ValueError("No aerial photo sharp enough covers this place")
    url, who = imagery_regional.REGIONAL[name][:2]
    return {"tiles": url.replace("{ty}", "{-y}"), "photo": who}


def for_route(route, division_m, cache, user_agent="map2lap"):
    """measure() for an API request: {"parts": [...], "photo": attribution, "tiles": url}, or where no photo can be read
    {"parts": [...], "estimated": True} from the map's roads (cache: the build's cache folder); ValueError for what is no
    request or has neither."""
    try:
        points = [[float(a), float(b)] for a, b in route]
        division = float(division_m)
    except (TypeError, ValueError):
        raise ValueError("A route and a division length are needed") from None
    if not 2 <= len(points) <= 20_000 or not all(abs(a) <= 85 and abs(b) <= 180 for a, b in points) or not 10 <= division <= 1000:
        raise ValueError("A route and a division length of 10-1000 m are needed")
    name = source_at(*points[len(points) // 2], os.path.join(cache, "width"))
    if name is not None:
        try:
            return {"parts": measure(points, division, photo(name, os.path.join(cache, "width"), user_agent=user_agent)),
                    "photo": imagery_regional.REGIONAL[name][1],
                    "tiles": imagery_regional.REGIONAL[name][0].replace("{ty}", "{-y}")}
        except ValueError as error:
            if "read" not in str(error) and "told" not in str(error):
                raise
    try:
        return {"parts": estimate(points, division, _map_roads(points, cache)), "estimated": True}
    except OSError as error:
        raise ValueError(f"The map data could not be downloaded: {error}") from None
