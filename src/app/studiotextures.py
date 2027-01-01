"""The pictures of a Track Studio export as DDS for AC.

The page draws them as PNG, which the graphics card holds with four bytes per pixel. BC7 takes one, and keeps four independent channels, so
the masks of the ground can use it as well. Finished ones stay in the cache under the content of their PNG: a design's scans are the same in
every export. The folder belongs to the build cache (mapcache), which limits its size.

Leaves are cut out by their alpha. Averaged over a distance it lies in between, and AC draws that as a screen door. dds_colour keeps it
all or nothing, with as many leaves in each mip level, as for models from the Library.

A request and its answer are a count, the size of each picture and then the pictures, all numbers as little-endian uint32. The highest bit of
a size in a request (LEAVES) marks a picture of leaves.
"""
import hashlib
import io
import os
from pathlib import Path
import struct
import tempfile
import threading

import numpy as np
from PIL import Image

from app import settings
from app.paths import ROOT
from track import parallel
from track.textures import dds_colour, dds_mipmaps

PREPARATION = 1                 # (raise it when encode writes other bytes for the same picture)
CACHE = Path(ROOT, "cache", "studio-textures", str(PREPARATION))
MAX_BYTES = 1 << 30
MAX_SIDE = 8192
# One column of 4 × 4 blocks, no taller than a texture. Each row has a pair
# of compressed blocks (at most 16 bytes each) and sixteen coverage bytes.
MAX_VERGE = 1 + MAX_SIDE // 4 * (2 * 16 + 16)
LEAVES = 1 << 31
CUTOFF = .4                     # (ksAlphaRef of leaves in ui/src/studio/export/kn5.ts)
POOL_FROM = 4 << 20             # Pixels. Below them one process is done before others have started.
_making = threading.Lock()


def verge(body):
    """Keep the original pixels of paths at a road edge. Pure.

    One BC format byte, then original block, bank block and 4 × 4 coverage per row.
    All dimensions come from the bounded byte count, never an embedded image header.
    """
    code = body[0] if body else 0
    width = 8 if code == 1 else 16
    count, rest = divmod(len(body) - 1, 2 * width + 16)
    if code not in (1, 3, 7) or not 0 < count <= MAX_SIDE // 4 or rest:
        raise ValueError("Invalid ground picture blocks.")
    rows = np.frombuffer(body, np.uint8, offset=1).reshape(count, -1)
    size = (4, count * 4)

    def column(start):
        return Image.frombytes("RGBA", size, rows[:, start:start + width].tobytes(), "bcn", (code, "BC" + str(code)))

    mask = Image.frombytes("L", size, rows[:, -16:].tobytes())
    pixels = Image.composite(column(0), column(width), mask)
    # Each block already belongs to one mip level. A four-pixel-wide column
    # stops the normal DDS encoder after that level.
    # An edited tile can carry gloss in alpha. The ordinary opaque BC7 tiles
    # decode to 254 or 255 even without it. Keep their opaque colour modes.
    if code == 7:
        pixels.putalpha(pixels.getchannel("A").point([*range(254), 255, 255]))
    return dds_mipmaps(pixels, alpha=code != 1, bc7=code == 7)[148 if code == 7 else 128:]


def encode(raw, leaves=False):
    """One PNG with every mip level: leaves as BC3, anything else as BC7, which are of one size. There each channel is averaged on its
    own: the alpha of a mask is a fourth weight. Pure."""
    with Image.open(io.BytesIO(raw), formats=("PNG",)) as image:
        # dds_colour halves its sides down to one.
        if leaves and all(side & (side - 1) == 0 for side in image.size):
            return dds_colour(np.asarray(image.convert("RGBA")), "MASK", CUTOFF)
        return dds_mipmaps(image, alpha=True, smallest=1, independent=True, bc7=True, linear=True)


def _pixels(raw):
    """How many pixels a PNG has. A graphics card takes compressed pictures only in whole blocks of 4 × 4. Pure."""
    try:
        with Image.open(io.BytesIO(raw), formats=("PNG",)) as image:
            width, height = image.size
    except (OSError, Image.DecompressionBombError) as error:
        raise ValueError("Could not read a picture of this track") from error
    if width % 4 or height % 4 or max(width, height) > MAX_SIDE:
        raise ValueError("A picture of this track has a size that cannot be compressed")
    return width * height


def _pictures(body):
    """The pictures of a request, each with whether it shows leaves. Pure."""
    count = struct.unpack_from("<I", body)[0] if len(body) >= 4 else 0
    at = 4 * (count + 1)
    if not count or at > len(body):
        raise ValueError("The pictures of this track are incomplete")
    marked = struct.unpack_from(f"<{count}I", body, 4)
    sizes = [size & ~LEAVES for size in marked]
    if at + sum(sizes) != len(body):
        raise ValueError("The pictures of this track are incomplete")
    out = []
    for size, mark in zip(sizes, marked):
        out.append((body[at:at + size], bool(mark & LEAVES)))
        at += size
    return out


def _store(path, data):
    """Write a whole file or none."""
    path.parent.mkdir(parents=True, exist_ok=True)
    handle, temporary = tempfile.mkstemp(dir=path.parent)
    with os.fdopen(handle, "wb") as file:
        file.write(data)
    os.replace(temporary, path)


def _encoded(pictures):
    """encode for each picture, in several processes where that is faster (the encoder keeps Python's lock)."""
    pixels = [_pixels(raw) for raw, _ in pictures]
    cores = max(1, round((os.cpu_count() or 2) * settings.load()["cores"] / 100))
    count = 1 if sum(pixels) < POOL_FROM else min(parallel.workers(len(pictures), .5), cores)
    if count == 1:
        return [encode(*picture) for picture in pictures]
    # The largest first, so that none is left over at the end.
    order = sorted(range(len(pictures)), key=lambda i: -pixels[i])
    with parallel.pool(count) as pool:
        made = dict(zip(order, pool.map(encode, *zip(*(pictures[i] for i in order)))))
    return [made[i] for i in range(len(pictures))]


def compress(body):
    """The answer to a request of the page. ValueError for one that is broken."""
    pictures = _pictures(body)
    names = [hashlib.sha256(raw).hexdigest() + ("-leaves.dds" if leaves else ".dds") for raw, leaves in pictures]
    with _making:
        done = {}
        for name in names:
            try:
                done[name] = (CACHE / name).read_bytes()
                os.utime(CACHE / name)        # (the cache drops the oldest files first)
            except OSError:
                pass
        missing = {name: picture for name, picture in zip(names, pictures) if name not in done}
        for name, data in zip(missing, _encoded(list(missing.values())) if missing else ()):
            done[name] = data
            _store(CACHE / name, data)
    files = [done[name] for name in names]
    return struct.pack(f"<{len(files) + 1}I", len(files), *map(len, files)) + b"".join(files)
