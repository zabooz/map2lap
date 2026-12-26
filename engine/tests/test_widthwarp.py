"""widthwarp.py: the marked road widths, as a sideways move of everything near the route."""
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import widthwarp  # noqa: E402

ROUTE = np.c_[np.zeros(201), np.linspace(0.0, 400.0, 201)]           # (north along x = 0)
ROAD = [(ROUTE, 6.0)]


def warp(stretches, roads=ROAD, route=ROUTE):
    return widthwarp.build(route, [(np.asarray(line, float), m) for line, m in stretches], roads)


def moved(w, *points):
    return w.apply(np.array([[x, y, 7.0] for x, y in points]))


def stretch(a, b):
    return [[0.0, a], [0.0, b]]


def hairpin(radius):
    """Up x = 0, round a turn of that radius, and down again at x = 2 radius."""
    y = np.arange(0.0, 100.0, 2.0)
    t = np.linspace(np.pi, 0.0, max(8, int(np.pi * radius / 2)))
    return np.concatenate((np.c_[0 * y, y], np.c_[radius + radius * np.cos(t), 100 + radius * np.sin(t)],
                           np.c_[0 * y + 2 * radius, y[::-1]]))


class Tight(unittest.TestCase):
    def folded(self, radius, metres):
        """The share of a fine grid's triangles the warp turns over."""
        route = hairpin(radius)
        w = widthwarp.build(route, [(route, metres)], [(route, 8.0)])
        x, y = np.meshgrid(np.arange(-30.0, 2 * radius + 30, 1.0), np.arange(20.0, 100 + radius + 30, 1.0))
        got = w.apply(np.c_[x.ravel(), y.ravel()]).reshape(*x.shape, 2)
        a, b, c = got[:-1, :-1], got[:-1, 1:], got[1:, :-1]
        u, v = b - a, c - a
        return float((u[..., 0] * v[..., 1] - u[..., 1] * v[..., 0] <= 0).mean())

    def test_legs_and_turns_close_together_fold_nothing(self):
        for radius in (6.0, 9.0, 14.0, 20.0):
            for metres in (3.0, 16.0, 20.0):
                self.assertEqual(self.folded(radius, metres), 0.0, msg=(radius, metres))

    def test_a_hairpin_still_widens_as_far_as_it_has_room_for(self):
        route = hairpin(14.0)
        w = widthwarp.build(route, [(route, 14.0)], [(route, 8.0)])
        got = moved(w, (4.0, 60.0), (-4.0, 60.0))[:, 0]
        np.testing.assert_allclose(got, [7.0, -7.0], atol=0.3)


