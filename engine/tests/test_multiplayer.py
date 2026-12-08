import configparser
import sys
import tempfile
import unittest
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
                          conditions=wet, track_info=info)
            draft = dict(track="m2l_other", track_version=1, cars=["bmw"], conditions={"kind": "dry"},
                         track_info={"title": "Other"}, join=ticket)
            view = multiplayer.player_view(draft, Path(root), "Driver")
            self.assertEqual(view["join"]["track_info"], info)
            self.assertEqual(view["join"]["conditions"]["season"], "autumn")
            self.assertEqual(view["conditions"]["kind"], "dry")
            multiplayer.prepare(path, ticket, "skin")
            ini = configparser.ConfigParser()
            ini.read(path)
            self.assertEqual(ini["LIGHTING"]["__MAP2LAP_SEASON"], "autumn")
            self.assertEqual(ini["LIGHTING"]["__CM_WEATHER_TYPE"], "2")
            self.assertEqual(ini["TEMPERATURE"]["AMBIENT"], "9")
            self.assertEqual(ini["WIND"]["DIRECTION_DEG"], "270")
            multiplayer.restore(path)
            self.assertEqual(path.read_bytes(), b"[TEMPERATURE]\nAMBIENT=40\n")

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
