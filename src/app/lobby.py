"""Self-hosted lobbies, the app's side: the site's lobby API and the host's lobby (acServer, relay tunnel, the site).

The site (map2lap-site docs/api.md, "Self-hosted lobbies") lists lobbies, keeps their members, signs the host's relay
token and passes the host's start on. Players reach the host's acServer through the lobby relay on the VPS
(relaytunnel): the host only connects out, so DS-Lite and CGNAT hosts work. The installation key and acServer's
passwords stay in this process: the page sees neither.
"""
import json
import logging
from pathlib import Path
import random
import secrets
import threading
import time

from app import acserver, kunostracks, lobbydigest, lobbyfresh, multiplayer, mytracks, relaytunnel, sitefeed, weather
from app.multiplayer import Refused
from app.paths import ROOT

log = logging.getLogger(__name__)

TICK_S = 10             # Check the local acServer, relay tunnel and hosted track while the site stream keeps presence.
# The site's limits on a lobby's conditions (map2lap-site src/race-conditions.ts)
SITE_LIMITS = {"airTemperature": (-30, 50), "roadTemperature": (-30, 80), "windSpeed": (0, 40)}


def request(path, fields=None, method=None):
    """The site's `/api/lobbies/<path>` ("" for /api/lobbies) with the installation key; its JSON answer.
    fields: the JSON body (POST by default); method overrides. Refused with the site's message and status."""
    endpoint = "lobbies" + (f"/{path}" if path else "")
    return multiplayer.site_json(multiplayer.api_request(endpoint, fields, method))


def report(lobby_id, fields):
    """Report idempotent build state for lobby_id, retrying a failed connection once."""
    return multiplayer.site_json(multiplayer.api_request(f"lobbies/{lobby_id}/state", fields), timeout=5, retry=True)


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


def sessions(kind, ui):
    """Lobby sessions available for the track kind and its generated ui_track.json. Pure."""
    if kind == "area" or (kind == "route" and ui.get("run") == "free"):
        return ("practice",)
    return ("race", "practice")


def build_choice(folder, entry, now, current):
    """The lobby picker's track and eligibility for a Map2Lap listing entry in folder."""
    try:
        ui = json.loads((Path(folder) / "ui/ui_track.json").read_text(encoding="utf-8-sig"))
    except (OSError, ValueError):
        ui = {}
    return {"source": "official" if entry.get("official") else "m2l",
            "name": entry["name"], "title": entry.get("title"), "kind": entry["kind"], "built": entry.get("built"),
            "length_m": entry.get("length_m"), "region": _region(ui), "sessions": sessions(entry["kind"], ui),
            "places": lobbyfresh.lobby_places(ui), "reason": lobbyfresh.hostable(entry, ui, now, current)}


def _stamp(track_dir):
    """Size and mtime of the files the checksum reads: a change means the track was rebuilt or edited."""
    files = sorted(Path(track_dir).glob("*.kn5")) + [Path(track_dir) / "data" / "surfaces.ini"]
    return tuple((p.name, p.stat().st_size, p.stat().st_mtime_ns) for p in files if p.exists())


