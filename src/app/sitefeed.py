"""The installation's shared multiplayer stream. Only a visible local race map needs car positions."""
import copy
import http.client
import json
import logging
import queue
import random
import threading
import time

from app import multiplayer

# Site pings after two quiet seconds. Three missed pings allow a reconnect before the UI shows an outage.
SILENT_S = 6
# Keep the stream across a brief tab switch. Hosting and membership keep it open beyond this grace period.
WANT_S = 30
TOPICS = frozenset(("grid", "lobbies", "lobby"))


def default_open(live, timeout):
    """Open the site feed, requesting car positions when live is true."""
    req = multiplayer.api_request("stream?live=1" if live else "stream")
    req.add_header("Accept", "text/event-stream")
    return multiplayer._open(req, timeout)


def parse(lines):
    """Yield named JSON events and (None, None) heartbeats from SSE byte lines. Pure."""
    event, data = "message", []
    for raw in lines:
        line = raw.decode("utf-8").rstrip("\r\n")
        if not line:
            if data:
                yield event, json.loads("\n".join(data))
            event, data = "message", []
        elif line.startswith(":"):
            yield None, None
        elif line.startswith("event:"):
            event = line[6:].removeprefix(" ")
        elif line.startswith("data:"):
            data.append(line[5:].removeprefix(" "))


def fresh(view, topic):
    """Whether the snapshot contains this connection's current topic. Pure."""
    return (view["state"] == "open" and topic in view["ready"]
            and view["silent_s"] is not None and view["silent_s"] < SILENT_S)


class SiteFeed:
    def __init__(self, open_stream=default_open, busy=lambda: False, *, clock=time.monotonic):
        self.open_stream, self.busy, self.clock = open_stream, busy, clock
        self.lock = threading.RLock()
        self.stopped = threading.Event()
        self.thread = None
        self.listeners = set()
        self.views = dict.fromkeys((*TOPICS, "live", "member_lobby"))
        self.ready = set()
        self.state = "off"
        self.last_want = self.heard_at = self.grid_at = None
        self.error = None

    def want(self):
        """Keep the upstream stream while local requests, a race or a lobby need it."""
        with self.lock:
            self.last_want = self.clock()
            if self.thread is None and not self.stopped.is_set():
                self.state = "connecting"
                self.heard_at = self.last_want
                self.thread = threading.Thread(target=self._run, name="Multiplayer stream", daemon=True)
                self.thread.start()

    def listen(self):
        """Subscribe a visible local map to the newest frame, starting live demand on the first viewer."""
        with self.lock:
            listener = queue.Queue(maxsize=1)
            if self.listeners and self.views["live"] is not None:
                listener.put_nowait(self.views["live"])
            self.listeners.add(listener)
            self.want()
            return listener

    def unlisten(self, listener):
        """Drop a local map listener. The stream renegotiates interest at its next event or ping."""
        with self.lock:
            self.listeners.discard(listener)
            if not self.listeners:
                self.views["live"] = None

    def snapshot(self):
        """Read views and their validity together. Retain the last displayable values across reconnects."""
        with self.lock:
            now = self.clock()
            view = dict(self.views, ready=frozenset(self.ready), state=self.state, error=self.error,
                        silent_s=None if self.heard_at is None else now - self.heard_at,
                        grid_age_s=None if self.grid_at is None else now - self.grid_at)
        # Published events are replaced as a whole; copy outside the lock for local readers.
        return copy.deepcopy(view)

    def stop(self):
        """End the worker, including a reconnect delay. A blocked socket read has a six-second timeout."""
        self.stopped.set()
        with self.lock:
            thread = self.thread
        if thread:
            thread.join(timeout=SILENT_S + 1)

    def _accept(self, name, data):
        """Publish one complete event. A ping validates only views received on this connection."""
        with self.lock:
            now = self.clock()
            if name == "stale":
                self.ready.clear()
                self.state = "connecting"
            elif name in TOPICS or name == "member_lobby":
                if not self.ready:
                    # A second lobby is only sent when this host also belongs to another lobby.
                    self.views["member_lobby"] = None
                self.views[name] = data
                self.ready.add(name)
                if name == "grid":
                    self.grid_at = now
                if TOPICS <= self.ready:
                    self.state = "open"
            elif name == "live" and self.listeners:
                frame = multiplayer.live_view(data)
                self.views["live"] = frame
                for listener in self.listeners:
                    try:
                        listener.get_nowait()
                    except queue.Empty:
                        pass
                    listener.put_nowait(frame)
            if self.state == "open":
                self.heard_at = now

    def _idle(self):
        """Check external presence only after the local tab grace period."""
        with self.lock:
            if self.listeners or self.clock() - self.last_want < WANT_S:
                return False
        return not self.busy()

    def _read_connection(self, live):
        """Read a subscription until demand changes or the socket closes. Return an explicit reconnect delay if needed."""
        response = self.open_stream(live, SILENT_S)
        try:
            for name, data in parse(response):
                if name == "replaced":
                    return 60
                if self.stopped.is_set() or self._idle() or bool(self.listeners) != live:
                    return 0
                self._accept(name, data)
        finally:
            response.close()

    def _retire_if_idle(self):
        """Release the worker slot atomically with the last demand, which can arrive during the presence check."""
        if not self._idle():
            return False
        with self.lock:
            if self.listeners or self.clock() - self.last_want < WANT_S:
                return False
            self.state = "off"
            self.ready.clear()
            self.thread = None
            return True

    def _run(self):
        delay = 0
        try:
            while not self.stopped.is_set() and not self._retire_if_idle():
                with self.lock:
                    live = bool(self.listeners)
                    self.error = None
                started = self.clock()
                pause = None
                try:
                    pause = self._read_connection(live)
                except multiplayer.Refused as exc:
                    if exc.status == 401:
                        with self.lock:
                            self.error = str(exc)
                        pause = 60
                except (OSError, ValueError, http.client.HTTPException):
                    pass
                finally:
                    with self.lock:
                        self.state = "connecting"
                        self.ready.clear()
                        self.views["live"] = None
                if self.clock() - started >= 30:
                    delay = 0
                if pause is None:
                    # Spread out reconnects when a deployment drops every installation together.
                    if delay:
                        delay = min(15, delay * 2)
                        pause = random.uniform(delay / 2, min(15, delay * 1.5))
                    else:
                        delay = pause = random.uniform(0.5, 3)
                self.stopped.wait(pause)
        except Exception:
            logging.getLogger(__name__).exception("Multiplayer stream stopped")
        finally:
            with self.lock:
                if self.thread is threading.current_thread():
                    self.state = "off"
                    self.ready.clear()
                    self.thread = None
