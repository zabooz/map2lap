"""Track codes preserve the choice between Circuit, Route and Area."""

import base64
import json
from pathlib import Path
import sys
import unittest
import zlib

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import trackcode


POINTS = [[46.65, 14.62], [46.66, 14.63]]
AREA = [46.65, 14.62, 46.66, 14.63]
INFO = {"title": "Test", "points": POINTS, "width": 120.0}


def raw_code(payload):
    """An M2L1 code containing the given JSON payload. Pure."""
    compressed = zlib.compress(json.dumps(payload).encode())
    return trackcode.PREFIX + base64.urlsafe_b64encode(compressed).decode().rstrip("=")


class TrackCodeTest(unittest.TestCase):
    def test_circuit_code_round_trips(self):
        code = trackcode.encode({**INFO, "kind": "circuit"})
        self.assertTrue(code.startswith("M2L1-"))
        body = code.removeprefix("M2L1-")
        payload = json.loads(zlib.decompress(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4))))
        self.assertEqual(payload["k"], "circuit")
        decoded = trackcode.decode(code)
        self.assertEqual(decoded["kind"], "circuit")
        self.assertEqual(decoded["points"], POINTS)

    def test_route_code_without_k_is_a_route(self):
        code = raw_code({"p": POINTS, "w": 120})
        self.assertEqual(trackcode.decode(code)["kind"], "route")
        self.assertEqual(trackcode.encode(INFO), trackcode.encode({**INFO, "kind": "route"}))

    def test_corruption_inside_or_after_a_code_is_refused(self):
        code = trackcode.encode(INFO)
        for text in (code[:10] + "!!!!" + code[10:], code + "AAAA"):
            with self.subTest(text=text), self.assertRaises(trackcode.BadCode):
                trackcode.decode(text)

    def test_unknown_k_is_refused(self):
        for kind in ("route", "area", None):
            with self.subTest(kind=kind), self.assertRaises(trackcode.BadCode):
                trackcode.decode(raw_code({"p": POINTS, "w": 120, "k": kind}))

    def test_k_is_refused_on_area_codes(self):
        with self.assertRaises(trackcode.BadCode):
            trackcode.decode(raw_code({"a": AREA, "k": "circuit"}))
        self.assertEqual(trackcode.decode(raw_code({"a": AREA}))["area"], AREA)

    def refused(self, payload):
        with self.assertRaises(trackcode.BadCode):
            trackcode.decode(raw_code(payload))

    def test_missing_width_round_trips_with_the_build_default(self):
        for extra in ({}, {"width": None}):
            code = trackcode.encode({"points": POINTS, **extra})
            self.assertEqual(trackcode.decode(code)["width"], 100)
        self.assertNotEqual(trackcode.encode({"points": POINTS, "width": 0}), code)

    def test_width_outside_the_slider_is_refused(self):
        for width in (float("nan"), float("inf"), -100, 0, 29, 401, 10 ** 400):
            with self.subTest(width=width):
                self.refused({"p": POINTS, "w": width})
        for width in (30, 400):
            self.assertEqual(trackcode.decode(raw_code({"p": POINTS, "w": width}))["width"], width)

    def test_at_most_200_points(self):
        self.assertEqual(len(trackcode.decode(raw_code({"p": POINTS * 100, "w": 100}))["points"]), 200)
        self.refused({"p": POINTS * 100 + POINTS[:1], "w": 100})

    def test_a_code_that_inflates_without_bound_is_refused(self):
        self.refused({"p": POINTS, "w": 100, "t": "x" * 2_000_000})

    def test_a_code_that_is_no_object_is_refused(self):
        for payload in ([1], "k", 5, None):
            with self.subTest(payload=payload):
                self.refused(payload)


if __name__ == "__main__":
    unittest.main()
