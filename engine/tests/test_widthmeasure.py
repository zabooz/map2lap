"""widthmeasure.py: the road's width along the route, read from an aerial photo."""
import sys
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import widthmeasure  # noqa: E402

LAT, LON = 40.0, -3.0
M_LAT = 111320.0
M_LON = M_LAT * np.cos(np.radians(LAT))


def at(north, east=0.0):
    return [LAT + north / M_LAT, LON + east / M_LON]


def world(width_at, hidden=lambda north: False, offset=0.0, seed=1):
    """A photo: grey asphalt of width_at(north) m with a white centre line, in noisy green and brown fields."""
    rng = np.random.default_rng(seed)

    def sample(lat, lon):
        north, east = (lat - LAT) * M_LAT, (lon - LON) * M_LON - offset
        rgb = np.where((np.sin(north / 7) * np.cos(east / 9))[..., None] > 0, (96.0, 128, 64), (150.0, 125, 92))
        rgb = rgb + rng.normal(0, 9, rgb.shape)
        half = np.vectorize(width_at)(north) / 2
        road = np.abs(east) <= half
        rgb[road] = (105, 105, 110) + rng.normal(0, 4, (int(road.sum()), 3))
        rgb[np.abs(east) < .1] = (230, 230, 225)
        under = np.vectorize(hidden)(north) & (np.abs(east) < 8)
        rgb[under] = (40, 70, 30)
        return rgb
    return sample


ROUTE = [at(0), at(200), at(400)]


class Measure(unittest.TestCase):
    def test_each_division_gets_the_width_of_its_road(self):
        got = widthmeasure.measure(ROUTE, 100, world(lambda n: 6.0 if n < 200 else 9.0))
        self.assertEqual(len(got), 4)
        for part, want in zip(got, (6, 6, 9, 9)):
            self.assertAlmostEqual(part["metres"], want, delta=0.5)
            self.assertGreater(part["confidence"], 0.7)
        self.assertEqual(got[0]["start"], ROUTE[0])
        np.testing.assert_allclose(got[-1]["end"], ROUTE[-1], atol=1e-7)

    def test_a_map_line_beside_the_road_still_finds_it(self):
        got = widthmeasure.measure(ROUTE, 200, world(lambda n: 7.0, offset=2.0))
        self.assertAlmostEqual(got[0]["metres"], 7.0, delta=0.5)

    def test_a_road_under_trees_takes_its_neighbours_width_and_says_so(self):
        got = widthmeasure.measure(ROUTE, 100, world(lambda n: 8.0, hidden=lambda n: 100 < n < 200))
        self.assertAlmostEqual(got[1]["metres"], 8.0, delta=0.6)
        self.assertLess(got[1]["confidence"], 0.3)

    def test_a_road_widening_in_a_curve_is_cut_there_and_keeps_its_width(self):
        got = widthmeasure.measure(ROUTE, 100, world(lambda n: 12.0 if 130 < n < 175 else 7.0))
        self.assertGreater(len(got), 4)
        for a, b in zip(got, got[1:]):
            self.assertEqual(a["end"], b["start"])
        for north, want in ((50, 7), (115, 7), (152, 12), (190, 7), (300, 7)):
            part = next(p for p in got if (p["start"][0] - LAT) * M_LAT <= north <= (p["end"][0] - LAT) * M_LAT)
            self.assertAlmostEqual(part["metres"], want, delta=0.6, msg=north)
            self.assertGreater(part["confidence"], 0.6, msg=north)

    def test_a_tree_over_half_the_road_for_a_few_metres_narrows_nothing(self):
        photo = world(lambda n: 7.0)

        def shaded(lat, lon):
            rgb = photo(lat, lon)
            rgb[(np.abs((lat - LAT) * M_LAT - 150) < 10) & ((lon - LON) * M_LON > 0.5) & ((lon - LON) * M_LON < 8)] = (40, 70, 30)
            return rgb
        got = widthmeasure.measure(ROUTE, 100, shaded)
        self.assertEqual(len(got), 4)
        self.assertAlmostEqual(got[1]["metres"], 7.0, delta=0.5)

    def test_no_road_at_all_gives_nothing(self):
        with self.assertRaises(ValueError):
            widthmeasure.measure(ROUTE, 100, world(lambda n: 0.0))


class Request(unittest.TestCase):
    def test_refuses_what_is_no_route(self):
        for route, division in ((None, 50), ([[0, 0]], 50), ([[40, -3], [40.01, -3]], 1)):
            with self.assertRaises(ValueError):
                widthmeasure.for_route(route, division, ".")


class Estimated(unittest.TestCase):
    """Where no photo can be read, the map's roads say the width: the one the generator would build."""

    def test_each_division_takes_its_roads_width_and_is_unsure(self):
        roads = [([at(0), at(200)], 6.0), ([at(200), at(400)], 9.0), ([at(100, -50), at(100, 50)], 20.0)]
        got = widthmeasure.estimate(ROUTE, 100, roads)
        self.assertEqual([p["metres"] for p in got], [6.0, 6.0, 9.0, 9.0])
        self.assertTrue(all(p["confidence"] < widthmeasure.ENOUGH for p in got))
        self.assertEqual(got[0]["start"], ROUTE[0])

    def test_no_road_in_the_map_data_gives_nothing(self):
        with self.assertRaises(ValueError):
            widthmeasure.estimate(ROUTE, 100, [])

    def test_a_route_without_a_photo_is_estimated(self):
        far = [[0.0, -30.0], [0.0, -30.001]]
        with mock.patch.object(widthmeasure, "_map_roads", return_value=[(far, 7.0)]):
            got = widthmeasure.for_route(far, 100, ".")
        self.assertEqual(([p["metres"] for p in got["parts"]], got["estimated"]), ([7.0], True))


class Aerial(unittest.TestCase):
    def test_a_place_has_its_countrys_photo_to_lay_under_the_map(self):
        got = widthmeasure.aerial([40.0, -3.0])
        self.assertIn("{z}", got["tiles"])
        self.assertNotIn("{ty}", got["tiles"])
        self.assertTrue(got["photo"])

    def test_no_photo_or_no_place_is_said(self):
        for at in ([0.0, -30.0], None, [1]):
            with self.assertRaises(ValueError):
                widthmeasure.aerial(at)


class Borders(unittest.TestCase):
    """Countries' boxes overlap: the photo that has something there is the one."""

    def test_the_source_with_a_picture_wins_over_a_blank_one_listed_first(self):
        def photo(name, cache, zoom=19, user_agent=""):
            return lambda lat, lon: np.full(np.shape(lat) + (3,), 120.0 if name == "spain" else 0.0)
        with mock.patch.object(widthmeasure, "photo", photo):
            self.assertEqual(widthmeasure.source_at(41.39, 2.16, "."), "spain")       # Barcelona
        self.assertEqual(widthmeasure.source_at(48.85, 2.35), "france")


class Coverage(unittest.TestCase):
    def test_spain_has_a_photo_and_the_middle_of_the_ocean_none(self):
        self.assertEqual(widthmeasure.source_at(40.0, -3.0), "spain")
        self.assertIsNone(widthmeasure.source_at(0.0, -30.0))


if __name__ == "__main__":
    unittest.main()
