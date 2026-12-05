"""Fresh router geometry follows the same mapped road that the build draws."""
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from track import routealignment


class RouteAlignmentTest(unittest.TestCase):
    def setUp(self):
        # The router and the terrain's map share nodes before and after the bend.
        self.routed = np.array([[-10., 0.], [0., 0.], [20., 0.], [40., 0.], [50., 0.]])
        self.road = np.array([[-10., 0.], [0., 0.], [20., 4.], [40., 0.], [50., 0.]])

    def test_follow_built_carriageway_between_shared_nodes_in_both_directions(self):
        for road in (self.road, self.road[::-1]):
            xy, at = routealignment.follow(self.routed, [(road, 5.)])
            np.testing.assert_array_equal(xy, self.road)
            np.testing.assert_array_equal(at, [0., 10., 30., 50., 60.])

    def test_distinct_branches_with_shared_endpoints_do_not_select_another_road(self):
        other = self.road * [1., -1.]
        for peer in (other, self.routed):
            xy, _ = routealignment.follow(self.routed, [(self.road, 5.), (peer, 5.)])
            np.testing.assert_array_equal(xy, self.routed)

    def test_parallel_side_road_between_junctions_cannot_replace_the_through_route(self):
        # Only the side road has both junctions in one feature. The through road
        # can be split again before the second junction.
        side = self.road[1:-1]
        xy, _ = routealignment.follow(self.routed, [(side, 5.)])
        np.testing.assert_array_equal(xy, self.routed)

    def test_survey_change_spans_a_mapped_junction_with_a_side_road(self):
        junction = [30., 2.]
        before = np.vstack((self.road[:3], junction))
        after = np.vstack((junction, self.road[3:]))
        side = np.array([junction, [30., 20.]])
        xy, _ = routealignment.follow(self.routed, [(before[::-1], 5.), (side, 4.), (after, 6.)])
        np.testing.assert_array_equal(xy, np.insert(self.road, 3, junction, axis=0))

    def test_original_end_pin_and_finish_stay_on_the_reconciled_runout(self):
        path = self.routed * [1., -1.]
        frame = type("Frame", (), {"enu_to_geodetic": lambda self, e, n, u: (n, e, u)})()
        timing = {"start_m": 0., "finish_m": 40., "approach": [[-20., 0.]]}
        xy, line, after = routealignment.stage(path, 3, frame, timing, [(self.road, 5.)])
        np.testing.assert_array_equal(xy, self.road * [1., -1.])
        np.testing.assert_array_equal(line[-1], [-4., 20.])
        self.assertAlmostEqual(after["finish_m"], 10. + 1.5 * np.hypot(20.,4.))
        self.assertEqual(after["approach"], timing["approach"])

    def test_no_shortcut_between_hairpin_legs_or_change_within_lane(self):
        for rise in (0.25, 30.):
            road = self.road.copy()
            road[2, 1] = rise
            xy, _ = routealignment.follow(self.routed, [(road, 5.)])
            np.testing.assert_array_equal(xy, self.routed)


if __name__ == "__main__":
    unittest.main()
