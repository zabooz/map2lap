"""OpenStreetMap road tags (lane count, width, sidewalks, speed limit, lighting, smoothness...) for a map cell's
roads, joined to Overture's road segments by their OpenStreetMap way id (the user, 2026-10-22: "map data sources that
have more info about the roads, lane count, road types").

Overture's transportation theme has no lane count (removed in 2024, not back in schema v2.0.0) and few widths, but
98.6 % of its segments come from OpenStreetMap and keep the way id (sources[1].record_id "w<id>@<version>"). OSM US's
Layercake publishes every OSM highway as one GeoParquet file (https://layercake.openstreetmap.us/layers/highways/,
ODbL, ~29 GB, 2,467 row groups, spatially clustered, rebuilt about weekly), with the tags as columns and a bbox struct.
Like overture.py, only what a cell needs is read, through rangeread (netfetch's limits, the block cache), with DuckDB
reading the blocks: the footer once (9 MB), the bbox columns of the row groups whose statistics touch the cell, then
the tag columns of the row groups that hold a matching way (no geometry). The tag values are parsed in the query
(lanes "2;3" -> 2, width "7 m" / "23'" -> metres, maxspeed "30 mph" -> km/h).

The file is rewritten in place: a version is pinned by its ETag (the cache directory; every range request carries
If-Match, rangeread.Changed when it moved on), and the next version is taken on the next start (version()).

A layer of its own is not needed: mapdata joins the tags into the roads layer when it builds a cell (all processes
read the same cell file, so a road's lanes and width agree everywhere). Unreachable: the cell keeps no tags and the
roads use their width guesses (roads.carriageway), as before.
"""
import logging
import math
import os
import re
import tempfile
import threading
import time

import numpy as np

import netfetch
import overture
import rangeread

log = logging.getLogger("earthd.mapdata")

URL = "https://data.openstreetmap.us/layercake/highways.parquet"
HOST = "data.openstreetmap.us"
VERSION_TTL_S = 7 * 86400       # a pinned version is checked again after this long (the file changes ~weekly)
# The source failed: every process and later build skips it for this long instead of each worker waiting through
# its own timeouts (data.openstreetmap.us: 30 s, up to 3 tries a request). Short, because the build goes on without
# lanes, widths and raceways meanwhile; a host that is merely slow for a moment is the breaker's (30 s) job.
RETRY_S = 900
# This process's own short states, not the host's: an open breaker, a dropped prefetch, a full request slot or
# budget. They leave no marker: it would block the tags for every process and later build.
_LOCAL = (netfetch.Deferred, netfetch.PolicyDenied, netfetch.BudgetExceeded)
PATH = "osm/highways.parquet"   # (the path DuckDB reads it under)

# The query: OSM way id and the parsed tags (NULL where absent or not understood).
_NUM = r"'^\s*([0-9]+(?:\.[0-9]+)?)'"
COLUMNS = {
    "lanes": f"TRY_CAST(regexp_extract(lanes, '^\\s*([0-9]+)', 1) AS INTEGER)",
    "width": (f"TRY_CAST(regexp_extract(width, {_NUM}, 1) AS DOUBLE) * "
              "CASE WHEN width LIKE '%ft%' OR width LIKE '%''%' THEN 0.3048 ELSE 1.0 END"),
    "maxspeed": (f"TRY_CAST(regexp_extract(maxspeed, {_NUM}, 1) AS DOUBLE) * "
                 "CASE WHEN maxspeed LIKE '%mph%' THEN 1.609344 ELSE 1.0 END"),
    "sidewalk": "sidewalk",
    "lit": "lit",
    "smoothness": "smoothness",
    "osm_surface": "surface",
    "osm_oneway": "oneway",
    "osm_layer": "TRY_CAST(layer AS INTEGER)",
    # for the segments Overture took from a relation (no way id: Samara's Novo-Sadovaya, "r3851280@53", drawn 10 m wide
    # instead of its 6 lanes): the way of the same name around them (join)
    "name": "name",
    # a road not built yet (a trunk road under construction, opening, drawn as a finished road;
    # Overture calls highway=construction "unknown"): only these two values, every other highway NULL
    "osm_highway": "CASE WHEN highway IN ('construction', 'proposed') THEN highway END",
    # the kind of tunnel (Overture keeps only its level -1: an avalanche gallery became a tunnel, _mark_galleries)
    "osm_tunnel": "tunnel",
    "bx0": "bbox.xmin", "by0": "bbox.ymin", "bx1": "bbox.xmax", "by1": "bbox.ymax",
}
USED = {"id", "bbox", "lanes", "width", "maxspeed", "sidewalk", "lit", "smoothness", "surface", "oneway", "layer", "name",
        "tunnel"}
