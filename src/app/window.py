"""The page in a window of its own: Chrome, Edge or Brave in app mode (no tabs, no address bar), with a profile of
Map2Lap's. The 3D view then has the graphics card: in the user's own browser hardware acceleration may be off, and the
Editor draws on the processor at a few frames a second."""
import json
import os
import subprocess
import threading
import time
import urllib.request
import webbrowser

BROWSERS = (r"Google\Chrome\Application\chrome.exe", r"Microsoft\Edge\Application\msedge.exe",
            r"BraveSoftware\Brave-Browser\Application\brave.exe")
ROOTS = ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA")
PORTS = 20          # ports tried from the usual one on
GRACE_S = 6.0       # s without a page before the window counts as closed: a reload connects again within one


def command(url, env=os.environ, exists=os.path.isfile):
    """The command that opens url as an app window, None without such a browser (or off Windows). Pure."""
    data = env.get("LOCALAPPDATA")
    for browser in BROWSERS:
        for root in ROOTS:
            exe = os.path.join(env.get(root, ""), browser)
            if data and env.get(root) and exists(exe):
                return [exe, f"--app={url}", f"--user-data-dir={os.path.join(data, 'Map2Lap', 'window')}",
                        "--no-first-run", "--no-default-browser-check", "--start-maximized"]
    return None


def show(url):
    """Open the page: its own window, else the default browser."""
    cmd = command(url)
    try:
        if cmd:
            subprocess.Popen(cmd)
            return
    except OSError:
        pass
    webbrowser.open(url)


def serve(make, port, wait_s=0.0):
    """(make(p), [busy ports before it]) for the first of port, port + 1, ... make takes without an OSError. wait_s: how
    long the first may take to come free (the server that ends for an update still holds it a moment)."""
    until, busy = time.monotonic() + wait_s, []
    while True:
        try:
            return make(port + len(busy)), busy
        except OSError:
            if not busy and time.monotonic() < until:
                time.sleep(0.5)
                continue
            busy.append(port + len(busy))
            if len(busy) >= PORTS:
                raise


def is_map2lap(port):
    """Whether what listens on the port is a Map2Lap server (another one: its build and its Saves are not ours to tidy)."""
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/status", timeout=1) as answer:
            status = json.load(answer)
        return {"state", "log"} <= set(status)
    except (OSError, ValueError, TypeError):
        return False


class Pages:
    """The app windows' connections that are open."""

    def __init__(self):
        self._lock, self._open, self._left = threading.Lock(), 0, None

    def open(self, now):
        with self._lock:
            self._open, self._left = self._open + 1, None

    def close(self, now):
        with self._lock:
            self._open -= 1
            if not self._open:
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
        if now - last > GRACE_S:        # (the computer slept: the page gets its time to come back)
            pages.open(now)
            pages.close(now)
        last = now
        if pages.abandoned(now) and not busy():
            return end()
