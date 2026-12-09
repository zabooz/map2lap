"""Fresh router geometry follows the same mapped road that the build draws."""
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from track import routealignment

CAR_HALF_WIDTH = 1.   # fastlane.CAR_HALF_WIDTH, passed in by the build


def follow(path, roads):
    return routealignment.follow(path, roads, car_half_width=CAR_HALF_WIDTH)


def stage(*args):
    return routealignment.stage(*args, car_half_width=CAR_HALF_WIDTH)


class RouteAlignmentTest(unittest.TestCase):
    def setUp(self):
        # The router and the terrain's map share nodes before and after the bend.
        self.routed = np.array([[-10., 0.], [0., 0.], [20., 0.], [40., 0.], [50., 0.]])
        self.road = np.array([[-10., 0.], [0., 0.], [20., 4.], [40., 0.], [50., 0.]])

    def test_follow_built_carriageway_between_shared_nodes_in_both_directions(self):
        for road in (self.road, self.road[::-1]):
            xy, at, _ = follow(self.routed, [(road, 5.)])
            np.testing.assert_array_equal(xy, self.road)
            np.testing.assert_array_equal(at, [0., 10., 30., 50., 60.])

    def test_distinct_branches_with_shared_endpoints_do_not_select_another_road(self):
        other = self.road * [1., -1.]
        for peer in (other, self.routed):
            xy, _, _ = follow(self.routed, [(self.road, 5.), (peer, 5.)])
            np.testing.assert_array_equal(xy, self.routed)

    def test_parallel_side_road_between_junctions_cannot_replace_the_through_route(self):
        # Only the side road has both junctions in one feature. The through road
        # can be split again before the second junction.
        side = self.road[1:-1]
        xy, _, _ = follow(self.routed, [(side, 5.)])
        np.testing.assert_array_equal(xy, self.routed)

    def test_survey_change_spans_a_mapped_junction_with_a_side_road(self):
        junction = [30., 2.]
        before = np.vstack((self.road[:3], junction))
        after = np.vstack((junction, self.road[3:]))
        side = np.array([junction, [30., 20.]])
        xy, _, _ = follow(self.routed, [(before[::-1], 5.), (side, 4.), (after, 6.)])
        np.testing.assert_array_equal(xy, np.insert(self.road, 3, junction, axis=0))

    def test_original_end_pin_and_finish_stay_on_the_reconciled_runout(self):
        path = self.routed * [1., -1.]
        frame = type("Frame", (), {"enu_to_geodetic": lambda self, e, n, u: (n, e, u)})()
        timing = {"start_m": 0., "finish_m": 40., "approach": [[-20., 0.]]}
        aligned, notes = stage(path, 3, frame, timing, [(self.road, 5.)])
        xy, line, after = aligned
        self.assertEqual(notes, [])
        np.testing.assert_array_equal(xy, self.road * [1., -1.])
        np.testing.assert_array_equal(line[-1], [-4., 20.])
        self.assertAlmostEqual(after["finish_m"], 10. + 1.5 * np.hypot(20.,4.))
        self.assertEqual(after["approach"], timing["approach"])

    def test_no_shortcut_between_hairpin_legs_or_change_within_lane(self):
        for rise in (0.25, 30.):
            road = self.road.copy()
            road[2, 1] = rise
            xy, _, _ = follow(self.routed, [(road, 5.)])
            np.testing.assert_array_equal(xy, self.routed)

    def test_redrawn_road_is_followed_to_an_anchor_on_the_road_it_joins(self):
        # Le Dévoluy, D 117 (2026-12-09): OpenStreetMap redrew it after the Overture release. The drawn road leaves its
        # last anchor, ends at a junction the redraw also moved, and its continuation has a single anchor.
        before = np.array([[-20., 0.], [0., 0.], [100., 0.], [110., 1.]])
        after = np.array([[110., 1.], [150., 0.], [170., 0.]])
        routed = np.array([[-20., 0.], [0., 0.], [50., 6.], [100., 0.], [110., -1.], [150., 0.], [170., 0.]])
        xy, _, notes = follow(routed, [(before, 8.), (after, 8.)])
        np.testing.assert_array_equal(xy, np.delete(routed, 2, axis=0))
        self.assertEqual(notes, [])

    def test_two_drawn_roads_between_the_anchors_leave_the_route_and_say_so(self):
        routed = np.array([[-20., 0.], [0., 0.], [50., 6.], [100., 0.], [120., 0.]])
        left = np.array([[-20., 0.], [0., 0.], [100., 0.], [120., 0.]])
        right = np.array([[0., 0.], [50., 12.], [100., 0.]])
        xy, _, notes = follow(routed, [(left, 8.), (right, 8.)])
        np.testing.assert_array_equal(xy, routed)
        self.assertEqual(len(notes), 1)
        self.assertIn("two drawn roads", notes[0])

    def test_a_drawn_road_too_far_for_the_same_road_leaves_the_route_and_says_so(self):
        road = self.road.copy()
        road[2, 1] = 30.
        xy, _, notes = follow(self.routed, [(road, 5.)])
        np.testing.assert_array_equal(xy, self.routed)
        self.assertEqual(len(notes), 1)
        self.assertIn("too far", notes[0])


    def test_route_on_the_asphalt_without_room_for_the_car_follows_the_drawn_road(self):
        # Le Dévoluy, 6382 m: 2.8 m beside the centreline of a 6.5 m road, 0.4 m from its edge; the AI needs 1 m.
        xy, _, notes = follow(self.routed, [(self.road, 9.)])
        np.testing.assert_array_equal(xy, self.road)
        self.assertEqual(notes, [])

if __name__ == "__main__":
    unittest.main()
