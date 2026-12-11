"""OSM place-name selection and immutable lettering for Austrian town signs in the Editor."""
import functools
import hashlib
import json
import math
from pathlib import Path
import secrets

import numpy as np

from app import mytracks, objectlibrary, placement, trackview
from scenery import townsignasset

KEY = townsignasset.KEY


def is_sign(meta):
    """Whether a retained or Library model uses the Austrian town-sign template. Pure."""
    return meta.get("builtin", {}).get("name") == KEY


@functools.lru_cache(maxsize=8)
def _places(path, revision):
    data = json.loads(path.read_bytes())
    if data["version"] != 1:
        raise ValueError("Unsupported settlement list")
    return data["places"]


@functools.lru_cache(maxsize=1)
def _cached_map(cache):
    import mapdata
    import netfetch
    return mapdata.MapData(str(cache), fetcher=netfetch.Fetcher(offline=True))


@functools.lru_cache(maxsize=32)
def _cached_places(cache, anchor, east, north, reach, stamp):
    """Read one neighbourhood from cached OSM ranges in a single spatial query; unwrap date-line bounds."""
    import geodesy
    frame = geodesy.EnuFrame(*anchor)
    x0, n0 = east * reach, north * reach
    # The central square serves repeated clicks. Its halo includes even a city's full place reach.
    x = np.array([x0-reach, x0+2*reach, x0-reach, x0+2*reach])
    n = np.array([n0-reach, n0-reach, n0+2*reach, n0+2*reach])
    lat, lon, _ = frame.enu_to_geodetic(x, n, 0)
    west, east = float(lon.min()), float(lon.max())
    spans = [(west, east)] if east - west < 180 else [(east, 180.), (-180., west)]
    md = _cached_map(cache)
    rows = [r for left, right in spans for r in md.settlements_area((left, float(lat.min()), right, float(lat.max())))]
    if not rows:
        return []
    lo, la, kinds, names = zip(*rows)
    e, n, _ = frame.geodetic_to_enu(np.asarray(la), np.asarray(lo), 0)
    return list(zip(e, n, kinds, names))


def nearby(ac, name, at):
    """Choose the settlement within its OSM place reach at the clicked AC coordinates."""
    import townsigns
    folder = Path(trackview.kn5_path(ac, name)).parent
    places = folder / "data/map2lap_settlements.json"
    if places.is_file():
        local = _places(places, trackview._revision(places.stat()))
        match = townsigns.nearest_place(np.array([[at[0], at[2]]]), local)
        if match:
            return match
    # Older builds can share the generator's local map cache. Keep pointer clicks independent of network access.
    cache = Path(mytracks.ROOT, "cache")
    pin = cache / "mapdata/raw/settlements/pinned"
    if not pin.is_file():
        return None
    anchor, _ = trackview._route(folder)
    if not anchor:
        area = (mytracks.load(folder) or {}).get("area")
        if not area:
            return None
        anchor = [(area[0] + area[2]) / 2, (area[1] + area[3]) / 2]
    x, n = at[0], -at[2]
    reach = max(townsigns.REACH_M.values())
    places = _cached_places(cache, tuple(anchor), math.floor(x / reach), math.floor(n / reach), reach, pin.stat().st_mtime_ns)
    return townsigns.nearest_place(np.array([[x, n]]), places)


def at_location(ac, name, at, template):
    """Name a newly placed sign from retained or cached OSM data, with an editable generic label in open country."""
    return _snapshot(template, nearby(ac, name, at) or "Ort")


def _snapshot(template, label):
    from app import trackmodels
    label = townsignasset.normalize_name(label)
    raw = townsignasset.named_glb(label)
    record = {**template, "name": "Austrian Town Sign", "town_name": label,
              "model": {**template["model"], "sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw)}}
    record.pop("id", None)
    return trackmodels._store_snapshot(record["library"], raw, trackmodels._digest(record), record)[0]


def rename(ac, name, now, body):
    """Prepare a relabel as one ordinary undoable model change, retaining the selected sign's pose and collision."""
    from app import builtinobjects, trackcopies, trackedits, trackmodels
    target = body["sign"]
    if not isinstance(target, str) or len(target) > 64:
        raise ValueError("Select one Austrian town sign")
    existing = next((m for m in now["models"] if m["id"] + "#0" == target), None)
    if existing:
        _, template = trackmodels.resolve(ac, name, existing["asset"])
        if not is_sign(template):
            raise ValueError("Select an Austrian town sign")
        return {"model": {**existing, "asset": _snapshot(template, body.get("town_name"))}, "placed": []}

    _, scan, objects = trackedits.context(ac, name, now["base"])
    source = trackcopies._source(None, scan, objects, target)
    details = source["details"]
    if (details.get("asset") != KEY or "turn" not in details or target in {m.get("replaces") for m in now["models"]}
            or target in {d["id"] for d in now["deleted"]} or source["sort"] in now["object_sorts"]):
        raise ValueError("Select a visible Austrian town sign")
    template = next(a for a in builtinobjects.catalogue(objectlibrary.ROOT) if is_sign(a))
    _, record = trackmodels.snapshot_description(template)
    asset = _snapshot(record, body.get("town_name"))
    new_id = "instance_" + secrets.token_hex(12)
    model = {"id": new_id, "asset": asset, "at": source["at"].tolist(), "replaces": target,
             "basis": placement.turning(details["turn"]).ravel().tolist(), "collision": template["collision"]}
    if details.get("scale", 1) != 1:
        model["scale"] = details["scale"]
    pose = trackmodels._source_pose(source, target, objects, {p["id"]: p for p in now["placed"]})
    return {"model": model, "placed": [{"id": new_id + "#0", **pose}] if pose else []}
