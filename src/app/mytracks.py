"""The tracks this program built in the AC folder (generator page, tab "My tracks").

Every build stores its settings as data/map2lap.json in the track folder (generator.build), so "Rebuild" can build it
again with the current release, even after the temporary data is gone. Tracks from before map2lap.json existed don't
have the file: while their work folder is still there (out/tracks/<name>/tiles/anchor.json), it is filled in from it.

    {"version" (the app, version.VERSION), "track_version" (version.TRACK_VERSION; before 0.3.3 only "version", which
     was the same; both missing on filled-in ones), "title", "points": [[lat, lon], ...] (route; area: []),
     "width": m or None, "area": [S, W, N, E] or None, "length_m", "area_m": [east, north] or None, "tiles",
     "built": Unix time, "line": [[lat, lon], ...] or None, "route_end": the end of the route or lap
     (data/map2lap_route.txt) or None, "data": {"overture": release, "osm": the tags file's ETag} (generator.
     data_versions), "kind": "circuit" for explicitly built circuits, "timing": {"line_m", "sector_m", "twice"} for circuit timing
     measured on the built lap, "code": its track code (trackcode; listing fills it in for builds without one), "edits": what the Editor's
     last Save of it was made of (trackcopy.save), none on a build}
"""
import json
import os
import threading
import time

from app import buildoptions, trackcode, version
from app.paths import ROOT

FILE = os.path.join("data", "map2lap.json")
MUSIC_FILE = os.path.join("data", "map2lap_music.json")
AUTHORS = ("Map2Lap", "ac-export")      # (ui_track.json: the authors our tracks carry)
LINE_MAX = 2000                         # points of the route shown on the map, at most


