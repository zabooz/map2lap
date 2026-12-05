"""Height probes must not turn collapsed OBJ triangles into driving surfaces."""
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools'))
import measure
import check


def strip(x0, x1, z0, z1, h0, h1):
    """Two road triangles spanning x0..x1 with edge heights h0 and h1. Pure."""
    a, b = [x0, h0, z0], [x1, h0, z0]
    c, d = [x1, h1, z1], [x0, h1, z1]
    return [[a, b, d], [d, b, c]]


class RegisteredRoutes(unittest.TestCase):
    def test_irohazaka_identifiers_follow_the_driving_direction(self):
        routes = json.loads(Path(measure.TEST_TRACKS).read_text(encoding="utf-8"))
        for direction in ("uphill", "downhill"):
            with self.subTest(direction=direction):
                entry = routes[f"irohazaka_{direction}"]
                self.assertEqual(entry["title"], f"Irohazaka {direction.title()}")
                # Lake Chūzenji is the higher, western end of both routes.
                westbound = entry["points"][-1][1] < entry["points"][0][1]
                self.assertEqual(westbound, direction == "uphill")


class HeightProbe(unittest.TestCase):
    def test_collapsed_triangle_covers_no_area(self):
        tri = np.array([[[0., 8., 0.], [0., 8., 0.], [0., 8., 0.]]])
        hits = measure._heights(tri, np.array([True]), np.array([2.]), np.array([3.]))
        self.assertEqual(len(hits[0][0]), 0)

    def test_vertical_face_is_not_a_floor(self):
        tri = np.array([[[0., 0., 0.], [1., 0., 0.], [1., 8., 0.]]])
        hits = measure._heights(tri, np.array([True]), np.array([.5]), np.array([0.]))
        self.assertEqual(len(hits[0][0]), 0)

    def test_valid_floor_is_kept_among_collapsed_faces(self):
        tri = np.array([[[0., 8., 0.]] * 3, [[0., 2., 0.], [4., 2., 0.], [0., 2., 4.]]])
        hits = measure._heights(tri, np.array([False, True]), np.array([1.]), np.array([1.]))
        np.testing.assert_array_equal(hits[0][0], [2.])
        np.testing.assert_array_equal(hits[0][1], [True])


