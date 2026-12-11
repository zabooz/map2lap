import configparser
import sys
import tempfile
import unittest
import unittest.mock
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))
from app import multiplayer


class MultiplayerTest(unittest.TestCase):
    def test_track_conditions_belong_to_the_joined_race_not_the_next_grid(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / "race.ini"
            path.write_bytes(b"[TEMPERATURE]\nAMBIENT=40\n")
            wet = {"kind": "rain", "intensity": "heavy", "season": "autumn", "airTemperature": 9,
                   "roadTemperature": 12, "windSpeed": 25, "windDirection": 90, "fog": True}
            info = {"title": "Hill climb", "length_m": 7300, "kind": "route"}
            ticket = dict(race_id="current", track="m2l_hill", track_version=2, car="bmw",
                          name="Driver", password="race-password", host="203.0.113.42", port=9600,
                          conditions=wet, track_info=info, timeMinutes=1350)
            grid = [{"position": 1, "name": "AI 3", "kind": "ai", "roll": 90}]
            draft = dict(track="m2l_other", track_version=1, cars=["bmw"], conditions={"kind": "dry"},
                         track_info={"title": "Other"}, timeMinutes=450, join=ticket, starting_grid=grid)
            view = multiplayer.player_view(draft, Path(root), "Driver")
            self.assertEqual((view["timeMinutes"], view["join"]["timeMinutes"]), (450, 1350))
            self.assertEqual(view["starting_grid"], grid)
            current = {"race_id": "r0", "phase": "racing", "track": "m2l_hill", "starting_grid": grid}
            self.assertEqual(multiplayer.player_view({**draft, "current": current}, Path(root), "Driver")["current"],
                             current)
            self.assertEqual(view["join"]["track_info"], info)
            self.assertEqual(view["join"]["conditions"]["season"], "autumn")
            self.assertEqual(view["conditions"]["kind"], "dry")
            multiplayer.prepare(path, ticket, "skin")
            self.assertTrue(multiplayer.pending(path, password=ticket["password"]))
            self.assertFalse(multiplayer.pending(path, password="earlier-session"))
            ini = configparser.ConfigParser()
            ini.read(path)
            self.assertEqual(ini["LIGHTING"]["__MAP2LAP_SEASON"], "autumn")
            self.assertEqual(ini["LIGHTING"]["__CM_WEATHER_TYPE"], "2")
            self.assertEqual(ini["TEMPERATURE"]["AMBIENT"], "9")
            self.assertEqual(ini["WIND"]["DIRECTION_DEG"], "270")
            multiplayer.restore(path)
            self.assertFalse(multiplayer.pending(path, password=ticket["password"]))
            self.assertEqual(path.read_bytes(), b"[TEMPERATURE]\nAMBIENT=40\n")

    def test_online_snow_defaults_to_clear_windscreen_and_restores_offline_choice(self):
        ticket = dict(track="track", car="car", name="Driver", host="localhost", port=9701, password="pw")
        original = b"[LIGHTING]\n__MAP2LAP_WINDSCREEN_SNOW=1\n"
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / "race.ini"
            path.write_bytes(original)
            for options, enabled in (({}, False), ({"windscreenSnow": True}, True)):
                multiplayer.prepare(path, {**ticket, "conditions": {"kind": "snow", **options}}, "")
                ini = multiplayer._ini(path.read_bytes())
                self.assertEqual(ini.getboolean("LIGHTING", "__MAP2LAP_WINDSCREEN_SNOW"), enabled)
                multiplayer.restore(path)
                self.assertEqual(path.read_bytes(), original)

    def test_stock_precipitation_is_scoped_to_the_session_and_restores_concurrent_edits(self):
        with tempfile.TemporaryDirectory() as tmp:
            ac = Path(tmp)
            path = ac / "race.ini"
            folder = ac / "content/tracks/spa/extension"
            folder.mkdir(parents=True)
            config = folder / "ext_config.ini"
            original = b"[BASIC]\r\nVALUE=1\r\n"
            config.write_bytes(original)
            ticket = dict(source="kunos", track="spa", layout="", name="Driver", car="bmw",
                          host="localhost", port=9600, password="lobby-test", conditions={"kind": "rain"})
            for kind, enabled in (("rain", True), ("snow", True), ("rain", False), ("dry", True)):
                with self.subTest(kind=kind, enabled=enabled):
                    config.write_bytes(original)
                    ticket["conditions"]["kind"] = kind
                    multiplayer.prepare(path, ticket, "", effects=enabled, ac=ac)
                    date = multiplayer._ini(path.read_bytes()).getint("LIGHTING", "__CM_DATE")
                    self.assertEqual(datetime.fromtimestamp(date, UTC).month, 1 if kind == "snow" else 7)
                    scripts = list(folder.glob("*.lua"))
                    self.assertEqual(len(scripts), int(enabled and kind != "dry"))
                    if scripts:
                        self.assertIn(scripts[0].name.encode(), config.read_bytes())
                    with config.open("ab") as out:
                        out.write(b"[OTHER]\nLIGHT=1\n")
                    multiplayer.restore(path)
                    self.assertEqual(config.read_bytes(), original + b"[OTHER]\nLIGHT=1\n")
                    self.assertEqual(list(folder.glob("*.lua")), [])

    def test_stock_weather_cleanup_handles_windows_line_endings_and_new_extension_folder(self):
        with tempfile.TemporaryDirectory() as tmp:
            ac = Path(tmp)
            path = ac / "race.ini"
            track = ac / "content/tracks/spa"
            track.mkdir(parents=True)
            folder = track / "extension"
            config = folder / "ext_config.ini"
            ticket = dict(source="kunos", track="spa", name="Driver", car="bmw",
                          host="localhost", port=9600, password="lobby-test", conditions={"kind": "rain"})
            multiplayer.prepare(path, ticket, "", ac=ac)
            config.write_bytes(config.read_bytes().replace(b"\n", b"\r\n"))
            multiplayer.restore(path)
            self.assertFalse(folder.exists())
            self.assertFalse(path.exists())

    def test_online_config_matches_lobby_timing_after_an_offline_race(self):
        cases = [({"session": "practice"}, "1", None),
                 ({"session": "race", "laps": 5}, "3", "5"), ({"kind": "area"}, "1", None),
                 ({"kind": "route"}, "3", "1"), ({}, "3", "1")]
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / "race.ini"
            original = b"[RACE]\nRACE_LAPS=8\n"
            path.write_bytes(original)
            for entry, session_type, laps in cases:
                with self.subTest(entry=entry):
                    ticket = dict(track="track", car="car", name="Driver", host="localhost", port=9701, password="pw")
                    multiplayer.prepare(path, {**ticket, **entry}, "skin")
                    try:
                        ini = configparser.ConfigParser()
                        ini.read(path)
                        self.assertEqual(ini["SESSION_0"]["TYPE"], session_type)
                        self.assertEqual(ini["SESSION_0"].get("LAPS"), laps)
                        self.assertEqual(ini["RACE"].get("RACE_LAPS"), laps)
                    finally:
                        multiplayer.restore(path)
                    self.assertEqual(path.read_bytes(), original)

    def test_the_registration_state_reaches_the_page(self):
        with tempfile.TemporaryDirectory() as root:
            draft = dict(track="m2l_other", track_version=1, cars=["bmw"], registration="open", scheduled_ms=None, registration_ms=480_000)
            view = multiplayer.player_view(draft, Path(root), "Driver")
            self.assertEqual(view["registration"], "open")
            self.assertEqual(view["registration_ms"], 480_000)

    def test_live_cars_stand_on_the_map_around_the_track_anchor(self):
        car = dict(slot=0, place=1, name="Lea", kind="player", heading_deg=90.0, progress_m=300.0,
                   gap_ahead_ms=None, gap_leader_ms=None, total_ms=None)
        race = dict(state="racing", race_id="r1", track="m2l_hill", track_version=2, anchor=[47.0, 12.0],
                    start_at_ms=1000, server_time_ms=2000,
                    cars=[{**car, "position": [0.0, 5.0, 0.0]},
                          {**car, "slot": 1, "place": 2, "position": [1000.0, 0.0, -1000.0], "gap_ahead_ms": 1500},
                          {**car, "slot": 2, "place": 3, "position": None}])
        view = multiplayer.live_view(race)
        self.assertEqual(view["race_id"], "r1")
        self.assertEqual(view["track"], "m2l_hill")
        here, east_north, gone = view["cars"]
        self.assertAlmostEqual(here["at"][0], 47.0, places=6)
        self.assertAlmostEqual(here["at"][1], 12.0, places=6)
        # 1 km north is about 0.009° of latitude; 1 km east at 47° about 0.0131° of longitude
        self.assertAlmostEqual(east_north["at"][0] - 47.0, 0.00899, places=4)
        self.assertAlmostEqual(east_north["at"][1] - 12.0, 0.01316, places=4)
        self.assertEqual(east_north["gap_ahead_ms"], 1500)
        self.assertEqual(east_north["position"], [1000.0, 0.0, -1000.0])
        without_anchor = multiplayer.live_view({**race, "anchor": None})["cars"]
        self.assertEqual(without_anchor[0]["position"], [0.0, 5.0, 0.0])
        self.assertIsNone(without_anchor[2]["position"])
        self.assertIsNone(gone["at"])
        self.assertEqual([c["place"] for c in view["cars"]], [1, 2, 3])
        self.assertEqual(multiplayer.live_view({**race, "anchor": None})["cars"][0]["at"], None)

    def test_fallback_retries_network_errors_but_not_http_errors_or_actions(self):
        from io import BytesIO
        from urllib.error import HTTPError
        from unittest.mock import Mock, patch
        with patch.object(multiplayer.feedback, "installation_key", return_value="example"):
            opener = Mock()
            opener.open.side_effect = [TimeoutError(), BytesIO(b'{"ok":true}')]
            self.assertEqual(multiplayer.site_get("races/next", opener=opener), {"ok": True})
            self.assertEqual([c.kwargs["timeout"] for c in opener.open.call_args_list], [5, 5])
            opener.open.reset_mock()
            opener.open.side_effect = HTTPError("http://local", 503, "busy", {}, BytesIO(b'{"error":"Busy"}'))
            with self.assertRaisesRegex(multiplayer.Refused, "Busy"):
                multiplayer.site_get("races/next", opener=opener)
            self.assertEqual(opener.open.call_count, 1)
            with patch.object(multiplayer.urllib.request, "urlopen", side_effect=TimeoutError()) as send:
                with self.assertRaises(multiplayer.Refused):
                    multiplayer.request("roll", {})
                self.assertEqual(send.call_count, 1)
                self.assertEqual(send.call_args.kwargs["timeout"], 10)

    def test_a_retired_car_is_marked_out_of_the_race(self):
        car = dict(slot=0, place=1, name="AI 2", kind="ai", position=None, retired=True)
        view = multiplayer.live_view(dict(state="racing", anchor=None, cars=[car, {**car, "slot": 1, "retired": False}]))
        self.assertEqual([c["retired"] for c in view["cars"]], [True, False])

    def test_join_only_changes_drive_temporarily(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "race.ini"
            original = b"; my session\r\n[RACE]\r\nMODEL=old\r\n[REMOTE]\r\nACTIVE=0\r\n"
            path.write_bytes(original)
            ticket = dict(race_id="round-1", host="152.53.111.11", port=9600, car="bmw_m3_e30_dtm",
                          name="Driver", track="m2l_test", password="random-test-password")
            multiplayer.prepare(path, ticket, "LUK")
            live = configparser.ConfigParser()
            live.read(path)
            self.assertEqual(live["REMOTE"]["password"], ticket["password"])
            self.assertEqual(live["REMOTE"]["active"], "1")
            self.assertEqual(live["RACE"]["track"], "m2l_test")
            # map2lap.dll's green clock needs it explicit, and this session has no [REPLAY] yet
            self.assertEqual(live["REPLAY"]["active"], "0")
            multiplayer.restore(path)
            self.assertEqual(path.read_bytes(), original)
            multiplayer.prepare(path, ticket, "LUK")
            replacement = b"[REMOTE]\nACTIVE=0\n; another launcher\n"
            path.write_bytes(replacement)
            multiplayer.restore(path)
            self.assertEqual(path.read_bytes(), replacement)

    def test_credentials_never_reach_browser(self):
        with tempfile.TemporaryDirectory() as root:
            value = {"track":"m2l_test","track_version":2,"cars":["bmw_m3_e30_dtm"],"join":{
                "race_id":"abc","track":"m2l_test","track_version":1,"car":"bmw_m3_e30_dtm",
                "name":"Player","host":"152.53.111.11","port":9600,"password":"never-in-http-response",
                "start_at_ms":12345}}
            view = multiplayer.player_view(value, Path(root), "Player")
            self.assertNotIn("never-in-http-response", repr(view))
            self.assertFalse(view["join"]["installed"])

    def test_ac_placeholder_driver_name_falls_back_to_the_profile_name(self):
        """AC writes DRIVER_NAME=Player when no name was set: the AC profile or Steam name comes before "Driver xxxxxx"."""
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / "Assetto Corsa" / "cfg" / "race.ini"
            path.parent.mkdir(parents=True)
            path.write_bytes(b"[CAR_0]\nDRIVER_NAME=Player\n")
            with unittest.mock.patch.object(multiplayer.drivername, "get", return_value="Zaboo"):
                self.assertEqual(multiplayer.driver(path), "Zaboo")
