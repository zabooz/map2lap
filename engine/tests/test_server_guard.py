"""What the server refuses: another site's POSTs, requests without a track name, oversized bodies, builds with inputs out of
range, and builds or tidying that would touch a track folder that is not Map2Lap's."""
import io
import json
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "src"))

import server  # noqa: E402

OWN = {"Host": "127.0.0.1:8800", "Content-Type": "application/json"}


def post(path, body, headers=OWN):
    """(status, handler) of a POST through the real handler, without a socket."""
    data = body if isinstance(body, bytes) else json.dumps(body).encode()
    handler = object.__new__(server.Handler)
    handler.command, handler.path, handler.close_connection = "POST", path, False
    handler.headers = {"Content-Length": str(len(data)), **headers}
    handler.rfile = io.BytesIO(data)
    handler._send = mock.Mock()
    handler.do_POST()
    return handler._send.call_args.args[0], handler


class OwnPageTest(unittest.TestCase):
    def test_explicit_foreign_origin_and_cross_site_posts_are_refused(self):
        for extra in ({"Origin": "https://example.org"}, {"Origin": "null"}, {"Sec-Fetch-Site": "cross-site"}):
            with self.subTest(extra=extra):
                status, handler = post("/api/unknown", {}, {**OWN, **extra})
                self.assertEqual(403, status)
                self.assertTrue(handler.close_connection)

    def test_studio_formats_reach_their_handlers(self):
        for action, fmt, method in (("textures", "application/x-map2lap-textures", "_studio_textures"),
                                    ("install", "application/zip", "_install_studio"),
                                    ("draft", "application/x-map2lap-draft", "_studio_draft"),
                                    ("resources", "application/x-map2lap-resource", "_studio_resource"),
                                    ("season", "application/json", "_studio_season")):
            with self.subTest(action=action), mock.patch.object(server.Handler, method) as called:
                h = object.__new__(server.Handler)
                h.headers = {**OWN, "Content-Type": fmt, "Origin": "http://" + OWN["Host"]}
                h.path = "/api/studio/" + action
                h._send = mock.Mock()
                h.do_POST()
                called.assert_called_once()

    def test_json_request_requires_an_object(self):
        for data in (b"[]", b"null"):
            self.assertEqual(400, post("/api/delete", data)[0])

    def test_another_site_cannot_delete_build_or_change_settings(self):
        foreign = [{"Host": "127.0.0.1:8800", "Content-Type": "text/plain"},
                   {"Host": "127.0.0.1:8800"},
                   {"Host": "evil.example:8800", "Content-Type": "application/json"}]
        with mock.patch.object(server, "delete_track") as delete, mock.patch.object(server, "start_build") as build, \
             mock.patch.object(server.settings, "save") as save, mock.patch.object(server, "install_update") as update:
            for headers in foreign:
                for path in ("/api/delete", "/api/build", "/api/settings", "/api/update/install", "/api/library/x", "/nothing"):
                    with self.subTest(path=path, headers=headers):
                        status, handler = post(path, {"name": "a"}, headers)
                        self.assertEqual(403, status)
                        # (an unread body left on a kept-alive connection would be read as the next request)
                        self.assertTrue(handler.close_connection)
        for stand_in in (delete, build, save, update):
            stand_in.assert_not_called()

    def test_a_refused_put_closes_the_connection(self):
        handler = object.__new__(server.Handler)
        handler.path, handler.close_connection, handler.headers = "/api/editor/a/edits", False, {"Host": "evil.example"}
        handler._send = mock.Mock()
        handler.do_PUT()
        self.assertTrue(handler.close_connection)


