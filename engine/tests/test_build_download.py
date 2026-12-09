"""The build's download step: the map and height data of the road tiles fetched before they are built."""

from pathlib import Path
import sys
import unittest

REPO = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(REPO / "src"), str(REPO / "engine")]
import generator
import geodesy


class FakeNet:
    """netfetch.Fetcher's snapshot: today's counters per host."""
    def __init__(self):
        self.hosts = {"overpass-api.de": {"requests": 4, "bytes": 1000}}

    def snapshot(self):
        return {name: dict(counters) for name, counters in self.hosts.items()}


class FakeMapData:
    """MapData with some (cell, layer)s on disk; a missing one is fetched over net when asked."""
    def __init__(self, net, cached):
        self.net, self.cached, self.asked = net, set(cached), []

    def has(self, key, layer):
        return (str(key), layer) in self.cached

    def layer_arrays(self, key, layer, kind="demand"):
        self.asked.append((str(key), layer, kind))
        hit = self.has(key, layer)
        if not hit:
            self.net.hosts["overpass-api.de"]["bytes"] += 500
            self.cached.add((str(key), layer))
        return {}, hit


class FakeDem:
    def __init__(self, net):
        self.net, self.asked = net, []

    def tiles(self, keys):
        self.asked.append(list(keys))
        self.net.hosts.setdefault("download.mapterhorn.com", {"requests": 0, "bytes": 0})["bytes"] += 200
        return {}

    def keys_around(self, lat, lon, radius_m, zoom):
        return [(zoom, 1, 2)]


class DownloadStepTest(unittest.TestCase):
    def setUp(self):
        self.frame = geodesy.EnuFrame(46.65, 14.62)

    def test_download_is_the_step_between_route_and_road_tiles(self):
        self.assertEqual(generator.PHASES[:3], ("route", "download", "tiles"))
        self.assertEqual(generator.AREA_PHASES[:2], ("download", "tiles"))

    def test_progress_tells_how_much_came_over_the_net(self):
        self.assertEqual(generator.build_progress("download", 3, 8, area=False, downloaded=2048),
                         {"phase": "download", "done": 3, "total": 8, "step": 2, "steps": 8, "downloaded": 2048})
        self.assertNotIn("downloaded", generator.build_progress("tiles", 3, 8, area=False))

    def test_fetches_only_what_is_not_cached_and_counts_the_bytes(self):
        net = FakeNet()
        needs = generator.tile_data_needs(self.frame, 0, 0)
        md = FakeMapData(net, [(str(k), ly) for k, ly in needs[1:]])
        dem = FakeDem(net)
        got = generator.fetch_tile_data(md, dem, net, self.frame, 0, 0)
        self.assertEqual([(str(needs[0][0]), needs[0][1], "demand")], md.asked)
        self.assertEqual(1, len(dem.asked))
        self.assertEqual(500 + 200, got)

    def test_all_cached_reports_nothing_downloaded(self):
        net = FakeNet()
        md = FakeMapData(net, [(str(k), ly) for k, ly in generator.tile_data_needs(self.frame, 0, 0)])
        dem = FakeDem(net)
        dem.tiles = lambda keys: {}
        self.assertEqual(0, generator.fetch_tile_data(md, dem, net, self.frame, 0, 0))
        self.assertEqual([], md.asked)


if __name__ == "__main__":
    unittest.main()
