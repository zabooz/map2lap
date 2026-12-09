"""A lobby's driving checksum: whether a joiner's build of the host's track code drives the same as the host's.

Two builds of one code on one machine are byte-identical except for build times; across CPUs numpy's dispatch
(AVX-512 against AVX2) changes some ground texture bytes and the last bit of a few AI-line floats, never the geometry
(tested 2026-12-09). So the checksum covers what AC drives on and where cars start: every kn5 node's name, a mesh's
positions, normals, UVs and triangles, a node's matrix (start, pit and timing points), and data/surfaces.ini. Not
textures, materials, the AI line (ai/) or map2lap.json.
"""
import hashlib
from pathlib import Path
import struct

import numpy as np

from track import kn5

# The vertex fields that place and shade the road; tangents follow from them.
FIELDS = ("pos", "normal", "uv")


def _update_node(f, r, h):
    """Hash one node and its children from the open kn5 f (FileReader r) into h, in file order."""
    cls = r.take("<i")
    name = r.string()
    nchildren = r.take("<i")
    r.take("<B")
    h.update(name.encode("utf-8") + b"\0")
    if cls == 1:
        h.update(f.read(64))
    elif cls == 2:
        r.take("<BBB")
        vertices = np.frombuffer(f.read(r.take("<i") * kn5.VERTEX.itemsize), kn5.VERTEX)
        for field in FIELDS:
            h.update(np.ascontiguousarray(vertices[field]).tobytes())
        h.update(f.read(r.take("<i") * 2))
        r.skip(4 + 4 + 8 + 16 + 1)  # material, layer, LOD in/out, bounding sphere, renderable
    else:
        raise ValueError(f"node class {cls} ({name}) not supported")
    for _ in range(nchildren):
        _update_node(f, r, h)


def _update_kn5(path, h):
    """Hash the node tree of the kn5 at path into h, skipping its textures and materials without loading them."""
    with open(path, "rb") as f:
        r = kn5.FileReader(f)
        if f.read(6) != b"sc6969":
            raise ValueError(f"{path.name} is not a kn5")
        if r.take("<i") > 5:
            r.take("<i")
        for _ in range(r.take("<i")):
            r.take("<i")
            r.string()
            r.skip(r.take("<i"))
        kn5._materials(r)
        _update_node(f, r, h)


def driving_checksum(track_dir):
    """SHA-256 hex of the driving geometry of the track folder track_dir: its kn5 files (not in subfolders), in
    name order, then data/surfaces.ini with CRLF read as LF."""
    track_dir = Path(track_dir)
    h = hashlib.sha256()
    for path in sorted(track_dir.glob("*.kn5")):
        h.update(struct.pack("<I", len(path.name)) + path.name.encode("utf-8"))
        _update_kn5(path, h)
    surfaces = track_dir / "data" / "surfaces.ini"
    h.update(b"surfaces.ini\0" + surfaces.read_bytes().replace(b"\r\n", b"\n"))
    return h.hexdigest()
