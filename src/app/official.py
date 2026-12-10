"""Published Map2Lap tracks: finished track folders the author published, installed from My tracks → Map2Lap.

The catalog comes from the Map2Lap site (CATALOG_URL, its docs/api.md "Map2Lap tracks"): the active tracks, each in
its released version, with the zip's downloads on GitHub (DOWNLOADS) and each part's size and SHA-256. Install
downloads the parts into a work folder, checks every byte against the catalog and every path in the zip, unpacks into
a hidden folder beside the tracks (trackcopy's TEMPORARY prefix: AC doesn't list it) and only then swaps it into
place. The folder is always m2l_<id> and carries "official": {"id", "version"} in data/map2lap.json; that marker is
what My tracks groups by, and an install never touches a folder without it (a user's own track of that name).
"""
import hashlib
import json
import os
import re
import shutil
import urllib.request
import zipfile

from app import mytracks, version

CATALOG_URL = "https://map2lap.couchcoding.at/api/tracks"
DOWNLOADS = "https://github.com/zabooz/map2lap-tracks/releases/download/"
SCHEMA = 1
ID = re.compile(r"[a-z0-9_]{1,64}")
SHA256 = re.compile(r"[0-9a-f]{64}")
KINDS = ("route", "circuit", "area")
TEMPORARY, OLD = ".map2lap_new_", ".map2lap_old_"     # (trackcopy's prefixes: mytracks.listing skips dot folders)
MAX_ENTRIES = 20000                 # (heiligenblut_short: 100 files; a city area with every tree list far below this)
UNPACK_FACTOR = 8                   # (unpacked size at most 8x the download: the zip is 68 % of the folder; more is a zip bomb)
CHUNK = 1 << 20


def parse_catalog(data):
    """The catalog's entries Map2Lap can install; entries that break a rule are left out. ValueError for another
    schema (a newer site: the list is shown as unavailable, never guessed). Pure."""
    if not isinstance(data, dict) or data.get("schema") != SCHEMA:
        raise ValueError(f"The track list has a format this Map2Lap doesn't read (schema {data.get('schema') if isinstance(data, dict) else None})")
    return [e for e in data.get("tracks") or [] if _valid(e)]


def _valid(e):
    """Whether a catalog entry is one Map2Lap can install: its folder m2l_<id>, at least one part on the tracks repo,
    each with a size and SHA-256. Pure."""
    try:
        parts = e["parts"]
        return (ID.fullmatch(e["id"]) is not None and e["folder"] == "m2l_" + e["id"]
                and isinstance(e["version"], int) and e["version"] >= 1 and e["kind"] in KINDS
                and isinstance(e["title"], str) and e["title"].strip() != "" and len(parts) >= 1
                and all(isinstance(p["url"], str) and p["url"].startswith(DOWNLOADS) and isinstance(p["size"], int)
                        and p["size"] > 0 and SHA256.fullmatch(p["sha256"]) for p in parts))
    except (KeyError, TypeError):
        return False


