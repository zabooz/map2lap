"""Studio HTTP errors during direct installation and texture preparation."""
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
import server


class StudioServerTest(unittest.TestCase):
    def setUp(self):
        self.handler = object.__new__(server.Handler)
        self.handler.headers = {"Content-Length": "4"}
        self.handler.path = "/api/studio/install"
        self.handler._send = lambda *args: args
        self.handler._own_page = lambda *_: True
        self.handler.rfile = Mock()

    def test_import_only_accepts_small_local_batches_of_verge_blocks(self):
        import io
        self.handler.path = "/api/studio/verge"
        for n, status in [(33, 200), (32, 400), (1 << 20, 413)]:
            self.handler.headers = {"Content-Length": str(n)}
            self.handler.rfile = io.BytesIO(b"\x01" + bytes(32))
            result = self.handler.do_POST()
            self.assertEqual(status, result[0])
            if status == 200:
                self.assertEqual(8, len(result[1]))
        with patch.object(self.handler, "_own_page", return_value=False):
            self.assertEqual(403, self.handler.do_POST()[0])

    def test_reference_requests_accept_only_small_same_origin_json(self):
        import io
        import json
        for action, payload in [("aerial", {"tile": [18, 131072, 131072]}),
                                ("widths", {"geo": [0, 0], "spans": [[[i*3, 0, 1, 0, 7] for i in range(6)]]})]:
            self.handler.path = "/api/studio/" + action
            body = json.dumps(payload).encode()
            self.handler.headers = {"Content-Length": str(len(body))}
            self.handler.rfile = io.BytesIO(body)
            self.assertEqual(self.handler.do_POST()[0], 200)
            self.handler.rfile = io.BytesIO(b"{}")
            self.handler.headers = {"Content-Length": "2"}
            self.assertEqual(self.handler.do_POST()[0], 400)
            self.handler.headers = {"Content-Length": str(1 << 20)}
            self.assertEqual(self.handler.do_POST()[0], 413)
            with patch.object(self.handler, "_own_page", return_value=False):
                self.assertEqual(self.handler.do_POST()[0], 403)

    def test_failed_texture_worker_returns_an_explanation(self):
        from concurrent.futures.process import BrokenProcessPool
        with patch.object(server.studiotextures, "compress", side_effect=BrokenProcessPool()):
            status, body = self.handler._studio_textures()
        self.assertEqual(status, 500)
        self.assertIn("compress", body["error"])

    def test_the_page_gets_the_files_of_a_season_and_an_explanation_without_one(self):
        import io
        import json
        import zipfile
        self.handler.path = "/api/studio/season"
        for season, expected in (("winter", 200), ("spring", 400)):
            body = json.dumps({"season": season, "world": "touge", "trees": ""}).encode()
            self.handler.headers, self.handler.rfile = {"Content-Length": str(len(body))}, io.BytesIO(body)
            status, answer, *_ = self.handler.do_POST()
            self.assertEqual(expected, status)
            if status == 200:
                with zipfile.ZipFile(io.BytesIO(answer)) as files:
                    self.assertEqual({"extension/map2lap_seasons.ini", "extension/map2lap_snow_cover.lua"}, set(files.namelist()))
            else:
                self.assertIn("season", answer["error"])

    def test_insufficient_memory_releases_the_installation_and_explains_the_failure(self):
        with (patch.object(server.route_race, "ac_running", return_value=False),
              patch.object(server, "_build_blocker", return_value=None),
              patch.object(server.settings, "ac_path", return_value=""),
              patch.object(server.studioinstall, "install", side_effect=MemoryError)):
            status, body = self.handler._install_studio()
        self.assertEqual(status, 500)
        self.assertIn("memory", body["error"])
        self.assertFalse(server.trackcopy._making.locked())
        self.assertFalse(server.play_lock.locked())

    def test_the_page_names_the_track_that_a_new_version_replaces(self):
        with (patch.object(server.route_race, "ac_running", return_value=False), patch.object(server, "_build_blocker", return_value=None),
              patch.object(server.settings, "ac_path", return_value="ac"), patch.object(server.trackedits, "clear") as clear,
              patch.object(server.tracknative, "forget") as forget,
              patch.object(server.studioinstall, "install", return_value={"name": "m2l_studio_hill", "title": "Hill"}) as install):
            for path, replaced in (("/api/studio/install", None), ("/api/studio/install?replace=m2l_studio_hill", "m2l_studio_hill")):
                with self.subTest(path):
                    self.handler.path = path
                    self.assertEqual(200, self.handler.do_POST()[0])
                    self.assertEqual(replaced, install.call_args.kwargs["replace"])
                    self.assertEqual(bool(replaced), clear.called, "what the Editor remembers of the old road goes")
                    self.assertEqual(bool(replaced), forget.called)


if __name__ == "__main__":
    unittest.main()
