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


def is_closing(port):
    """Whether what listens on the port is a Map2Lap whose window is closed, so the port comes free in a moment."""
    try:        # (no proxy: HTTP_PROXY would take even 127.0.0.1)
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f"http://127.0.0.1:{port}/api/status", timeout=1) as answer:
            return json.load(answer).get("closing") is True
    except (OSError, ValueError, AttributeError):
        return False


def hold(folder, port):
    """(file, alone): this server's lock file in folder, kept open while it runs, and whether no other server of this
    folder holds one (another one's build and Saves are not ours to tidy)."""
    os.makedirs(folder, exist_ok=True)
    own = os.path.join(folder, f"server-{port}.lock")
    mine, alone = open(own, "a+b"), True
    _locked(mine)
    for name in os.listdir(folder):
        path = os.path.join(folder, name)
        if path != own and name.startswith("server-") and name.endswith(".lock"):
            with open(path, "a+b") as other:
                alone = _locked(other) and alone
    return mine, alone


def _locked(f):
    """Lock f's first byte; False if another open file holds it. Closing f lets go."""
    try:
        f.seek(0)
        if os.name == "nt":
            import msvcrt
            msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        return True
    except OSError:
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

    def gone(self):
        """Whether there was a window and none is connected now."""
        with self._lock:
            return self._left is not None

    def seen(self):
        with self._lock:
            return self._open > 0 or self._left is not None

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
        if now - last > GRACE_S and pages.seen():     # (the computer slept: the page gets its time to come back)
            pages.open(now)
            pages.close(now)
        last = now
        if pages.abandoned(now) and not busy():
            return end()