class Hosting:
    """The lobby this installation hosts: at most one. Collaborators are the real ones unless given (tests)."""

    def __init__(self, *, feed, site=request, server=acserver.Server, tunnel=relaytunnel.Tunnel,
                 current_data=lobbyfresh.current_data, checksum=lobbydigest.driving_checksum, listing=mytracks.listing,
                 now=time.time, work=None, ticker=True, busy_ports=acserver.busy_ports):
        self.site, self.server_class, self.tunnel_class, self.busy_ports = site, server, tunnel, busy_ports
        self.current_data, self.checksum, self.listing, self.now = current_data, checksum, listing, now
        self.work = Path(work) if work else Path(ROOT) / "out" / "lobby"
        self.ticker, self.feed = ticker, feed
        self._lock = threading.RLock()
        self._stop = threading.Event()
        self._reset(None)

    def _reset(self, error):
        self.phase, self.error, self.lobby_id, self.reachable, self.members, self.starts = "closed", error, None, False, [], 0
        self.server = self.tunnel = self.ports = self.track_dir = self.setup = self.sum = self.stamp = None
        self.kind, self.started, self.password = None, 0.0, None
        self.ended_password = self.host_race_ini = None
        self.seen_in_feed = False

    def _read_lobby(self, snapshot):
        """Apply this host's fresh listing and members. Return whether the site removed its confirmed lobby."""
        if sitefeed.fresh(snapshot, "lobbies"):
            self.reachable = any(item["id"] == self.lobby_id for item in snapshot["lobbies"])
        if sitefeed.fresh(snapshot, "lobby"):
            own = snapshot["lobby"]
            if not own or own["id"] != self.lobby_id:
                return self.seen_in_feed
            self.seen_in_feed = True
            self.members = own["members"]
            self.starts = max(self.starts, own["starts"])
        return False

    def state(self):
        """What the page shows: phase (closed, waiting, race, free), lobby id, reachable (the site lists it),
        members, starts, track, error. No address, token or password."""
        with self._lock:
            if self.phase != "closed":
                self._read_lobby(self.feed.snapshot())
            return {"phase": self.phase, "lobby": self.lobby_id, "reachable": self.reachable,
                    "members": self.members, "starts": self.starts, "kind": self.kind, "error": self.error,
                    "session": self.setup["session"] if self.setup else None,
                    "layout": self.setup["layout"] if self.setup else None,
                    "track": self.track_dir.name if self.track_dir else None}

    def _course(self, ac, track_dir, source, layout):
        """Read the selected local course and the fields a guest needs to identify it."""
        if source == "kunos":
            entry = kunostracks.entry(ac, track_dir.name, layout)
            if not entry:
                raise Refused("The selected Kunos track or layout is not installed.", 409)
            return entry, {"source": source, "layout": layout}
        entry = next((t for t in self.listing(ac) if t["name"] == track_dir.name), None)
        if not entry:
            raise Refused("Not built", 409)
        if entry.get("official") or source == "official":
            mark = entry.get("official")
            release = mark.get("version") if isinstance(mark, dict) else None
            if (source != "official" or type(release) is not int or release < 1
                    or not multiplayer.installed(Path(ac), track_dir.name, release)):
                raise Refused("Choose an installed Map2Lap release.", 409)
            return build_choice(track_dir, entry, self.now(), {}), {"source": "official", "track_version": release}
        current = self.current_data(True)
        return build_choice(track_dir, entry, self.now(), current), {**current, "code": entry.get("code")}

    def open(self, ac, track_dir, options):
        """Host the build or stock layout in track_dir using options and the ac installation's dedicated server."""
        track_dir = Path(track_dir)
        with self._lock:
            source, layout = options.get("source", "m2l"), options.get("layout", "")
            stock = source == "kunos"
            entry, identity = self._course(ac, track_dir, source, layout)
            if entry["reason"]:
                raise Refused(entry["reason"], 409)
            sky = options["weather"]
            if stock:
                sky = {**sky, "fog": sky["kind"] == "dry" and sky["fog"]}
                if sky["fog"] and sky["intensity"] == "medium":
                    sky["intensity"] = "light"
            conditions = site_conditions(sky)
            kind, allowed = entry["kind"], entry["sessions"]
            session = options.get("session", allowed[0])
            if session not in allowed:
                raise Refused("Choose a session available for this track.", 400)
            self.close()
            slots = min(int(options["slots"]), entry["places"])
            setup = {"track": track_dir.name, "layout": layout, "source": source,
                     "track_version": identity.get("track_version"), "car": options["car"], "slots": slots,
                     "session": session, "laps": options.get("laps") if kind == "circuit" and session == "race" else None,
                     "sun_angle": options["sun_angle"],
                     "ambient": conditions["airTemperature"], "road": conditions["roadTemperature"],
                     "graphics": weather.kunos_graphics(conditions) if stock else weather.online_name(conditions)}
            body = {**identity, "track": track_dir.name, "car": options["car"],
                    "title": entry.get("title") or track_dir.name, "kind": kind, "length_m": entry.get("length_m"),
                    "region": entry["region"], "session": session, "laps": setup["laps"], "conditions": conditions, "slots": slots,
                    "name": options["name"]}
            if options.get("lobby_password"):
                body["lobby_password"] = options["lobby_password"]
            if stock:
                kunostracks.install_server_data(ac, track_dir, layout)
            else:
                if source != "official":
                    body["checksum"] = self.sum = self.checksum(track_dir)
                    self.stamp = _stamp(track_dir)
                acserver.install_track_data(ac, track_dir)
            self.server = self.server_class(ac, self.work)
            self.track_dir, self.setup, self.kind = track_dir, setup, kind
            answer = self.site("", body)
            self.lobby_id = answer["id"]
            try:
                relay = answer["relay"]
                self.tunnel = self.tunnel_class(relay["host"], relay["port"], relay["token"])
                port = self.tunnel.start()
                # acServer listens on the relay's lobby port: it tells clients its UDP port in the handshake
                self.ports = {"tcp": port, "udp": port, "http": acserver.PORTS["http"]}
                if busy := self.busy_ports(self.ports):
                    raise Refused(f"Another program uses {', '.join(busy)}, which acServer needs: close it to host a lobby", 409)
                self._start("waiting")
            except Refused as e:
                message = " ".join(filter(None, (answer.get("warning"), str(e))))
                self.close(message)
                raise Refused(message, e.status) from e
            self.reachable, self.phase, self.error = bool(answer.get("reachable")), "waiting", None
            if self.ticker:
                self._stop = threading.Event()
                threading.Thread(target=self._run, name="lobby-host", daemon=True).start()
            return {**self.state(), **({"warning": answer["warning"]} if answer.get("warning") else {})}

    def _start(self, phase):
        """(Re)start acServer in phase with a new password nobody has yet. When it does not come up (acServer.ready),
        hosting ends (a listed lobby leaves the site) and Refused says so: nobody is sent to a dead server."""
        self.host_race_ini = None
        self.password = secrets.token_urlsafe(12)
        self.server.start(phase, self.setup, self.password, self.ports, admin_password=secrets.token_urlsafe(12))
        if not self.server.ready(self.ports):
            message = f"acServer did not start: see {Path(self.work) / 'acserver.log'}"
            self.close(message)
            raise Refused(message, 500)
        self.started, self.phase = self.now(), phase

    def play(self):
        """The host's Play: acServer restarts for the selected session with a new password, which
        the site passes to ready members. A running practice keeps its server when Start is pressed again."""
        with self._lock:
            if self.phase == "closed":
                raise Refused("Host a lobby first.", 409)
            if self.phase != "free":
                self._start("free" if self.setup["session"] == "practice" else self.setup["session"])
            self.site(f"{self.lobby_id}/start", {"server_password": self.password})
            self.starts += 1
            return self.state()

    def ticket(self):
        """The host's own way into its acServer: this PC, not through the relay."""
        with self._lock:
            if self.phase == "closed":
                return None
            return {"host": "127.0.0.1", "port": self.ports["tcp"], "password": self.password,
                    "source": self.setup["source"], "layout": self.setup["layout"], "track_version": self.setup["track_version"],
                    "car": self.setup["car"], "track": self.setup["track"], "laps": self.setup["laps"],
                    "kind": self.kind, "session": self.setup["session"]}

    def driver_launched(self, lobby_id, password, path):
        """Track the host's AC launch at race.ini path until its cleanup helper restores the offline session."""
        with self._lock:
            if self.phase in ("free", "race") and self.lobby_id == lobby_id and self.password == password:
                self.host_race_ini = path

    def tick(self):
        """Check the track, servers and membership every TICK_S. Return to waiting when the host drive or race ends."""
        with self._lock:
            if self.phase == "closed":
                return
            if self.setup["source"] == "kunos":
                if not kunostracks.entry(self.track_dir.parents[2], self.track_dir.name, self.setup["layout"]):
                    return self.close("The hosted Kunos layout is no longer installed")
            if self.setup["source"] == "official" and not multiplayer.installed(
                    self.track_dir.parents[2], self.track_dir.name, self.setup["track_version"]):
                return self.close("The hosted Map2Lap release changed")
            stamp = _stamp(self.track_dir) if self.stamp is not None else None
            if stamp != self.stamp:
                if self.checksum(self.track_dir) != self.sum:
                    return self.close("The hosted track changed")
                self.stamp = stamp
            if not self.server.running():
                return self.close("acServer stopped")
            if not self.tunnel.alive():
                return self.close("The connection to the lobby relay ended")
            host_left = self.host_race_ini is not None and not multiplayer.pending(self.host_race_ini, password=self.password)
            if host_left or (self.phase == "race" and self.server.race_over(self.started)):
                self.ended_password = self.password
                self._start("waiting")
            if self.ended_password:
                try:
                    self.site(f"{self.lobby_id}/end", {"server_password": self.ended_password})
                    self.ended_password = None
                except Refused as e:
                    log.info("Could not report the session end (%s)", e)
            if self._read_lobby(self.feed.snapshot()):
                # The site may already host a replacement under this key. Only stop the old local resources.
                self.close("The site closed the lobby", notify_site=False)

    def _run(self):
        stop = self._stop
        while not stop.wait(TICK_S):
            try:
                self.tick()
            except Exception:                   # a tick must never end the thread silently while hosting
                log.exception("lobby: tick failed")

    def close(self, message=None, *, notify_site=True):
        """End hosting: acServer stops, the relay tunnel closes, the site forgets the lobby. message: why, shown."""
        with self._lock:
            self._stop.set()
            if self.server is not None:
                self.server.stop()
            if self.tunnel is not None:
                self.tunnel.close()
            if self.lobby_id is not None and notify_site:
                try:
                    self.site("mine", None, "DELETE")
                except Refused as e:
                    log.info("lobby: the site did not take the close (%s)", e)
            self._reset(message)
