"""The generator page's route preview for Circuit and Route."""

import io
import json
from pathlib import Path
import sys
import unittest
from unittest import mock
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import circuitlap
import server


class RoutePreviewTest(unittest.TestCase):
    points = [[1, 2], [3, 4]]

    def test_only_selected_incoming_legs_reach_each_router(self):
        for mode, name in (({}, "route"), ({"circuit_draft": True}, "circuit_draft"), ({"kind": "circuit"}, "circuit_route")):
            with self.subTest(mode=mode), mock.patch.object(server.generator, name, side_effect=circuitlap.NoLap("No link")) as route:
                self.assertEqual(self.post_route(**mode, custom_pins=[2])[0], 400)
                route.assert_called_once_with([(1, 2), (3, 4)], custom_pins=[2])
        with mock.patch.object(server.generator, "route", return_value=([], 0)) as route:
            self.assertEqual(self.post_route(custom_pins=[3])[0], 400)
            route.assert_not_called()

    def test_routing_choices_reach_route_preview_draft_and_lap(self):
        for mode, name in (({}, "route"), ({"circuit_draft": True}, "circuit_draft"), ({"kind": "circuit"}, "circuit_route")):
            with self.subTest(mode=mode), mock.patch.object(server.generator, name, side_effect=circuitlap.NoLap("No link")) as route:
                status, _ = self.post_route(**mode, pedestrian_roads=True, connect_raceways=True)
                self.assertEqual(status, 400)
                route.assert_called_once_with([(1, 2), (3, 4)], pedestrian_roads=True, connect_raceways=True)
        with mock.patch.object(server.generator, "route", return_value=([], 0)) as route:
            self.assertEqual(self.post_route(pedestrian_roads="false")[0], 400)
            route.assert_not_called()

    def post_route(self, **fields):
        """Send JSON to the real POST handler and read its response without opening a socket."""
        request = json.dumps({"points": self.points, **fields}).encode("utf-8")
        handler = object.__new__(server.Handler)
        handler.command, handler.path = "POST", "/api/route"
        handler.headers = {"Host": "127.0.0.1", "Content-Type": "application/json", "Content-Length": str(len(request))}
        handler.rfile, handler.wfile = io.BytesIO(request), io.BytesIO()
        handler.send_response, handler.send_header, handler.end_headers = mock.Mock(), mock.Mock(), mock.Mock()
        handler.do_POST()
        handler.send_response.assert_called_once()
        return handler.send_response.call_args.args[0], json.loads(handler.wfile.getvalue())

    def test_route_endpoint_answers_lap(self):
        lap = circuitlap.Lap([(1, 2), (3, 4), (1, 2)], 2000.0, [], [0.0, 1000.0])
        with mock.patch.object(server.generator, "circuit_route", return_value=lap, create=True) as circuit, \
             mock.patch.object(server.generator, "route", side_effect=AssertionError("Circuit used Route")):
            status, answer = self.post_route(kind="circuit")
        self.assertEqual((status, answer), (200, {"coords": [[1, 2], [3, 4], [1, 2]], "length_m": 2000.0}))
        circuit.assert_called_once_with([(1, 2), (3, 4)])

    def test_route_endpoint_answers_lap_refusal(self):
        message = "At pin 3 the car would have to turn around: put it on the through road"
        with mock.patch.object(server.generator, "circuit_route", side_effect=circuitlap.NoLap(message), create=True), \
             mock.patch.object(server.generator, "route", side_effect=AssertionError("Circuit used Route")):
            status, answer = self.post_route(kind="circuit")
        self.assertEqual((status, answer), (400, {"error": message}))

    def test_route_endpoint_answers_raceway_refusal(self):
        message = "No raceway connection to pin 2 in driving direction"
        with mock.patch.object(server.generator, "route", side_effect=circuitlap.NoLap(message)):
            status, answer = self.post_route()
        self.assertEqual((status, answer), (400, {"error": message}))

    def test_only_circuit_explains_osrm_http_refusals(self):
        for code, advice in (
            ("NoRoute", "No drivable lap through these pins: move them onto through roads"),
            ("NoSegment", "A pin could not snap to a road: move the pins onto through roads"),
        ):
            for fields, expected in (({"kind": "circuit"}, (400, advice)), ({}, (500, "HTTP Error 400: Bad Request"))):
                with self.subTest(code=code, fields=fields):
                    body = io.BytesIO(json.dumps({"code": code}).encode())
                    error = HTTPError(server.generator.OSRM, 400, "Bad Request", {}, body)
                    with mock.patch("urllib.request.urlopen", side_effect=error):
                        status, answer = self.post_route(**fields)
                    self.assertEqual((status, answer["error"]), expected)

    def test_route_endpoint_without_kind_uses_route(self):
        with mock.patch.object(server.generator, "route", return_value=([(1, 2), (3, 4)], 1000.0)) as route, \
             mock.patch.object(server.generator, "circuit_route", side_effect=AssertionError("Route used Circuit"), create=True):
            status, answer = self.post_route()
        self.assertEqual((status, answer), (200, {"coords": self.points, "length_m": 1000.0}))
        route.assert_called_once_with([(1, 2), (3, 4)])


if __name__ == "__main__":
    unittest.main()