FLOATS = ("lanes", "width", "maxspeed", "osm_layer")
TEXTS = ("sidewalk", "lit", "smoothness", "osm_surface", "osm_oneway", "osm_highway", "osm_tunnel")
UNBUILT = ("construction", "proposed")      # osm_highway's values: not drawn (roads.unbuilt)
GALLERY = "avalanche_protector"             # OSM tunnel=avalanche_protector: a road under a roof against the slope
GALLERY_FLAG = "is_avalanche_protector"     # its range in the "flags" rule (roads.tag_level_ranges: on the ground)
NAME_MATCH_M = 25.0     # m a segment's middle may lie outside the bbox of the same-named way it takes the tags of
ONEWAY_YES = ("yes", "1", "-1", "true")


# Racetracks (GitHub #143): Overture's transportation theme has no highway=raceway (Daytona's oval and road course, the
# Nordschleife: nothing), so the cell's raceways come from the same Layercake file with their geometry: ways that are
# highway=raceway, read only from the row groups whose highway column has one (raceways()).
RACEWAY_COLUMNS = ("id", "highway", "name", "surface", "width", "lanes", "layer", "bridge", "tunnel", "oneway")


class Unreachable(rangeread.RangeError):
    """The source failed at its last try, less than RETRY_S ago (the marker): skipped without a request."""


SOURCES = {"osmtags": "OpenStreetMap road details (lanes, widths, raceways)",     # (each OsmTags' sub: what a
           "pois": "OpenStreetMap places (churches, castles, shop signs)",       # build lacks while it is marked)
           "settlements": "town signs"}


def _marked_until(raw_dir, sub):
    """When the unreachable marker of source sub stops skipping it (epoch s), or None: none or expired."""
    try:
        until = os.path.getmtime(os.path.join(raw_dir, sub, "unreachable")) + RETRY_S
    except OSError:
        return None
    return until if until > time.time() else None


def blocked(raw_dir):
    """[(sub, until epoch s)] of the sources of SOURCES marked unreachable now: a build says so once at its start,
    its workers then skip them quietly (mapdata)."""
    return [(sub, until) for sub in SOURCES if (until := _marked_until(raw_dir, sub)) is not None]


def _local(error):
    """Whether error is this process's own short state (_LOCAL, an open breaker, a slot or rate refused before any
    answer) rather than the host failing (offline, an HTTP error, no ETag). Pure."""
    if isinstance(error, netfetch.Offline):
        return False
    if isinstance(error, (netfetch.HostUnavailable, *_LOCAL)):
        return True
    return isinstance(error, netfetch.RateLimited) and error.status is None


def way_id(record):
    """The OSM way id of an Overture source record ("w1360453999@2" -> 1360453999), else None."""
    m = re.match(r"^w(\d+)", record or "")
    return int(m.group(1)) if m else None


def _write_pin(pin, etag, size):
    """Pin the tags file's version etag (size bytes) at the path pin, stamped now."""
    os.makedirs(os.path.dirname(pin), exist_ok=True)
    # Readers in different workers have separate locks. Each needs its own file so one
    # worker's rename cannot consume another's pending pin; close before replacing on Windows.
    tmp = tempfile.NamedTemporaryFile(mode="w", dir=os.path.dirname(pin), prefix="pinned.", suffix=".tmp", delete=False)
    try:
        with tmp as f:
            f.write(f"{etag}\n{size}\n{time.time()}\n")
        for attempt in range(5):
            try:
                os.replace(tmp.name, pin)
                break
            except PermissionError:
                # Windows can briefly deny simultaneous replacements of the same pin.
                # Keep this worker's closed file for retry; persistent permission errors still fail.
                if attempt == 4:
                    raise
                time.sleep(.01 * (attempt + 1))
    finally:
        try:
            os.remove(tmp.name)
        except FileNotFoundError:
            pass