class NameTest(unittest.TestCase):
    def test_delete_rebuild_and_play_need_a_name(self):
        with mock.patch.object(server, "delete_track") as delete, mock.patch.object(server, "start_build") as build, \
             mock.patch.object(server, "play") as play, mock.patch.object(server.mytracks, "load") as load:
            for path in ("/api/delete", "/api/rebuild", "/api/play"):
                for body in ({}, {"name": ""}, {"name": None}, {"name": 5}, {"name": "!!!"}):
                    with self.subTest(path=path, body=body):
                        self.assertEqual(400, post(path, body)[0])
        for stand_in in (delete, build, play, load):
            stand_in.assert_not_called()

    def test_a_track_called_route_still_deletes(self):
        with mock.patch.object(server, "delete_track", return_value=(200, {"ok": True})) as delete:
            self.assertEqual(200, post("/api/delete", {"name": "route"})[0])
        self.assertEqual("route", delete.call_args.args[0])


class BodyTest(unittest.TestCase):
    def test_a_negative_or_huge_length_is_refused_unread(self):
        for length in ("-1", str(server.trackedits.MAX_PUT_BYTES + 1), "x"):
            with self.subTest(length=length):
                status, handler = post("/api/stop", b"{}", {**OWN, "Content-Length": length})
                self.assertEqual(413, status)
                self.assertTrue(handler.close_connection)
                self.assertEqual(0, handler.rfile.tell())


    def test_a_body_that_is_not_json_is_a_bad_request(self):
        self.assertEqual(400, post("/api/stop", b"{")[0])


