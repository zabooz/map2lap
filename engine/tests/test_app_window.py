"""app/window.py: the page in a window of its own, with a graphics card."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import window  # noqa: E402

ENV = {"ProgramFiles": "P", "ProgramFiles(x86)": "X", "LOCALAPPDATA": "L"}


class Command(unittest.TestCase):
    def test_a_browser_opens_the_page_as_a_window_with_a_profile_of_its_own(self):
        cmd = window.command("http://localhost:8800", ENV, lambda p: p.endswith("msedge.exe"))
        self.assertTrue(cmd[0].endswith("msedge.exe"))
        self.assertIn("--app=http://localhost:8800", cmd)
        self.assertTrue(any(a.startswith("--user-data-dir=L") for a in cmd))

    def test_without_one_there_is_no_window(self):
        self.assertIsNone(window.command("u", ENV, lambda p: False))
        self.assertIsNone(window.command("u", {}, lambda p: True))


if __name__ == "__main__":
    unittest.main()
