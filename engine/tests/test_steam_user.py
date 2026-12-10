"""Steam's signed-in account, also when one account runs on two machines and Steam is offline on one."""
from pathlib import Path
import sys
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import system

ONLINE = "[2026-12-10 10:20:01] [Logged On, 4, 7] [U:1:155752522] [Connection established]\n"
KICKED = ONLINE + "[2026-12-10 10:31:44] [Logged Off, 0, 0] [U:1:155752522] [Logged in elsewhere]\n"


class SteamUserTest(unittest.TestCase):
    def test_last_state_decides_unless_offline_is_asked_for(self):
        self.assertEqual(155752522, system._logged_on(ONLINE))
        self.assertEqual(0, system._logged_on(KICKED))
        self.assertEqual(155752522, system._logged_on(KICKED, offline=True))
        self.assertEqual(0, system._logged_on("", offline=True))

    def test_a_running_offline_steam_is_ready_without_waiting(self):
        # The same account online on another machine leaves this Steam signed out; AC still runs on it.
        with mock.patch.object(system, "running", return_value=True), \
             mock.patch.object(system, "steam_user", side_effect=lambda offline=False: 155752522 if offline else 0), \
             mock.patch.object(system, "_detached") as start:
            self.assertTrue(system.ensure_steam(wait_s=0))
        start.assert_not_called()


if __name__ == "__main__":
    unittest.main()