def refresh_pin(raw_dir, fetcher, url=URL, sub="osmtags"):
    """Asks the server (through fetcher) for the tags file's current version and pins it when it differs from the
    pinned one, so the next build reads it. A pin otherwise stays for a week (VERSION_TTL_S), so two players' builds
    of one track code a few days apart would read different tags: a lobby's host and its joiners refresh first.
    Returns the pinned ETag afterwards; unchanged (None if none) when the server does not answer."""
    pin = os.path.join(raw_dir, sub, "pinned")
    try:
        with open(pin) as f:
            pinned = f.readline().strip() or None
    except OSError:
        pinned = None
    try:
        r = fetcher.get(url, kind="demand", headers={"Range": "bytes=0-15"})
    except Exception as e:      # offline, an HTTP error, a policy: the build keeps its pin
        log.info("osmtags: could not check %s for a new version (%s)", url, e)
        return pinned
    etag = r.headers.get("etag", "").strip()
    m = rangeread.CONTENT_RANGE.match(r.headers.get("content-range", ""))
    if not etag or not m or m.group(3) == "*" or etag == pinned:
        return pinned
    _write_pin(pin, etag, int(m.group(3)))
    return etag


class OsmTags:
    """Tags by OSM way id per map cell, from the pinned Layercake version."""

    def __init__(self, raw_dir, fetcher, url=URL, sub="osmtags"):
        self.raw_dir, self.fetcher, self.url, self.sub = raw_dir, fetcher, url, sub   # (sub: its cache folder)
        self._lock = threading.Lock()
        self._remote = None         # (etag, RemoteFile)
        self._checked = 0.0
        self._reader = overture.Reader(raw_dir, fetcher)
        self._meta = None           # (RemoteFile, row groups) of the version in use: _groups

    def version(self, kind="demand"):
        """(etag, RemoteFile) of the version in use: the one pinned on disk while fresh, else the server's."""
        with self._lock:
            if self._remote is not None and time.time() - self._checked < VERSION_TTL_S:
                return self._remote
            pin = os.path.join(self.raw_dir, self.sub, "pinned")
            etag = size = None
            try:
                with open(pin) as f:
                    etag, size, when = f.read().split("\n")[:3]
                    size, when = int(size), float(when)
                # An offline reader can still use the pinned file's cached ranges after its next refresh date.
                if time.time() - when > VERSION_TTL_S and getattr(self.fetcher, "offline_flag", False) is not True:
                    etag = None
            except (OSError, ValueError):
                etag = None
            if etag is None:
                down = os.path.join(self.raw_dir, self.sub, "unreachable")
                if _marked_until(self.raw_dir, self.sub) is not None:
                    raise Unreachable(f"{self.url}: unreachable at the last try")
                try:
                    r = self.fetcher.get(self.url, kind=kind, headers={"Range": "bytes=0-15"})
                    etag = r.headers.get("etag", "").strip()
                    m = rangeread.CONTENT_RANGE.match(r.headers.get("content-range", ""))
                    if not etag or not m or m.group(3) == "*":
                        raise rangeread.RangeError(f"{self.url}: no ETag or size")
                except Exception as e:
                    if not _local(e):
                        os.makedirs(os.path.dirname(down), exist_ok=True)
                        open(down, "w").close()
                    raise
                size = int(m.group(3))
                _write_pin(pin, etag, size)
            d = os.path.join(self.raw_dir, self.sub, re.sub(r"[^A-Za-z0-9]+", "_", etag).strip("_"))
            self._remote = (etag, rangeread.RemoteFile([self.url], size, d, self.fetcher, if_match=etag))
            self._checked = time.time()
            return self._remote

    def _forget(self):
        with self._lock:
            self._remote = None
            try:
                os.remove(os.path.join(self.raw_dir, self.sub, "pinned"))
            except OSError:
                pass

    def cell(self, bounds, kind="demand"):
        """({way id: {column: value}} of the OSM highways whose bbox touches bounds (lon0, lat0, lon1, lat1), [the
        highway=raceway ways among them: {"id", "coords" (k, 2) lon/lat, tags...}]): one pass for both. A version that
        changed under the reads is dropped and the cell asked once more on the new one."""
        for attempt in (0, 1):
            etag, remote = self.version(kind)
            try:
                return self._cell(remote, bounds, kind)
            except rangeread.Changed:
                if attempt:
                    raise
                log.info("osmtags: %s changed (was %s), taking the new version", self.url, etag)
                self._forget()
        return {}, []

    def _groups(self, con, uri, remote, kind):
        """{row group: {"first", "n", "bbox": {leaf: (min, max)}, "cols": {column: [byte ranges]}}} of the file,
        parsed once per version (0.6 s of every cell's two queries, 2026-10-22: Central Park's first block waited
        90 s for its cells)."""
        with self._lock:
            got = self._meta
        if got is not None and got[0] is remote:
            return got[1]
        tail = remote.read(max(0, remote.size - overture.FOOTER_GUESS), remote.size, kind)
        n = int.from_bytes(tail[-8:-4], "little")
        if n + 8 > len(tail):
            remote.read(remote.size - n - 8, remote.size, kind)
        meta = con.execute(f"""SELECT row_group_id, row_group_num_rows, path_in_schema, stats_min, stats_max,
            dictionary_page_offset, data_page_offset, total_compressed_size FROM parquet_metadata({uri})
            ORDER BY row_group_id, column_id""").fetchall()
        groups, first = {}, 0
        for rg, nrows, col, smin, smax, dict_off, data_off, size in meta:
            g = groups.get(rg)
            if g is None:
                g = groups[rg] = {"first": first, "n": nrows, "bbox": {}, "cols": {}}
                first += nrows
            offs = [o for o in (dict_off, data_off) if o]
            if not offs:
                continue
            top, leaf = col.split(", ")[0], col.split(", ")[-1]
            g["cols"].setdefault(top, []).append((min(offs), min(offs) + size))
            if top == "bbox":
                g["bbox"][leaf] = (smin, smax)
        with self._lock:
            self._meta = (remote, groups)
        return groups

    @staticmethod
    def _candidates(groups, bounds):
        lon0, lat0, lon1, lat1 = bounds

        def stat(g, leaf, i, default):
            try:
                return float(g["bbox"][leaf][i])
            except (KeyError, TypeError, ValueError):
                return default
        return [rg for rg, g in sorted(groups.items())
                if stat(g, "xmin", 0, -1e9) <= lon1 and stat(g, "xmax", 1, 1e9) >= lon0
                and stat(g, "ymin", 0, -1e9) <= lat1 and stat(g, "ymax", 1, 1e9) >= lat0]

    def _cell(self, remote, bounds, kind):
        lon0, lat0, lon1, lat1 = bounds
        rd = self._reader
        files = {PATH: remote}
        con, proto, errors = rd._connect(files, kind)
        try:
            uri = f"'{proto}://{PATH}'"
            groups = self._groups(con, uri, remote, kind)
            cand = self._candidates(groups, bounds)
            if not cand:
                return {}, []
            want = {c for rg in cand for c in groups[rg]["cols"] if c in USED or c == "highway"}
            rd._fetch(files, {PATH: [r for rg in cand for c, rs in groups[rg]["cols"].items() if c in want
                                     for r in rs]}, kind)
            only = " OR ".join(f"file_row_number BETWEEN {groups[rg]['first']} AND "
                               f"{groups[rg]['first'] + groups[rg]['n'] - 1}" for rg in cand)
            box = (f"bbox.xmin <= {lon1!r} AND bbox.xmax >= {lon0!r} AND bbox.ymin <= {lat1!r} "
                   f"AND bbox.ymax >= {lat0!r}")
            cols = ", ".join(f"{expr} AS \"{name}\"" for name, expr in COLUMNS.items())
            # only the ways with a tag the roads use (and the raceways): join() treats a way without one as one not
            # here, and building a dict per way of every highway in the cell was most of this thread's CPU
            # (osmtags, 14 CPU-s of a Deck's teleport)
            some = " OR ".join([f"{c} IS NOT NULL" for c in sorted(USED - {"id", "bbox"})]
                               + [f"highway IN ({', '.join(repr(v) for v in UNBUILT)})"])
            rows = con.execute(f"""SELECT id, highway = 'raceway', file_row_number, {cols}
                FROM read_parquet({uri}, file_row_number = true)
                WHERE ({only}) AND {box} AND (highway = 'raceway' OR {some})""").fetchall()
            race = [r[2] for r in rows if r[1]]
            got = []
            if race:            # (rare: the raceways' own columns and geometry, of their row groups only)
                hit = sorted({rg for r in race for rg in cand
                              if groups[rg]["first"] <= r < groups[rg]["first"] + groups[rg]["n"]})
                rd._fetch(files, {PATH: [r for rg in hit for c in RACEWAY_COLUMNS + ("geometry",)
                                         for r in groups[rg]["cols"].get(c, [])]}, kind)
                try:            # (the geometry as its WKB bytes: no spatial extension needed)
                    con.execute("SET enable_geoparquet_conversion = false")
                except Exception:
                    pass
                rcols = ", ".join(f'"{c}"' for c in RACEWAY_COLUMNS)
                rows_in = ", ".join(str(int(r)) for r in race)
                got = con.execute(f"""SELECT {rcols}, geometry FROM read_parquet({uri}, file_row_number = true)
                    WHERE file_row_number IN ({rows_in})""").fetchall()
        except Exception:
            for e in errors:
                if isinstance(e, rangeread.Changed):
                    raise e
            raise
        finally:
            con.close()
        names = list(COLUMNS)
        tags = {int(r[0]): {k: v for k, v in zip(names, r[3:]) if v is not None} for r in rows}
        ways = []
        for row in got:
            coords = _linestring(bytes(row[-1]))
            if coords is None or len(coords) < 2:
                continue
            d = {c: v for c, v in zip(RACEWAY_COLUMNS, row[:-1]) if v is not None}
            d["coords"] = coords
            ways.append(d)
        return tags, ways

