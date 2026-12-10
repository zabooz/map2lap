"""Kunos' acServer (AC's own dedicated server, <AC>/server) for a self-hosted lobby: its config and process.

Map2Lap writes the config under its own folder (out/lobby), never into <AC>/server/cfg, and restarts acServer per
lobby phase: "waiting" (players gather; nobody has the password), "race" (one race, then back to waiting) and "free"
(practice). Facts tested with acServer 1.15 on Linux (2026-12-09): a track needs only
server/content/tracks/<t>/data/surfaces.ini; a practice with TIME=0 crashes it, so waiting and free driving are a
day-long practice; WAIT_TIME counts from the race session's start; MAX_CLIENTS is not checked against the track's
start places (the app caps it).
"""
import logging
import os
from pathlib import Path
import queue
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request

log = logging.getLogger(__name__)

PORTS = {"tcp": 9600, "udp": 9600, "http": 8081}
PHASES = ("waiting", "race", "free")
DAY_MIN = 1440          # a practice that outlasts any lobby (TIME=0 crashes acServer)
RACE_WAIT_S = 45        # Shared loading time from the server session start to green, including AC startup.
# After the winner's finish the others have this long; a route's last cars may be minutes behind.
RACE_OVER_S = 300
# acServer answered /INFO within milliseconds on Linux (2026-12-09); a slow Windows PC or a virus scan of the first
# start gets far more before the lobby is refused.
READY_S = 15
_LOCAL = urllib.request.build_opener(urllib.request.ProxyHandler({}))     # (no proxy for this PC's own acServer)


def _section(name, fields):
    return f"[{name}]\n" + "".join(f"{k}={v}\n" for k, v in fields.items()) + "\n"


def server_cfg(phase, setup, password, ports, admin_password=""):
    """acServer's server_cfg.ini for a lobby phase ("waiting", "race" or "free"). setup: track, car, slots, laps
    (None for a route: one run), sun_angle, ambient and road (°C), graphics (a weather folder name). password: the
    one players join with; admin_password: acServer's admin commands (empty: none). ports: tcp, udp, http. Pure."""
    if phase not in PHASES:
        raise ValueError(f"unknown acServer phase {phase!r}")
    server = {
        "NAME": "Map2Lap lobby", "CARS": setup["car"], "CONFIG_TRACK": setup.get("layout", ""), "TRACK": setup["track"],
        "SUN_ANGLE": f"{setup['sun_angle']:g}", "PASSWORD": password, "ADMIN_PASSWORD": admin_password,
        "UDP_PORT": ports["udp"], "TCP_PORT": ports["tcp"], "HTTP_PORT": ports["http"],
        "PICKUP_MODE_ENABLED": 1, "LOOP_MODE": 1, "SLEEP_TIME": 1, "CLIENT_SEND_INTERVAL_HZ": 18,
        "SEND_BUFFER_SIZE": 0, "RECV_BUFFER_SIZE": 0, "RACE_OVER_TIME": RACE_OVER_S, "KICK_QUORUM": 85,
        "VOTING_QUORUM": 80, "VOTE_DURATION": 20, "BLACKLIST_MODE": 1, "FUEL_RATE": 100, "DAMAGE_MULTIPLIER": 100,
        "TYRE_WEAR_RATE": 100, "ALLOWED_TYRES_OUT": 2, "ABS_ALLOWED": 1, "TC_ALLOWED": 1, "STABILITY_ALLOWED": 0,
        "AUTOCLUTCH_ALLOWED": 1, "TYRE_BLANKETS_ALLOWED": 1, "FORCE_VIRTUAL_MIRROR": 0, "REGISTER_TO_LOBBY": 0,
        "MAX_CLIENTS": setup["slots"], "UDP_PLUGIN_LOCAL_PORT": 0, "UDP_PLUGIN_ADDRESS": "", "AUTH_PLUGIN_ADDRESS": "",
        "LEGAL_TYRES": "",
    }
    if phase == "race":
        session = _section("RACE", {"NAME": "Race", "LAPS": setup["laps"] or 1, "WAIT_TIME": RACE_WAIT_S, "IS_OPEN": 1})
    else:
        session = _section("PRACTICE", {"NAME": "Practice", "TIME": DAY_MIN, "IS_OPEN": 1})
    # acServer sends whole degrees unsigned: air -5 and road -2 reached AC as 251 and 254 °C (tested 2026-12-10).
    # Below zero is sent as 0, as the Rust race server does.
    air, road = max(0, setup["ambient"]), max(0, setup["road"])
    return (_section("SERVER", server) + session
            + _section("DYNAMIC_TRACK", {"SESSION_START": 95, "RANDOMNESS": 0, "SESSION_TRANSFER": 100, "LAP_GAIN": 10})
            + _section("WEATHER_0", {
                "GRAPHICS": setup["graphics"], "BASE_TEMPERATURE_AMBIENT": f"{air:g}",
                # acServer adds this to the air's: air 20 with ROAD=26 gave a 46 °C road (tested 2026-12-09)
                "BASE_TEMPERATURE_ROAD": f"{road - air:g}",
                "VARIATION_AMBIENT": 0, "VARIATION_ROAD": 0}))


