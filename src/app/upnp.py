"""Open a lobby's ports on the home router by UPnP (IGD), so players outside reach the host's acServer.

Standard library only: there is no miniupnpc wheel for this Python on Windows. Steps: an SSDP M-SEARCH to the
multicast group finds the router's description URL; the description names the WAN connection service's control URL;
SOAP AddPortMapping maps each port to this PC (lease 0: until deleted or the router restarts); Mapping.close() deletes
them again. Any failure gives None and the page shows how to forward the ports by hand.
"""
import logging
import socket
import urllib.parse
import urllib.request
from xml.etree import ElementTree
from xml.sax.saxutils import escape

log = logging.getLogger(__name__)

SSDP = ("239.255.255.250", 1900)
GATEWAY = "urn:schemas-upnp-org:device:InternetGatewayDevice:1"
# The WAN services that map ports, in the order a router's is taken (an IGD:2 router lists WANIPConnection:2).
SERVICES = ("urn:schemas-upnp-org:service:WANIPConnection:2", "urn:schemas-upnp-org:service:WANIPConnection:1",
            "urn:schemas-upnp-org:service:WANPPPConnection:1")


def ssdp_location(reply):
    """The LOCATION header of an SSDP answer (bytes), or None. Pure."""
    try:
        lines = reply.decode("ascii").split("\r\n")
    except UnicodeDecodeError:
        return None
    for line in lines[1:]:
        name, _, value = line.partition(":")
        if name.strip().lower() == "location" and value.strip():
            return value.strip()
    return None


def control_url(xml, base):
    """(control URL, service type) of the first port-mapping service (SERVICES' order) in a device description
    (bytes) read from the URL base, or None. Pure."""
    try:
        root = ElementTree.fromstring(xml)
    except ElementTree.ParseError:
        return None
    local = lambda e: e.tag.rpartition("}")[2]          # noqa: E731  (tags carry the UPnP namespace)
    found = {}
    for e in root.iter():
        if local(e) == "service":
            fields = {local(c): (c.text or "").strip() for c in e}
            if fields.get("serviceType") in SERVICES and fields.get("controlURL"):
                found.setdefault(fields["serviceType"], fields["controlURL"])
    url_base = next((e.text.strip() for e in root.iter() if local(e) == "URLBase" and e.text), base)
    for service in SERVICES:
        if service in found:
            return urllib.parse.urljoin(url_base, found[service]), service
    return None


def soap(action, service, args):
    """The SOAP request body for action of service with the arguments args {name: value}. Pure."""
    fields = "".join(f"<{k}>{escape(str(v))}</{k}>" for k, v in args.items())
    return (f'<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" '
            f's:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body>'
            f'<u:{action} xmlns:u="{service}">{fields}</u:{action}></s:Body></s:Envelope>').encode()


def discover(timeout):
    """The router's description URL from an SSDP search, or None when nothing answers within timeout seconds."""
    search = (f'M-SEARCH * HTTP/1.1\r\nHOST: {SSDP[0]}:{SSDP[1]}\r\nMAN: "ssdp:discover"\r\nMX: 2\r\n'
              f"ST: {GATEWAY}\r\n\r\n").encode()
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM, socket.IPPROTO_UDP) as s:
        s.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_TTL, 2)
        s.settimeout(timeout)
        try:
            s.sendto(search, SSDP)
            while True:
                location = ssdp_location(s.recv(4096))
                if location:
                    return location
        except OSError:
            return None


def _local_address(host):
    """This PC's address on the way to host (a UDP connect sends nothing)."""
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.connect((host, 1900))
        return s.getsockname()[0]


def _call(url, service, action, args, timeout):
    request = urllib.request.Request(url, data=soap(action, service, args), method="POST", headers={
        "Content-Type": 'text/xml; charset="utf-8"', "SOAPAction": f'"{service}#{action}"'})
    with urllib.request.urlopen(request, timeout=timeout) as r:
        r.read()


class Mapping:
    """Ports mapped on the router; close() removes them."""

    def __init__(self, url, service, ports, timeout):
        self.url, self.service, self.ports, self.timeout = url, service, list(ports), timeout

    def close(self):
        """Delete every mapping; a router that is gone or refuses changes nothing here."""
        for port, protocol in self.ports:
            try:
                _call(self.url, self.service, "DeletePortMapping",
                      {"NewRemoteHost": "", "NewExternalPort": port, "NewProtocol": protocol}, self.timeout)
            except OSError as e:
                log.info("UPnP: could not delete the mapping of %s %s (%s)", protocol, port, e)
        self.ports = []


def open_ports(ports, description, timeout=3, location=None):
    """Map each (port, "TCP"|"UDP") of ports to the same port on this PC, named description; a Mapping, or None when
    there is no UPnP router or it refuses one (the ones already mapped are removed again). location: the router's
    description URL when known, else found by SSDP."""
    location = location or discover(timeout)
    if not location:
        return None
    try:
        with urllib.request.urlopen(location, timeout=timeout) as r:
            found = control_url(r.read(1 << 20), location)
        if not found:
            return None
        url, service = found
        client = _local_address(urllib.parse.urlsplit(url).hostname)
    except (OSError, ValueError) as e:
        log.info("UPnP: no usable router (%s)", e)
        return None
    mapping = Mapping(url, service, [], timeout)
    for port, protocol in ports:
        try:
            _call(url, service, "AddPortMapping", {
                "NewRemoteHost": "", "NewExternalPort": port, "NewProtocol": protocol, "NewInternalPort": port,
                "NewInternalClient": client, "NewEnabled": 1, "NewPortMappingDescription": description,
                "NewLeaseDuration": 0}, timeout)
        except OSError as e:
            log.info("UPnP: the router refused %s %s (%s)", protocol, port, e)
            mapping.close()
            return None
        mapping.ports.append((port, protocol))
    return mapping
