"""Self-hosted lobbies, the app's side: the site's lobby API and the host's lobby (acServer, router ports, the site).

The site (map2lap-site docs/api.md, "Self-hosted lobbies") only lists lobbies, keeps their members and passes the
host's start on; races run between the players' PCs. The host's address is the one the site sees the request from,
so requests go over IPv4 (AC's client over IPv6 is untested). The installation key and acServer's passwords stay
in this process: the page sees neither.
"""
import json
import logging
import os
from pathlib import Path
import random
import secrets
import socket
import threading
import time
import urllib.request

from app import acserver, feedback, lobbydigest, lobbyfresh, mytracks, upnp, version
from app.multiplayer import Refused, _open
from app.paths import ROOT

log = logging.getLogger(__name__)

TICK_S = 10             # the site drops a lobby whose host sends nothing for 60 s
PORT_MAPS = [(acserver.PORTS["tcp"], "TCP"), (acserver.PORTS["udp"], "UDP"), (acserver.PORTS["http"], "TCP")]
# The site's limits on a lobby's conditions (map2lap-site src/race-conditions.ts)
SITE_LIMITS = {"airTemperature": (-30, 50), "roadTemperature": (-30, 80), "windSpeed": (0, 40)}


def _ipv4_connection(address, timeout=socket._GLOBAL_DEFAULT_TIMEOUT, source_address=None, **kw):
    """socket.create_connection, to the host's IPv4 addresses only."""
    host, port = address
    error = OSError(f"{host} has no IPv4 address")
    for *_, sa in socket.getaddrinfo(host, port, socket.AF_INET, socket.SOCK_STREAM):
        try:
            return socket.create_connection(sa, timeout, source_address)
        except OSError as e:
            error = e
    raise error


class _V4HTTPS(urllib.request.HTTPSHandler):
    def https_open(self, req):
        import http.client

        class Connection(http.client.HTTPSConnection):
            def __init__(self, *a, **k):
                super().__init__(*a, **k)
                self._create_connection = _ipv4_connection
        return self.do_open(Connection, req, context=self._context)


class _V4HTTP(urllib.request.HTTPHandler):
    def http_open(self, req):
        import http.client

        class Connection(http.client.HTTPConnection):
            def __init__(self, *a, **k):
                super().__init__(*a, **k)
                self._create_connection = _ipv4_connection
        return self.do_open(Connection, req)


_opener = urllib.request.build_opener(_V4HTTPS(), _V4HTTP())


def request(path, fields=None, method=None):
    """The site's `/api/lobbies/<path>` ("" for /api/lobbies) with the installation key, over IPv4; its JSON answer.
    fields: the JSON body (POST by default); method overrides. Refused with the site's message and status."""
    base = os.environ.get("MAP2LAP_RACES_URL", feedback.BASE_URL).rstrip("/")
    url = f"{base}/api/lobbies" + (f"/{path}" if path else "")
    req = urllib.request.Request(url, method=method, headers={"User-Agent": version.USER_AGENT})
    req.add_unredirected_header("Authorization", "Bearer " + feedback.installation_key())
    if fields is not None:
        req.add_header("Content-Type", "application/json")
        req.data = json.dumps(fields).encode()
    with _open(req, 12, opener=_opener) as response:
        try:
            return json.load(response)
        except (ValueError, OSError) as exc:
            raise Refused("Lobby service unavailable. Check your internet connection.", 503) from exc


def site_conditions(options):
    """The site's conditions (official races' fields) from validated weather options: a random wind (-1) drawn now,
    so every player gets the same; Refused beyond the site's limits. Pure but for the draw."""
    out = {k: options[k] for k in ("kind", "intensity", "fog")}
    out["season"] = "winter" if options["kind"] == "snow" else options["season"]
    out["windDirection"] = random.randrange(360) if options["windDirection"] == -1 else round(options["windDirection"]) % 360
    out["windSpeed"] = random.randint(0, 40) if options["windSpeed"] == -1 else round(options["windSpeed"])
    out["airTemperature"], out["roadTemperature"] = round(options["airTemperature"]), round(options["roadTemperature"])
    for key, (low, high) in SITE_LIMITS.items():
        if not low <= out[key] <= high:
            label = {"windSpeed": "Wind", "airTemperature": "Air temperature", "roadTemperature": "Road temperature"}[key]
            raise Refused(f"{label} for a lobby must be {low} to {high}", 400)
    return out


