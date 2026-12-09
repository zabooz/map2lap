"""Hosting a self-hosted lobby: acServer, the router's ports and the site, with stand-ins for all three."""
import json
from pathlib import Path
import socket
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import lobby  # noqa: E402
from app.multiplayer import Refused  # noqa: E402

CURRENT = {"version": "0.9.0", "overture": "2026-11-18.0", "osm": "etag-2"}
NOW = 1_800_000_000.0
WEATHER = {"kind": "dry", "intensity": "light", "windDirection": -1, "windSpeed": 12, "fog": False,
           "windscreenSnow": True, "season": "summer", "airTemperature": 18, "roadTemperature": 25}


class Site:
    """The site's lobby API: records each call and answers as the site would."""

    def __init__(self):
        self.calls, self.listed, self.gone = [], True, False

    def __call__(self, path, fields=None, method=None):
        self.calls.append((method or ("POST" if fields is not None else "GET"), path, fields))
        if self.gone and path == "L1":
            raise Refused("no such lobby", 404)
        if path == "" and fields is not None:
            return {"id": "L1", "reachable": True}
        if path == "":
            return [{"id": "L1"}] if self.listed else []
        if path == "L1":
            return {"id": "L1", "members": [{"name": "Alice", "state": "ready", "progress": 1, "reason": None,
                                             "host": True}], "starts": 0}
        return {}

    def posted(self, path):
        return [f for m, p, f in self.calls if p == path and m == "POST"]


class Server:
    """acServer: records its starts."""
    instances = []

    comes_up = True

    def __init__(self, ac, work):
        self.starts, self.stopped, self.over = [], 0, False
        Server.instances.append(self)

    def ready(self, ports):
        return Server.comes_up

    def start(self, phase, setup, password, ports=None, admin_password=""):
        self.starts.append((phase, setup, password))

    def stop(self):
        self.stopped += 1

    def running(self):
        return True

    def race_over(self, since):
        return self.over


class Mapping:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


