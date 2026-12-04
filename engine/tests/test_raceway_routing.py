"""Route and Circuit pins on simulated raceways."""
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
import generator


A, B, C, D = (6.0, 50.0), (6.004, 50.0), (6.004, 50.003), (6.0, 50.003)
START, FINISH = (6.001, 50.0), (6.003, 50.0)
PINS = [(lat, lon) for lon, lat in (START, FINISH)]


def way(way_id, coords, **tags):
    """The subset of an OSM raceway way returned by OsmTags.cell."""
    return {"id": way_id, "coords": coords, "oneway": "yes", **tags}


def osrm(distances=(30, 30)):
    """A route snapped to a road north of the two pins."""
    locations = [(lon, lat + .001) for lat, lon in PINS]
    return {"waypoints": [{"distance": d, "location": list(p)} for d, p in zip(distances, locations)],
            "routes": [{"distance": 900, "geometry": {"coordinates": locations}}]}


class RacewayRoutingTest(unittest.TestCase):
    def test_preview_and_circuit_use_the_same_first_leg_and_close_in_one_way_direction(self):
        ways = [way(1, [A, B]), way(2, [B, C, D, A])]
        generator._circuit_outward.cache_clear()
        self.addCleanup(generator._circuit_outward.cache_clear)
        with mock.patch.object(generator, "_osrm_route", return_value=osrm()), \
                mock.patch("osmtags.OsmTags.cell", return_value=({}, ways), create=False), \
                mock.patch("osmtags.OsmTags.version", return_value=("test-ring", None)):
            path, length = generator.route(PINS)
            self.assertEqual(generator.circuit_draft(PINS), (path, length))
            lap = generator.circuit_route(PINS)
        self.assertEqual(path, PINS)
        self.assertEqual(lap.coords[:len(path)], path)
        self.assertEqual(lap.coords[len(path):], [(lat, lon) for lon, lat in (B, C, D, A, START)])
        self.assertEqual(lap.pins_m, [0.0, length])
        self.assertEqual(lap.twice, [])

    def test_a_pin_on_the_public_road_keeps_the_osrm_route(self):
        public_route = osrm((0, 30))
        with mock.patch.object(generator, "_osrm_route", return_value=public_route), \
                mock.patch("osmtags.OsmTags.cell", return_value=({}, [way(1, [A, B])]), create=False), \
                mock.patch("osmtags.OsmTags.version", return_value=("test-road-pin", None)):
            path, length = generator.route(PINS)
        self.assertEqual(path, [(lat, lon) for lon, lat in public_route["routes"][0]["geometry"]["coordinates"]])
        self.assertEqual(length, 900)

    def test_a_raceway_pin_can_be_closer_than_a_parallel_road(self):
        with mock.patch.object(generator, "_osrm_route", return_value=osrm((1, 30))), \
                mock.patch("osmtags.OsmTags.cell", return_value=({}, [way(1, [A, B])])), \
                mock.patch("osmtags.OsmTags.version", return_value=("test-parallel", None)):
            path, _ = generator.route(PINS)
        self.assertEqual(path, PINS)

    def test_reverse_oneway_and_grade_separated_crossing(self):
        start, cross, finish = (50.0, 6.0), (50.0, 6.001), (50.0, 6.002)
        north, south = (50.001, 6.001), (49.999, 6.001)
        ways = {1: {"points": [start, cross, finish], "oneway": "-1"},
                2: {"points": [north, cross, south], "bridge": "yes", "layer": "1"}}
        course = generator.raceway.Course(ways, [(1, 1, 1), (1, 0, 0)])
        self.assertEqual(course.route(course.path()[0])[0], [finish, cross, start])
        for pins in ([(1, 0, 0), (1, 1, 1)], [(1, 1, 1), (2, 1, 1)]):
            with self.subTest(pins=pins), self.assertRaisesRegex(generator.circuitlap.NoLap, "No raceway connection"):
                generator.raceway.Course(ways, pins).path()

    def test_grid_approach_retains_the_exact_short_approach_when_extended(self):
        a, b = (50.0, 6.0), (50.0, 6.01)
        course = generator.raceway.Course({1: {"points": [a, b], "oneway": "yes"}},
                                          [(1, 0, .5), (1, 0, .75)])
        path, _ = course.path()
        short, extra = course.approach(path, 50, 200)
        self.assertEqual(len(short), 1)
        self.assertEqual(len(extra), 1)
        distance = generator.geodesy.haversine_m
        self.assertAlmostEqual(distance(*course.coords[path[0]], *short[-1]), 50, places=4)
        self.assertAlmostEqual(distance(*short[-1], *extra[-1]), 150, places=4)