def entry_list(car, slots):
    """acServer's entry_list.ini: slots free places in car, taken by whoever joins first (pickup mode). Pure."""
    return "".join(_section(f"CAR_{i}", {"MODEL": car, "SKIN": "", "SPECTATOR_MODE": 0, "DRIVERNAME": "", "TEAM": "",
                                         "GUID": "", "BALLAST": 0, "RESTRICTOR": 0}) for i in range(slots))


def install_track_data(ac, track_dir):
    """Copy what acServer reads of the track folder track_dir, its data/surfaces.ini, into the AC folder ac's
    server/content/tracks/<track>/data."""
    target = Path(ac) / "server" / "content" / "tracks" / Path(track_dir).name / "data"
    target.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(Path(track_dir) / "data" / "surfaces.ini", target / "surfaces.ini")


def _die_with_parent():
    """Linux: the child gets SIGTERM when the thread that started it ends (prctl PR_SET_PDEATHSIG): start it from
    _spawn's thread, which ends only with Map2Lap's process, also by a crash."""
    import ctypes
    import signal
    ctypes.CDLL(None).prctl(1, signal.SIGTERM)


_spawn_queue = None
_spawn_lock = threading.Lock()


def _spawn(args, **kw):
    """subprocess.Popen(args, **kw), on Linux from one thread that lives as long as Map2Lap. The parent-death signal
    follows the starting thread, not the process: acServer started from a page request's thread got SIGTERM as soon
    as that request was answered."""
    if os.name == "nt":
        return subprocess.Popen(args, **kw)
    global _spawn_queue
    with _spawn_lock:
        if _spawn_queue is None:
            _spawn_queue = queue.Queue()
            threading.Thread(target=_spawner, args=(_spawn_queue,), name="acserver-spawner", daemon=True).start()
    box, done = [], threading.Event()
    _spawn_queue.put((args, kw, box, done))
    done.wait()
    if isinstance(box[0], BaseException):
        raise box[0]
    return box[0]


def _spawner(jobs):
    while True:
        args, kw, box, done = jobs.get()
        try:
            box.append(subprocess.Popen(args, **kw))
        except BaseException as e:          # (handed to the caller's thread)
            box.append(e)
        done.set()


def busy_ports(ports):
    """The ports of ports (PORTS' keys) another program holds, as "TCP 9600" / "UDP 9600": each is bound once on all
    addresses and once on 127.0.0.1, which also finds a program (a container, another server) that listens on this PC
    only. TCP checks allow TIME_WAIT on Linux (SO_REUSEADDR there still fails against a listener; on Windows it would
    let a bind steal the port, so it is not set there)."""
    busy = []
    for proto, port in (("TCP", ports["tcp"]), ("UDP", ports["udp"]), ("TCP", ports["http"])):
        kind = socket.SOCK_STREAM if proto == "TCP" else socket.SOCK_DGRAM
        for host in ("0.0.0.0", "127.0.0.1"):
            with socket.socket(socket.AF_INET, kind) as s:
                if proto == "TCP" and os.name != "nt":
                    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                try:
                    s.bind((host, port))
                except OSError:
                    busy.append(f"{proto} {port}")
                    break
    return busy


