"""usermarks.py: the guard rails and road widths the user marks along the route."""
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import roads  # noqa: E402
import usermarks  # noqa: E402

BOX = (-128.0, -128.0, 128.0, 128.0)
FLAT = lambda xy: np.zeros(len(xy))  # noqa: E731


def road(width=8.0, x=0.0, along="y", urban=False):
    spec = roads.Spec(width, "paved", urban, "secondary", False, 2.5, 0)
    a = np.linspace(-200.0, 200.0, 41)
    xy = np.c_[np.full(41, x), a] if along == "y" else np.c_[a, np.full(41, x)]
    return ("r", spec, np.c_[xy, np.zeros(41)], 0.0)


def northward(y0=-60.0, y1=60.0):
    return np.array([[0.0, y0], [0.0, y1]])


def rows(side, roads_near, line=None, box=BOX):
    return usermarks.rail_rows(northward() if line is None else line, side, roads_near, box, FLAT)


class Checked(unittest.TestCase):
    RAIL = {"kind": "rail", "start": [40.0, -3.0], "end": [40.001, -3.0], "side": "both"}

    def test_keeps_a_rail_mark(self):
        self.assertEqual(usermarks.checked([self.RAIL]), [self.RAIL])

    def test_keeps_a_width_mark(self):
        width = {"kind": "width", "start": [40.0, -3.0], "end": [40.0, -3.1], "metres": 8.0, "manual": True}
        self.assertEqual(usermarks.checked([width]), [width])

    def test_refuses_what_is_not_a_mark(self):
        for bad in ({**self.RAIL, "side": "up"}, {**self.RAIL, "start": [95, 0]}, {**self.RAIL, "kind": "x"},
                    {"kind": "width", "start": [40, -3], "end": [40, -3.1], "metres": 80}, "rail"):
            with self.assertRaises(ValueError):
                usermarks.checked([bad])
        with self.assertRaises(ValueError):
            usermarks.checked([self.RAIL] * 201)


class Bends(unittest.TestCase):
    """A module is 3 m long: on a bend's outer side, where the edge is longer than the line, more of them stand."""

    def holes(self, xy, side):
        spec = roads.Spec(8.0, "paved", False, "secondary", False, 2.5, 0)
        got = np.array(usermarks.rail_rows(xy, side, [("r", spec, np.c_[xy, np.zeros(len(xy))], 0.0)],
                                           (-500.0, -500.0, 500.0, 500.0), FLAT), float)
        mids = got[:, 1:3] + 1.4 * got[:, 8:10] * ((got[:, 0] == 1) * 1.0 - (got[:, 0] == 2))[:, None]    # (caps stand on an end)
        return np.linalg.norm(np.diff(mids, axis=0), axis=1).max()

    def test_no_hole_round_a_bend_drawn_with_few_points(self):
        for points, radius in ((40, 30.0), (7, 20.0), (5, 12.0)):
            t = np.linspace(0.0, np.pi, points)
            bend = np.c_[radius * np.cos(t), radius * np.sin(t)]          # (turning left: its right is outside)
            for side in ("right", "left"):
                self.assertLess(self.holes(bend, side), 3.0, msg=(points, radius, side))


class PastTheRoadsEnd(unittest.TestCase):
    def test_modules_that_would_stand_on_one_spot_are_none(self):
        spec = roads.Spec(8.0, "paved", False, "secondary", False, 2.5, 0)
        short = ("r", spec, np.c_[np.zeros(11), np.linspace(-60.0, 0.0, 11), np.zeros(11)], 0.0)    # (ends halfway)
        got = rows("right", [short])
        self.assertTrue(got)
        self.assertTrue(np.isfinite(np.array(got, float)).all())


