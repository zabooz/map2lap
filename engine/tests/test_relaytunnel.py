"""The host's tunnel to the lobby relay: against a stand-in relay (m2l-relay's wire, relay/src/lib.rs in
map2lap-server) and a stand-in acServer that echoes, all on 127.0.0.1."""
import json
from pathlib import Path
import socket
import struct
import sys
import threading
import time
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import relaytunnel  # noqa: E402
from app.multiplayer import Refused  # noqa: E402

KEY = bytes(range(16))


def frame(kind, cid, body=b""):
    return struct.pack("<BIH", kind, cid, len(body)) + body


def read_frame(sock):
    head = b""
    while len(head) < 7:
        chunk = sock.recv(7 - len(head))
        if not chunk:
            raise EOFError
        head += chunk
    kind, cid, size = struct.unpack("<BIH", head)
    body = b""
    while len(body) < size:
        body += sock.recv(size - len(body))
    return kind, cid, body


class Echo:
    """acServer: echoes TCP and UDP on one free port of 127.0.0.1."""

    def __init__(self):
        self.tcp = socket.create_server(("127.0.0.1", 0))
        self.port = self.tcp.getsockname()[1]
        self.udp = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.udp.bind(("127.0.0.1", self.port))
        self.udp_from = []
        threading.Thread(target=self._tcp, daemon=True).start()
        threading.Thread(target=self._udp, daemon=True).start()

    def _tcp(self):
        while True:
            try:
                conn, _ = self.tcp.accept()
            except OSError:
                return
            threading.Thread(target=self._echo, args=(conn,), daemon=True).start()

    @staticmethod
    def _echo(conn):
        with conn:
            while data := conn.recv(4096):
                conn.sendall(data)

    def _udp(self):
        while True:
            try:
                data, addr = self.udp.recvfrom(2048)
            except OSError:
                return
            self.udp_from.append(addr)
            self.udp.sendto(data, addr)

    def close(self):
        self.tcp.close()
        self.udp.close()


class Relay:
    """m2l-relay for one tunnel: answers the hello with `answer` and gives the lobby port `port`."""

    def __init__(self, port, refuse=None):
        self.tcp = socket.create_server(("127.0.0.1", 0))
        self.addr = self.tcp.getsockname()
        self.udp = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.udp.bind(self.addr)
        self.udp.settimeout(3)
        self.port, self.refuse, self.hello, self.conn = port, refuse, None, None
        self.accepted = threading.Event()
        threading.Thread(target=self._accept, daemon=True).start()

    def _accept(self):
        self.conn, _ = self.tcp.accept()
        self.conn.settimeout(3)
        _, _, body = read_frame(self.conn)
        self.hello = body.decode()
        if self.refuse:
            self.conn.sendall(frame(3, 0, self.refuse.encode()))
            self.conn.close()
        else:
            self.conn.sendall(frame(2, 0, json.dumps({"port": self.port, "udp_key": KEY.hex()}).encode()))
        self.accepted.set()

    def frames_until(self, kind):
        """The frames up to the first of kind (pings and pongs skipped)."""
        while True:
            got = read_frame(self.conn)
            if got[0] == kind:
                return got

    def close(self):
        if self.conn:
            self.conn.close()
        self.tcp.close()
        self.udp.close()


class Tunnel(unittest.TestCase):
    def setUp(self):
        self.acs = Echo()
        self.addCleanup(self.acs.close)

    def start(self, refuse=None):
        relay = Relay(self.acs.port, refuse)
        self.addCleanup(relay.close)
        tunnel = relaytunnel.Tunnel(relay.addr[0], relay.addr[1], "lobby.1.sig")
        self.addCleanup(tunnel.close)
        return relay, tunnel

    def test_the_relay_gives_the_lobby_port(self):
        relay, tunnel = self.start()
        self.assertEqual(tunnel.start(), self.acs.port)
        self.assertEqual(relay.hello, "lobby.1.sig")
        self.assertTrue(tunnel.alive())

    def test_a_refusal_is_refused_with_the_relays_reason(self):
        _, tunnel = self.start(refuse="relay full")
        with self.assertRaises(Refused) as caught:
            tunnel.start()
        self.assertIn("relay full", str(caught.exception))

    def test_no_relay_is_refused(self):
        free = socket.create_server(("127.0.0.1", 0))
        port = free.getsockname()[1]
        free.close()
        with self.assertRaises(Refused):
            relaytunnel.Tunnel("127.0.0.1", port, "t").start()

    def test_a_players_tcp_reaches_acserver_and_its_answer_comes_back(self):
        relay, tunnel = self.start()
        tunnel.start()
        relay.accepted.wait(3)
        relay.conn.sendall(frame(4, 7) + frame(5, 7, b"join"))
        kind, cid, body = relay.frames_until(5)
        self.assertEqual((kind, cid, body), (5, 7, b"join"))
        relay.conn.sendall(frame(6, 7))
        time.sleep(0.2)
        self.assertEqual(tunnel.connections(), 0)

    def test_a_players_udp_reaches_acserver_and_its_answer_comes_back(self):
        relay, tunnel = self.start()
        tunnel.start()
        register, host = relay.udp.recvfrom(64)
        self.assertEqual(register, KEY + b"\xff\xff")
        relay.udp.sendto(struct.pack("<H", 3) + b"car", host)
        answer, _ = relay.udp.recvfrom(2048)
        while answer == KEY + b"\xff\xff":          # (a keepalive may come first)
            answer, _ = relay.udp.recvfrom(2048)
        self.assertEqual(answer, KEY + struct.pack("<H", 3) + b"car")
        relay.udp.sendto(struct.pack("<H", 4) + b"other", host)
        relay.udp.recvfrom(2048)
        self.assertEqual(len(set(self.acs.udp_from)), 2, "each player has its own socket to acServer")

    def test_close_ends_the_tunnel_at_the_relay_at_once(self):
        relay, tunnel = self.start()
        tunnel.start()
        relay.accepted.wait(3)
        time.sleep(0.1)                         # the tunnel's reader is blocked in recv
        tunnel.close()
        with self.assertRaises(EOFError):
            relay.frames_until(0)

    def test_the_tunnel_is_dead_once_the_relay_closes_it(self):
        relay, tunnel = self.start()
        tunnel.start()
        relay.accepted.wait(3)
        relay.conn.close()
        deadline = time.monotonic() + 3
        while tunnel.alive() and time.monotonic() < deadline:
            time.sleep(0.05)
        self.assertFalse(tunnel.alive())


if __name__ == "__main__":
    unittest.main()