RACEWAY_PAVED = {"", "asphalt", "concrete", "paved", "chipseal"}


def raceway_features(ways):
    """The raceways (raceways()) as road Features: class "raceway", ids "osm-raceway-<way id>" (after every Overture
    GERS id: mapgeom.concat appends them), OSM's surface / width / lanes / layer / bridge / tunnel as Overture's rules
    and the osm_* columns."""
    import mapgeom as mg
    ways = sorted(ways, key=lambda w: int(w["id"]))
    if not ways:
        return mg.empty("roads")
    coords, coord_off, flags, levels, surfaces, widths = [], [0], [], [], [], []
    for i, w in enumerate(ways):
        c = np.asarray(w["coords"], np.float64)
        coords.append(c)
        coord_off.append(coord_off[-1] + len(c))
        if str(w.get("bridge") or "no") not in ("no", ""):
            flags.append((i, "is_bridge", None))
        if str(w.get("tunnel") or "no") not in ("no", ""):
            flags.append((i, "is_tunnel", None))
        try:
            lv = float(w.get("layer"))
            if lv:
                levels.append((i, lv, None))
        except (TypeError, ValueError):
            pass
        sf = str(w.get("surface") or "").lower()
        surfaces.append((i, "paved" if sf in RACEWAY_PAVED else sf, None))
        try:
            wd = float(re.match(r"^\s*([0-9]+(?:\.[0-9]+)?)", str(w.get("width") or "")).group(1))
            widths.append((i, wd, None))
        except (AttributeError, ValueError):
            pass
    n = len(ways)
    lonlat = np.concatenate(coords)
    f = mg.Features("roads", mg.text_column([f"osm-raceway-{int(w['id']):012d}" for w in ways]),
                    np.full(n, mg.LINE, np.uint8), np.arange(n + 1, dtype=np.int64), np.arange(n + 1, dtype=np.int64),
                    np.array(coord_off, np.int64), lonlat)
    f.attrs = {"class": mg.text_column(["raceway"] * n), "subtype": mg.text_column(["road"] * n),
               "subclass": mg.text_column([""] * n), "name": mg.text_column([w.get("name") for w in ways]),
               "src_dataset": mg.text_column(["OpenStreetMap"] * n),
               "src_record": mg.text_column([f"w{int(w['id'])}@0" for w in ways]),
               "cx": np.array([float(c[:, 0].min() + c[:, 0].max()) / 2 for c in coords]),
               "cy": np.array([float(c[:, 1].min() + c[:, 1].max()) / 2 for c in coords])}
    f.rules = {"flags": mg.rule_table(flags), "level": mg.rule_table(levels, "float"),
               "surface": mg.rule_table(surfaces), "width": mg.rule_table(widths, "float")}
    f.clipped = np.zeros(n, bool)
    return f


