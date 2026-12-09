"""The host's tunnel to the lobby relay (map2lap-server's m2l-relay): players reach the host's acServer through it,
so a host behind DS-Lite or CGNAT opens no port; it only connects out.

The relay gives the lobby a public port P; acServer runs on this PC on the same P (TCP and UDP), because acServer
tells each client its UDP port in the TCP handshake and the client sends there, to the relay. Wire (relay/src/lib.rs):

- TCP: frames `[u8 kind][u32 id LE][u16 len LE][body]`. The host sends HELLO with the site's token; the relay answers
  WELCOME `{"port", "udp_key"}` or REFUSE with why. Then each player connection `id` is OPEN, DATA both ways, CLOSE
  both ways; the host PINGs every KEEP_S and the relay answers PONG (it drops a tunnel silent for 40 s).
- UDP to the relay's tunnel port: host to relay `[16-byte key][u16 peer LE][payload]` (peer 0xffff: register and
  keep the NAT mapping, acknowledged with `[ff ff]`); relay to host `[u16 peer LE][payload]`.

Each player gets its own TCP connection and its own UDP socket to acServer on 127.0.0.1, so acServer tells the
players apart by their local ports.
"""
import json
import logging
import selectors
import socket
import struct
import threading
import time

from app.multiplayer import Refused

log = logging.getLogger(__name__)

HELLO, WELCOME, REFUSE, OPEN, DATA, CLOSE, PING, PONG = range(1, 9)
MAX_BODY = 16 * 1024
KEEPALIVE = 0xFFFF
# A PING and a UDP keepalive this often: the relay drops a tunnel silent for 40 s, and home routers commonly drop
# an idle UDP mapping after 30 s.
KEEP_S = 10
# No frame (a PONG at the latest) from the relay this long: the tunnel is dead.
DEAD_S = 40
CONNECT_S = 10
# A player's UDP socket to acServer goes after this long without datagrams (the relay forgets a peer after 60 s).
PEER_IDLE_S = 120


def frame(kind, cid, body=b""):
    """One tunnel frame. Pure."""
    return struct.pack("<BIH", kind, cid, len(body)) + body


def _exact(sock, size):
    data = b""
    while len(data) < size:
        chunk = sock.recv(size - len(data))
        if not chunk:
            raise EOFError("the relay closed the tunnel")
        data += chunk
    return data


def read_frame(sock):
    """The next frame from sock: (kind, id, body). EOFError at the end of the stream, ValueError for a body over
    MAX_BODY."""
    kind, cid, size = struct.unpack("<BIH", _exact(sock, 7))
    if size > MAX_BODY:
        raise ValueError("frame too large")
    return kind, cid, _exact(sock, size) if size else b""