class Folders(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = tmp.name
        self.ac = os.path.join(self.root, "ac")
        for patch in (mock.patch.object(server, "ROOT", self.root),
                      mock.patch.object(server.settings, "ac_path", return_value=self.ac),
                      mock.patch.object(server.settings, "is_ac", return_value=True),
                      mock.patch.object(server.settings, "load", return_value={"clean": False, "cores": 100, "cache_gb": 0}),
                      mock.patch.object(server.csp, "busy", return_value=False),
                      mock.patch.object(server.trackcopy, "busy", return_value=False),
                      mock.patch.dict(server.job, state="idle", log=[]),
                      mock.patch.dict(server.running, clearing=False),
                      mock.patch.dict(server.updater.state, state="idle"),
                      mock.patch.object(server.threading, "Thread")):
            patch.start()
            self.addCleanup(patch.stop)

    def put(self, name, rel, text=""):
        path = os.path.join(self.ac, "content", "tracks", name, *rel.split("/"))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        return path

    def build(self, name="t", points=((46, 14), (47, 15)), width=100):
        server.job["state"] = "idle"
        return server.start_build(name, name, list(points), width, None)[0]


class ForeignFolderTest(Folders):
    def test_a_foreign_track_is_neither_built_over_nor_tidied_away(self):
        for name, rel, text in (("imola", "models.ini", ""), ("mod", "ui/ui_track.json", '{"author": "Someone"}'),
                                ("layouts", "ui/gp/ui_track.json", '{"author": "Someone"}')):
            with self.subTest(name=name):
                kept = self.put(name, rel, text)
                self.assertEqual(409, self.build(name))
                server.tidy(name, False, 0.0, say=lambda msg: None)
                self.assertTrue(os.path.exists(kept))

    def test_damaged_settings_are_neither_rebuilt_nor_deleted(self):
        kept = self.put("broken", "data/map2lap.json", "{broken")
        self.put("broken", "ui/ui_track.json", '{"author":"Map2Lap"}')
        self.assertEqual(409, self.build("broken"))
        server.tidy("broken", False, float("inf"), say=lambda msg: None)
        self.assertTrue(os.path.exists(kept))

    def test_our_tracks_are_built_over(self):
        self.put("new", "data/map2lap.json", "{}")
        self.put("old", "ui/ui_track.json", '{"author": "ac-export"}')
        os.makedirs(os.path.join(self.ac, "content", "tracks", "empty", "data"))
        for name in ("new", "old", "empty", "absent"):
            with self.subTest(name=name):
                self.assertEqual(200, self.build(name))

    def test_map_build_cannot_replace_a_published_track_or_a_kunos_import(self):
        for key in ("official", "kunos"):
            self.put(key, "data/map2lap.json", json.dumps({key: {"id": "test"}, "title": key}))
            with self.subTest(key=key):
                self.assertEqual(409, self.build(key))

    def test_a_build_cannot_take_the_staging_folder_of_an_official_install(self):
        with mock.patch.dict(server.official_state, state="downloading", id="x"):
            self.assertEqual(409, self.build("m2l_x"))

    def test_cleanup_of_a_legacy_track_keeps_other_files_even_if_the_model_is_missing(self):
        self.put("old", "ui/ui_track.json", '{"author":"Map2Lap"}')
        extra = self.put("old", "skins/user/paint.dds", "custom")
        server.tidy("old", False, 0, say=lambda msg: None)
        self.assertTrue(os.path.isfile(extra))

    def test_stop_removes_our_half_track_and_the_staged_kn5(self):
        self.put("half", "ui/ui_track.json", '{"author": "Map2Lap"}')
        server.tidy("half", False, 0.0, say=lambda msg: None)
        self.assertFalse(os.path.exists(os.path.join(self.ac, "content", "tracks", "half")))
        self.put("kept", "data/map2lap.json", "{}")
        old, staged = self.put("kept", "kept.kn5", "old"), self.put("kept", "kept.kn5.tmp", "half")
        os.utime(old, (1, 1))
        server.tidy("kept", False, 100.0, say=lambda msg: None)
        self.assertTrue(os.path.exists(old))
        self.assertFalse(os.path.exists(staged))

    def test_tidy_never_removes_an_installation_by_timestamp(self):
        recipe = self.put("kept", "data/map2lap.json", "{}")
        model = self.put("kept", "kept.kn5", "original")
        os.utime(recipe, (1, 1))
        server.tidy("kept", False, 100, say=lambda msg: None)
        self.assertTrue(os.path.isfile(model))
        self.assertTrue(os.path.isfile(recipe))

    def test_stop_between_renames_restores_the_original_even_without_a_server_restart(self):
        tracks = os.path.join(self.ac, "content", "tracks")
        old, stage = server.trackcopy.OLD + "t", server.trackcopy.TEMPORARY + "t"
        self.put(old, "data/map2lap.json", "{}")
        self.put(old, "t.kn5", "original")
        self.put(stage, "t.kn5", "new")
        other = self.put(server.trackcopy.TEMPORARY + "other", "other.kn5", "unrelated")
        server.tidy("t", False, 0, say=lambda msg: None)
        with open(os.path.join(tracks, "t", "t.kn5"), encoding="utf-8") as f:
            self.assertEqual("original", f.read())
        self.assertFalse(os.path.exists(os.path.join(tracks, stage)))
        self.assertFalse(os.path.exists(os.path.join(tracks, old)))
        self.assertTrue(os.path.exists(other))


class InputRangeTest(Folders):
    def test_corridor_width_and_points(self):
        for width in (0, 29, 401, float("nan"), float("inf"), "wide", [1]):
            with self.subTest(width=width):
                self.assertEqual(400, self.build(width=width))
        for width in (30, 400, None):
            with self.subTest(width=width):
                self.assertEqual(200, self.build(width=width))
        self.assertEqual(200, self.build(points=[(46, 14)] * 200))
        self.assertEqual(400, self.build(points=[(46, 14)] * 201))


class StagedKn5Test(unittest.TestCase):
    def test_a_write_that_fails_keeps_the_previous_kn5_and_leaves_nothing_staged(self):
        from track import kn5
        with tempfile.TemporaryDirectory() as tmp:
            model = os.path.join(tmp, "t.kn5")
            with open(model, "wb") as f:
                f.write(b"installed track")
            with self.assertRaises(OSError):
                kn5.write_streamed(model, [], [], kn5.Node(1, "root", 1, matrix=(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)),
                                   [os.path.join(tmp, "missing_chunk")], 1)
            with open(model, "rb") as f:
                self.assertEqual(b"installed track", f.read())
            self.assertEqual(["t.kn5"], os.listdir(tmp))


if __name__ == "__main__":
    unittest.main()
