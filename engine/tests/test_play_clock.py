"""Play passes the selected car, conditions and session to Assetto Corsa."""
import configparser
from io import BytesIO
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
import generator  # noqa: E402,F401
import server  # noqa: E402
from app import csp, mytracks, system  # noqa: E402
from track import fastlane, ailinestate, kn5, obj_to_kn5, route_race  # noqa: E402

RACE = "[RACE]\nMODEL=car\n\n[LIGHTING]\nSUN_ANGLE=-48.00\nTIME_MULT=1.0\n\n[TEMPERATURE]\nAMBIENT=13\nROAD=18\n"


class SunAngleTest(unittest.TestCase):
    def test_the_angle_is_the_one_content_manager_writes(self):
        self.assertAlmostEqual(-48.0, server.sun_angle(10.0))
        self.assertAlmostEqual(0.0, server.sun_angle(13.0))
        self.assertAlmostEqual(175.73, server.sun_angle(23 + 59 / 60), places=1)     # (CM's own for just before midnight)


class PlayAtAnHourTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.ac = Path(self.tmp.name, "ac")
        self.track = self.ac / "content/tracks/one"
        (self.track / "data").mkdir(parents=True)
        (self.track / "one.kn5").write_bytes(b"track")
        self.race = Path(self.tmp.name, "race.ini")
        self.race.write_text(RACE)

    def started(self, *args, weather_effects=True, name="one", **options):
        with mock.patch.object(server.settings, "ac_path", return_value=str(self.ac)), \
             mock.patch.object(server.settings, "load", return_value={**server.settings.DEFAULTS, 'weather_effects': weather_effects}), \
             mock.patch.object(csp, "busy", return_value=False), \
             mock.patch.object(system, "running", return_value=False), \
             mock.patch.object(system, "ensure_steam", return_value=True), \
             mock.patch.object(server, "race_ini", return_value=str(self.race)), \
             mock.patch.object(server, "play_car", return_value=(None, None)), \
             mock.patch.object(server, "_watch_best") as watch, \
             mock.patch.object(system, "start_ac") as launch:
            code, self.answer = server.play(name, *args, **options)
            self.launch_args = launch.call_args
            self.watch_args = watch.call_args
        return code, launch.called

    def test_play_kunos_layout_in_practice_and_restore_the_previous_session(self):
        track = self.ac / "content/tracks/ks_brands_hatch"
        (track / "indy/data").mkdir(parents=True)
        (track / "indy/data/surfaces.ini").touch()
        (track / "ui/indy").mkdir(parents=True)
        (track / "ui/indy/ui_track.json").write_text('{"name":"Brands Hatch - Indy"}')
        (track / "geometry.kn5").touch()
        (track / "models_indy.ini").write_text("[MODEL_0]\nFILE=geometry.kn5")
        before = self.race.read_bytes()
        with mock.patch.object(server.multiplayer, "watch"):
            self.assertEqual((404, False), self.started(name="ks_brands_hatch", stock_layout="gp"))
            self.assertEqual((200, True), self.started(name="ks_brands_hatch", stock_layout="indy", weather_options={"kind": "snow"}))
        ini = self.ini()
        self.assertEqual((ini["RACE"]["TRACK"], ini["RACE"]["CONFIG_TRACK"]), ("ks_brands_hatch", "indy"))
        self.assertEqual((ini["SESSION_0"]["TYPE"], ini["REMOTE"]["ACTIVE"]), ("1", "0"))
        self.assertEqual(ini["LIGHTING"]["__MAP2LAP_SEASON"], "winter")
        self.assertTrue(list((track / "extension").glob("*.lua")))
        self.assertFalse(server.multiplayer.pending(self.race, online_only=True))
        server.multiplayer.restore(self.race)
        self.assertEqual(self.race.read_bytes(), before)
        self.assertFalse((track / "extension").exists())
        (track / "data").mkdir()
        mytracks.save(track, {"kind": "circuit", "title": "My Brands Hatch"})
        self.assertFalse(server.kunostracks.listing(self.ac))

    def test_kunos_modes_follow_layout_spawns_and_its_own_ai_line(self):
        track = self.ac / "content/tracks/ks_brands_hatch"
        for layout in ("gp", "indy"):
            (track / layout / "data").mkdir(parents=True)
            (track / layout / "data/surfaces.ini").touch()
            ui = track / "ui" / layout
            ui.mkdir(parents=True)
            (ui / "ui_track.json").write_text('{"pitboxes": 24}')
            (track / f"models_{layout}.ini").write_text(f"[MODEL_0]\nFILE={layout}.kn5")
            root = obj_to_kn5.empty("root", (0, 0, 0), (0, 0, 1))
            names = ["AC_TIME_0_L", "AC_TIME_0_R", "AC_HOTLAP_START_0"]
            if layout == "indy":
                names += ["AC_START_0", "AC_START_1", "AC_START_2"]
            for name in names:
                point = obj_to_kn5.empty(name, (0, 0, 0), (0, 0, 1))
                point.children.append(obj_to_kn5.empty("child", (0, 0, 0), (0, 0, 1)))
                root.children.append(point)
            kn5.write(track / f"{layout}.kn5", [], [], root)
        options = server.kunostracks.play_options
        self.assertEqual(options(self.ac, track.name, "gp")["sessions"], ["practice", "hotlap"])
        self.assertEqual(options(self.ac, track.name, "indy")["max_opponents"], 0)
        ai = track / "indy/ai"
        ai.mkdir()
        (ai / "fast_lane.ai").write_bytes(b"installed line")
        self.assertEqual(options(self.ac, track.name, "indy")["max_opponents"], 2)
        self.assertEqual((400, False), self.started(name=track.name, stock_layout="gp", session="race", laps=2))
        self.assertEqual((400, False), self.started(name=track.name, stock_layout="indy", session="race", laps=2, ai={"opponents": 3}))

    def test_global_effects_switch_disables_script_and_helper_but_keeps_native_weather(self):
        for enabled in (True, False, True):
            self.assertEqual((200, True), self.started(10, {'kind': 'rain'}, weather_effects=enabled))
            self.assertEqual(self.ini().getint('LIGHTING', '__MAP2LAP_WEATHER_EFFECTS'), int(enabled))
            self.assertEqual(self.ini().getint('LIGHTING', '__CM_WEATHER_TYPE'), 6)
            script = (self.ac / 'content/tracks/one/extension/map2lap_weather.ini').read_text()
            self.assertIn(f'ACTIVE={int(enabled)}', script)
            self.assertEqual(self.launch_args.kwargs.get('weather_effects'), enabled)
        self.assertEqual((200, True), self.started(weather_effects=False))
        self.assertEqual(self.ini().getint('LIGHTING', '__MAP2LAP_WEATHER_EFFECTS'), 0)

    def ini(self):
        ini = configparser.ConfigParser(interpolation=None, strict=False)
        ini.optionxform = str
        ini.read(self.race, encoding="utf-8")
        return ini

    def test_track_grip_writes_native_preset_and_preserves_custom_settings_when_omitted(self):
        self.race.write_text(RACE + "\n[DYNAMIC_TRACK]\nSESSION_START=87\nRANDOMNESS=4\nOTHER=keep\n")
        self.assertEqual((200, True), self.started())
        self.assertEqual("4", self.ini()["DYNAMIC_TRACK"]["RANDOMNESS"])
        self.assertEqual("Custom", server.weather.grip_options(self.race)["last"])
        self.assertEqual((200, True), self.started(grip="Optimum"))
        self.assertEqual(dict(self.ini()["DYNAMIC_TRACK"]), {
            "SESSION_START": "100", "RANDOMNESS": "0", "OTHER": "keep", "SESSION_TRANSFER": "100", "LAP_GAIN": "1"})
        self.assertEqual("Optimum", server.weather.grip_options(self.race)["last"])
        before = self.race.read_bytes()
        self.assertEqual((400, False), self.started(grip="unsupported"))
        self.assertEqual(before, self.race.read_bytes())
        self.assertEqual((200, True), self.started(grip="Dusty"))
        self.assertEqual("86", self.ini()["DYNAMIC_TRACK"]["SESSION_START"])

    def test_out_of_range_last_session_cannot_supply_either_grip_slider(self):
        for key in ("SESSION_START", "RANDOMNESS", "SESSION_TRANSFER"):
            with self.subTest(key=key):
                values = {"SESSION_START": 95, "RANDOMNESS": 2, "SESSION_TRANSFER": 90, "LAP_GAIN": 132}
                values[key] = 200
                self.race.write_text(RACE + "\n[DYNAMIC_TRACK]\n" + "".join(f"{k}={v}\n" for k, v in values.items()))
                options = server.weather.grip_options(self.race)
                self.assertIsNone(options["last"])
                self.assertEqual(options["current"], {"start": 100, "variation": 0})
                self.assertEqual((200, True), self.started(grip="Optimum"))
                self.assertEqual(tuple(self.ini().getint("DYNAMIC_TRACK", k) for k in server.weather.GRIP_KEYS),
                                 (100, 100, 0, 1))

    def test_custom_grip_overrides_only_selected_fields(self):
        self.race.write_text(RACE + "\n[DYNAMIC_TRACK]\nSESSION_START=87\nRANDOMNESS=4\nLAP_GAIN=37\n")
        self.assertEqual(server.weather.grip_options(self.race)["current"], {"start": 87, "variation": 4})
        self.assertEqual((200, True), self.started(grip={"start": 91}))
        section = self.ini()["DYNAMIC_TRACK"]
        self.assertEqual((section["SESSION_START"], section["RANDOMNESS"], section["LAP_GAIN"]), ("91", "4", "37"))
        self.assertEqual((200, True), self.started(grip={"preset": "Green", "variation": 0}))
        section = self.ini()["DYNAMIC_TRACK"]
        self.assertEqual(tuple(section[key] for key in server.weather.GRIP_KEYS), ("95", "90", "0", "132"))
        before = self.race.read_bytes()
        for invalid in ({"start": True}, {"variation": 101}, {"preset": "missing", "start": 95}, {}):
            self.assertEqual((400, False), self.started(grip=invalid))
        self.assertEqual(before, self.race.read_bytes())

    def test_the_editors_hour_goes_into_the_session(self):
        self.assertEqual((200, True), self.started(18.5))
        self.assertAlmostEqual(88.0, self.ini().getfloat("LIGHTING", "SUN_ANGLE"))

    def test_selected_car_is_used_for_this_session(self):
        skins = self.ac / "content/cars/selected/skins/first"
        skins.mkdir(parents=True)
        self.assertEqual((200, True), self.started(10, None, "selected"))
        self.assertEqual("selected", self.ini().get("RACE", "MODEL"))
        self.assertEqual("first", self.ini().get("RACE", "SKIN"))

    def test_preserves_an_existing_driver_name(self):
        self.race.write_text(RACE + "\n[CAR_0]\nDriver_Name=Existing Driver\nNATIONALITY=AUT\n")
        self.assertEqual((200, True), self.started())
        self.assertEqual({"Driver_Name": "Existing Driver", "NATIONALITY": "AUT"}, dict(self.ini()["CAR_0"]))

    def test_uses_the_existing_ac_profile_when_the_session_name_is_blank(self):
        self.race = Path(self.tmp.name, "Assetto Corsa/cfg/race.ini")
        self.race.parent.mkdir(parents=True)
        self.race.write_text(RACE + "\n[CAR_0]\nDRIVER_NAME=\n")
        profile = self.race.parent.parent / "launcherdata/Local Storage/file__0.localstorage"
        profile.parent.mkdir(parents=True)
        db = sqlite3.connect(profile)
        with db:
            db.execute("create table ItemTable (key text primary key, value blob)")
            db.executemany("insert into ItemTable values (?, ?)", [(f"player.{key}", value.encode("utf-16-le"))
                           for key, value in (("nameFirst", "Ada"), ("nameLast", "Straße"), ("nameNick", "Racer"))])
        db.close()
        original = profile.read_bytes()
        self.assertEqual((200, True), self.started())
        self.assertEqual("Ada Straße", self.ini().get("CAR_0", "DRIVER_NAME"))
        self.assertEqual(original, profile.read_bytes())
        self.assertEqual([profile], list(profile.parent.iterdir()))

    def test_uses_only_the_active_steam_display_name_when_the_session_has_no_player(self):
        steam = Path(self.tmp.name, "Steam")
        users = steam / "config/loginusers.vdf"
        users.parent.mkdir(parents=True)
        original = ('"users"\n{\n    "76561197960265738"\n    { "PersonaName" "Other player" "MostRecent" "1" }\n'
                    '    "76561197960265747"\n    { "AccountName" "private_login" "PersonaName" "Stage Racer" }\n}\n')
        users.write_text(original, encoding="utf-8")
        with mock.patch.object(system, "steam_roots", return_value=[str(steam)]), \
             mock.patch.object(system, "steam_user", return_value=19):
            self.assertEqual((200, True), self.started())
        self.assertEqual("Stage Racer", self.ini().get("CAR_0", "DRIVER_NAME"))
        self.assertEqual("-", self.ini().get("CAR_0", "MODEL"))
        self.assertEqual(original, users.read_text(encoding="utf-8"))

    def test_has_a_display_name_without_a_profile_or_active_steam_user(self):
        with mock.patch.object(system, "steam_user", return_value=0):
            self.assertEqual((200, True), self.started())
        self.assertEqual("Player", self.ini().get("CAR_0", "DRIVER_NAME"))

    def test_uninstalled_car_cannot_start(self):
        self.assertEqual((400, False), self.started(10, None, "missing"))
        self.assertEqual(RACE, self.race.read_text())

    def test_midnight_is_an_hour_too(self):
        self.assertEqual((200, True), self.started(0.0))
        self.assertAlmostEqual(-208.0, self.ini().getfloat("LIGHTING", "SUN_ANGLE"))

    def test_the_rest_of_the_light_stays(self):
        self.started(18.5)
        self.assertEqual("1.0", self.ini().get("LIGHTING", "TIME_MULT"))

    def test_without_an_hour_the_last_one_stays(self):
        """My tracks' Play has no clock."""
        self.assertEqual((200, True), self.started())
        self.assertAlmostEqual(-48.0, self.ini().getfloat("LIGHTING", "SUN_ANGLE"))
        self.assertEqual((self.ini().getfloat('TEMPERATURE', 'AMBIENT'), self.ini().getfloat('TEMPERATURE', 'ROAD')), (13, 18))

    def test_a_race_ini_without_light_gets_it(self):
        self.race.write_text("[RACE]\nMODEL=car\n")
        self.assertEqual((200, True), self.started(12.0))
        self.assertAlmostEqual(-16.0, self.ini().getfloat("LIGHTING", "SUN_ANGLE"))

    def test_a_wrong_hour_starts_nothing(self):
        for wrong in (-1, 24, float("nan"), "noon", True):
            self.assertEqual((400, False), self.started(wrong), wrong)
        self.assertEqual(RACE, self.race.read_text())

    def test_editor_weather_reaches_native_csp_and_installs_its_track_script(self):
        self.assertEqual((200, True), self.started(10, {'kind': 'snow', 'intensity': 'heavy',
                                                       'windDirection': 90, 'windSpeed': 20, 'fog': True,
                                                       'airTemperature': -12, 'roadTemperature': -6}))
        ini = self.ini()
        self.assertEqual(ini.getint('LIGHTING', '__CM_WEATHER_TYPE'), 11)
        self.assertEqual(ini.get('LIGHTING', '__CM_WEATHER_CONTROLLER'), 'map2lap')
        self.assertEqual(ini.getint('WIND', 'DIRECTION_DEG'), 270)
        self.assertEqual((ini.getfloat('TEMPERATURE', 'AMBIENT'), ini.getfloat('TEMPERATURE', 'ROAD')), (-12, -6))
        self.assertTrue((self.ac / 'content/tracks/one/extension/map2lap_weather.lua').is_file())
        self.assertTrue((self.ac / 'extension/weather-controllers/map2lap/controller.lua').is_file())

    def test_invalid_weather_does_not_start_or_rewrite_the_session(self):
        for options in ({'windSpeed': 101}, {'airTemperature': -31}, {'roadTemperature': 81}):
            self.assertEqual((400, False), self.started(10, options))
            self.assertEqual(RACE, self.race.read_text())

    def test_laps_start_a_native_solo_race_on_a_saved_circuit_copy(self):
        mytracks.save(self.track, {"kind": "circuit", "edits": {"source": "original"}})
        self.race.write_text(RACE + "\n[SESSION_0]\nWAIT_TIME=60\n\n[SESSION_1]\nTYPE=2\n\n[CAR_1]\nMODEL=opponent\n")
        self.assertEqual((200, True), self.started(laps=1))
        ini = self.ini()
        self.assertEqual("Race", ini.get("SESSION_0", "NAME"))
        for key, expected in (("TYPE", 3), ("LAPS", 1), ("DURATION_MINUTES", 0), ("WAIT_TIME", 0)):
            self.assertEqual(expected, ini.getint("SESSION_0", key))
        self.assertEqual("START", ini.get("SESSION_0", "SPAWN_SET"))
        self.assertEqual(1, ini.getint("RACE", "CARS"))
        self.assertFalse(ini.has_section("SESSION_1"))
        self.assertFalse(ini.has_section("CAR_1"))
        self.assertNotIn("laps", mytracks.load(self.track))
        self.assertEqual((str(self.race), "one", "car"), self.watch_args.args)

    def test_unlimited_after_a_race_clears_the_session_lap_count(self):
        mytracks.save(self.track, {"kind": "circuit"})
        self.assertEqual((200, True), self.started(laps=3))
        self.assertEqual((200, True), self.started())
        ini = self.ini()
        self.assertEqual("Practice", ini.get("SESSION_0", "NAME"))
        self.assertEqual(1, ini.getint("SESSION_0", "TYPE"))
        self.assertFalse(ini.has_option("SESSION_0", "LAPS"))
        self.assertEqual((str(self.race), "one", "car"), self.watch_args.args)

    def test_race_requires_a_circuit_or_a_timed_route(self):
        self.assertEqual((400, False), self.started(laps=2))
        for options in ({"kind": "route"}, {"area": [0, 1, 2, 3]}):
            mytracks.save(self.track, options)
            self.assertEqual((400, False), self.started(laps=1))
        self.assertEqual(RACE, self.race.read_text())

    def test_invalid_lap_counts_do_not_start_or_rewrite_the_session(self):
        mytracks.save(self.track, {"kind": "circuit"})
        for laps in (True, False, "3", 0, -1, 1.5, 3.0, 2**31, float("nan"), []):
            with self.subTest(laps=laps):
                self.assertEqual((400, False), self.started(laps=laps))
        self.assertEqual(RACE, self.race.read_text())

    def install_timed_route(self):
        mytracks.save(self.track, {"kind": "route"})
        root = obj_to_kn5.empty("track", (0, 0, 0), (0, 0, 1))
        for gate in ("START", "FINISH"):
            for edge in ("L", "R"):
                root.children.append(obj_to_kn5.empty(f"AC_AB_{gate}_{edge}", (0, 0, 0), (0, 0, 1)))
        kn5.write(self.track / "one.kn5", [], [], root)

    def test_route_race_starts_one_timed_run_and_watches_the_time(self):
        self.install_timed_route()
        self.assertEqual((400, False), self.started(laps=2))
        self.assertEqual((200, True), self.started(laps=1))
        ini = self.ini()
        self.assertEqual("Race", ini.get("SESSION_0", "NAME"))
        self.assertEqual("START", ini.get("SESSION_0", "SPAWN_SET"))
        for key, expected in (("TYPE", 3), ("LAPS", 1), ("WAIT_TIME", 0)):
            self.assertEqual(expected, ini.getint("SESSION_0", key))
        self.assertEqual("", ini.get("RACE", "CONFIG_TRACK"))
        self.assertEqual((str(self.race), "one", "car"), self.watch_args.args)
        self.assertFalse((self.track / route_race.RACE).exists())
        self.assertEqual((200, True), self.started())
        self.assertEqual("", self.ini().get("RACE", "CONFIG_TRACK"))

    def test_route_race_uses_the_default_timing_of_a_prepared_track(self):
        self.install_timed_route()
        model = self.track / "one.kn5"
        model.write_bytes(model.read_bytes().replace(b"AC_AB_", b"M2_AB_"))
        (self.track / route_race.DEFAULT).write_text(
            "[MODEL_0]\nFILE=one.kn5\nPOSITION=0,0,0\nROTATION=0,0,0\n\n"
            "[MODEL_1]\nFILE=map2lap_practice_timing.kn5\nPOSITION=0,0,0\nROTATION=0,0,0\n")
        (self.track / route_race.PRACTICE_MODEL).touch()
        self.assertEqual((200, True), self.started(laps=1))
        self.assertEqual("", self.ini().get("RACE", "CONFIG_TRACK"))
        self.assertFalse((self.track / route_race.RACE).exists())
        self.assertEqual((str(self.race), "one", "car"), self.watch_args.args)

    def test_route_practice_watches_the_time(self):
        self.install_timed_route()
        self.assertEqual((200, True), self.started())
        self.assertEqual("Practice", self.ini().get("SESSION_0", "NAME"))
        self.assertEqual((str(self.race), "one", "car"), self.watch_args.args)

    def test_previous_timed_route_result_is_recovered(self):
        self.install_timed_route()
        ini = self.ini()
        ini["RACE"].update({"TRACK": "one", "CARS": "1"})
        for session, count in (({"TYPE": "1"}, "1"), ({"TYPE": "4"}, "1"), ({"TYPE": "3", "LAPS": "1"}, "4")):
            ini["SESSION_0"] = session
            ini["RACE"]["CARS"] = count
            with mock.patch.object(server.personalbest, "import_result") as collect:
                server._previous_best(str(self.ac), str(self.race), ini)
            collect.assert_called_once_with(str(self.race.parent.parent), "one", "car", self.race.stat().st_mtime_ns)
        ini["RACE"]["CONFIG_TRACK"] = route_race.LAYOUT
        with mock.patch.object(server.personalbest, "import_result") as collect:
            server._previous_best(str(self.ac), str(self.race), ini)
        collect.assert_not_called()

    def play_request(self, request):
        """Create a POST handler with an in-memory request and response."""
        handler = object.__new__(server.Handler)
        handler.command, handler.path = "POST", "/api/play"
        handler.headers = {"Content-Length": str(len(request))}
        handler.rfile, handler.wfile = BytesIO(request), BytesIO()
        handler.send_response, handler.send_header, handler.end_headers = mock.Mock(), mock.Mock(), mock.Mock()
        return handler

    def test_hotlap_is_native_and_solo_on_routes_and_circuits(self):
        self.assertEqual((400, False), self.started(session="hotlap"))
        for install in (lambda: mytracks.save(self.track, {"kind": "circuit"}), self.install_timed_route):
            install()
            self.assertEqual((200, True), self.started(session="hotlap"))
            ini = self.ini()
            self.assertEqual("Hotlap", ini["SESSION_0"]["NAME"])
            self.assertEqual("HOTLAP_START", ini["SESSION_0"]["SPAWN_SET"])
            self.assertEqual(4, ini.getint("SESSION_0", "TYPE"))
            self.assertEqual(1, ini.getint("RACE", "CARS"))
            self.assertEqual("", ini["RACE"]["CONFIG_TRACK"])
            self.assertEqual((str(self.race), "one", "car"), self.watch_args.args)

    def install_ai(self, pits=4):
        (self.track / "ui").mkdir()
        (self.track / "ui/ui_track.json").write_text(f'{{"pitboxes": "{pits}"}}')
        (self.track / "ai").mkdir()
        model = self.track / "one.kn5"
        circuit = mytracks.is_circuit(self.track)
        if circuit:
            kn5.write(model, [], [], obj_to_kn5.empty("root", (0, 0, 0), (0, 0, 1)))
        (self.track / fastlane.ROUTE).write_text("anchor 0 0\n0 0\n0 20\n")
        points = server.np.zeros(2, dtype=fastlane.POINT)
        details = server.np.zeros(2, dtype=fastlane.DETAIL)
        fastlane._write_lane(self.track / fastlane.FILE, points, details)
        inputs = fastlane.lane_inputs(model, circuit, print)
        ailinestate.record_ready(self.track, ailinestate.fingerprint(inputs, circuit))
        for skin in ("one", "two", "three", "four"):
            (self.ac / "content/cars/car/skins" / skin).mkdir(parents=True)

    def test_race_sets_the_grid_and_practice_clears_it(self):
        self.install_timed_route()
        self.install_ai()
        self.race.write_text(RACE + "\n[CAR_0]\nDRIVER_NAME=Player\nSKIN=one\n")
        self.assertEqual((200, True), self.started(session="race", ai={"opponents": 3, "strength": 92, "aggression": 24}))
        ini = self.ini()
        self.assertEqual(4, ini.getint("RACE", "CARS"))
        self.assertEqual(1, ini.getint("RACE", "RACE_LAPS"))
        self.assertEqual(4, ini.getint("SESSION_0", "STARTING_POSITION"))
        self.assertEqual("Player", ini["CAR_0"]["DRIVER_NAME"])
        skins = set()
        for i in range(1, 4):
            bot = ini[f"CAR_{i}"]
            self.assertEqual((f"AI {i}", "car", 92, 24),
                             (bot["DRIVER_NAME"], bot["MODEL"], bot.getint("AI_LEVEL"), bot.getint("AI_AGGRESSION")))
            skins.add(bot["SKIN"])
        self.assertEqual({"two", "three", "four"}, skins)
        self.assertEqual((200, True), self.started(session="practice"))
        self.assertEqual(1, self.ini().getint("RACE", "CARS"))
        self.assertFalse(self.ini().has_section("CAR_1"))
        self.assertFalse(self.ini().has_option("SESSION_0", "STARTING_POSITION"))

    def test_parking_migration_runs_only_for_a_race_with_opponents(self):
        self.install_timed_route()
        self.install_ai()
        with mock.patch("track.dnfparking.install") as install:
            for mode in ("practice", "hotlap", "race"):
                opts = {"ai": {"opponents": 0}} if mode == "race" else {}
                self.assertEqual((200, True), self.started(session=mode, **opts))
            install.assert_not_called()
            self.assertEqual((200, True), self.started(session="race", ai={"opponents": 1}))
            install.assert_called_once_with(self.track / "one.kn5")

    def test_race_ai_aggression_defaults_to_half(self):
        self.install_timed_route()
        self.install_ai()
        self.race.write_text(RACE + "\n[CAR_0]\nDRIVER_NAME=Player\nSKIN=one\n")
        self.assertEqual((200, True), self.started(session="race", ai={"opponents": 1}))
        self.assertEqual(50, self.ini()["CAR_1"].getint("AI_AGGRESSION"))

    def test_ai_options_are_checked_before_starting(self):
        self.install_timed_route()
        self.install_ai()
        for ai in ({"opponents": 4}, {"opponents": True}, {"strength": 69}, {"aggression": 101}, {"car": "missing"}):
            with self.subTest(ai=ai):
                self.assertEqual((400, False), self.started(session="race", ai=ai))
                self.assertEqual(RACE, self.race.read_text())
        self.assertEqual((400, False), self.started(session="practice", ai={"opponents": 1}))
        (self.track / "ai/fast_lane.ai").unlink()
        self.assertEqual(3, server._opponent_limit(self.track))
        self.assertEqual((409, False), self.started(session="race", ai={"opponents": 1}))

    def test_hand_replaced_line_requires_approval_for_these_exact_bytes(self):
        self.install_timed_route()
        self.install_ai()
        lane = self.track / fastlane.FILE
        original = lane.read_bytes()
        lane.write_bytes(original + b"manual test")
        self.assertEqual((409, False), self.started(session="race", ai={"opponents": 1}))
        self.assertEqual("manual", self.answer["lane"])
        choice = {"opponents": 1, "useInstalled": self.answer["token"]}
        self.assertEqual((200, True), self.started(session="race", ai=choice))
        self.assertEqual(original + b"manual test", lane.read_bytes())
        lane.write_bytes(original + b"another test")
        self.assertEqual((409, False), self.started(session="race", ai=choice))

    def test_circuit_race_uses_five_opponents_with_six_installed_slots(self):
        mytracks.save(self.track, {"kind": "circuit"})
        self.install_ai(pits=6)
        for i in range(5):
            (self.ac / "content/cars/opponent/skins" / f"skin{i}").mkdir(parents=True)
        self.assertEqual((200, True), self.started(session="race", laps=2, ai={"opponents": 5, "car": "opponent"}))
        ini = self.ini()
        self.assertEqual(6, ini.getint("RACE", "CARS"))
        self.assertEqual(6, ini.getint("SESSION_0", "STARTING_POSITION"))
        self.assertEqual(2, ini.getint("SESSION_0", "LAPS"))
        self.assertEqual("opponent", ini.get("CAR_5", "MODEL"))
        self.assertEqual("skin4", ini.get("CAR_5", "SKIN"))

    def test_play_request_passes_session_and_grid_options(self):
        handler = self.play_request(b'{"name":"one","session":"race","laps":2,"ai":{"opponents":1},"grip":"Green"}')
        with mock.patch.object(server, "play", return_value=(200, {"ok": True})) as launch:
            handler.do_POST()
        launch.assert_called_once_with("one", None, None, None, session="race", laps=2, ai={"opponents": 1}, grip="Green")
        handler.send_response.assert_called_once_with(200)


if __name__ == "__main__":
    unittest.main()