class Server:
    """acServer of the AC folder ac, its config and log in the folder work."""

    def __init__(self, ac, work):
        self.ac, self.work = Path(ac), Path(work)
        self.proc = None
        self._job = None

    def executable(self):
        return self.ac / "server" / ("acServer.exe" if os.name == "nt" else "acServer")

    def start(self, phase, setup, password, ports=PORTS, admin_password=""):
        """Write the config of phase and (re)start acServer with it; a running one is stopped first."""
        self.stop()
        self.work.mkdir(parents=True, exist_ok=True)
        cfg, entries = self.work / "server_cfg.ini", self.work / "entry_list.ini"
        cfg.write_text(server_cfg(phase, setup, password, ports, admin_password), encoding="utf-8")
        entries.write_text(entry_list(setup["car"], setup["slots"]), encoding="utf-8")
        with open(self.work / "acserver.log", "wb") as out:
            kw = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {"preexec_fn": _die_with_parent}
            self.proc = _spawn([str(self.executable()), "-c", str(cfg), "-e", str(entries)],
                               cwd=self.ac / "server", stdout=out, stderr=subprocess.STDOUT,
                               stdin=subprocess.DEVNULL, **kw)
        if os.name == "nt":
            self._job = _kill_on_close(self.proc)

    def stop(self):
        """End acServer, if it runs."""
        if self.proc is not None and self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
                self.proc.wait(5)
        self.proc = None

    def running(self):
        return self.proc is not None and self.proc.poll() is None

    def ready(self, ports=PORTS, timeout=READY_S):
        """Whether acServer came up: it still runs and its HTTP port on this PC answers /INFO within timeout seconds.
        False at once when it has ended (a port taken after all, a broken config: its acserver.log tells)."""
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            if not self.running():
                return False
            try:
                with _LOCAL.open(f"http://127.0.0.1:{ports['http']}/INFO", timeout=1):
                    return self.running()
            except OSError:
                time.sleep(0.2)
        return False

    def race_over(self, since):
        """Whether acServer wrote a results file (server/results/*.json) after the Unix time since: the race ended."""
        results = self.ac / "server" / "results"
        return any(p.stat().st_mtime > since for p in results.glob("*.json")) if results.is_dir() else False


def _kill_on_close(proc):
    """Windows: put proc into a job that ends it when Map2Lap's process ends, even by a crash (the job handle closes
    with the process). Not tested on Windows yet; on failure acServer only outlives a crash."""
    if sys.platform != "win32":
        return None
    try:
        import ctypes
        from ctypes import wintypes
        k32 = ctypes.WinDLL("kernel32", use_last_error=True)
        k32.CreateJobObjectW.restype = wintypes.HANDLE
        k32.OpenProcess.restype = wintypes.HANDLE

        class Limits(ctypes.Structure):
            _fields_ = [("PerProcessUserTimeLimit", ctypes.c_int64), ("PerJobUserTimeLimit", ctypes.c_int64),
                        ("LimitFlags", wintypes.DWORD), ("MinimumWorkingSetSize", ctypes.c_size_t),
                        ("MaximumWorkingSetSize", ctypes.c_size_t), ("ActiveProcessLimit", wintypes.DWORD),
                        ("Affinity", ctypes.c_size_t), ("PriorityClass", wintypes.DWORD),
                        ("SchedulingClass", wintypes.DWORD)]

        class Extended(ctypes.Structure):
            _fields_ = [("Basic", Limits), ("IoInfo", ctypes.c_uint64 * 6), ("ProcessMemoryLimit", ctypes.c_size_t),
                        ("JobMemoryLimit", ctypes.c_size_t), ("PeakProcessMemoryUsed", ctypes.c_size_t),
                        ("PeakJobMemoryUsed", ctypes.c_size_t)]
        job = k32.CreateJobObjectW(None, None)
        info = Extended()
        info.Basic.LimitFlags = 0x2000          # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        k32.SetInformationJobObject(job, 9, ctypes.byref(info), ctypes.sizeof(info))   # ExtendedLimitInformation
        handle = k32.OpenProcess(0x0101, False, proc.pid)      # PROCESS_SET_QUOTA | PROCESS_TERMINATE
        k32.AssignProcessToJobObject(job, handle)
        k32.CloseHandle(handle)
        return job
    except (OSError, AttributeError) as e:
        log.info("acServer: no job object (%s)", e)
        return None