class LanesAcross(unittest.TestCase):
    """measure.lane_mask: the lanes measured across the carriageway's whole width, inside its edges."""

    W = np.arange(-15, 16)

    def lanes(self, lo, hi):
        mask = measure.lane_mask(self.W, np.array([lo]), np.array([hi]))
        return list(self.W[mask[:, 0]])

    def test_a_wide_road_to_its_edges(self):
        # (Sotschi's 11 m trunk road: its edge steps at a deck's joint lay at 4.5 m, outside -2..+2 m)
        self.assertEqual(self.lanes(-5.5, 5.5), list(range(-5, 6)))

    def test_a_narrow_road_stays_off_its_verge(self):
        self.assertEqual(self.lanes(-2.0, 2.5), [-1, 0, 1, 2])

    def test_no_carriageway_found_the_two_lanes_around_the_line(self):
        self.assertEqual(self.lanes(0.0, 0.0), [-2, -1, 0, 1, 2])

    def test_a_junction_does_not_widen_the_route_s_road(self):
        # (Sotschi 3467-3474 m: the asphalt grew from 5.5 to 9 m where a side road joins, falling away 27 % across)
        lo, hi = np.full(101, -5.5), np.full(101, 4.5)
        lo[40:48] = -9.0
        lo2, hi2 = measure.route_road(lo, hi)
        np.testing.assert_array_equal(lo2, np.full(101, -5.5))
        np.testing.assert_array_equal(hi2, hi)

    def test_a_road_growing_wider_for_good_is_followed(self):
        lo, hi = np.full(101, -3.0), np.r_[np.full(50, 3.0), np.full(51, 5.0)]
        _lo, hi2 = measure.route_road(lo, hi)
        self.assertEqual(hi2[90], 5.0)

    def test_warp_excludes_a_side_bridge_but_detects_a_ridge_on_the_route(self):
        # A short bridge falls away from the route on the left at Daluis.
        branch = strip(17., 21., -11., -3.25, -1.5, 0.)
        px = np.arange(40.)
        zero = np.zeros_like(px)
        for ridge in (0., .4):
            road = strip(-1., 40., -3., 0., 0., ridge) + strip(-1., 40., 0., 3., ridge, 0.)
            tri = np.asarray(road + branch)
            warp, _, _, _ = measure._across(tri, np.ones(len(tri), bool), tri, px, zero, zero, zero + 1, zero + ridge)
            self.assertAlmostEqual(warp[19], warp[10])
            if ridge:
                self.assertGreater(warp[19], .15)

    def test_short_section_on_a_bridge_uses_the_same_road_as_the_whole_route(self):
        triangles, names, decks, painted = [], [], [], []

        def surface(name, faces):
            triangles.extend(faces)
            names.extend([name] * 2)
            decks.extend(["deck" in name] * 2)
            if name.startswith("1ROAD"):
                painted.extend(faces)

        for x in range(0, 400, 5):
            bridge = 40 <= x < 370
            surface("1ROAD_deck_A" if bridge else "1ROAD_ground_A", strip(x, x + 5, -3., 3., 0., 0.))
            if bridge:
                surface("1GRAVEL_ground_A", strip(x, x + 5, -3., 3., -2., -2.))
        surface("1ROAD_deck_B", strip(254., 259., -10., -3.25, -1.5, 0.))
        parts = (np.array(triangles), np.array(decks), np.array(names)), np.array(painted), np.empty((0, 3))
        with patch.object(measure, "_route", return_value=np.array([[0., 0.], [400., 0.]])), \
             patch.object(measure, "_track_parts", return_value=parts):
            result = measure.measure("route", 255., 259.)
        self.assertEqual(result["off_road_m"], 0)
        self.assertEqual(result["max_warp"], 0.)
        self.assertEqual(result["length_m"], 400)

    def test_a_lane_on_a_banked_deck_follows_its_inner_neighbour(self):
        # (Sotschi 12035 m: 4-5 m out on a deck banked 8 %, the ground under it lay nearer the line's height than the deck)
        W = np.arange(0, 5)
        hits = [(np.array([0.08 * w, 0.08 * w - 0.62]), np.array([True, False])) for w in W]    # one metre, per lane
        H = measure.lanes_across(hits, np.ones((5, 1), bool), W, np.array([0.0]))
        np.testing.assert_allclose(H[:, 0], 0.08 * W)

    def test_a_lane_starting_on_a_deck_rides_the_deck(self):
        # (a lane where the road first grows wide enough on a bridge: its lowest surface is the ground under the deck)
        on_deck = (np.array([8.8, 10.0]), np.array([False, True]))
        h, deck = measure._lane([on_deck, on_deck], near=np.array([10.0, 10.0]))
        np.testing.assert_array_equal(h, [10.0, 10.0])
        np.testing.assert_array_equal(deck, [True, True])


class SurfaceKinds(unittest.TestCase):
    """measure.surface_kind: what an object is to the measuring, the same in OBJ parts and an installed kn5."""

    def test_terrain_deck_and_floor(self):
        self.assertEqual(measure.surface_kind("1ROAD_ground_5_-14"), (True, False, False, False))
        self.assertEqual(measure.surface_kind("1ROAD_deck_asphalt_5_5"), (True, True, False, True))
        self.assertEqual(measure.surface_kind("1WALL_deck_con_01_2_5_-14"), (True, False, True, False))

    def test_an_auto_stitch_surface_is_the_road_s_own(self):
        # (an Auto-Stitch build drives its stitched surface; the cut source faces under it have no area)
        self.assertEqual(measure.surface_kind("1ROAD_stitch_3"), (True, False, False, True))

    def test_paint_and_others(self):
        self.assertEqual(measure.surface_kind("nocol_road_asphalt_5_5"), (False, False, False, True))
        self.assertEqual(measure.surface_kind("1WALL_tunnel_5_5"), (False, False, False, False))


class AreaReference(unittest.TestCase):
    def test_counts_bridge_decks_and_building_faces_without_a_route(self):
        parts = [('1ROAD_deck_asphalt_0_0', 12), ('1WALL_deck_con_0_0', 8),
                 ('nocol_bld_fac_01_0_0', 25), ('nocol_bld_roof_0_0', 10),
                 ('1ROAD_ground_0_0', 100)]
        self.assertEqual(measure.area_part_counts(parts),
                         {'bridge_triangles': 20, 'building_triangles': 35})

    def test_the_check_build_accepts_area_tests(self):
        self.assertEqual(check.build_inputs({'area': [1, 2, 3, 4], 'width': 100}),
                         ([], 100, {'area': [1, 2, 3, 4]}))
        self.assertEqual(check.build_inputs({'points': [[1, 2], [3, 4]], 'width': 80}),
                         ([[1, 2], [3, 4]], 80, {}))


if __name__ == '__main__':
    unittest.main()
