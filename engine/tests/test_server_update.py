"""App updates and Editor saves cannot interrupt each other, in either request order."""
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../../src")))
import server  # noqa: E402
from app import assetloader, assetsync, trackcopy, updater  # noqa: E402


class UpdateSaveTest(unittest.TestCase):
    def setUp(self):
        for obj, name, value in ((updater, "state", {"state": "idle"}),
                                 (server, "job", {"state": "idle"}), (server, "running", {"clearing": False})):
            patch = mock.patch.object(obj, name, value)
            patch.start()
            self.addCleanup(patch.stop)

    def test_update_refuses_active_save_before_requesting_a_release(self):
        with mock.patch.object(updater, "possible", return_value=True), \
             mock.patch.object(server.csp, "busy", return_value=False), \
             mock.patch.object(server.version, "latest") as latest, trackcopy.alone():
            code, body = server.install_update()
        self.assertEqual(409, code)
        self.assertIn("saved", body["error"])
        latest.assert_not_called()
        self.assertEqual("idle", updater.state["state"])

    def test_save_refuses_downloading_and_restarting_update_without_writing(self):
        handler = object.__new__(server.Handler)
        handler._own_page = lambda *_: True
        handler._body = lambda: {}
        handler._send = mock.Mock()
        with mock.patch.object(server.settings, "ac_path", return_value="unused"), \
             mock.patch.object(trackcopy, "_save", return_value={}) as write:
            for state in ("downloading", "restarting"):
                with self.subTest(state=state):
                    updater.state["state"] = state
                    handler._save_track("one")
                    self.assertEqual(409, handler._send.call_args.args[0])
                    self.assertIn("update", handler._send.call_args.args[1]["error"])
                    self.assertFalse(trackcopy.busy())
            write.assert_not_called()

    def test_only_restart_after_an_update_if_the_app_was_not_closed(self):
        with (mock.patch.object(server, "pages", server.window.Pages()),
              mock.patch.object(assetloader, "pause"), mock.patch.object(updater, "download"),
              mock.patch.object(server.time, "sleep"), mock.patch.object(server, "shutdown"),
              mock.patch.object(server.os, "_exit") as leave):
            server.pages.open(0)
            server._install({})
            leave.assert_called_with(updater.RESTART)
            server.pages.close(1)
            server._install({})
            leave.assert_called_with(0)

    def test_a_failed_update_lets_the_background_download_go_on(self):
        calls = []
        with mock.patch.object(assetloader, "pause", lambda: calls.append("pause")), mock.patch.object(assetloader, "start", lambda: calls.append("start")), \
             mock.patch.object(updater, "download", side_effect=lambda rel: (calls.append("download"), (_ for _ in ()).throw(OSError("offline")))):
            server._install({})
        self.assertEqual(["pause", "download", "start"], calls)
        self.assertEqual("error", updater.state["state"])


class LoadingAssetsTest(unittest.TestCase):
    """Song designs, library and Track Studio say that they are still loading; tracks from the map do not wait."""
    def setUp(self):
        for obj, name, value in ((assetsync, "ready", lambda group, root=None: False), (assetsync, "hurry", []),
                                 (assetsync, "state", {"group": "songs", "done": 45, "total": 100, "error": None})):
            patch = mock.patch.object(obj, name, value)
            patch.start()
            self.addCleanup(patch.stop)

    def request(self, path):
        handler = object.__new__(server.Handler)
        handler.path, handler.command, handler.headers, handler._send = path, "GET", {}, mock.Mock()
        handler.do_GET()
        return handler._send.call_args.args[:2]

    def test_a_song_track_waits_for_its_designs(self):
        with mock.patch.object(server.settings, "is_ac", return_value=True), mock.patch.object(server.settings, "ac_path", return_value="unused"):
            code, body = server.start_music_build("demo")
        self.assertEqual((409, "Song designs are still loading (45 %). Try again in a moment."), (code, body["error"]))
        self.assertEqual(["songs"], assetsync.hurry)

    def test_the_library_says_so_instead_of_showing_half_of_it(self):
        for path in ("/api/library/models", "/api/library/materials", "/api/library/groups"):
            code, body = self.request(path)
            self.assertEqual(503, code)
            self.assertIn("The object library is still loading", body["error"])

    def test_a_native_song_object_waits_for_the_song_designs(self):
        from app import songobjects
        with self.assertRaisesRegex(ValueError, "Song designs"):
            songobjects.original(next(iter(songobjects._catalogue())))

    def test_the_page_can_ask_how_far_the_groups_are(self):
        code, body = self.request("/api/assets")
        self.assertEqual(200, code)
        self.assertEqual({"title": "Song designs", "ready": False, "percent": 45}, body["groups"]["songs"])
        self.assertNotIn("starting", body)


if __name__ == "__main__":
    unittest.main()
