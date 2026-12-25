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


class Port(unittest.TestCase):
    def test_a_busy_port_gives_the_next_free_one_and_says_which_were_busy(self):
        def make(port):
            if port in (8800, 8801):
                raise OSError("in use")
            return port
        self.assertEqual(window.serve(make, 8800), (8802, [8800, 8801]))

    def test_no_free_port_is_an_error(self):
        def make(port):
            raise OSError("in use")
        with self.assertRaises(OSError):
            window.serve(make, 8800)

    def test_the_server_refuses_a_port_another_listens_on(self):
        import server
        first = server.Server(("127.0.0.1", 0), server.Handler)
        self.addCleanup(first.server_close)
        with self.assertRaises(OSError):
            server.Server(("127.0.0.1", first.server_port), server.Handler).server_close()


class Closing(unittest.TestCase):
    def test_the_server_ends_once_the_window_has_been_gone_a_while(self):
        pages = window.Pages()
        self.assertFalse(pages.abandoned(100.0))        # (no window yet: nothing to have left)
        pages.open(0.0)
        self.assertFalse(pages.abandoned(100.0))
        pages.close(100.0)
        self.assertFalse(pages.abandoned(101.0))        # (a reload comes back)
        self.assertTrue(pages.abandoned(100.0 + window.GRACE_S + 1))
        pages.open(200.0)
        self.assertFalse(pages.abandoned(300.0))

    def test_it_waits_while_something_is_being_written(self):
        pages = window.Pages()
        pages.open(0.0)
        pages.close(0.0)
        busy, ended, ticks = iter([True, True, False]), [], iter(range(10, 100))
        window.watch(pages, lambda: next(busy), lambda: ended.append(True), clock=lambda: float(next(ticks)), sleep=lambda s: None)
        self.assertEqual(ended, [True])
        self.assertIsNone(next(busy, None))             # (it asked until nothing was being written)


if __name__ == "__main__":
    unittest.main()
