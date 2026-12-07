"""Official tracks: the catalog from map2lap.couchcoding.at, merged with the installed folders, and an install that
checks every downloaded byte and the zip's paths before the folder appears in AC."""
import hashlib
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src"))
from app import mytracks, official  # noqa: E402

URL = "https://github.com/zabooz/map2lap-tracks/releases/download/heiligenblut_short-v1/m2l_heiligenblut_short.zip"


def entry(**over):
    """One catalog entry as /api/tracks of the site lists it. Pure."""
    e = {"id": "heiligenblut_short", "folder": "m2l_heiligenblut_short", "version": 1, "title": "Heiligenblut Short",
         "kind": "route", "length_m": 13509.8, "tiles": 104, "kn5_bytes": 900, "download_bytes": 10,
         "description": "Up to the glacier.", "published": "2026-12-07",
         "parts": [{"url": URL, "size": 10, "sha256": "a" * 64}]}
    e.update(over)
    return e


def track_zip(folder="m2l_heiligenblut_short", track_id="heiligenblut_short", version=1, extra=(), info=None):
    """A zipped official track folder. Pure."""
    stream = io.BytesIO()
    meta = info if info is not None else {"title": "Heiligenblut Short", "points": [[47.0, 12.8], [47.1, 12.9]],
                                          "official": {"id": track_id, "version": version}}
    with zipfile.ZipFile(stream, "w") as z:
        z.writestr(f"{folder}/{folder}.kn5", b"kn5" * 300)
        z.writestr(f"{folder}/data/map2lap.json", json.dumps(meta))
        z.writestr(f"{folder}/ui/ui_track.json", "{}")
        for name, data in extra:
            z.writestr(name, data)
    return stream.getvalue()