def thin(latlon, n=LINE_MAX):
    """At most about n points of the line (the end always included), to 6 decimals."""
    pts = [list(p) for p in latlon]
    if not pts:
        return []
    out = pts[::max(1, -(-len(pts) // n))]
    if out[-1] != pts[-1]:
        out.append(pts[-1])
    return [[round(a, 6), round(b, 6)] for a, b in out]


def save(root, info):
    path = os.path.join(root, FILE)
    new = f"{path}.{os.getpid()}.{threading.get_ident()}.tmp"  # (own name per saver; renamed when whole)
    try:
        with open(new, "w", encoding="utf-8") as f:
            json.dump(info, f, ensure_ascii=False)
        for attempt in range(20):
            try:
                os.replace(new, path)
                break
            except PermissionError:     # (Windows: not while another process has the file open)
                if attempt == 19:
                    raise
                time.sleep(0.05)
    finally:
        if os.path.exists(new):
            os.remove(new)


def circuit_timing(timing):
    """The placed start/finish and sector metres and twice-driven spans from a circuit anchor's timing. Pure."""
    return {key: timing[key] for key in ("line_m", "sector_m", "twice") if timing and key in timing}


def load(track_dir):
    """The track's saved settings (or filled in from its work folder); None: none, or a file that cannot be read."""
    try:
        with open(os.path.join(track_dir, FILE), encoding="utf-8") as f:
            info = json.load(f)
        if not isinstance(info, dict):
            return None
        edits = info.get("edits")
        if edits is not None:
            if not isinstance(edits, dict):
                return None
            if edits.get("source") is not None and not isinstance(edits["source"], str):
                return None
        return info
    except FileNotFoundError:
        pass
    except (OSError, ValueError, RecursionError):
        return None             # (there but unreadable: filling it in would overwrite the Editor's recipe)
    info = _from_work(track_dir)
    if info is not None:
        try:
            save(track_dir, info)
        except OSError:
            pass
    return info


def is_circuit(track_dir):
    """Whether the installed track directory describes a Circuit or a song's Highway, which is a closed loop too."""
    info = load(track_dir)
    if isinstance(info, dict):
        return _kind(info) == "circuit"
    try:
        with open(os.path.join(track_dir, MUSIC_FILE), encoding="utf-8") as f:
            return json.load(f).get("kind") in ("circuit", "highway")
    except (OSError, ValueError, AttributeError):
        return False


def has_lanes(track_dir):
    """Whether the installed track directory is a drawing of Track Studio with lanes for traffic."""
    info = load(track_dir)
    return bool(isinstance(info, dict) and info.get("studio") and info.get("lanes"))


def _from_work(track_dir):
    name = os.path.basename(track_dir)
    try:
        with open(os.path.join(ROOT, "out", "tracks", name, "tiles", "anchor.json"), encoding="utf-8") as f:
            anc = json.load(f)
        with open(os.path.join(track_dir, "ui", "ui_track.json"), encoding="utf-8") as f:
            ui = json.load(f)
    except (OSError, ValueError):
        return None
    if ui.get("author") not in AUTHORS or "points" not in anc or not os.path.isdir(os.path.join(track_dir, "data")):
        return None
    import numpy as np
    import generator            # (BeamNG.Earth's geodesy)
    frame = generator.geodesy.EnuFrame(anc["lat"], anc["lon"])
    area, area_m, line = anc.get("area"), None, None
    if area:
        s, w, n, e = area
        ce, cn, _ = frame.geodetic_to_enu(np.array([s, n]), np.array([w, e]), np.zeros(2))
        area_m = [float(ce[1] - ce[0]), float(cn[1] - cn[0])]
    elif anc.get("route"):
        xy = np.asarray(anc["route"], float)
        la, lo, _ = frame.enu_to_geodetic(xy[:, 0], xy[:, 1], np.zeros(len(xy)))
        line = thin(zip(np.asarray(la).tolist(), np.asarray(lo).tolist()))
    kn5 = os.path.join(track_dir, name + ".kn5")
    info = {"title": ui.get("name") or name, "points": anc["points"] or [], "width": None if area else anc.get("width"),
            "area": area, "length_m": anc.get("length_m", 0.0), "area_m": area_m, "tiles": len(anc["tiles"]),
            "built": os.path.getmtime(kn5) if os.path.exists(kn5) else None, "line": line, **buildoptions.checked(anc)}
    if anc.get("routed_streets"):
        info["routed_streets"] = anc["routed_streets"]
    if _kind(anc) == "circuit":
        info.update(kind="circuit", route_end=len(anc["route"]) - 1, timing=circuit_timing(anc.get("timing")))
    return info


def can_build(root):
    """Whether a map build can replace root. Never mistake a corrupt recipe for an older track."""
    if os.path.islink(root) or os.path.isjunction(root) or os.path.lexists(os.path.join(root, MUSIC_FILE)):
        return False
    if os.path.lexists(os.path.join(root, FILE)):
        info = load(root)
        return (info is not None and not any(info.get(k) for k in ("studio", "kunos", "official"))
                and not (info.get("edits") or {}).get("source"))
    try:
        with open(os.path.join(root, "ui", "ui_track.json"), encoding="utf-8") as f:
            return json.load(f).get("author") in AUTHORS
    except FileNotFoundError:
        # Treat an inaccessible directory as occupied. os.walk normally skips these silently.
        def failed(error):
            raise error
        try:
            return not any(files for _, _, files in os.walk(root, onerror=failed))
        except OSError:
            return False
    except (OSError, ValueError, AttributeError, RecursionError):
        return False


def saved_in_editor(ac_path, name):
    """The title of the track name if it was saved in the Editor (its own work: no build takes its place), else None."""
    info = load(os.path.join(ac_path, "content", "tracks", name))
    return info["title"] if info and (info.get("studio") or (info.get("edits") or {}).get("source")) else None


def copy_name(ac_path, name, title):
    """Name and title for "Build as copy": name_2, "Title (2)" (the next free number, no work folder either)."""
    k = 2
    while (os.path.exists(os.path.join(ac_path, "content", "tracks", f"{name}_{k}")) or
           os.path.exists(os.path.join(ROOT, "out", "tracks", f"{name}_{k}"))):
        k += 1
    return f"{name}_{k}", f"{title} ({k})"


def free_name(ac_path, name, after=None):
    """name, or name_2, name_3 ...: the first no track and no work folder has (Save as copy in the Editor).
    after: an earlier name in this series, whose number and those before it stay used (AC keeps personal bests by name)."""
    k, new = 1, name
    if after == name or after and after.startswith(name + "_") and after[len(name) + 1:].isdecimal():
        k = 2 if after == name else int(after[len(name) + 1:]) + 1
        new = f"{name}_{k}"
    while os.path.exists(os.path.join(ac_path, "content", "tracks", new)) or os.path.exists(os.path.join(ROOT, "out", "tracks", new)):
        k += 1
        new = f"{name}_{k}"
    return new


def _kind(info):
    """The kind of a track's settings, with area or route inferred for legacy data. Pure."""
    if info.get("area"):
        return "area"
    return "circuit" if info.get("kind") == "circuit" else "route"


def _same(info):
    """Key for "the same track" (kind plus build settings; copies and originals share it). Pure."""
    settings = buildoptions.checked(info)
    pins = tuple(settings.pop("custom_pins", ()))
    options = (*settings.values(), pins)
    kind = _kind(info)
    if kind == "area":
        return ("area", *options) + tuple(round(float(v), 5) for v in info["area"])
    return (kind, *options, round(float(info.get("width") or 0), 1)) + tuple(
        (round(a, 5), round(b, 5)) for a, b in info["points"])


def listing(ac_path):
    """The tracks with settings, most recently built or saved in the Editor first: each {name, kind, kn5_bytes, outdated, current_copy, edited,
    saved (the Editor's last Save, None for a build), ...the settings but the Editor's recipe}. outdated: older track version than this release's and no copy of the same track is current
    (an old build next to a new copy no longer counts as old, it only shows its version); current_copy: that copy's title; edited:
    saved in the Editor: its own work from then on, so never old, no build can take its place and it is no current copy of a build.
    official: {id, version} of an installed official track (app/official.py), absent for the user's own."""
    tracks = os.path.join(ac_path, "content", "tracks")
    out = []
    for name in os.listdir(tracks) if os.path.isdir(tracks) else []:
        if name.startswith("."):        # (a new track not whole yet: trackcopy)
            continue
        d = os.path.join(tracks, name)
        if not (os.path.exists(os.path.join(d, FILE)) or
                os.path.exists(os.path.join(ROOT, "out", "tracks", name, "tiles", "anchor.json"))):
            continue
        info = load(d)
        if info is None:
            continue
        kn5 = os.path.join(d, name + ".kn5")
        recipe = info.pop("edits", None)
        info.pop("routed_streets", None)  # Only the saved line needs the detailed road geometry.
        independent = bool(info.get("kunos") or info.get("studio"))
        if independent:
            # Studio layouts and imported Kunos tracks have no map settings to rebuild from.
            info = {"points": [], "line": None, "area": None, **info}
        edited = bool(isinstance(recipe, dict) and recipe.get("source")) or independent
        out.append({**info, "name": name, "kind": _kind(info), "kn5_bytes": os.path.getsize(kn5) if os.path.exists(kn5) else None,
                    "edited": edited, "saved": (recipe or {}).get("saved") if edited else None})
    current = {}
    for t in out:
        t["track_version"] = t.get("track_version", t.get("version"))
        if t.get("area") or len(t.get("points") or []) >= 2:
            t["code"] = trackcode.encode(t)
    # An official track (app/official.py) is finished as published: never old, and no current copy of a user's build.
    for t in out:
        if not version.outdated(t["track_version"]) and t["kn5_bytes"] and not t["edited"] and not t.get("official"):
            current.setdefault(_same(t), t["title"])
    for t in out:
        old = version.outdated(t["track_version"]) and not t["edited"] and not t.get("official")
        t["current_copy"] = current.get(_same(t)) if old else None
        t["outdated"] = old and t["current_copy"] is None
    return sorted(out, key=lambda t: -(t["saved"] or t.get("built") or 0))
