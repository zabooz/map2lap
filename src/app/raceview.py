"""Read the installed racing surface and scenery for spectators, directly from the files AC drives."""
from pathlib import Path

from app import mytracks, raceparking, trackview


def installed_path(ac, name):
    """KN5 of a Map2Lap track in ac, including published tracks without editor metadata."""
    root = Path(ac, "content", "tracks", name)
    path = root / (name + ".kn5")
    if not (root / mytracks.FILE).is_file() or not path.is_file():
        raise trackview.NotOurs(name)
    return path


def index(path, scan, revision):
    """Renderable meshes, materials, textures and start of the installed KN5 at path."""
    anchor, route = trackview._route(path.parent)
    masks = trackview._masks(scan["materials"])
    fields = ("name", "material", "vertices", "indices", "lod_in", "lod_out", "center", "radius")
    return {**raceparking.index(path.parent), "revision": revision, "mesh_batch": trackview.BATCH_PARTS, "start": trackview._start(scan["points"].get(trackview.START)),
            "anchor": anchor, "route": route, "objects": {},
            "treefx": (path.parent / "extension/trees/trees.txt").is_file(),
            "meshes": [{"i": i, **{k: m[k] for k in fields}} for i, m in enumerate(scan["meshes"])
                       if m["renderable"] and m["active"]],
            "materials": [trackview._material(m) for m in scan["materials"]],
            "textures": [{"name": t, "size": size, "linear": t in masks} for t, _, size in scan["textures"]]}


def asset(ac, name, kind, number, revision):
    """Index or numbered mesh/image at the requested revision of the installed racing track."""
    path = installed_path(ac, name)
    if kind == "parked":
        return raceparking.model(path.parent, int(number), revision), "model/gltf-binary"
    path, scan, current = trackview.scan_file(path)
    if kind is None:
        return index(path, scan, current), "application/json"
    if current != revision:
        raise trackview.Unreadable("The installed track changed. Reopen the 3D view.")
    if kind == "meshes":
        indices = [int(i) for i in number.split(",")]
        return trackview.scanned_mesh_batch(path, scan, indices, current), "application/octet-stream"
    read = trackview.scanned_mesh_bytes if kind == "mesh" else trackview.scanned_texture_bytes
    return read(path, scan, int(number), current), "application/octet-stream"


def trees(ac, name, model, image):
    """Installed TreeFX placements, a model or one of its embedded images."""
    path = installed_path(ac, name)
    folder = path.parent / "extension/trees"
    if model:
        file = folder / (model + ".bin")
        tree = trackview._tree_read(file, trackview._revision(file.stat()))
        if image:
            return tree["textures"][image], "image/png"
        return trackview.tree_geometry(tree), "application/json"
    from scenery import treefx
    with (folder / "trees.txt").open(encoding="utf-8-sig") as src:
        parsed = (treefx.parse(line) for line in src)
        placements = {f"trees#{i}": tree for i, tree in enumerate(filter(None, parsed))}
    return trackview.tree_positions(placements, placements, trackview._revision(path.stat()), 0, len(placements)), "application/json"
