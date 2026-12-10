"""Hosting a self-hosted lobby: acServer, the relay tunnel and the site, with stand-ins for all three."""
from datetime import UTC, datetime
import json
from pathlib import Path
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
            return {"id": "L1", "reachable": False, "relay": {"host": "relay.test", "port": 9690, "token": "L1.9.sig"}}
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
        self.ports = ports

    def stop(self):
        self.stopped += 1

    def running(self):
        return True

    def race_over(self, since):
        return self.over


class Tunnel:
    """The relay tunnel: gives the lobby port 9701 unless refused; records where it went."""
    instances = []
    refuse = None

    def __init__(self, host, port, token):
        self.to, self.closed, self.up = (host, port, token), False, True
        Tunnel.instances.append(self)

    def start(self):
        if Tunnel.refuse:
            raise Refused(Tunnel.refuse, 502)
        return 9701

    def alive(self):
        return self.up and not self.closed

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
        self.site, self.sums = Site(), ["a" * 64]
        Server.instances, Server.comes_up = [], True
        Tunnel.instances, Tunnel.refuse = [], None
        self.refreshed, self.busy = [], []

        def current(refresh):
            self.refreshed.append(refresh)
            return dict(CURRENT)
        self.feed = mock.Mock()
        self.frame = {"state": "open", "silent_s": 0, "ready": {"lobby", "lobbies"},
                      "lobby": self.site("L1"), "lobbies": []}
        self.site.calls.clear()
        self.feed.snapshot.side_effect = lambda: self.frame
        self.hosting = lobby.Hosting(site=self.site, feed=self.feed, server=Server, tunnel=Tunnel,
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
                                                 "kind", "laps", "slots", "name", "region", "title")},
                         {"track": "m2l_circuit", "car": "bmw_m3_e30", "code": "M2L1-xyz", "checksum": "a" * 64,
                          "version": "0.9.0", "overture": "2026-11-18.0", "osm": "etag-2", "kind": "circuit",
                          "laps": 3, "slots": 8, "name": "Alice",
                          "region": "Heiligenblut, Österreich", "title": "Lake ring"})
        self.assertNotIn("lobby_password", body)
        self.assertNotIn("port", body)
        self.assertEqual(body["conditions"]["windSpeed"], 12)
        self.assertTrue(0 <= body["conditions"]["windDirection"] <= 359)
        self.assertNotIn("windscreenSnow", body["conditions"])
        (server,) = Server.instances
        phase, setup, password = server.starts[0]
        self.assertEqual((phase, setup["slots"], setup["track"], setup["graphics"]), ("waiting", 8, "m2l_circuit", "3_clear"))
        self.assertGreaterEqual(len(password), 16)
        self.assertTrue((self.ac / "server" / "content" / "tracks" / "m2l_circuit" / "data" / "surfaces.ini").exists())
        self.assertEqual((state["phase"], state["lobby"], state["reachable"]), ("waiting", "L1", False))
        self.assertNotIn("ports", state)

    def test_acserver_sends_the_weather_name_csp_reads_rain_or_snow_from(self):
        self.open(weather={**WEATHER, "kind": "snow", "intensity": "heavy", "season": "winter"})
        (server,) = Server.instances
        self.assertEqual(server.starts[0][1]["graphics"], "m2l_heavy_snow")

    def test_kunos_lobby_sends_the_selected_season_and_weather_to_csp(self):
        self.track = self.ac / "content/tracks/spa"
        (self.track / "ui").mkdir(parents=True)
        (self.track / "ui/ui_track.json").write_text('{"pitboxes": 24}')
        (self.track / "spa.kn5").touch()
        (self.track / "data").mkdir()
        (self.track / "data/surfaces.ini").touch()
        for kind, requested, effective, month, native in (
                ("rain", "autumn", "autumn", 10, 7), ("snow", "spring", "winter", 1, 10),
                ("dry", "summer", "summer", 7, 17), ("dry", "spring", "spring", 4, 17)):
            with self.subTest(kind=kind, season=requested):
                self.open(source="kunos", weather={**WEATHER, "kind": kind, "intensity": "medium", "season": requested})
                self.assertEqual(self.site.posted("")[-1]["conditions"]["season"], effective)
                graphics = Server.instances[-1].starts[0][1]["graphics"]
                self.assertIn(f"_type={native}_start=", graphics)
                stamp = int(graphics.split("_start=")[1].split("_")[0])
                self.assertEqual(datetime.fromtimestamp(stamp, UTC).month, month)

    def test_acserver_runs_on_the_relays_lobby_port_and_the_host_drives_there(self):
        self.open()
        (tunnel,) = Tunnel.instances
        self.assertEqual(tunnel.to, ("relay.test", 9690, "L1.9.sig"))
        self.assertEqual(Server.instances[0].ports, {"tcp": 9701, "udp": 9701, "http": 8081})
        self.assertEqual((self.hosting.ticket()["host"], self.hosting.ticket()["port"]), ("127.0.0.1", 9701))

    def test_a_relay_that_refuses_closes_the_lobby_and_starts_nothing(self):
        Tunnel.refuse = "The lobby relay does not answer"
        with self.assertRaises(Refused) as caught:
            self.open()
        self.assertIn("does not answer", str(caught.exception))
        self.assertEqual(Server.instances[0].starts, [])
        self.assertIn(("DELETE", "mine", None), self.site.calls)
        self.assertEqual(self.hosting.state()["phase"], "closed")

    def test_ports_another_program_holds_are_refused_before_acserver_starts(self):
        self.busy = ["TCP 9701", "TCP 8081"]
        with self.assertRaises(Refused) as caught:
            self.open()
        self.assertIn("TCP 9701, TCP 8081", str(caught.exception))
        self.assertEqual(Server.instances[0].starts, [])
        self.assertTrue(Tunnel.instances[0].closed)
        self.assertIn(("DELETE", "mine", None), self.site.calls)
        self.assertEqual(self.hosting.state()["phase"], "closed")

    def test_an_acserver_that_does_not_come_up_is_stopped_and_never_listed(self):
        Server.comes_up = False
        with self.assertRaises(Refused) as caught:
            self.open()
        self.assertIn("acServer did not start", str(caught.exception))
        self.assertIn(("DELETE", "mine", None), self.site.calls)
        self.assertTrue(Tunnel.instances[0].closed)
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

    def test_a_dropped_tunnel_closes_the_lobby(self):
        self.open()
        Tunnel.instances[0].up = False
        self.hosting.tick()
        state = self.hosting.state()
        self.assertEqual((state["phase"], state["error"]), ("closed", "The connection to the lobby relay ended"))
        self.assertIn(("DELETE", "mine", None), self.site.calls)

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

    def test_only_the_current_host_driver_leaving_ends_practice_or_race(self):
        for session, active in (("practice", "free"), ("race", "race")):
            with self.subTest(session=session):
                self.open(session=session)
                self.hosting.play()
                password = self.hosting.ticket()["password"]
                path = Path(self.tmp.name, "race.ini")
                with mock.patch.object(lobby.multiplayer, "pending", return_value=False) as pending:
                    self.hosting.driver_launched("other-lobby", password, path)
                    self.hosting.driver_launched("L1", "previous-session", path)
                    self.hosting.tick()
                    self.assertEqual(self.hosting.state()["phase"], active)
                    self.hosting.driver_launched("L1", password, path)
                    pending.return_value = True
                    self.hosting.tick()
                    self.assertEqual(self.hosting.state()["phase"], active)
                    pending.return_value = False
                    self.hosting.tick()
                    pending.assert_called_with(path, password=password)
                self.assertEqual(self.hosting.state()["phase"], "waiting")
                self.assertEqual(self.site.posted("L1/end")[-1], {"server_password": password})
                self.assertEqual(self.hosting.play()["phase"], active)

    def test_finished_session_retries_its_site_update_without_restarting_twice(self):
        self.open()
        self.hosting.play()
        server, = Server.instances
        password = server.starts[-1][2]
        server.over = True

        def site(path, fields=None, method=None):
            if path == "L1/end":
                self.hosting.site = self.site
                raise Refused("temporarily unavailable", 503)
            return self.site(path, fields, method)

        self.hosting.site = site
        self.hosting.tick()
        self.assertEqual(self.hosting.state()["phase"], "waiting")
        self.hosting.tick()
        self.assertEqual(self.site.posted("L1/end"), [{"server_password": password}])
        self.assertEqual([phase for phase, *_ in server.starts], ["waiting", "race", "waiting"])

    def test_host_selected_session_reaches_the_server_and_players(self):
        for session, phase in (("practice", "free"), ("race", "race")):
            with self.subTest(session=session):
                self.open(session=session)
                state = self.hosting.play()
                self.assertEqual(self.site.posted("")[-1]["session"], session)
                self.assertEqual(self.hosting.ticket()["session"], session)
                self.assertEqual(state["phase"], phase)
                self.assertEqual(state["session"], session)
                self.assertEqual(self.hosting.ticket()["laps"], 3 if session == "race" else None)
                if session != "race":
                    self.hosting.play()
                    self.assertEqual(len(Server.instances[-1].starts), 2)

    def test_a_route_marked_free_only_offers_practice(self):
        self.assertEqual(lobby.sessions("route", {"run": "free"}), ("practice",))
        self.assertEqual(lobby.sessions("route", {"run": "point-to-point"}), ("race", "practice"))

    def test_an_area_refuses_timed_sessions(self):
        self.entry["kind"] = "area"
        for session in ("qualify", "race", "unknown"):
            with self.subTest(session=session), self.assertRaises(Refused):
                self.open(session=session)
        self.assertEqual(self.site.calls, [])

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
        self.assertTrue(Tunnel.instances[0].closed)
        self.assertIn(("DELETE", "mine", None), self.site.calls)

    def test_hosting_uses_the_feed_for_members_and_listing_without_requests(self):
        self.open()
        self.frame["lobbies"] = []
        self.hosting.tick()
        state = self.hosting.state()
        self.assertFalse(state["reachable"])
        self.assertEqual(state["members"][0]["name"], "Alice")
        self.frame["lobbies"] = [{"id": "L1"}]
        self.assertTrue(self.hosting.state()["reachable"])
        self.assertFalse([call for call in self.site.calls if call[0] == "GET"])

    def test_only_a_confirmed_removal_closes_the_local_host(self):
        saved = self.frame["lobby"]
        self.frame["lobby"] = None
        self.open()
        self.hosting.tick()
        self.assertEqual(self.hosting.state()["phase"], "waiting")
        self.frame["lobby"] = saved
        self.hosting.tick()
        self.frame.update(lobby=None, state="connecting", ready=set())
        self.hosting.tick()
        self.assertEqual(self.hosting.state()["phase"], "waiting")
        self.frame.update(state="open", ready={"lobby", "lobbies"})
        self.hosting.tick()
        self.assertEqual(self.hosting.state()["phase"], "closed")
        self.assertTrue(Tunnel.instances[0].closed)
        self.assertNotIn(("DELETE", "mine", None), self.site.calls)

    def test_close_stops_the_server_and_the_tunnel_and_deletes(self):
        self.open()
        self.hosting.close()
        (server,) = Server.instances
        self.assertGreaterEqual(server.stopped, 1)
        self.assertTrue(Tunnel.instances[0].closed)
        self.assertIn(("DELETE", "mine", None), self.site.calls)
        self.assertEqual(self.hosting.state()["phase"], "closed")


if __name__ == "__main__":
    unittest.main()
