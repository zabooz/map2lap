"""Track Studio reference pictures and width proposals. Only the regional orthophoto catalogue is queried."""
import base64
from concurrent.futures import ThreadPoolExecutor
from functools import cache
import io
from pathlib import Path
import threading

import numpy as np
from PIL import Image

from app import mapcache
from app.paths import include_engine

include_engine()
import geodesy
import imagery
import imagery_regional
import netfetch
import widthmeasure

# At most 64 cross sections of five numbers, including room for unrounded coordinates.
MAX_BODY = 16384
# Six parallel tiles shared by the overlay and all measurement requests, like the map data reader.
_POOL = ThreadPoolExecutor(6, thread_name_prefix="studio-photo")
_LOCKS = [threading.Lock() for _ in range(64)]
# The closest photo zoom has 30 cm pixels at the equator. Overviews need only coarse tiles.
ZOOM = 19
MIN_ZOOM = 10
_SOURCES = tuple(imagery.SOURCES[name] for name in imagery_regional.REGIONAL)


@cache
def _photos():
    """Share the build's raw tiles, per-host limits and cached misses between operations."""
    root = Path(mapcache.CACHE)
    return imagery.Imagery(root / "imagery", chain=_SOURCES, fetcher=netfetch.Fetcher(stats_dir=root / "netstats"))


def _read(source, z, x, y, levels):
    """The requested tile or its part of a coarser tile, rejecting empty coverage."""
    try:
        # The overlay and the analysis often want the same tile at the same time.
        with _LOCKS[hash((source.name, z, x >> levels, y >> levels)) % len(_LOCKS)]:
            data = _photos().raw(source, z, x >> levels, y >> levels)
        if not data:
            return
        with Image.open(io.BytesIO(data)) as picture:
            if picture.size != (256, 256):
                return
            image = picture.convert("RGB")
            if "A" in picture.getbands() or "transparency" in picture.info:
                alpha = picture.convert("RGBA").getchannel("A")
                image.paste((0, 0, 0), mask=alpha.point(lambda x: 255 if x == 0 else 0))
        if levels:
            size = 256 >> levels
            left, top = x * size % 256, y * size % 256
            image = image.crop((left, top, left+size, top+size)).resize((256, 256), Image.Resampling.BILINEAR)
        if not imagery.is_uniform(np.asarray(image)):
            return image
    except (OSError, ValueError, Image.DecompressionBombError):
        return None


def _tile(key):
    """An attributed photo for a validated XYZ key. Overlapping country boxes often return blank images."""
    z, x, y = key
    for source in _SOURCES:
        if imagery.in_bounds(source, z, x, y):
            # Two coarser levels still separate the edges of an ordinary road. Never use a symbolic map.
            for level in range(min(2, z - MIN_ZOOM) + 1):
                image = _read(source, z-level, x, y, level)
                if image is not None:
                    return image, source, z-level


def aerial(body):
    """One bounded slippy-map tile as an attributed JPEG, or no coverage."""
    key = body.get("tile") if isinstance(body, dict) else None
    if not (isinstance(key, list) and len(key) == 3 and all(type(v) is int for v in key)
            and MIN_ZOOM <= key[0] <= ZOOM and all(0 <= v < 1 << key[0] for v in key[1:])):
        raise ValueError("Invalid aerial tile.")
    found = _POOL.submit(_tile, key).result()
    if not found:
        return {"photo": None}
    image, source, _ = found
    out = io.BytesIO()
    image.save(out, "JPEG", quality=92)
    return {"photo": base64.b64encode(out.getvalue()).decode("ascii"),
            "source": source.name, "credit": source.attribution}


def _numbers(values, count):
    """A fixed-size finite geographic row. Pure."""
    return isinstance(values, list) and len(values) == count and all(
        type(v) in (int, float) and abs(v) <= 1_000_000 for v in values)


def _path(body):
    """Validate a contiguous stretch before it can request any pictures. Pure."""
    geo = body.get("geo") if isinstance(body, dict) else None
    if not _numbers(geo, 2) or abs(geo[0]) > 90 or abs(geo[1]) > 180:
        raise ValueError("Invalid geographic anchor.")
    spans = body.get("spans")
    if not (isinstance(spans, list) and 1 <= len(spans) <= 8 and
            all(isinstance(s, list) and 3 <= len(s) <= 8 and all(_numbers(row, 5) for row in s) for s in spans)):
        raise ValueError("Invalid width samples.")
    rows = np.array([r for span in spans for r in span], np.float64)
    x, y, dx, dy, width = rows.T
    # Studio samples about every 3 m. Reject arbitrary collections of distant points and non-unit tangents.
    if (np.max(np.hypot(np.diff(x), np.diff(y))) > 6 or np.max(np.abs(np.hypot(dx, dy)-1)) > .01
            or width.min() <= 0 or width.max() > 100):
        raise ValueError("Invalid road cross section.")
    return geo, rows, [len(span) for span in spans]


def _pixels(image):
    """Mask blank areas in partial tiles, keeping narrow white paint. Pure."""
    rgb = np.asarray(image)
    for data in (rgb, 255-rgb):
        gap = imagery.nodata_mask(data)
        if gap is not None:
            rgb = rgb.copy()
            rgb[gap] = 0
    return rgb


def _sample(lat, lon):
    """Read the photo pixels at the given WGS84 positions, leaving missing samples black."""
    # Near the poles a z19 tile covers only a few metres. Match the spacing of the crossings instead.
    centre = float(np.mean(lat))
    zoom = imagery.zoom_for(centre, widthmeasure.STEP, ZOOM)
    px, py = imagery.mercator_px(np.clip(lat, -imagery.MAX_LAT, imagery.MAX_LAT), lon, zoom)
    x = np.floor(px).astype(np.int64) % (256 << zoom)
    y = np.floor(py).astype(np.int64)
    tx, ty = x // 256, y // 256
    valid = (abs(lat) < imagery.MAX_LAT) & (ty >= 0) & (ty < 1 << zoom)
    keys = sorted(set(zip(tx[valid].tolist(), ty[valid].tolist())))
    # Bound even an irregular collection of crossings to a few tiles per 20 m stretch.
    if len(keys) > 48:
        raise ValueError("This stretch needs too many aerial tiles.")
    rgb = np.zeros(x.shape + (3,), np.uint8)
    coarse = np.zeros(len(x), bool)
    credits = set()
    for (a, b), found in zip(keys, _POOL.map(_tile, [(zoom, *k) for k in keys])):
        if found:
            image, source, level = found
            credits.add(source.attribution)
            take = valid & (tx == a) & (ty == b)
            rgb[take] = _pixels(image)[y[take] % 256, x[take] % 256]
            # More than half a metre per original pixel can shift the two edges by a metre together.
            if imagery.ground_res(centre, level) > .5:
                coarse |= take.any(axis=1)
    return rgb, sorted(credits), coarse


def widths(body):
    """One Studio section's local training window. Studio y points south, the frame's northing points north."""
    geo, rows, sizes = _path(body)
    x, y, dx, dy, expected = rows.T
    across = widthmeasure.OFFSETS
    east = x[:, None] - dy[:, None] * across
    north = -y[:, None] - dx[:, None] * across
    lat, lon, _ = geodesy.EnuFrame(*geo).enu_to_geodetic(east, north)
    rgb, credits, coarse = _sample(lat, lon)
    readings = widthmeasure.measure(rgb, expected, sizes)
    start = 0
    for reading, size in zip(readings, sizes):
        if reading and coarse[start:start+size].any():
            reading["confidence"] = min(.6, reading["confidence"])
        start += size
    return {"readings": readings, "credits": credits}
