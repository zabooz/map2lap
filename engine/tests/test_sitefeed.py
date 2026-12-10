import concurrent.futures
import io
import json
from pathlib import Path
import queue
import sys
import time
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import sitefeed


class Stream:
    def __init__(self):
        self.lines = queue.Queue()

    def send(self, name, value):
        self.lines.put(f"event: {name}\ndata: {json.dumps(value)}\n\n".encode())

    def __iter__(self):
        while True:
            try:
                chunk = self.lines.get(timeout=1)
            except queue.Empty:
                yield b": ping\n"
                continue
            if chunk is None:
                return
            yield from chunk.splitlines(keepends=True)

    def close(self):
        pass


def until(predicate):
    deadline = time.monotonic() + 3
    while not predicate():
        if time.monotonic() > deadline:
            raise AssertionError("timed out waiting for feed")
        time.sleep(0.005)


class FeedTest(unittest.TestCase):
    def setUp(self):
        self.opens = queue.Queue()
        self.now = 100
        self.busy = False
        def connect(live, timeout):
            self.assertEqual(timeout, 6)
            stream = Stream()
            self.opens.put((live, stream))
            return stream
        self.feed = sitefeed.SiteFeed(connect, busy=lambda: self.busy, clock=lambda: self.now)
        self.addCleanup(self.feed.stop)

    def stream(self, live=False):
        actual, stream = self.opens.get(timeout=3)
        self.assertEqual(actual, live)
        return stream

    def test_only_a_visible_listener_requests_positions_and_slow_tabs_get_the_latest_frame(self):
        with concurrent.futures.ThreadPoolExecutor(5) as pool:
            list(pool.map(lambda _: self.feed.want(), range(10)))
        first = self.stream()
        a = self.feed.listen()
        b = self.feed.listen()
        first.lines.put(b": ping\n")
        watching = self.stream(True)
        for state in ("idle", "racing"):
            watching.send("live", {"state": state})
        until(lambda: (self.feed.snapshot()["live"] or {}).get("state") == "racing")
        self.assertEqual(a.get_nowait()["state"], "racing")
        self.assertEqual(b.get_nowait()["state"], "racing")
        self.feed.unlisten(a)
        self.feed.unlisten(b)
        watching.lines.put(b": ping\n")
        self.stream(False)
        self.assertTrue(self.opens.empty())

    def test_pings_never_revalidate_old_tickets_and_grid_age_ignores_pings(self):
        self.feed.want()
        stream = self.stream()
        stream.send("grid", {"join": "first"})
        stream.send("lobbies", [])
        stream.send("lobby", None)
        until(lambda: sitefeed.fresh(self.feed.snapshot(), "lobby"))
        self.now += 3
        stream.lines.put(b": ping\n")
        until(lambda: self.feed.snapshot()["silent_s"] == 0)
        self.assertEqual(self.feed.snapshot()["grid_age_s"], 3)
        stream.send("stale", {})
        until(lambda: not self.feed.snapshot()["ready"])
        self.now += 11
        stream.lines.put(b": ping\n")
        self.assertFalse(sitefeed.fresh(self.feed.snapshot(), "grid"))
        self.assertGreaterEqual(self.feed.snapshot()["silent_s"], 10)
        listener = self.feed.listen()
        stream.lines.put(b": ping\n")
        again = self.stream(True)
        again.lines.put(b": ping\n")
        self.assertFalse(sitefeed.fresh(self.feed.snapshot(), "grid"))
        self.assertEqual(self.feed.snapshot()["grid"]["join"], "first")
        again.send("grid", {"join": "new"})
        again.send("lobby", None)
        again.send("lobbies", [])
        until(lambda: sitefeed.fresh(self.feed.snapshot(), "grid"))
        self.assertEqual(self.feed.snapshot()["grid"]["join"], "new")
        self.feed.unlisten(listener)

    def test_simultaneous_host_and_membership_have_private_views(self):
        self.feed.want()
        stream = self.stream()
        for name, value in [("grid", {}), ("lobbies", []), ("lobby", {"id": "hosted"}),
                            ("member_lobby", {"id": "joined"})]:
            stream.send(name, value)
        until(lambda: sitefeed.fresh(self.feed.snapshot(), "member_lobby"))
        self.assertEqual(self.feed.snapshot()["lobby"]["id"], "hosted")
        self.assertEqual(self.feed.snapshot()["member_lobby"]["id"], "joined")
        stream.send("member_lobby", None)
        until(lambda: self.feed.snapshot()["member_lobby"] is None)

    def test_reconnect_clears_an_optional_membership_missing_from_the_new_snapshot(self):
        self.feed.want()
        stream = self.stream()
        stream.send("member_lobby", {"id": "old"})
        until(lambda: self.feed.snapshot()["member_lobby"] is not None)
        listener = self.feed.listen()
        stream.lines.put(b": ping\n")
        again = self.stream(True)
        again.send("grid", {})
        again.send("lobbies", [])
        again.send("lobby", None)
        until(lambda: sitefeed.fresh(self.feed.snapshot(), "lobby"))
        self.assertIsNone(self.feed.snapshot()["member_lobby"])
        self.feed.unlisten(listener)

    def test_presence_keeps_the_feed_active_until_idle(self):
        self.feed.want()
        stream = self.stream()
        self.now += 31
        self.busy = True
        stream.send("grid", {"round": 1})
        until(lambda: self.feed.snapshot()["grid"] is not None)
        self.busy = False
        self.now += 32
        stream.lines.put(b": ping\n")
        until(lambda: self.feed.snapshot()["state"] == "off")
        self.feed.want()
        self.stream()
        self.assertEqual(self.feed.snapshot()["silent_s"], 0)

    def test_failure_backoff_and_duplicate_or_unauthorized_cooldown(self):
        for fault, expected in [(sitefeed.multiplayer.Refused("bad key", 401), 60),
                                (io.BytesIO(b"event: replaced\ndata: {}\n\n"), 60),
                                (TimeoutError(), 1), (sitefeed.multiplayer.Refused("unavailable", 502), 1)]:
            with self.subTest(fault=fault):
                def open_stream(live, timeout):
                    if isinstance(fault, Exception):
                        raise fault
                    return fault
                feed = sitefeed.SiteFeed(open_stream)
                delays = []
                def wait(seconds):
                    delays.append(seconds)
                    feed.stopped.set()
                with patch.object(sitefeed.random, "uniform", return_value=1), patch.object(feed.stopped, "wait", wait):
                    feed.want()
                    until(lambda: feed.snapshot()["state"] == "off")
                self.assertEqual(delays, [expected])

    def test_event_parser(self):
        parsed = list(sitefeed.parse(io.BytesIO(b': ping\r\n\nevent: lobby\ndata: {\ndata: "x":1}\n\n')))
        self.assertEqual(parsed, [(None, None), ("lobby", {"x": 1})])

    def test_live_opt_in_is_an_authenticated_request(self):
        with patch.object(sitefeed.multiplayer.feedback, "installation_key", return_value="example"), \
                patch.object(sitefeed.multiplayer, "_open") as opener:
            for live, suffix in [(False, "/api/stream"), (True, "/api/stream?live=1")]:
                sitefeed.default_open(live, 6)
                req, timeout = opener.call_args.args
                self.assertTrue(req.full_url.endswith(suffix))
                self.assertEqual((req.unredirected_hdrs.get("Authorization"), timeout), ("Bearer example", 6))
