"""The app window, port selection and safe shutdown after the last disconnect."""
import errno
import sys
import unittest
from unittest import mock
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import window  # noqa: E402

ENV = {"ProgramFiles": "P", "ProgramFiles(x86)": "X", "LOCALAPPDATA": "L"}


@mock.patch.object(sys, "platform", "win32")
class Command(unittest.TestCase):
    def test_a_browser_opens_the_page_as_a_window_with_a_profile_of_its_own(self):
        cmd = window.command("http://localhost:8800", ENV, lambda p: p.endswith("msedge.exe"))
        self.assertTrue(cmd[0].endswith("msedge.exe"))
        self.assertIn("--app=http://localhost:8800", cmd)
        self.assertTrue(any(a.startswith("--user-data-dir=L") for a in cmd))

    def test_without_one_there_is_no_window(self):
        self.assertIsNone(window.command("u", ENV, lambda p: False))
        self.assertIsNone(window.command("u", {}, lambda p: True))


@mock.patch.object(sys, "platform", "linux")
class LinuxWindow(unittest.TestCase):
    def command(self, env, installed, desktop="firefox.desktop"):
        with mock.patch("shutil.which", side_effect=installed.get), \
             mock.patch("subprocess.check_output", return_value=desktop + "\n"):
            return window.command("http://localhost:8801/#app", env)

    def test_prefer_the_default_browser_and_keep_its_profile_separate(self):
        env = {"WAYLAND_DISPLAY": "wayland-1", "XDG_CONFIG_HOME": "/config dir"}
        cmd = self.command(env, {"brave": "/bin/brave", "chromium": "/bin/chromium"}, "brave-browser.desktop")
        self.assertEqual(cmd[0], "/bin/brave")
        self.assertIn("--app=http://localhost:8801/#app", cmd)
        self.assertIn("--user-data-dir=/config dir/map2lap/window/brave", cmd)

    def test_chromium_on_x11_without_xdg_settings(self):
        with mock.patch("shutil.which", side_effect={"chromium": "/bin/chromium"}.get), \
             mock.patch("subprocess.check_output", side_effect=FileNotFoundError):
            cmd = window.command("url", {"DISPLAY": ":0", "HOME": "/user"})
        self.assertEqual(cmd[0], "/bin/chromium")
        self.assertIn("--user-data-dir=/user/.config/map2lap/window/chromium", cmd)

    def test_chrome_and_edge_binary_names(self):
        for exe in ("google-chrome-stable", "microsoft-edge", "chromium-browser", "brave-browser"):
            with self.subTest(exe=exe):
                cmd = self.command({"DISPLAY": ":0", "HOME": "/user"}, {exe: "/bin/" + exe})
                self.assertEqual(cmd[0], "/bin/" + exe)

    def test_fall_back_without_a_browser_or_display(self):
        self.assertIsNone(self.command({"DISPLAY": ":0", "HOME": "/user"}, {}))
        self.assertIsNone(self.command({"HOME": "/user"}, {"brave": "/bin/brave"}))

    def test_a_failed_launch_opens_the_default_browser(self):
        with mock.patch.object(window, "command", return_value=["gone"]), \
             mock.patch("subprocess.Popen", side_effect=OSError), mock.patch("webbrowser.open") as fallback:
            window.show("url")
        fallback.assert_called_once_with("url")


class Port(unittest.TestCase):
    def test_a_busy_port_gives_the_next_free_one_and_says_which_were_busy(self):
        def make(port):
            if port in (8800, 8801):
                raise OSError(errno.EADDRINUSE, "in use")
            return port
        self.assertEqual(window.serve(make, 8800), (8802, [8800, 8801]))

    def test_a_restart_tries_the_previous_port_first_and_stays_inside_the_range(self):
        def make(port):
            if port == 8819:
                raise OSError(errno.EADDRINUSE, "in use")
            return port
        self.assertEqual(window.serve(make, 8800, preferred=8819), (8800, [8819]))
        self.assertEqual(window.serve(make, 8800, preferred=8803), (8803, []))

    def test_no_free_port_is_an_error(self):
        def make(port):
            raise OSError(errno.EADDRINUSE, "in use")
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

    def test_reopening_during_the_busy_check_cancels_shutdown(self):
        pages = window.Pages()
        pages.open(0)
        pages.close(0)

        def busy():
            pages.open(12)
            return False

        ticks = iter(range(10, 20))
        with self.assertRaises(StopIteration):
            window.watch(pages, busy, self.fail, clock=lambda: next(ticks), sleep=lambda s: None)

    def test_it_waits_while_something_is_being_written(self):
        pages = window.Pages()
        pages.open(0.0)
        pages.close(0.0)
        busy, ended, ticks = iter([True, True, False]), [], iter(range(10, 100))
        window.watch(pages, lambda: next(busy), lambda: ended.append(True), clock=lambda: float(next(ticks)), sleep=lambda s: None)
        self.assertEqual(ended, [True])
        self.assertIsNone(next(busy, None))             # (it asked until nothing was being written)


class Stop(unittest.TestCase):
    def _run(self, error):
        import server
        listener = mock.Mock()
        listener.serve_forever.side_effect = error
        with (mock.patch.object(server.startpage, "withdraw") as withdraw,
              mock.patch.object(server.assetloader, "pause") as pause,
              mock.patch.object(server, "shutdown") as shutdown):
            try:
                server._serve(listener)
            finally:
                withdraw.assert_called_once_with()
                listener.server_close.assert_called_once_with()
                pause.assert_called_once_with()
                shutdown.assert_called_once_with()

    def test_ctrl_c_stops_the_server_quietly(self):
        self._run(KeyboardInterrupt())

    def test_server_errors_are_reported_after_cleanup(self):
        with self.assertRaisesRegex(OSError, "no descriptors"):
            self._run(OSError(24, "no descriptors"))


class Second(unittest.TestCase):
    def test_writes_in_flight_keep_the_server_alive(self):
        import server
        with server.pages.writing():
            self.assertTrue(server._working())
        self.assertFalse(server._working())
        with mock.patch.dict(server.job, state="running"):
            self.assertTrue(server._working())

    def test_saves_and_lane_changes_keep_the_server_running(self):
        import server
        with server.ailanejobs.changing("track/model.kn5"):
            self.assertTrue(server._working())
        with server.trackcopy.alone():
            self.assertTrue(server._working())
        self.assertFalse(server._working())

    def test_unrelated_socket_errors_are_not_retried(self):
        make = mock.Mock(side_effect=OSError(24, "no descriptors"))
        with self.assertRaises(OSError):
            window.serve(make, 8800)
        make.assert_called_once_with(8800)

    def test_installs_and_hosting_keep_the_server_running(self):
        import server
        self.assertFalse(server._working())
        with mock.patch.object(server.csp, "busy", return_value=True):
            self.assertTrue(server._working())
        with mock.patch.dict(server.official_state, state="downloading"):
            self.assertTrue(server._working())
        with mock.patch.object(server, "_feed_busy", return_value=True):
            self.assertTrue(server._working())


class NoWindow(unittest.TestCase):
    def test_a_computer_that_slept_does_not_end_a_server_that_never_had_a_window(self):
        times = iter([0.0, 3600.0] + [3600.0 + n for n in range(1, 30)])
        window_pages, ended = window.Pages(), []
        with self.assertRaises(StopIteration):
            window.watch(window_pages, lambda: False, lambda: ended.append(True), clock=lambda: next(times), sleep=lambda s: None)
        self.assertEqual(ended, [])
        self.assertFalse(window_pages.gone())


if __name__ == "__main__":
    unittest.main()