class Tunnel:
    """One lobby's tunnel: start() connects to the relay at host:port with token and returns the lobby's public port;
    players' connections then go to acServer on local:<that port> until close() or the relay drops it."""

    def __init__(self, host, port, token, local="127.0.0.1"):
        self.host, self.relay_port, self.token, self.local = host, port, token, local
        self.port = self.key = None
        self._sock = self._udp = None
        self._send_lock, self._conns_lock = threading.Lock(), threading.Lock()
        self._conns = {}
        self._closed = threading.Event()
        self._seen = time.monotonic()

    def start(self):
        """Connect, say hello and start passing traffic. Returns the public port; Refused when the relay is not
        reachable (502) or refuses the token or is full (409)."""
        try:
            self._sock = socket.create_connection((self.host, self.relay_port), timeout=CONNECT_S)
            self._sock.sendall(frame(HELLO, 0, self.token.encode()))
            kind, _, body = read_frame(self._sock)
        except (OSError, EOFError, ValueError) as e:
            self.close()
            raise Refused(f"The lobby relay does not answer ({e})", 502) from None
        if kind == REFUSE:
            self.close()
            raise Refused(f"The lobby relay refused the lobby: {body.decode(errors='replace')}", 409)
        try:
            welcome = json.loads(body)
            self.port, self.key = int(welcome["port"]), bytes.fromhex(welcome["udp_key"])
        except (KeyError, TypeError, ValueError):
            self.close()
            raise Refused("The lobby relay answered something else", 502) from None
        self._sock.settimeout(None)
        self._sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        relay_ip = self._sock.getpeername()[0]
        self._udp = socket.socket(socket.AF_INET6 if ":" in relay_ip else socket.AF_INET, socket.SOCK_DGRAM)
        self._udp_to = (relay_ip, self.relay_port)
        self._seen = time.monotonic()
        self._udp.sendto(self.key + struct.pack("<H", KEEPALIVE), self._udp_to)
        for target, name in ((self._frames, "frames"), (self._datagrams, "udp"), (self._keep, "keep")):
            threading.Thread(target=target, name=f"relay-{name}", daemon=True).start()
        return self.port

    def alive(self):
        """Whether the tunnel still passes traffic."""
        return self._sock is not None and not self._closed.is_set()

    def connections(self):
        """How many player TCP connections are open."""
        with self._conns_lock:
            return len(self._conns)

    def close(self):
        """End the tunnel and every player connection through it. Safe to call twice."""
        self._closed.set()
        if self._sock is not None:
            try:                                # a close alone sends no FIN while the reader thread is in recv
                self._sock.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
        for sock in (self._sock, self._udp):
            if sock is not None:
                try:
                    sock.close()
                except OSError:
                    pass
        with self._conns_lock:
            conns, self._conns = list(self._conns.values()), {}
        for conn in conns:
            conn.close()

    def _send(self, kind, cid, body=b""):
        try:
            with self._send_lock:
                self._sock.sendall(frame(kind, cid, body))
        except OSError:
            self.close()

    def _frames(self):
        """The relay's frames: players' connections opened, their bytes, their ends, PONGs."""
        try:
            while not self._closed.is_set():
                kind, cid, body = read_frame(self._sock)
                self._seen = time.monotonic()
                if kind == OPEN:
                    self._open(cid)
                elif kind == DATA:
                    with self._conns_lock:
                        conn = self._conns.get(cid)
                    if conn is not None:
                        try:
                            conn.sendall(body)
                        except OSError:
                            self._drop(cid, tell=True)
                elif kind == CLOSE:
                    self._drop(cid, tell=False)
        except (OSError, EOFError, ValueError) as e:
            if not self._closed.is_set():
                log.info("lobby relay: tunnel ended (%s)", e)
        self.close()

    def _open(self, cid):
        try:
            conn = socket.create_connection((self.local, self.port), timeout=3)
        except OSError:
            self._send(CLOSE, cid)
            return
        conn.settimeout(None)
        conn.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        with self._conns_lock:
            self._conns[cid] = conn
        threading.Thread(target=self._upstream, args=(cid, conn), name="relay-player", daemon=True).start()

    def _upstream(self, cid, conn):
        """acServer's bytes on one player's connection, to the relay."""
        try:
            while data := conn.recv(MAX_BODY):
                self._send(DATA, cid, data)
        except OSError:
            pass
        self._drop(cid, tell=True)

    def _drop(self, cid, tell):
        with self._conns_lock:
            conn = self._conns.pop(cid, None)
        if conn is None:
            return
        try:
            conn.close()
        except OSError:
            pass
        if tell and not self._closed.is_set():
            self._send(CLOSE, cid)

    def _datagrams(self):
        """Players' datagrams from the relay to acServer, each player through its own socket, and acServer's back."""
        peers, used = {}, {}
        with selectors.DefaultSelector() as sel:
            sel.register(self._udp, selectors.EVENT_READ, None)
            while not self._closed.is_set():
                try:
                    ready = sel.select(1)
                except OSError:
                    break
                for key, _ in ready:
                    try:
                        data = key.fileobj.recv(2048)
                    except ConnectionResetError:    # Windows: an ICMP "unreachable" for an earlier datagram
                        continue
                    except OSError:
                        if key.data is None:
                            return
                        continue
                    if key.data is None:
                        if len(data) < 3:
                            continue                # the relay's keepalive acknowledgement
                        peer = struct.unpack_from("<H", data)[0]
                        sock = peers.get(peer)
                        if sock is None:
                            sock = peers[peer] = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
                            sock.connect((self.local, self.port))
                            sel.register(sock, selectors.EVENT_READ, peer)
                        used[peer] = time.monotonic()
                        try:
                            sock.send(data[2:])
                        except OSError:
                            pass
                    else:
                        used[key.data] = time.monotonic()
                        try:
                            self._udp.sendto(self.key + struct.pack("<H", key.data) + data, self._udp_to)
                        except OSError:
                            pass
                for peer in [p for p, t in used.items() if time.monotonic() - t > PEER_IDLE_S]:
                    sel.unregister(peers[peer])
                    peers.pop(peer).close()
                    used.pop(peer)
            for sock in peers.values():
                sock.close()

    def _keep(self):
        """A PING and a UDP keepalive every KEEP_S; the tunnel ends when the relay has been silent DEAD_S."""
        while not self._closed.wait(KEEP_S):
            if time.monotonic() - self._seen > DEAD_S:
                log.info("lobby relay: silent for %d s, tunnel ended", DEAD_S)
                self.close()
                return
            self._send(PING, 0)
            try:
                self._udp.sendto(self.key + struct.pack("<H", KEEPALIVE), self._udp_to)
            except OSError:
                pass
