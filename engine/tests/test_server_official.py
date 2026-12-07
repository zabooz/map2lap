"""My tracks → Official on the server: the catalog (the last one read when offline), an install in the background that
waits for AC and builds, and no rebuild of an official track."""
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../../src")))
import server  # noqa: E402
from app import official  # noqa: E402

ENTRY = {"id": "x", "folder": "m2l_x", "version": 1, "title": "X", "kind": "route", "download_bytes": 3,
         "parts": [{"url": official.DOWNLOADS + "x-v1/m2l_x.zip", "size": 3, "sha256": "a" * 64}]}


class OfficialServerTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.ac = Path(tmp.name, "ac")
        (self.ac / "content" / "tracks").mkdir(parents=True)
        for obj, name, value in ((server, "job", {"state": "idle"}), (server, "running", {"clearing": False}),
                                 (server, "official_state", {"state": "idle"}),
                                 (server, "OFFICIAL_CATALOG", str(Path(tmp.name, "catalog.json")))):
            patch = mock.patch.object(obj, name, value)
            patch.start()
            self.addCleanup(patch.stop)
        for obj, name, value in ((server.settings, "ac_path", lambda: str(self.ac)),
                                 (server.route_race, "ac_running", lambda: False)):
            patch = mock.patch.object(obj, name, value)
            patch.start()
            self.addCleanup(patch.stop)

    def test_lists_the_catalog_and_keeps_it_for_offline(self):
        with mock.patch.object(official, "fetch_catalog", return_value=[ENTRY]):
            code, body = server.official_tracks()
        self.assertEqual((200, None), (code, body["error"]))
        self.assertEqual([t["name"] for t in body["tracks"]], ["m2l_x"])
        with mock.patch.object(official, "fetch_catalog", side_effect=OSError("offline")):
            code, body = server.official_tracks()
        self.assertEqual([t["name"] for t in body["tracks"]], ["m2l_x"])
        self.assertIn("could not be reached", body["error"])

    def test_install_starts_in_the_background(self):
        with mock.patch.object(official, "fetch_catalog", return_value=[ENTRY]), \
             mock.patch.object(official, "install") as install, \
             mock.patch.object(server.threading, "Thread") as thread:
            code, body = server.official_install("x")
            thread.call_args.kwargs["target"](*thread.call_args.kwargs["args"])
        self.assertEqual(200, code)
        self.assertEqual(install.call_args.args[:2], (str(self.ac), ENTRY))
        self.assertEqual(server.official_state["state"], "done")

    def test_install_refuses_while_ac_or_a_build_runs_or_for_an_unknown_track(self):
        with mock.patch.object(official, "fetch_catalog", return_value=[ENTRY]), \
             mock.patch.object(server.threading, "Thread") as thread:
            self.assertEqual(404, server.official_install("nope")[0])
            with mock.patch.object(server.route_race, "ac_running", return_value=True):
                self.assertIn("Assetto Corsa", server.official_install("x")[1]["error"])
            server.job["state"] = "running"
            self.assertEqual(409, server.official_install("x")[0])
            server.job["state"] = "idle"
            server.official_state["state"] = "downloading"
            self.assertEqual(409, server.official_install("x")[0])
        thread.assert_not_called()

    def test_a_failed_install_reports_its_message(self):
        with mock.patch.object(official, "fetch_catalog", return_value=[ENTRY]), \
             mock.patch.object(official, "install", side_effect=ValueError("The download is damaged (try again)")), \
             mock.patch.object(server.threading, "Thread") as thread:
            server.official_install("x")
            thread.call_args.kwargs["target"](*thread.call_args.kwargs["args"])
        self.assertEqual(server.official_state["state"], "error")
        self.assertIn("damaged", server.official_state["error"])

    def test_an_official_track_is_not_rebuilt(self):
        d = self.ac / "content" / "tracks" / "m2l_x"
        (d / "data").mkdir(parents=True)
        (d / "data" / "map2lap.json").write_text(json.dumps({"title": "X", "points": [[1, 2], [3, 4]],
                                                             "official": {"id": "x", "version": 1}}))
        handler = object.__new__(server.Handler)
        handler.path = "/api/rebuild"
        handler.headers = {}
        handler._own_page = lambda *a: True
        handler._body = lambda: {"name": "m2l_x"}
        handler._send = mock.Mock()
        with mock.patch.object(server, "start_build") as build:
            handler.do_POST()
        build.assert_not_called()
        self.assertEqual(409, handler._send.call_args.args[0])


if __name__ == "__main__":
    unittest.main()