def served(raw, parts=1):
    """The catalog entry for raw split into `parts` downloads, and a fetch that serves them by URL. Pure."""
    size = -(-len(raw) // parts)
    chunks = [raw[i:i + size] for i in range(0, len(raw), size)]
    urls = [URL + f".{n:03d}" for n in range(1, len(chunks) + 1)]
    files = dict(zip(urls, chunks))
    e = entry(download_bytes=len(raw), parts=[{"url": u, "size": len(c), "sha256": hashlib.sha256(c).hexdigest()}
                                              for u, c in files.items()])
    return e, lambda url: io.BytesIO(files[url])


class CatalogTest(unittest.TestCase):
    def test_reads_valid_entries_and_drops_others(self):
        tracks = official.parse_catalog({"schema": 1, "tracks": [
            entry(), entry(id="Bad Id"), entry(id="x", folder="elsewhere"),
            entry(id="y", folder="m2l_y", parts=[{"url": "https://evil.test/y.zip", "size": 1, "sha256": "a" * 64}]),
            entry(id="z", folder="m2l_z", parts=[]),
        ]})
        self.assertEqual([t["id"] for t in tracks], ["heiligenblut_short"])

    def test_refuses_another_schema(self):
        with self.assertRaises(ValueError):
            official.parse_catalog({"schema": 2, "tracks": []})


class ListingTest(unittest.TestCase):
    def test_not_installed_entry_is_a_track_without_a_file(self):
        [t] = official.listing([official.parse_catalog({"schema": 1, "tracks": [entry()]})[0]], [])
        self.assertEqual(t["name"], "m2l_heiligenblut_short")
        self.assertIsNone(t["kn5_bytes"])
        self.assertEqual(t["official"], {"id": "heiligenblut_short", "version": 1, "installed_version": None,
                                         "update": False, "download_bytes": 10, "description": "Up to the glacier.",
                                         "published": "2026-12-07"})

    def test_installed_track_keeps_its_own_facts_and_sees_an_update(self):
        installed = {"name": "m2l_heiligenblut_short", "title": "Heiligenblut Short", "kn5_bytes": 815,
                     "best_lap": {"time_ms": 1}, "official": {"id": "heiligenblut_short", "version": 1}}
        [t] = official.listing([entry(version=2)], [installed])
        self.assertEqual(t["kn5_bytes"], 815)
        self.assertEqual(t["best_lap"], {"time_ms": 1})
        self.assertEqual(t["official"]["installed_version"], 1)
        self.assertTrue(t["official"]["update"])

    def test_installed_track_gone_from_the_catalog_stays_listed(self):
        installed = {"name": "m2l_old", "title": "Old", "kn5_bytes": 5, "official": {"id": "old", "version": 3}}
        [t] = official.listing([], [installed, {"name": "mine", "title": "Mine", "kn5_bytes": 5}])
        self.assertEqual(t["name"], "m2l_old")
        self.assertEqual(t["official"]["installed_version"], 3)
        self.assertFalse(t["official"]["update"])


class MyTracksTest(unittest.TestCase):
    def test_an_official_track_is_marked_and_never_outdated(self):
        with tempfile.TemporaryDirectory() as ac:
            d = Path(ac, "content", "tracks", "m2l_x")
            (d / "data").mkdir(parents=True)
            (d / "m2l_x.kn5").write_bytes(b"k")
            (d / "data" / "map2lap.json").write_text(json.dumps({"title": "X", "track_version": "0.0.1",
                                                                 "official": {"id": "x", "version": 1}}))
            [t] = mytracks.listing(ac)
            self.assertEqual(t["official"], {"id": "x", "version": 1})
            self.assertFalse(t["outdated"])


class EditorTest(unittest.TestCase):
    def test_the_editor_refuses_an_official_track(self):
        from app import trackview
        with tempfile.TemporaryDirectory() as ac:
            d = Path(ac, "content", "tracks", "m2l_x")
            (d / "data").mkdir(parents=True)
            (d / "m2l_x.kn5").write_bytes(b"k")
            (d / "data" / "map2lap.json").write_text(json.dumps({"title": "X", "official": {"id": "x", "version": 1}}))
            with self.assertRaises(trackview.NotOurs):
                trackview.kn5_path(ac, "m2l_x")


class InstallTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.ac = Path(tmp.name, "ac")
        (self.ac / "content" / "tracks").mkdir(parents=True)
        self.work = Path(tmp.name, "download")
        self.folder = self.ac / "content" / "tracks" / "m2l_heiligenblut_short"

    def install(self, e, fetch):
        state = {}
        official.install(str(self.ac), e, fetch=fetch, work=str(self.work), state=state)
        return state

    def test_downloads_checks_and_installs_a_track_in_parts(self):
        e, fetch = served(track_zip(), parts=3)
        state = self.install(e, fetch)
        self.assertTrue((self.folder / "m2l_heiligenblut_short.kn5").is_file())
        self.assertEqual(json.loads((self.folder / "data" / "map2lap.json").read_text())["official"]["version"], 1)
        self.assertEqual(state["done"], e["download_bytes"])
        self.assertFalse(self.work.exists())
        self.assertEqual([p.name for p in self.folder.parent.iterdir()], ["m2l_heiligenblut_short"])

    def test_a_damaged_download_leaves_nothing(self):
        e, fetch = served(track_zip())
        e["parts"][0]["sha256"] = "0" * 64
        with self.assertRaisesRegex(ValueError, "damaged"):
            self.install(e, fetch)
        self.assertEqual(list(self.folder.parent.iterdir()), [])
        self.assertFalse(self.work.exists())

    def test_paths_outside_the_track_folder_are_refused(self):
        for bad in ("../evil.txt", "m2l_heiligenblut_short/../../evil.txt", "/abs.txt", "other/file.txt"):
            with self.subTest(bad=bad):
                e, fetch = served(track_zip(extra=[(bad, b"x")]))
                with self.assertRaisesRegex(ValueError, "not a Map2Lap track"):
                    self.install(e, fetch)
                self.assertEqual(list(self.folder.parent.iterdir()), [])

    def test_a_zip_of_another_track_is_refused(self):
        e, fetch = served(track_zip(track_id="other"))
        with self.assertRaisesRegex(ValueError, "not a Map2Lap track"):
            self.install(e, fetch)
        self.assertEqual(list(self.folder.parent.iterdir()), [])

    def test_never_replaces_a_users_own_folder_of_that_name(self):
        (self.folder / "data").mkdir(parents=True)
        (self.folder / "data" / "map2lap.json").write_text(json.dumps({"title": "Mine"}))
        e, fetch = served(track_zip())
        with self.assertRaisesRegex(ValueError, "already has a track"):
            self.install(e, fetch)
        self.assertEqual(json.loads((self.folder / "data" / "map2lap.json").read_text()), {"title": "Mine"})

    def test_an_update_replaces_the_installed_version(self):
        self.install(*served(track_zip()))
        (self.folder / "stale.txt").write_text("from v1")
        e, fetch = served(track_zip(version=2))
        e["version"] = 2
        self.install(e, fetch)
        self.assertEqual(json.loads((self.folder / "data" / "map2lap.json").read_text())["official"]["version"], 2)
        self.assertFalse((self.folder / "stale.txt").exists())
        self.assertEqual([p.name for p in self.folder.parent.iterdir()], ["m2l_heiligenblut_short"])


if __name__ == "__main__":
    unittest.main()