def _region(ui):
    """"City, Country" of a track's ui_track.json, as the lobby list shows it. Pure."""
    parts = [str(ui.get(k) or "").strip() for k in ("city", "country")]
    return (", ".join(p for p in parts if p) or "Unknown region")[:80]


def _stamp(track_dir):
    """Size and mtime of the files the checksum reads: a change means the track was rebuilt or edited."""
    files = sorted(Path(track_dir).glob("*.kn5")) + [Path(track_dir) / "data" / "surfaces.ini"]
    return tuple((p.name, p.stat().st_size, p.stat().st_mtime_ns) for p in files if p.exists())


class Hosting:
    """The lobby this installation hosts: at most one. Collaborators are the real ones unless given (tests)."""

    def __init__(self, *, site=request, server=acserver.Server, open_ports=upnp.open_ports,
                 current_data=lobbyfresh.current_data, checksum=lobbydigest.driving_checksum, listing=mytracks.listing,
                 now=time.time, work=None, ticker=True, busy_ports=acserver.busy_ports):
        self.site, self.server_class, self.open_ports, self.busy_ports = site, server, open_ports, busy_ports
        self.current_data, self.checksum, self.listing, self.now = current_data, checksum, listing, now
        self.work = Path(work) if work else Path(ROOT) / "out" / "lobby"
        self.ticker = ticker
        self._lock = threading.RLock()
        self._stop = threading.Event()
        self._reset(None)

    def _reset(self, error):
        self.phase, self.error, self.lobby_id, self.reachable, self.members, self.starts = "closed", error, None, False, [], 0
        self.server = self.mapping = self.track_dir = self.setup = self.sum = self.stamp = None
        self.kind, self.started, self.password = None, 0.0, None

    def state(self):
        """What the page shows: phase (closed, waiting, race, free), lobby id, reachable, ports (upnp, manual),
        members, starts, track, error. No address or password."""
        with self._lock:
            return {"phase": self.phase, "lobby": self.lobby_id, "reachable": self.reachable,
                    "ports": None if self.phase == "closed" else ("upnp" if self.mapping else "manual"),
                    "members": self.members, "starts": self.starts, "kind": self.kind, "error": self.error,
                    "track": self.track_dir.name if self.track_dir else None}

    def open(self, ac, track_dir, options):
        """Host a lobby on the fresh build in track_dir of the AC folder ac. options: car, laps (circuits), sun_angle,
        weather (weather.parse's), slots (capped at the track's start places), lobby_password, name (the host's
        driver name). Refused with the reason when the track cannot be hosted or the site refuses."""
        track_dir = Path(track_dir)
        with self._lock:
            self.close()
            current = self.current_data(True)
            entry = next((t for t in self.listing(ac) if t["name"] == track_dir.name), None)
            try:
                ui = json.loads((track_dir / "ui" / "ui_track.json").read_text(encoding="utf-8-sig"))
            except (OSError, ValueError):
                ui = {}
            reason = lobbyfresh.hostable(entry, ui, self.now(), current) if entry else "Not built"
            if reason:
                raise Refused(reason, 409)
            conditions = site_conditions(options["weather"])
            kind = entry["kind"]
            slots = min(int(options["slots"]), lobbyfresh.start_places(ui))
            setup = {"track": track_dir.name, "car": options["car"], "slots": slots,
                     "laps": options.get("laps") if kind == "circuit" else None, "sun_angle": options["sun_angle"],
                     "ambient": conditions["airTemperature"], "road": conditions["roadTemperature"],
                     "graphics": "3_clear" if (conditions["kind"], conditions["intensity"]) == ("dry", "light")
                     else "7_heavy_clouds"}
            body = {"track": track_dir.name, "car": options["car"], "code": entry["code"], "checksum": None,
                    "version": current["version"], "overture": current["overture"], "osm": current["osm"],
                    "title": entry.get("title") or track_dir.name, "kind": kind, "length_m": entry.get("length_m"),
                    "region": _region(ui), "laps": setup["laps"], "conditions": conditions, "slots": slots,
                    "port": acserver.PORTS["tcp"], "cport": acserver.PORTS["http"], "name": options["name"]}
            if options.get("lobby_password"):
                body["lobby_password"] = options["lobby_password"]
            if busy := self.busy_ports(acserver.PORTS):
                raise Refused(f"Another program uses {', '.join(busy)}, which acServer needs: close it to host a lobby", 409)
            body["checksum"] = self.sum = self.checksum(track_dir)
            self.stamp = _stamp(track_dir)
            acserver.install_track_data(ac, track_dir)
            self.server = self.server_class(ac, self.work)
            self.track_dir, self.setup, self.kind = track_dir, setup, kind
            self._start("waiting")
            self.mapping = self.open_ports(PORT_MAPS, "Map2Lap lobby")
            try:
                answer = self.site("", body)
            except Refused:
                self.close()
                raise
            self.lobby_id, self.reachable, self.phase, self.error = answer["id"], bool(answer.get("reachable")), "waiting", None
            if self.ticker:
                self._stop = threading.Event()
                threading.Thread(target=self._run, name="lobby-host", daemon=True).start()
            return self.state()

    def _start(self, phase):
        """(Re)start acServer in phase with a new password nobody has yet. When it does not come up (acServer.ready),
        hosting ends (a listed lobby leaves the site) and Refused says so: nobody is sent to a dead server."""
        self.password = secrets.token_urlsafe(12)
        self.server.start(phase, self.setup, self.password, acserver.PORTS, admin_password=secrets.token_urlsafe(12))
        if not self.server.ready(acserver.PORTS):
            message = f"acServer did not start: see {Path(self.work) / 'acserver.log'}"
            self.close(message)
            raise Refused(message, 500)
        self.started, self.phase = self.now(), phase

    def play(self):
        """The host's Play: acServer restarts for the race (an area: free driving, once) with a new password, which
        the site passes to the ready members. Returns the state."""
        with self._lock:
            if self.phase == "closed":
                raise Refused("Host a lobby first.", 409)
            if not (self.kind == "area" and self.phase == "free"):
                self._start("free" if self.kind == "area" else "race")
            self.site(f"{self.lobby_id}/start", {"server_password": self.password})
            self.starts += 1
            return self.state()

    def ticket(self):
        """The host's own way into its acServer: this PC (a router seldom loops its public address back)."""
        with self._lock:
            if self.phase == "closed":
                return None
            return {"host": "127.0.0.1", "port": acserver.PORTS["tcp"], "password": self.password,
                    "car": self.setup["car"], "track": self.setup["track"], "laps": self.setup["laps"], "kind": self.kind}

    def tick(self):
        """Every TICK_S: the track unchanged, back to waiting after a race, acServer alive, and the site's view of the
        lobby (members, reachable; it keeps the lobby only while the host asks)."""
        with self._lock:
            if self.phase == "closed":
                return
            stamp = _stamp(self.track_dir)
            if stamp != self.stamp:
                if self.checksum(self.track_dir) != self.sum:
                    return self.close("The hosted track changed")
                self.stamp = stamp
            if not self.server.running():
                return self.close("acServer stopped")
            if self.phase == "race" and self.server.race_over(self.started):
                self._start("waiting")
            try:
                view = self.site(self.lobby_id)
                self.members, self.starts = view.get("members", []), view.get("starts", self.starts)
                self.reachable = any(item.get("id") == self.lobby_id for item in self.site(""))
            except Refused as e:
                if e.status == 404:
                    return self.close("The site closed the lobby")
                log.info("lobby: the site did not answer (%s)", e)

    def _run(self):
        stop = self._stop
        while not stop.wait(TICK_S):
            try:
                self.tick()
            except Exception:                   # a tick must never end the thread silently while hosting
                log.exception("lobby: tick failed")

    def close(self, message=None):
        """End hosting: acServer stops, the router's ports close, the site forgets the lobby. message: why, shown."""
        with self._lock:
            self._stop.set()
            if self.server is not None:
                self.server.stop()
            if self.mapping is not None:
                self.mapping.close()
            if self.lobby_id is not None:
                try:
                    self.site("mine", None, "DELETE")
                except Refused as e:
                    log.info("lobby: the site did not take the close (%s)", e)
            self._reset(message)