class Sidewalks(unittest.TestCase):
    """Marked, the route has sidewalks only where a mark gives it one; unmarked roads stay as the map has them."""

    def town(self, fid="r", x=0.0, along="y"):
        _, spec, pts, _ = road(x=x, along=along, urban=True)
        return (fid, spec, pts, 0.0)

    def test_none_along_the_route_makes_it_a_road_without_them(self):
        cross = self.town("c", along="x")
        got, cuts = usermarks.sidewalks([self.town(), cross], [(northward(-200, 200), "none")])
        self.assertEqual((got[0][1].sides, got[0][1].sidewalk_unknown), ((), 0))
        self.assertEqual(roads.walk_sides(got[0][1]), ())
        self.assertIs(got[1][1], cross[1])                  # (a crossing street keeps its own)
        self.assertEqual(cuts, [])

    def test_a_marked_side_has_one_there_and_is_cut_elsewhere(self):
        got, cuts = usermarks.sidewalks([self.town()], [(northward(-200, 200), "none"), (northward(0, 60), "right")])
        self.assertEqual(roads.walk_sides(got[0][1]), (-1,))            # (the road runs as the route: right is -1)
        xs = np.concatenate([line[:, 0] for line, _ in cuts])
        ys = np.concatenate([line[:, 1] for line, _ in cuts])
        self.assertTrue((xs > 4).all())                                 # (east: the right of a northward road)
        self.assertTrue(((ys < 4) | (ys > 56)).all())

    def test_a_road_drawn_the_other_way_swaps_its_sides(self):
        fid, spec, pts, lon = self.town()
        got, _ = usermarks.sidewalks([(fid, spec, pts[::-1], lon)], [(northward(-200, 200), "right")])
        self.assertEqual(roads.walk_sides(got[0][1]), (1,))

    def test_the_ground_painted_beside_it_follows(self):
        spec = self.town()[1]
        north = np.linspace(40.0, 40.002, 12)
        lon = np.full(12, -3.0)
        route = [(np.c_[[39.999, 40.003], [-3.0, -3.0]], "none")]
        self.assertEqual(usermarks.painted_spec(spec, lon, north, route).sides, ())
        self.assertIs(usermarks.painted_spec(spec, lon + 0.01, north, route), spec)     # (another street)

    def test_a_sidewalk_mark_is_kept(self):
        mark = {**Checked.RAIL, "kind": "walk", "side": "none"}
        self.assertEqual(usermarks.checked([mark]), [mark])


class NoRailHere(unittest.TestCase):
    def test_none_is_a_side_that_builds_nothing_and_takes_the_maps_rails_away(self):
        mark = {**Checked.RAIL, "side": "none"}
        self.assertEqual(usermarks.checked([mark]), [mark])
        self.assertEqual(rows("none", [road()]), [])
        mapped = [[0, 4.0, 0.0, 0.0], [0, -4.0, 30.0, 0.0], [0, 40.0, 0.0, 0.0], [0, 4.0, 90.0, 0.0]]
        self.assertEqual(usermarks.cleared(mapped, [(northward(), "both")]), mapped[2:])
        # (northward: x = -4 is left of it, x = 4 right)
        self.assertEqual(usermarks.cleared(mapped, [(northward(), "left")]), [mapped[0], mapped[2], mapped[3]])
        self.assertEqual(usermarks.cleared(mapped, [(northward(), "right")]), mapped[1:])
        self.assertEqual(usermarks.checked([{**mark, "of": "left"}]), [{**mark, "of": "left"}])


class OfTheMap(unittest.TestCase):
    def test_a_rail_of_the_map_data_stays_known_and_is_not_built_twice(self):
        mark = {**Checked.RAIL, "found": "map"}
        self.assertEqual(usermarks.checked([mark]), [mark])
        self.assertEqual(usermarks.checked([{**Checked.RAIL, "found": "drop"}]), [Checked.RAIL])
        self.assertFalse(usermarks.built(mark))             # (the generator builds the map's own)
        self.assertTrue(usermarks.built(Checked.RAIL))
        self.assertTrue(usermarks.built({**Checked.RAIL, "side": "none"}))


