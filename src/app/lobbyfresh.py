"""Which of the player's tracks can host a lobby, and whether a lobby can be joined from this installation.

Joiners build the host's own track from its code. A build reads the code, this Map2Lap version and the map data of the
day (the Overture release, the OpenStreetMap tags file's version), so two builds drive the same only when all of
them agree. A personal build can therefore be hosted only fresh from a build: a day old at most, built by this version on
today's map data, and never one saved in the Editor (its own work no code rebuilds).
"""
import os
import threading
import time

from app import version
from app.paths import ROOT

FRESH_S = 86_400        # a day: the map data the joiners build on may have moved on since
MAX_PLACES = 20         # obj_to_kn5.SLOTS: start places a Map2Lap track has at most
# A lobby holds at most this many players, the host included (the user's choice, 2026-12-09: the race traffic goes
# through the VPS relay, and 8 keeps a lobby's share small).
MAX_PLAYERS = 8
DATA_TTL_S = 600        # how long current_data(refresh=False) answers from its last look at the servers


def lobby_places(ui):
    """How many players a lobby on the track of ui (its ui_track.json dict) can take: its start places, at most
    MAX_PLAYERS. Pure."""
    return min(start_places(ui), MAX_PLAYERS)


def start_places(ui):
    """The start places of a track from its ui/ui_track.json dict ui ("pitboxes", a number or a decimal string;
    0 when missing or unreadable), at most MAX_PLACES. Pure."""
    try:
        return max(0, min(int(ui.get("pitboxes", 0)), MAX_PLACES))
    except (TypeError, ValueError):
        return 0


def hostable(info, ui, now, current):
    """None when the track can host a lobby, else the reason shown beside it. info: its mytracks.listing entry, ui:
    its ui_track.json, now: Unix time, current: current_data(). Pure."""
    data = info.get("data") or {}
    if info.get("edited"):
        return "Saved in the Editor: only fresh builds can be hosted"
    if not info.get("kn5_bytes"):
        return "Not built"
    # Guests install published releases byte-for-byte, independent of today's build inputs.
    if not info.get("official"):
        if info.get("version") != current["version"]:
            return "Built with another Map2Lap version"
        if data.get("overture") != current["overture"] or data.get("osm") != current["osm"]:
            return "Map data changed since this build"
        if now - (info.get("built") or 0) > FRESH_S:
            return "Built over a day ago"
    if start_places(ui) < 2:
        return "Too few start places"
    return None


def join_check(lobby, current):
    """Why this installation cannot build the lobby's track the same: "version" (another Map2Lap version), "data"
    (another Overture release or OSM tags version), or None. lobby: the site's view, current: current_data(). Pure."""
    if lobby.get("version") != current["version"]:
        return "version"
    if lobby.get("overture") != current["overture"] or lobby.get("osm") != current["osm"]:
        return "data"
    return None


_lock = threading.Lock()
_last = {"at": 0.0, "value": None}


def current_data(refresh):
    """{"version", "overture", "osm"}: what a build started now would read. refresh: ask the servers now (Overture's
    newest release as overturebuild.choose picks it, and the OSM tags file's version, re-pinned when it changed:
    osmtags.refresh_pin), as before hosting or joining; else answer from the last look if it is under DATA_TTL_S old."""
    import generator
    import netfetch
    import osmtags
    import overturebuild
    with _lock:
        if not refresh and _last["value"] and time.time() - _last["at"] < DATA_TTL_S:
            return dict(_last["value"])
        cache = os.path.join(ROOT, "cache")
        osmtags.refresh_pin(os.path.join(cache, "mapdata", "raw"), netfetch.default_fetcher())
        value = {"version": version.VERSION, "overture": overturebuild.choose(cache)[0],
                 "osm": generator.data_versions()["osm"]}
        _last.update(at=time.time(), value=value)
        return dict(value)