class Hosting(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.ac = Path(self.tmp.name) / "ac"
        self.track = self.ac / "content" / "tracks" / "m2l_circuit"
        (self.track / "data").mkdir(parents=True)
        (self.track / "ui").mkdir()
        (self.track / "data" / "surfaces.ini").write_text("[SURFACE_0]\nKEY=ROAD\n")
        (self.track / "m2l_circuit.kn5").write_bytes(b"sc6969")
        (self.track / "ui" / "ui_track.json").write_text(json.dumps(
            {"pitboxes": "12", "country": "Österreich", "city": "Heiligenblut"}))
        self.entry = {"name": "m2l_circuit", "kind": "circuit", "title": "Lake ring", "code": "M2L1-xyz",
                      "version": "0.9.0", "kn5_bytes": 6, "edited": False, "built": NOW - 60, "length_m": 4200,
                      "data": {"overture": "2026-11-18.0", "osm": "etag-2"}}
        self.site, self.mapping, self.sums = Site(), Mapping(), ["a" * 64]
        Server.instances, Server.comes_up = [], True
        self.refreshed, self.busy = [], []

        def current(refresh):
            self.refreshed.append(refresh)
            return dict(CURRENT)
        self.hosting = lobby.Hosting(site=self.site, server=Server, open_ports=lambda *a, **k: self.mapping,
                                     current_data=current, checksum=lambda d: self.sums[0],
                                     listing=lambda ac: [self.entry], now=lambda: NOW, work=Path(self.tmp.name) / "work",
                                     ticker=False, busy_ports=lambda ports: self.busy)

    def tearDown(self):
        self.hosting.close()
        self.tmp.cleanup()

    def open(self, **over):
        options = {"car": "bmw_m3_e30", "laps": 3, "sun_angle": -20, "weather": WEATHER, "slots": 30,
                   "lobby_password": None, "name": "Alice", **over}
        return self.hosting.open(self.ac, self.track, options)

    def test_open_registers_code_checksum_slots_and_data_versions(self):
        state = self.open()
        self.assertEqual(self.refreshed, [True])
        (body,) = self.site.posted("")
        self.assertEqual({k: body[k] for k in ("track", "car", "code", "checksum", "version", "overture", "osm",
                                                 "kind", "laps", "slots", "port", "cport", "name", "region", "title")},
                         {"track": "m2l_circuit", "car": "bmw_m3_e30", "code": "M2L1-xyz", "checksum": "a" * 64,
                          "version": "0.9.0", "overture": "2026-11-18.0", "osm": "etag-2", "kind": "circuit",
                          "laps": 3, "slots": 12, "port": 9600, "cport": 8081, "name": "Alice",
                          "region": "Heiligenblut, Österreich", "title": "Lake ring"})
        self.assertNotIn("lobby_password", body)
        self.assertEqual(body["conditions"]["windSpeed"], 12)
        self.assertTrue(0 <= body["conditions"]["windDirection"] <= 359)
        self.assertNotIn("windscreenSnow", body["conditions"])
        (server,) = Server.instances
        phase, setup, password = server.starts[0]
        self.assertEqual((phase, setup["slots"], setup["track"], setup["graphics"]), ("waiting", 12, "m2l_circuit", "3_clear"))
        self.assertGreaterEqual(len(password), 16)
        self.assertTrue((self.ac / "server" / "content" / "tracks" / "m2l_circuit" / "data" / "surfaces.ini").exists())
        self.assertEqual((state["phase"], state["lobby"], state["ports"], state["reachable"]),
                         ("waiting", "L1", "upnp", True))

    def test_ports_another_program_holds_are_refused_before_anything_starts(self):
        self.busy = ["TCP 9600", "TCP 8081"]
        with self.assertRaises(Refused) as caught:
            self.open()
        self.assertIn("TCP 9600, TCP 8081", str(caught.exception))
        self.assertEqual((Server.instances, self.site.calls), ([], []))
        self.assertEqual(self.hosting.state()["phase"], "closed")

    def test_an_acserver_that_does_not_come_up_is_stopped_and_never_listed(self):
        Server.comes_up = False
        with self.assertRaises(Refused) as caught:
            self.open()
        self.assertIn("acServer did not start", str(caught.exception))
        self.assertEqual(self.site.posted(""), [])
        self.assertGreaterEqual(Server.instances[0].stopped, 1)
        self.assertEqual(self.hosting.state()["phase"], "closed")

    def test_an_old_build_is_refused_and_nothing_starts(self):
        self.entry["built"] = NOW - 2 * 86_400
        with self.assertRaises(Refused) as caught:
            self.open()
        self.assertEqual(str(caught.exception), "Built over a day ago")
        self.assertEqual(Server.instances, [])
        self.assertEqual(self.site.calls, [])

    def test_too_strong_wind_is_refused(self):
        with self.assertRaises(Refused):
            self.open(weather={**WEATHER, "windSpeed": 60})

    def test_without_upnp_the_ports_are_manual(self):
        self.mapping = None
        self.assertEqual(self.open()["ports"], "manual")

    def test_play_restarts_with_a_new_password_and_posts_it(self):
        self.open()
        state = self.hosting.play()
        (server,) = Server.instances
        (waiting, _, first), (race, setup, second) = server.starts
        self.assertEqual(race, "race")
        self.assertNotEqual(first, second)
        self.assertEqual(self.site.posted("L1/start"), [{"server_password": second}])
        self.assertEqual(state["phase"], "race")

    def test_tick_after_the_race_returns_to_waiting(self):
        self.open()
        self.hosting.play()
        (server,) = Server.instances
        self.hosting.tick()
        self.assertEqual(server.starts[-1][0], "race")
        server.over = True
        self.hosting.tick()
        self.assertEqual(server.starts[-1][0], "waiting")
        self.assertNotEqual(server.starts[-1][2], server.starts[-2][2])
        self.assertEqual(self.hosting.state()["phase"], "waiting")

    def test_an_area_plays_free_driving(self):
        self.entry.update(kind="area", length_m=None)
        self.open(laps=None)
        self.hosting.play()
        self.assertEqual(Server.instances[0].starts[-1][0], "free")
        self.assertIsNone(self.site.posted("")[0]["laps"])

    def test_tick_with_a_changed_checksum_closes(self):
        self.open()
        self.sums[0] = "b" * 64
        (self.track / "m2l_circuit.kn5").write_bytes(b"sc6969-rebuilt")
        self.hosting.tick()
        state = self.hosting.state()
        self.assertEqual((state["phase"], state["error"]), ("closed", "The hosted track changed"))
        self.assertTrue(self.mapping.closed)
        self.assertIn(("DELETE", "mine", None), self.site.calls)

    def test_tick_polls_the_lobby_and_tells_reachability(self):
        self.open()
        self.site.listed = False
        self.hosting.tick()
        state = self.hosting.state()
        self.assertFalse(state["reachable"])
        self.assertEqual(state["members"][0]["name"], "Alice")
        self.assertIn(("GET", "L1", None), self.site.calls)

    def test_a_lobby_the_site_dropped_closes(self):
        self.open()
        self.site.gone = True
        self.hosting.tick()
        self.assertEqual(self.hosting.state()["phase"], "closed")
        self.assertTrue(self.mapping.closed)

    def test_close_stops_the_server_unmaps_and_deletes(self):
        self.open()
        self.hosting.close()
        (server,) = Server.instances
        self.assertGreaterEqual(server.stopped, 1)
        self.assertTrue(self.mapping.closed)
        self.assertIn(("DELETE", "mine", None), self.site.calls)
        self.assertEqual(self.hosting.state()["phase"], "closed")


class Request(unittest.TestCase):
    def test_request_connects_over_ipv4_only(self):
        families = []

        def resolve(host, port, family=0, type=0, *args):
            families.append(family)
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("203.0.113.9", port))]
        with mock.patch("socket.getaddrinfo", resolve), \
                mock.patch("socket.create_connection", side_effect=OSError("stop")) as connect:
            with self.assertRaises(Refused):
                lobby.request("", None)
        self.assertEqual(families, [socket.AF_INET])
        self.assertEqual(connect.call_args[0][0], ("203.0.113.9", 443))


if __name__ == "__main__":
    unittest.main()