def _linestring(wkb):
    """(k, 2) lon/lat of a WKB LineString (2D, either byte order), else None."""
    import struct
    if len(wkb) < 9:
        return None
    end = "<" if wkb[0] == 1 else ">"
    typ = struct.unpack_from(end + "I", wkb, 1)[0]
    if typ % 1000 != 2 or typ >= 1000 or typ & 0x20000000:
        return None
    n = struct.unpack_from(end + "I", wkb, 5)[0]
    if 9 + 16 * n > len(wkb):
        return None
    return np.frombuffer(wkb, dtype=end + "f8", count=2 * n, offset=9).reshape(n, 2).astype(np.float64)


def _named_way(feats, i, by_name):
    """The OSM way id of the same-named way (by_name: name -> [(way id, lon0, lat0, lon1, lat1)]) whose bbox, grown by
    NAME_MATCH_M, holds feature i's middle vertex: the smallest such, else None."""
    names = feats.attrs.get("name")
    cands = by_name.get(str(names[i])) if names is not None else None
    if not cands:
        return None
    a = feats.coord_off[feats.ring_off[feats.part_off[i]]]
    b = feats.coord_off[feats.ring_off[feats.part_off[i + 1]]]
    if b <= a:
        return None
    lon, lat = (float(v) for v in feats.lonlat[(a + b - 1) // 2][:2])
    my = NAME_MATCH_M / 111320.0
    mx = my / max(math.cos(math.radians(lat)), 0.1)
    best = None
    for w, x0, y0, x1, y1 in cands:
        if x0 - mx <= lon <= x1 + mx and y0 - my <= lat <= y1 + my:
            area = (x1 - x0) * (y1 - y0)
            if best is None or area < best[0]:
                best = (area, w)
    return best[1] if best else None


def tunnel_reach(feats, bounds):
    """(lon0, lat0, lon1, lat1) around the features with a tunnel range (_tunnel_rows) that reach out of bounds (a
    cell's), or None. A cell holds every segment touching it whole, but reads the OSM tags of its own bounds only: the
    gallery way of a segment's tunnel range may lie in the next cell. Pure."""
    lon0, lat0, lon1, lat1 = bounds
    box = None
    for i in range(len(feats)):
        if not _tunnel_rows(feats, i):
            continue
        pts = np.concatenate([np.asarray(r, np.float64)[:, :2] for part in feats.parts(i) for r in part if len(r)])
        x0, y0 = pts.min(axis=0)
        x1, y1 = pts.max(axis=0)
        if x0 >= lon0 and x1 <= lon1 and y0 >= lat0 and y1 <= lat1:
            continue
        box = (x0, y0, x1, y1) if box is None else (min(box[0], x0), min(box[1], y0), max(box[2], x1),
                                                    max(box[3], y1))
    return None if box is None else tuple(float(v) for v in box)


def join(feats, tags, around=None):
    """The tags of each road feature (its source record's way id) as attrs columns: floats (NaN where unknown) for
    FLOATS, text ('' where unknown) for TEXTS. feats: an Overture roads Features (attrs src_record). A segment without a
    known way (from a relation) takes the tags of the same-named way around it (_named_way), but its oneway: that way may
    be one carriageway of the road the segment draws. around: the tags of the ways around its tunnels that reach out of
    the cell (tunnel_reach), only for finding their galleries (_mark_galleries): every cell holding a segment marks it
    alike."""
    import mapgeom as mg
    recs = feats.attrs.get("src_record")
    n = len(feats)
    ids = [way_id(str(recs[i])) if recs is not None else None for i in range(n)]
    by_name = {}
    for w, t in tags.items():
        if t.get("name") and all(k in t for k in ("bx0", "by0", "bx1", "by1")):
            by_name.setdefault(str(t["name"]), []).append((w, t["bx0"], t["by0"], t["bx1"], t["by1"]))
    named = [w if w in tags else _named_way(feats, i, by_name) for i, w in enumerate(ids)]
    for c in FLOATS:
        feats.attrs["osm_" + c if not c.startswith("osm_") else c] = np.array(
            [float(tags.get(w, {}).get(c, np.nan)) if w is not None else np.nan for w in named], np.float64)
    for c in TEXTS:
        src = ids if c == "osm_oneway" else named
        feats.attrs[c if c.startswith("osm_") else "osm_" + c] = mg.text_column(
            [str(tags.get(w, {}).get(c, "")) if w is not None else "" for w in src])
    # A way without a lane count takes the count of the same-named way around it going the same way (one-way or
    # not): OpenStreetMap's lanes ahead of the class's width (Portland's arterials carry lanes on some of their ways
    # only, the rest were drawn at the class's guess).
    lanes, ows = feats.attrs["osm_lanes"], feats.attrs["osm_oneway"]
    names = feats.attrs.get("name")
    sense = {}
    for w, t in tags.items():
        if "lanes" in t and t.get("name") and all(k in t for k in ("bx0", "by0", "bx1", "by1")):
            key = (str(t["name"]), str(t.get("osm_oneway", "")) in ONEWAY_YES)
            sense.setdefault(key, []).append((w, t["bx0"], t["by0"], t["bx1"], t["by1"]))
    for i in range(n if sense and names is not None else 0):
        if np.isnan(lanes[i]):
            nm = str(names[i])
            w = _named_way(feats, i, {nm: sense.get((nm, str(ows[i]) in ONEWAY_YES), [])})
            if w is not None:
                lanes[i] = float(tags[w]["lanes"])
    _mark_galleries(feats, {**around, **tags} if around else tags, ids)
    return feats


def _tunnel_rows(feats, i):
    """[(start, end)] of feature i's tunnel rules as the map has them: flags is_tunnel, level < 0. Pure."""
    out = []
    for name in ("flags", "level"):
        t = feats.rules.get(name)
        if t is None or len(t.feature) == 0:
            continue
        for j in t.rows(i):
            v = t.value[j]
            if name == "flags":
                hit = "is_tunnel" in str(v)
            else:
                try:
                    hit = float(v) < 0
                except (TypeError, ValueError):
                    hit = False
            if hit and t.end[j] > t.start[j]:
                out.append((float(t.start[j]), float(t.end[j])))
    return out


def _at_fractions(ring, fr):
    """(len(fr), 2) lon/lat at the fractions fr of a lon/lat polyline's length (lon scaled by cos lat). Pure."""
    ring = np.asarray(ring, np.float64)[:, :2]
    c = math.cos(math.radians(float(np.mean(ring[:, 1]))))
    s = np.r_[0.0, np.cumsum(np.hypot(np.diff(ring[:, 0]) * c, np.diff(ring[:, 1])))]
    at = np.asarray(fr, np.float64) * s[-1]
    return np.c_[np.interp(at, s, ring[:, 0]), np.interp(at, s, ring[:, 1])]


def _mark_galleries(feats, tags, ids):
    """feats with GALLERY_FLAG over each tunnel range (_tunnel_rows) that OpenStreetMap has as an avalanche gallery
    (tunnel=avalanche_protector, a road on the ground under a roof against the slope): the range of a segment from
    such a way; of a segment from a relation (no way id), a range whose ends and middle lie in a gallery way's bbox
    (grown by NAME_MATCH_M) of its name. Overture keeps only the gallery's layer=-1, and the roads built a tunnel in
    the open with a low arch's grass cap across the lanes (the Grossglockner road's Freiwand gallery)."""
    import mapgeom as mg
    gal = {w: t for w, t in tags.items() if str(t.get("osm_tunnel", "")) == GALLERY}
    if not gal:
        return
    names = feats.attrs.get("name")
    my = NAME_MATCH_M / 111320.0
    rows = []
    for i in range(len(feats)):
        rngs = _tunnel_rows(feats, i)
        if not rngs:
            continue
        if ids[i] in gal:
            rows += [(i, GALLERY_FLAG, (a, b)) for a, b in rngs]
            continue
        rings = [r for part in feats.parts(i) for r in part if len(r) >= 2]
        if not rings:
            continue
        nm = str(names[i]) if names is not None else ""
        for a, b in rngs:
            pts = _at_fractions(rings[0], (a, (a + b) / 2, b))
            mx = my / max(math.cos(math.radians(float(pts[1, 1]))), 0.1)
            for t in gal.values():
                if not all(k in t for k in ("bx0", "by0", "bx1", "by1")) or (nm and t.get("name") and
                                                                             str(t["name"]) != nm):
                    continue
                if np.all((pts[:, 0] >= t["bx0"] - mx) & (pts[:, 0] <= t["bx1"] + mx) & (pts[:, 1] >= t["by0"] - my)
                          & (pts[:, 1] <= t["by1"] + my)):
                    rows.append((i, GALLERY_FLAG, (a, b)))
                    break
    if not rows:
        return
    add, fl = mg.rule_table(rows), feats.rules.get("flags")
    if fl is not None and len(fl.feature):
        add = mg.RuleTable(np.concatenate([fl.feature, add.feature]).astype(np.int32),
                           np.concatenate([np.asarray(fl.value, str), add.value]),
                           np.concatenate([fl.start, add.start]).astype(np.float32),
                           np.concatenate([fl.end, add.end]).astype(np.float32))
    feats.rules["flags"] = add