class Kept(unittest.TestCase):
    INFO = {"points": [[1, 2], [1, 3]], "width": 100, "marks": [Checked.RAIL]}

    def test_a_track_code_carries_them_and_they_make_another_track(self):
        sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
        from app import mytracks, trackcode
        self.assertEqual(trackcode.decode(trackcode.encode(self.INFO))["marks"], usermarks.checked(self.INFO["marks"]))
        self.assertTrue(trackcode.encode(self.INFO).startswith("M2L7-"))      # (an older app would drop them)
        self.assertNotEqual(mytracks._same(self.INFO), mytracks._same({**self.INFO, "marks": []}))


class Stretch(unittest.TestCase):
    ROUTE = [[0.0, 0.0], [0.0, 0.01], [0.0, 0.02]]

    def test_cuts_the_route_between_the_marks_in_the_route_direction(self):
        cut = usermarks.stretch(self.ROUTE, [0.0, 0.015], [0.0, 0.005], closed=False)
        np.testing.assert_allclose(cut, [[0.0, 0.005], [0.0, 0.01], [0.0, 0.015]], atol=1e-9)

    def test_a_circuit_stretch_runs_over_the_start_line(self):
        lap = [[0.0, 0.0], [0.0, 0.01], [0.01, 0.01], [0.01, 0.0], [0.0, 0.0]]
        cut = usermarks.stretch(lap, [0.005, 0.0], [0.0, 0.005], closed=True)
        np.testing.assert_allclose(cut, [[0.005, 0.0], [0.0, 0.0], [0.0, 0.005]], atol=1e-9)


class Stale(unittest.TestCase):
    def test_a_mark_far_from_the_route_cuts_nothing(self):
        self.assertEqual(usermarks.stretch(Stretch.ROUTE, [0.5, 0.0], [0.0, 0.01], closed=False), [])

    def test_the_same_stretch_marked_twice_stands_once(self):
        import blockworker
        import geodesy
        frame = geodesy.EnuFrame(40.0, -3.0)
        la, lo, _ = frame.enu_to_geodetic(np.array([0.0, 0.0]), np.array([-60.0, 60.0]), np.zeros(2))
        rail = {"line": np.column_stack((la, lo)).tolist(), "side": "right"}
        flat = lambda lat, lon: np.zeros(len(lat))  # noqa: E731
        once, twice = (blockworker._user_rails(frame, rails, [road()], BOX, flat, []) for rails in ([rail], [rail, rail]))
        self.assertEqual(len(twice), len(once))


class Rails(unittest.TestCase):
    def test_right_and_left_of_the_marked_direction_stand_outside_the_road(self):
        right = rows("right", [road()])
        self.assertTrue(right)
        self.assertTrue(all(4.0 < r[1] < 6.0 for r in right), [r[1] for r in right][:3])
        self.assertTrue(all(-6.0 < r[1] < -4.0 for r in rows("left", [road()])))
        self.assertEqual(len(rows("both", [road()])), 2 * len(right))

    def test_the_beam_faces_the_road(self):     # (propsmesh.rails draws it at -back: row[11:13])
        for side in ("left", "right"):
            for r in rows(side, [road()]):
                self.assertGreater(r[11] * r[1], 0.0, side)

    def test_ends_are_capped(self):
        groups = [int(r[0]) for r in sorted(rows("left", [road()]), key=lambda r: r[2])]
        self.assertEqual((groups[0], groups[-1]), (1, 2))
        self.assertEqual(set(groups[1:-1]), {0})

    def test_a_side_road_keeps_its_way_in(self):
        with_side = rows("right", [road(), road(6.0, x=0.0, along="x")])
        self.assertFalse([r for r in with_side if abs(r[2]) < 3.0])
        self.assertTrue([r for r in with_side if r[2] > 10.0])

    def test_no_road_under_the_line_no_rail(self):
        self.assertEqual(rows("both", [road(x=60.0)]), [])

    def test_each_module_belongs_to_one_tile(self):
        halves = [rows("both", [road()], box=(-128.0, a, 128.0, b)) for a, b in ((-128.0, 0.0), (0.0, 128.0))]
        self.assertEqual(sorted(tuple(r[1:3]) for h in halves for r in h),
                         sorted(tuple(r[1:3]) for r in rows("both", [road()])))


if __name__ == "__main__":
    unittest.main()