class Widening(unittest.TestCase):
    def test_the_edges_reach_the_marked_width_and_the_centre_and_heights_stay(self):
        w = warp([(stretch(100, 300), 10.0)])
        got = moved(w, (3.0, 200.0), (-3.0, 200.0), (0.0, 200.0), (1.5, 200.0))
        np.testing.assert_allclose(got[:, 0], [5.0, -5.0, 0.0, 2.5], atol=0.05)
        np.testing.assert_allclose(got[:, 1:], [[200, 7]] * 4, atol=1e-6)

    def test_what_stands_beside_moves_with_the_edge_and_the_far_ground_stays(self):
        w = warp([(stretch(100, 300), 10.0)])
        got = moved(w, (4.0, 200.0), (60.0, 200.0))
        self.assertAlmostEqual(got[0, 0], 4.0 + 2.0, delta=0.3)
        self.assertEqual(got[1, 0], 60.0)

    def test_narrowing(self):
        w = warp([(stretch(100, 300), 4.0)])
        self.assertAlmostEqual(moved(w, (3.0, 200.0))[0, 0], 2.0, delta=0.05)

    def test_the_join_between_two_widths_is_progressive(self):
        w = warp([(stretch(100, 200), 10.0), (stretch(200, 300), 6.0)])
        edge = moved(w, *[(3.0, y) for y in np.arange(150.0, 251.0, 2.0)])[:, 0]
        self.assertAlmostEqual(edge[0], 5.0, delta=0.05)
        self.assertAlmostEqual(edge[-1], 3.0, delta=0.05)
        steps = np.abs(np.diff(edge))
        self.assertLess(steps.max(), 0.25)             # (2 m of road per step: never a jump)

    def test_outside_the_marked_stretch_nothing_moves(self):
        w = warp([(stretch(100, 200), 10.0)])
        np.testing.assert_allclose(moved(w, (3.0, 20.0), (3.0, 390.0))[:, 0], 3.0, atol=1e-6)

    def test_edges_never_cross_over(self):
        w = warp([(stretch(100, 300), 3.0)], roads=[(ROUTE, 14.0)])
        across = moved(w, *[(x, 200.0) for x in np.linspace(-30, 30, 241)])[:, 0]
        self.assertTrue((np.diff(across) > 0).all())

    def test_a_width_the_road_has_already_changes_nothing(self):
        self.assertIsNone(warp([(stretch(100, 300), 6.0)]))

    def test_of_two_stretches_over_one_place_the_first_wins_all_along_it(self):
        slant = np.c_[np.linspace(0.0, 137.3, 101), np.linspace(0.0, 390.7, 101)]
        part = lambda a, b: slant[a:b + 1]  # noqa: E731
        w = widthwarp.build(slant, [(part(20, 80), 16.0), (part(37, 61), 6.0)], [(slant, 8.0)])
        np.testing.assert_allclose(w.delta[(w.stations[:, 1] > 100) & (w.stations[:, 1] < 290)], 4.0, atol=1e-6)

    def test_the_road_widens_about_its_own_middle_though_the_route_runs_beside_it(self):
        w = warp([(stretch(100, 300), 16.0)], roads=[(ROUTE + [2.0, 0.0], 8.0)])
        np.testing.assert_allclose(moved(w, (-2.0, 200.0), (2.0, 200.0), (6.0, 200.0))[:, 0], [-6.0, 2.0, 10.0], atol=0.1)

    def test_a_crossing_road_says_nothing_about_the_width(self):
        cross = np.c_[np.linspace(-100.0, 100.0, 101), np.full(101, 200.0)]
        w = warp([(stretch(100, 300), 10.0)], roads=[(ROUTE + [2.0, 0.0], 8.0), (cross, 20.0)])
        np.testing.assert_allclose(w.delta[(w.stations[:, 1] > 130) & (w.stations[:, 1] < 270)], 1.0, atol=1e-6)

    def test_a_lap_has_no_tear_at_its_start(self):
        t = np.linspace(0.0, 2 * np.pi, 400)
        lap = np.c_[100 * np.cos(t), 100 * np.sin(t)]
        w = widthwarp.build(lap, [(lap[:60], 16.0)], [(lap, 8.0)])
        np.testing.assert_allclose(w.delta[0], w.delta[-1], atol=1e-9)
        edge = w.apply(np.c_[np.full(41, 103.0), np.linspace(-2.0, 2.0, 41)])
        self.assertLess(np.abs(np.diff(edge[:, 0])).max(), 0.3)


class MapFacts(unittest.TestCase):
    """What the AI line and the Editor read of the roads follows the marked width too."""

    def test_a_road_line_says_its_width_along_it(self):
        line, widths = warp([(stretch(100, 300), 10.0)]).widths(ROUTE[[0, -1]], 6.0)
        self.assertLess(np.abs(np.diff(line[:, 1])).max(), 4.01)
        np.testing.assert_allclose(widths[(line[:, 1] > 130) & (line[:, 1] < 270)], 10.0, atol=0.1)
        np.testing.assert_allclose(widths[line[:, 1] < 70], 6.0, atol=0.1)

    def test_a_road_nothing_moves_has_none(self):
        self.assertIsNone(warp([(stretch(100, 300), 10.0)]).widths(np.array([[500.0, 0], [500, 90]]), 6.0))

    def test_the_readers_of_the_tile_facts_get_one_piece_per_width(self):
        import json
        import tempfile
        import zipfile
        sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
        from track import obj_to_kn5
        feature = {"spec": {"width": 6}, "geometry": [[[0, 0], [0, 4], [0, 8], [0, 12]]], "widths": [[6, 6, 10, 10.1]]}
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, "a.editor.zip")
            with zipfile.ZipFile(path, "w") as z:
                z.writestr("tile.json", json.dumps({"features": [feature]}))
            got = [(line[:, 1].tolist(), width) for line, width, _ in obj_to_kn5.mapped_road_features([str(path)], print)]
        self.assertEqual(got, [([0, 4, 8], 6.0), ([8, 12], 10.0)])

    def test_an_object_of_the_editor_stands_where_it_was_moved_to(self):
        sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
        from track import objectlist
        listed = objectlist.TileList()
        listed.warp = warp([(stretch(100, 300), 10.0)])
        listed.new("post", 3.0, 200.0, 7.0)
        np.testing.assert_allclose(listed.at[0], [5.0, 7.0, -200.0], atol=0.05)


if __name__ == "__main__":
    unittest.main()