def fetch_catalog(timeout=10):
    """The site's catalog, checked (parse_catalog). Raises OSError offline, ValueError for an unreadable answer."""
    req = urllib.request.Request(CATALOG_URL, headers={"User-Agent": version.USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return parse_catalog(json.loads(r.read(4 << 20)))


def listing(catalog, tracks):
    """My tracks → Map2Lap: every catalog entry, as the installed track (mytracks.listing's dict, with its best lap and
    file) when it is installed, else as a track without a file (kn5_bytes None); then the installed official tracks the
    catalog no longer lists. Each gets "official": {id, version (the catalog's, else the installed), installed_version,
    update, download_bytes, description, published}. Pure."""
    mine = {t["official"]["id"]: t for t in tracks if isinstance(t.get("official"), dict) and t["official"].get("id")}
    out = []
    for e in catalog:
        have = mine.pop(e["id"], None)
        base = have or {"name": e["folder"], "title": e["title"], "kind": e["kind"], "length_m": e.get("length_m") or 0,
                        "tiles": e.get("tiles"), "kn5_bytes": None, "edited": False, "outdated": False,
                        "current_copy": None, "points": [], "line": None, "area": None, "area_m": None, "width": None,
                        "built": None, "build_files": False}      # (not installed: nothing on the map yet)
        installed = have["official"].get("version") if have else None
        out.append({**base, "official": {
            "id": e["id"], "version": e["version"], "installed_version": installed,
            "update": installed is not None and e["version"] > installed, "download_bytes": e.get("download_bytes"),
            "description": e.get("description") or "", "published": e.get("published")}})
    for t in mine.values():
        out.append({**t, "official": {"id": t["official"]["id"], "version": t["official"].get("version"),
                                      "installed_version": t["official"].get("version"), "update": False,
                                      "download_bytes": None, "description": "", "published": None}})
    return out


def _open(url):
    """The default download: the part at url through urllib, as a readable stream."""
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": version.USER_AGENT}), timeout=60)


def install(ac, entry, fetch=None, work=None, state=None):
    """Install (or update) the catalog entry into the AC folder ac: download its parts into work, check each one's
    size and SHA-256 while it arrives, join them, check the zip, unpack beside the tracks and swap the folder in.
    state gets {done, total} as bytes arrive. Raises ValueError with a message for the page; nothing of the attempt
    stays then (the installed version, if any, is untouched)."""
    state = state if state is not None else {}
    fetch = fetch or _open
    work = work or os.path.join(mytracks.ROOT, "out", "official-download", entry["id"])
    tracks = os.path.join(ac, "content", "tracks")
    target = os.path.join(tracks, entry["folder"])
    staged = os.path.join(tracks, TEMPORARY + entry["folder"])
    _refuse_foreign(target, entry["id"])
    shutil.rmtree(work, ignore_errors=True)
    shutil.rmtree(staged, ignore_errors=True)
    try:
        archive = _download(entry, fetch, work, state)
        with zipfile.ZipFile(archive) as z:
            _check_zip(z, entry)
            z.extractall(staged)
        _check_folder(os.path.join(staged, entry["folder"]), entry)
        _swap(os.path.join(staged, entry["folder"]), target)
    except zipfile.BadZipFile:
        raise ValueError("The download is damaged (try again)") from None
    finally:
        shutil.rmtree(work, ignore_errors=True)
        shutil.rmtree(staged, ignore_errors=True)


def _refuse_foreign(target, track_id):
    """A folder of that name that is not this official track (a user's own build or another track) is never replaced."""
    if not os.path.exists(target):
        return
    info = mytracks.load(target) or {}
    mark = info.get("official")
    if not (isinstance(mark, dict) and mark.get("id") == track_id):
        raise ValueError(f"Assetto Corsa already has a track in {os.path.basename(target)}: rename or delete it first")


def _download(entry, fetch, work, state):
    """The parts of entry joined into work/track.zip, each checked against its size and SHA-256 as it arrives."""
    os.makedirs(work)
    path = os.path.join(work, "track.zip")
    state.update(done=0, total=sum(p["size"] for p in entry["parts"]))
    with open(path, "wb") as out:
        for part in entry["parts"]:
            sha, size = hashlib.sha256(), 0
            with fetch(part["url"]) as r:
                while chunk := r.read(CHUNK):
                    size += len(chunk)
                    if size > part["size"]:
                        raise ValueError("The download is damaged (try again)")
                    sha.update(chunk)
                    out.write(chunk)
                    state["done"] += len(chunk)
            if size != part["size"] or sha.hexdigest() != part["sha256"]:
                raise ValueError("The download is damaged (try again)")
    return path


def _check_zip(z, entry):
    """Every entry inside the folder m2l_<id>/, relative, no '..', no links; a bounded count and unpacked size; the
    track's kn5 and map2lap.json there. ValueError otherwise. Pure (reads only the zip's directory)."""
    folder = entry["folder"]
    infos = z.infolist()
    unpacked = sum(i.file_size for i in infos)
    limit = UNPACK_FACTOR * sum(p["size"] for p in entry["parts"])
    names = set()
    for i in infos:
        n = i.filename
        parts = n.split("/")
        link = (i.external_attr >> 16) & 0o170000 == 0o120000
        if n.startswith("/") or "\\" in n or ":" in n or ".." in parts or parts[0] != folder or link:
            raise ValueError(f"The download is not a Map2Lap track ({n})")
        names.add(n)
    if len(infos) > MAX_ENTRIES or unpacked > limit:
        raise ValueError("The download is not a Map2Lap track (too large unpacked)")
    if not {f"{folder}/{folder}.kn5", f"{folder}/{mytracks.FILE.replace(os.sep, '/')}"} <= names:
        raise ValueError("The download is not a Map2Lap track (no track file)")


def _check_folder(folder, entry):
    """The unpacked folder is the catalog's track in the catalog's version."""
    mark = (mytracks.load(folder) or {}).get("official")
    if not (isinstance(mark, dict) and mark.get("id") == entry["id"] and mark.get("version") == entry["version"]):
        raise ValueError("The download is not a Map2Lap track (another track or version)")


def _swap(new, target):
    """new takes target's place; an installed version goes only once the new one is there (renamed back on failure)."""
    old = os.path.join(os.path.dirname(target), OLD + os.path.basename(target))
    shutil.rmtree(old, ignore_errors=True)
    if os.path.exists(target):
        try:
            os.rename(target, old)
        except OSError:
            raise ValueError("Could not replace it: close Assetto Corsa (or Content Manager's preview) and try again") from None
    try:
        os.rename(new, target)
    except OSError:
        if os.path.exists(old):
            os.rename(old, target)
        raise
    shutil.rmtree(old, ignore_errors=True)
