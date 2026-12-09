"""Opening a lobby's ports on the router by UPnP, against recorded answers and a stand-in gateway."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import sys
import threading
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import upnp  # noqa: E402

REPLY = (b"HTTP/1.1 200 OK\r\nCACHE-CONTROL: max-age=120\r\nST: urn:schemas-upnp-org:device:InternetGatewayDevice:1\r\n"
         b"USN: uuid:1::urn:schemas-upnp-org:device:InternetGatewayDevice:1\r\nEXT:\r\nSERVER: Linux UPnP/1.0\r\n"
         b"Location: http://192.168.1.1:5000/rootDesc.xml\r\n\r\n")

DESCRIPTION = b"""<?xml version="1.0"?>
<root xmlns="urn:schemas-upnp-org:device-1-0">
 <device><deviceType>urn:schemas-upnp-org:device:InternetGatewayDevice:1</deviceType>
  <deviceList><device><deviceType>urn:schemas-upnp-org:device:WANDevice:1</deviceType>
   <deviceList><device><deviceType>urn:schemas-upnp-org:device:WANConnectionDevice:1</deviceType>
    <serviceList>
     <service><serviceType>urn:schemas-upnp-org:service:WANCommonInterfaceConfig:1</serviceType>
      <controlURL>/ctl/CmnIfCfg</controlURL></service>
     <service><serviceType>urn:schemas-upnp-org:service:WANIPConnection:1</serviceType>
      <controlURL>/ctl/IPConn</controlURL></service>
    </serviceList></device></deviceList></device></deviceList></device>
</root>"""


class Pure(unittest.TestCase):
    def test_ssdp_location(self):
        self.assertEqual(upnp.ssdp_location(REPLY), "http://192.168.1.1:5000/rootDesc.xml")
        self.assertIsNone(upnp.ssdp_location(b"HTTP/1.1 200 OK\r\nST: x\r\n\r\n"))
        self.assertIsNone(upnp.ssdp_location(b"\xff\xfe garbage"))

    def test_control_url(self):
        self.assertEqual(upnp.control_url(DESCRIPTION, "http://192.168.1.1:5000/rootDesc.xml"),
                         ("http://192.168.1.1:5000/ctl/IPConn", "urn:schemas-upnp-org:service:WANIPConnection:1"))
        ppp = DESCRIPTION.replace(b"WANIPConnection:1", b"WANPPPConnection:1")
        self.assertEqual(upnp.control_url(ppp, "http://10.0.0.1/d.xml")[1], "urn:schemas-upnp-org:service:WANPPPConnection:1")
        self.assertIsNone(upnp.control_url(DESCRIPTION.replace(b"WANIPConnection", b"Other"), "http://10.0.0.1/"))
        self.assertIsNone(upnp.control_url(b"<not xml", "http://10.0.0.1/"))

    def test_soap(self):
        body = upnp.soap("AddPortMapping", "urn:schemas-upnp-org:service:WANIPConnection:1",
                         {"NewExternalPort": 9600, "NewPortMappingDescription": "Map2Lap <lobby>"})
        self.assertIn(b'<u:AddPortMapping xmlns:u="urn:schemas-upnp-org:service:WANIPConnection:1">', body)
        self.assertIn(b"<NewExternalPort>9600</NewExternalPort>", body)
        self.assertIn(b"Map2Lap &lt;lobby&gt;", body)


class Gateway(BaseHTTPRequestHandler):
    """A router's UPnP: its description and the WANIPConnection control URL, recording every action."""
    actions = []
    refuse = False

    def log_message(self, *args):
        pass

    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/xml")
        self.end_headers()
        self.wfile.write(DESCRIPTION)

    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"])).decode()
        action = self.headers["SOAPAction"].strip('"').split("#")[1]
        fields = dict(re.findall(r"<(New\w+)>([^<]*)</New\w+>", body))
        Gateway.actions.append((action, fields))
        failed = Gateway.refuse and action == "AddPortMapping" and fields["NewProtocol"] == "UDP"
        self.send_response(500 if failed else 200)
        self.end_headers()
        self.wfile.write(b"<s:Envelope/>")


class OpenPorts(unittest.TestCase):
    def setUp(self):
        Gateway.actions, Gateway.refuse = [], False
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Gateway)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.location = f"http://127.0.0.1:{self.server.server_address[1]}/rootDesc.xml"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()

    def test_open_ports_maps_and_close_unmaps(self):
        mapping = upnp.open_ports([(9600, "TCP"), (9600, "UDP"), (8081, "TCP")], "Map2Lap lobby",
                                  location=self.location)
        self.assertIsNotNone(mapping)
        added = [f for a, f in Gateway.actions if a == "AddPortMapping"]
        self.assertEqual([(f["NewExternalPort"], f["NewProtocol"]) for f in added],
                         [("9600", "TCP"), ("9600", "UDP"), ("8081", "TCP")])
        self.assertEqual({(f["NewInternalClient"], f["NewLeaseDuration"], f["NewPortMappingDescription"]) for f in added},
                         {("127.0.0.1", "0", "Map2Lap lobby")})
        mapping.close()
        deleted = [(f["NewExternalPort"], f["NewProtocol"]) for a, f in Gateway.actions if a == "DeletePortMapping"]
        self.assertEqual(deleted, [("9600", "TCP"), ("9600", "UDP"), ("8081", "TCP")])

    def test_a_refused_port_undoes_the_others(self):
        Gateway.refuse = True
        self.assertIsNone(upnp.open_ports([(9600, "TCP"), (9600, "UDP")], "Map2Lap lobby", location=self.location))
        deleted = [(f["NewExternalPort"], f["NewProtocol"]) for a, f in Gateway.actions if a == "DeletePortMapping"]
        self.assertEqual(deleted, [("9600", "TCP")])

    def test_no_gateway_gives_none(self):
        port = self.server.server_address[1]
        self.tearDown()
        self.assertIsNone(upnp.open_ports([(9600, "TCP")], "Map2Lap lobby", timeout=1,
                                          location=f"http://127.0.0.1:{port}/rootDesc.xml"))
        self.setUp()


if __name__ == "__main__":
    unittest.main()
