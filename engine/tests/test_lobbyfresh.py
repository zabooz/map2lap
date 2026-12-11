"""Which built tracks are fresh enough to host a lobby on, and whether a player's app can join a lobby."""
import os
from pathlib import Path
import sys
import tempfile
import time
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "src"), str(ROOT / "engine")]
from app import lobbyfresh  # noqa: E402
import osmtags  # noqa: E402

NOW = 1_800_000_000.0
CURRENT = {"version": "0.9.0", "overture": "2026-11-18.0", "osm": "etag-2"}


def fresh(**over):
    """A listing entry (mytracks.listing) of a route built an hour ago with the current data."""
    return {"name": "m2l_route", "version": "0.9.0", "kn5_bytes": 1000, "edited": False, "built": NOW - 3600,
            "data": {"overture": "2026-11-18.0", "osm": "etag-2"}, **over}


class Hostable(unittest.TestCase):
    UI = {"pitboxes": 20}

    def test_a_fresh_track_is_hostable(self):
        self.assertIsNone(lobbyfresh.hostable(fresh(), self.UI, NOW, CURRENT))

    def test_published_tracks_use_installed_content_and_places_without_build_freshness(self):
        track = fresh(official={"id": "route", "version": 1}, version="old", data={}, built=None)
        self.assertIsNone(lobbyfresh.hostable(track, self.UI, NOW, {}))
        self.assertEqual(lobbyfresh.hostable(track, {"pitboxes": 1}, NOW, {}), "Too few start places")
        self.assertIsNotNone(lobbyfresh.hostable({**track, "kn5_bytes": None}, self.UI, NOW, {}))

    def test_refusals(self):
        cases = {
            "Saved in the Editor: only fresh builds can be hosted": fresh(edited=True),
            "Not built": fresh(kn5_bytes=None),
            "Built with another Map2Lap version": fresh(version="0.8.9"),
            "Map data changed since this build": fresh(data={"overture": "2026-10-01.0", "osm": "etag-2"}),
            "Built over a day ago": fresh(built=NOW - 86_401),
        }
        for reason, info in cases.items():
            with self.subTest(reason):
                self.assertEqual(lobbyfresh.hostable(info, self.UI, NOW, CURRENT), reason)
        self.assertEqual(lobbyfresh.hostable(fresh(data={"overture": "2026-11-18.0", "osm": "etag-1"}), self.UI,
                                             NOW, CURRENT), "Map data changed since this build")
        self.assertEqual(lobbyfresh.hostable(fresh(), {"pitboxes": 1}, NOW, CURRENT), "Too few start places")

    def test_lobby_places_are_the_start_places_up_to_eight_players(self):
        self.assertEqual(lobbyfresh.lobby_places({"pitboxes": 20}), 8)
        self.assertEqual(lobbyfresh.lobby_places({"pitboxes": "6"}), 6)
        self.assertEqual(lobbyfresh.lobby_places({}), 0)

    def test_start_places(self):
        self.assertEqual(lobbyfresh.start_places({"pitboxes": 20}), 20)
        self.assertEqual(lobbyfresh.start_places({"pitboxes": "10"}), 10)
        self.assertEqual(lobbyfresh.start_places({}), 0)
        self.assertEqual(lobbyfresh.start_places({"pitboxes": 30}), 20)
        self.assertEqual(lobbyfresh.start_places({"pitboxes": "many"}), 0)


class JoinCheck(unittest.TestCase):
    def test_join_check(self):
        lobby = {"version": "0.9.0", "overture": "2026-11-18.0", "osm": "etag-2"}
        self.assertIsNone(lobbyfresh.join_check(lobby, CURRENT))
        self.assertEqual(lobbyfresh.join_check({**lobby, "version": "0.9.1"}, CURRENT), "version")
        self.assertEqual(lobbyfresh.join_check({**lobby, "overture": "2026-12-01.0"}, CURRENT), "data")
        self.assertEqual(lobbyfresh.join_check({**lobby, "osm": "etag-3"}, CURRENT), "data")


class Answer:
    def __init__(self, etag, size=12345):
        self.headers = {"etag": etag, "content-range": f"bytes 0-15/{size}"}


class Fetcher:
    """The tags server: answers a range request with its current ETag, or fails when etag is None."""

    def __init__(self, etag):
        self.etag, self.asked = etag, []

    def get(self, url, *, kind="demand", headers=None, lane=None):
        self.asked.append(headers)
        if self.etag is None:
            raise OSError("offline")
        return Answer(self.etag)


class RefreshPin(unittest.TestCase):
    """A host and a joiner who pinned the tags file a week apart both take the server's current version first."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.raw = self.tmp.name
        os.makedirs(os.path.join(self.raw, "osmtags"))
        self.pin = os.path.join(self.raw, "osmtags", "pinned")
        with open(self.pin, "w") as f:
            f.write(f'"etag-1"\n999\n{time.time() - 3 * 86400}\n')

    def tearDown(self):
        self.tmp.cleanup()

    def test_refresh_re_pins_a_changed_etag(self):
        self.assertEqual(osmtags.refresh_pin(self.raw, Fetcher('"etag-2"')), '"etag-2"')
        etag, size, when = open(self.pin).read().split("\n")[:3]
        self.assertEqual((etag, size), ('"etag-2"', "12345"))
        self.assertLess(time.time() - float(when), 60)

    def test_the_same_etag_keeps_the_pin(self):
        before = open(self.pin).read()
        self.assertEqual(osmtags.refresh_pin(self.raw, Fetcher('"etag-1"')), '"etag-1"')
        self.assertEqual(open(self.pin).read(), before)

    def test_offline_keeps_the_pin(self):
        before = open(self.pin).read()
        self.assertEqual(osmtags.refresh_pin(self.raw, Fetcher(None)), '"etag-1"')
        self.assertEqual(open(self.pin).read(), before)


if __name__ == "__main__":
    unittest.main()
