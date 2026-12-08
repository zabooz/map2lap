import configparser
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))
from app import multiplayer


class MultiplayerTest(unittest.TestCase):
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
