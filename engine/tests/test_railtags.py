"""railtags.py: the weekly rail shards joined to Overture's rail segments by OSM way id."""
import gzip
import json
import os
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import mapcells  # noqa: E402
import netfetch  # noqa: E402
import railtags  # noqa: E402
from test_roads import features  # noqa: E402


class _Fetcher:
    def __init__(self, files):
        self.files, self.asked = files, []

    def get(self, url, kind="demand", **_kw):
        self.asked.append(url)
        for k, v in self.files.items():
            if url.endswith(k):
                return SimpleNamespace(body=v)
        raise netfetch.NotFound(url)


class ShardCacheTest(unittest.TestCase):
    def test_two_workers_fetching_the_same_map_data_keep_both_results(self):
        # Independent tile workers meet on a cold cache. Hold the first rename until both downloads are complete.
        raw = {"signs": [1]}
        manifest = b'{"built":"week"}'
        fetch = _Fetcher({"manifest.json": manifest, "/26/48.json.gz": gzip.compress(json.dumps(raw).encode())})
        replace = os.replace

        def together(src, dst):
            attempts.append(src)
            if len(attempts) <= 2:  # Skip a retry if Windows still held the destination open.
                ready.wait(timeout=10)
            replace(src, dst)

        for name in ("manifest", "shard"):
            with self.subTest(name=name), tempfile.TemporaryDirectory() as d:
                workers = [railtags.Shards(d, fetch, "signs") for _ in range(2)]
                ready = threading.Barrier(2)
                attempts = []
                if name == "shard":
                    self.assertEqual(workers[0].version(), "week")
                with ThreadPoolExecutor(2) as pool, patch("os.replace", together):
                    if name == "manifest":
                        self.assertEqual(list(pool.map(lambda w: w.version(), workers)), ["week"] * 2)
                    else:
                        self.assertEqual(list(pool.map(lambda w: w.shard(26, 48), workers)), [raw] * 2)
                self.assertEqual(len(set(attempts)), 2)
                offline = railtags.Shards(d, _Fetcher({}), "signs")
                self.assertEqual(offline.version(), "week")
                if name == "shard":
                    self.assertEqual(offline.shard(26, 48), raw)
                self.assertFalse(list(Path(d).rglob("*.part")))

    def test_cache_error_keeps_valid_downloads_and_removes_partial_files(self):
        fetch = _Fetcher({"manifest.json": b'{"built":"x"}', "/1/2.json.gz": gzip.compress(b'{"ways":{}}')})
        with tempfile.TemporaryDirectory() as d:
            tags = railtags.Shards(d, fetch, "lanes")
            with patch("os.replace", side_effect=OSError("cannot write cache")):
                self.assertEqual(tags.shard(1, 2), {"ways": {}})
            self.assertEqual(list(Path(d).rglob("*.part")), [])


class RailTagsTest(unittest.TestCase):
    def test_join_by_way_id_and_nodes(self):
        f = features([[(0.0, 100.0), (250.0, 100.0)], [(0.0, 120.0), (250.0, 120.0)], [(0.0, 0.0), (5.0, 5.0)]],
                     ["unknown", "standard_gauge", "residential"], subtypes=["rail", "rail", "road"])
        f.attrs["src_record"] = np.array(["w11@3", "w12@1", "w11@3"])
        lo, la = f.lonlat[0]
        key = mapcells.cell_of(float(la), float(lo))
        sx, sy = key.x >> (key.z - 7), key.y >> (key.z - 7)
        shard = {"ways": {"11": {"railway": "proposed"}, "12": {"railway": "rail", "gauge": "1520"}},
                 "nodes": [[5, float(lo), float(la), {"railway": "level_crossing", "crossing:barrier": "full"}],
                           [6, float(lo) + 3.0, float(la), {"railway": "level_crossing"}]]}
        fetch = _Fetcher({"manifest.json": json.dumps({"built": "2026-10-30T03:00:00Z"}).encode(),
                          f"/{sx}/{sy}.json.gz": gzip.compress(json.dumps(shard).encode())})
        with tempfile.TemporaryDirectory() as d:
            rt = railtags.RailTags(d, fetch)
            rt.join(f, key)
            self.assertEqual(list(f.attrs["osm_railway"]), ["proposed", "rail", None], "a road keeps none")
            self.assertEqual(f.attrs["osm_gauge"][1], "1520")
            self.assertEqual(len(f._rail_nodes), 1, "the cell's nodes only")
            n = len(fetch.asked)
            railtags.RailTags(d, fetch).join(f, key)        # (from disk: the manifest's day and the shard)
            self.assertEqual(len(fetch.asked), n)

    def test_no_shard_no_tags(self):
        f = features([[(0.0, 100.0), (250.0, 100.0)]], ["standard_gauge"], subtypes=["rail"])
        f.attrs["src_record"] = np.array(["w11@3"])
        lo, la = f.lonlat[0]
        key = mapcells.cell_of(float(la), float(lo))
        fetch = _Fetcher({"manifest.json": json.dumps({"built": "x"}).encode()})
        with tempfile.TemporaryDirectory() as d:
            railtags.RailTags(d, fetch).join(f, key)
        self.assertEqual(list(f.attrs["osm_railway"]), [None])

    def test_unreachable_joins_nothing(self):
        f = features([[(0.0, 100.0), (250.0, 100.0)]], ["standard_gauge"], subtypes=["rail"])
        lo, la = f.lonlat[0]
        with tempfile.TemporaryDirectory() as d:
            railtags.RailTags(d, _Fetcher({})).join(f, mapcells.cell_of(float(la), float(lo)))
        self.assertNotIn("osm_railway", f.attrs)


if __name__ == "__main__":
    unittest.main()


class LaneTagsTest(unittest.TestCase):
    def test_road_segments_get_their_ways_lane_tags(self):
        f = features([[(0.0, 100.0), (250.0, 100.0)], [(0.0, 0.0), (5.0, 5.0)], [(0.0, 120.0), (250.0, 120.0)]],
                     ["primary", "residential", "standard_gauge"], subtypes=["road", "road", "rail"])
        f.attrs["src_record"] = np.array(["w21@3", "w22@1", "w21@3"])
        lo, la = f.lonlat[0]
        key = mapcells.cell_of(float(la), float(lo))
        sx, sy = key.x >> (key.z - 7), key.y >> (key.z - 7)
        shard = {"ways": {"21": {"turn:lanes:forward": "left|through|through;right", "lanes:forward": "3",
                                 "overtaking": "no"}}}
        fetch = _Fetcher({"lanes/manifest.json": json.dumps({"built": "2026-10-30T03:00:00Z"}).encode(),
                          f"lanes/{sx}/{sy}.json.gz": gzip.compress(json.dumps(shard).encode())})
        with tempfile.TemporaryDirectory() as d:
            railtags.LaneTags(d, fetch).join(f, key)
        self.assertEqual(list(f.attrs["osm_turn_lanes_forward"]), ["left|through|through;right", None, None],
                         "the road with the way's tags; a rail segment of the same way none")
        self.assertEqual(f.attrs["osm_overtaking"][0], "no")
        self.assertIsNone(f.attrs["osm_change_lanes"][0])
