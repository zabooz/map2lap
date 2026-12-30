"""Garage HTTP errors and geometry revalidation without a listening socket."""
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
import server
from garage_fixture import make_e30
from app import garage


class GarageServerTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.ac = Path(tmp.name)
        self.root = make_e30(self.ac)
        use_ac = patch.object(server.settings, "ac_path", return_value=str(self.ac))
        use_ac.start()
        self.addCleanup(use_ac.stop)
        self.handler = object.__new__(server.Handler)
        self.handler.headers = {"Host":"localhost", "Content-Type":"application/json"}
        self.handler._send = Mock(side_effect=lambda *args, **kw: (args,kw))
        self.handler._own_page = lambda *_: True

    def test_busy_installation_returns_a_conflict_without_waiting(self):
        self.handler._body = lambda: {}
        with patch.object(server, "play_lock") as busy:
            busy.acquire.return_value = False
            for action in ("delete", "export"):
                self.handler.path = "/api/garage/" + action
                reply, _ = self.handler.do_POST()
                self.assertEqual(reply[0], 409)
                self.assertIn("install", reply[1]["error"].lower())
            busy.acquire.assert_called_with(blocking=False)
            busy.release.assert_not_called()

    def test_validation_errors_reach_get_and_post_but_paths_stay_local(self):
        self.handler.path = "/api/garage/bmw_m3_e30/appearance?skin=missing"
        self.assertEqual(self.handler.do_GET()[0][1]["error"], "Unknown skin")
        self.handler.path = "/api/garage/preview"
        self.handler._body = lambda: dict(model="bmw_m3_e30",skin="red",front="stock",rear="stock",final="stock",
                                         paint=dict(sizes=dict(F=dict(rim=4,diameter=-100,width=0,offset=0))))
        (self.root/"data/tyres.ini").write_text("[FRONT]\nRADIUS=.26\nRIM_RADIUS=.22\nWIDTH=.2\n")
        self.assertEqual(self.handler.do_POST()[0][1]["error"], "Rim must fit inside the tyre")
        with patch.object(garage,"preview",side_effect=OSError("/private/path")), self.assertLogs(level="WARNING"):
            self.assertNotIn("/private", self.handler.do_POST()[0][1]["error"])

    def test_geometry_revalidation_does_not_replace_the_cached_length_with_zero(self):
        handler = self.handler
        handler.send_response = handler.end_headers = Mock()
        handler.send_header = Mock()
        handler.wfile = Mock()
        handler.command = "GET"
        server.Handler._send(handler, 304, b"", headers={"ETag":'"model"'})
        self.assertNotIn(("Content-Length", "0"), [call.args for call in handler.send_header.call_args_list])

    def test_geometry_revalidates_both_model_and_wheel_dimensions(self):
        self.handler.path = garage.appearance(self.ac, self.root.name, "red")["geometry"]
        args, kw = self.handler.do_GET()
        self.assertEqual(args[0], 200)
        tag = self.handler.headers["If-None-Match"] = kw["headers"]["ETag"]
        with patch.object(garage.assets, "geometry", side_effect=AssertionError("reloaded")):
            self.assertEqual(self.handler.do_GET()[0][:2], (304, b""))
        with (self.root/"data/tyres.ini").open("a") as out:
            out.write("; new tyre revision\n")
        args, kw = self.handler.do_GET()
        self.assertEqual(args[0], 200)
        self.assertNotEqual(tag, kw["headers"]["ETag"])
