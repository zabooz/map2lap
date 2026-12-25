"""raildetect.py: where the route probably has guard rails: a mapped one, or ground falling away beside the road."""
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import raildetect  # noqa: E402

LAT, LON = 40.0, -3.0
M_LAT = 111320.0
M_LON = M_LAT * np.cos(np.radians(LAT))


def at(north, east=0.0):
    return [LAT + north / M_LAT, LON + east / M_LON]


def north_of(point):
    return (point[0] - LAT) * M_LAT


def cliff(*spans):
    """Flat ground that falls 6 m from 4.5 m right (east) of the northbound route within each span of metres north."""
    def height(lat, lon):
        north, east = (lat - LAT) * M_LAT, (lon - LON) * M_LON
        within = np.zeros(north.shape, bool)
        for a, b in spans:
            within |= (north >= a) & (north <= b)
        return 500.0 - 6.0 * np.clip((east - 4.5) / 3.0, 0.0, 1.0) * within
    return height


ROUTE = [at(0), at(200), at(400)]


class Found(unittest.TestCase):
    def test_a_fall_beside_the_road_gets_a_rail_on_that_side(self):
        got = raildetect.find(ROUTE, cliff((100, 200)))
        self.assertEqual([(m["side"], m["found"]) for m in got], [("right", "drop")])
        self.assertAlmostEqual(north_of(got[0]["start"]), 100, delta=8)
        self.assertAlmostEqual(north_of(got[0]["end"]), 200, delta=8)

    def test_short_gaps_are_one_rail_and_a_short_dip_is_none(self):
        got = raildetect.find(ROUTE, cliff((50, 100), (110, 160), (300, 308)))
        self.assertEqual(len(got), 1)
        self.assertAlmostEqual(north_of(got[0]["end"]), 160, delta=8)

    def test_flat_ground_and_no_mapped_rail_give_nothing(self):
        self.assertEqual(raildetect.find(ROUTE, cliff()), [])

    def test_a_mapped_rail_is_found_on_its_side(self):
        got = raildetect.find(ROUTE, cliff(), mapped=[[at(100, -5), at(180, -5)]])
        self.assertEqual([(m["side"], m["found"]) for m in got], [("left", "map")])
        self.assertAlmostEqual(north_of(got[0]["start"]), 100, delta=8)


if __name__ == "__main__":
    unittest.main()
