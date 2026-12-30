"""Open Map2Lap in an independent browser profile so the default browser's graphics settings don't affect the 3D view."""
import errno
import os
import posixpath
import shutil
import subprocess
import sys
import threading
import time
import webbrowser
from contextlib import contextmanager

BROWSERS = (r"Google\Chrome\Application\chrome.exe", r"Microsoft\Edge\Application\msedge.exe",
            r"BraveSoftware\Brave-Browser\Application\brave.exe")
ROOTS = ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA")
# Desktop file names and installed commands differ across distributions.
LINUX_BROWSERS = {
    "chrome": ("google-chrome", "google-chrome-stable"),
    "chromium": ("chromium", "chromium-browser"),
    "brave": ("brave", "brave-browser", "brave-browser-stable"),
    "edge": ("microsoft-edge", "microsoft-edge-stable"),
}
PORTS = 20          # ports tried from the usual one on
GRACE_S = 6.0       # s without a page before the window counts as closed: a reload connects again within one


def _app(exe, url, profile):
    """Arguments for a Chromium-based app window with its own profile. Pure."""
    return [exe, f"--app={url}", f"--user-data-dir={profile}",
            "--no-first-run", "--no-default-browser-check", "--start-maximized"]


def _linux_command(url, env):
    """Prefer the desktop's browser if it supports app mode. Keep each browser's profile separate."""
    if not (env.get("WAYLAND_DISPLAY") or env.get("DISPLAY")):
        return None
    config = env.get("XDG_CONFIG_HOME") or ""
    if not posixpath.isabs(config):
        config = posixpath.join(env.get("HOME") or "", ".config")
    if not posixpath.isabs(config):
        return None
    try:
        # A stalled desktop service should not block the generator from opening.
        desktop = subprocess.check_output(["xdg-settings", "get", "default-web-browser"],
                                          text=True, timeout=2, stderr=subprocess.DEVNULL).strip()
    except (OSError, subprocess.SubprocessError):
        desktop = ""
    preferred = desktop.removesuffix(".desktop")
    for browser, names in sorted(LINUX_BROWSERS.items(), key=lambda item: preferred not in item[1]):
        for name in names:
            if exe := shutil.which(name):
                return _app(exe, url, posixpath.join(config, "map2lap", "window", browser))
    return None


def command(url, env=os.environ, exists=os.path.isfile):
    """Command to open url in an app window, or None to use the default browser."""
    if sys.platform == "linux":
        return _linux_command(url, env)
    data = env.get("LOCALAPPDATA")
    for browser in BROWSERS:
        for root in ROOTS:
            exe = os.path.join(env.get(root, ""), browser)
            if data and env.get(root) and exists(exe):
                return _app(exe, url, os.path.join(data, "Map2Lap", "window"))
    return None


def show(url):
    """Open the page: its own window, else the default browser."""
    cmd = command(url)
    try:
        if cmd:
            # A second launch exits immediately and its terminal can close with it.
            subprocess.Popen(cmd, start_new_session=sys.platform == "linux")
            return
    except OSError:
        pass
    webbrowser.open(url)


def serve(make, port, wait_s=0.0, preferred=None):
    """Bind the first available local port, allowing a restarting server time to let go."""
    candidates = list(range(port, min(65536, port + PORTS)))
    if preferred in candidates:
        candidates.remove(preferred)
        candidates.insert(0, preferred)
    until = time.monotonic() + wait_s
    for i, candidate in enumerate(candidates):
        while True:
            try:
                return make(candidate), candidates[:i]
            except OSError as error:
                # On Windows an exclusive listener can report WSAEACCES instead of WSAEADDRINUSE.
                busy = error.errno == errno.EADDRINUSE or getattr(error, "winerror", None) == 10013
                if not busy or i == len(candidates) - 1:
                    raise
                if candidate != preferred or time.monotonic() >= until:
                    break
                time.sleep(0.1)


class Pages:
    """The app windows' connections that are open."""

    def __init__(self):
        self._lock = threading.Lock()
        self._open, self._left = 0, None
        self._writes = 0

    @contextmanager
    def writing(self):
        """Keep the server alive through a whole request, including a Studio upload or draft save."""
        with self._lock:
            self._writes += 1
        try:
            yield
        finally:
            with self._lock:
                self._writes -= 1

    def writing_now(self):
        with self._lock:
            return self._writes > 0

    def open(self, now):
        with self._lock:
            self._open, self._left = self._open + 1, None

    def close(self, now):
        with self._lock:
            self._open -= 1
            if not self._open:
                self._left = now

    def gone(self):
        """Whether there was a window and none is connected now."""
        with self._lock:
            return self._left is not None

    def resumed(self, now):
        """Allow the page to reconnect after sleep, only if a window was actually opened."""
        with self._lock:
            if self._left is not None:
                self._left = now

    def abandoned(self, now):
        """Whether there was a window and none has been there for GRACE_S."""
        with self._lock:
            return self._left is not None and now - self._left > GRACE_S


def watch(pages, busy, end, clock=time.monotonic, sleep=time.sleep):
    """Calls end() once the window is closed and busy() says nothing is being written; returns then."""
    last = clock()
    while True:
        sleep(1.0)
        now = clock()
        if now - last > GRACE_S:
            pages.resumed(now)
        last = now
        # Checking the jobs can take a lock. A window may have reopened in the meantime.
        if pages.abandoned(now) and not busy() and pages.abandoned(now):
            return end()
