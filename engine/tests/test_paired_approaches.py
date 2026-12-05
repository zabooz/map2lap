"""A ground strip between a bridge and a tunnel on one arm of a divided road."""
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import grading
from grading import tunnels
import roads
from test_roads import FRAME, features, rules


class PairedApproachesTest(unittest.TestCase):
    def pair(self, common=True):
        # Both one-way roads depart and rejoin at the same two map nodes.
        # The tunnel arm returns to a bridge well before the first node.
        feats = features([[(-60., 0.), (0., 0.), (36., 0.), (60., 0.)],
                          [(60., 0.), (36., 4.), (0., 4.), (-60., 0.)]], ["secondary"] * 2)
        feats.rules["connectors"] = rules([(0, "west", 0., 0.), (0, "east", 1., 1.),
                                           (1, "east", 0., 0.), (1, "west" if common else "other", 1., 1.)])
        s = np.arange(0., 37., 4.)
        low = grading.Plan(np.c_[s, 0*s], np.full(len(s), 100.), 6.5, (True, False), road_half=3.5)
        high = grading.Plan(np.c_[s[::-1], 0*s+4.], np.full(len(s), 101.4), 6.5, (False, True), road_half=3.5)
        low.portals[1] = np.array([[36., 3.5], [36., -3.5]])
        low.rid, high.rid = [grading.road_id(fid) for fid in feats.ids]
        spec = roads.Spec(7., "paved", False, "secondary", True, dir=1)
        tunnels.bind_paired_approaches(FRAME, feats, [spec, spec], list(zip(feats.ids, (low, high))))
        return low, high

    def test_both_carriageways_keep_their_road_levels_from_portal_to_deck(self):
        low, high = self.pair()
        for y, expected in [(0., 100.), (4., 101.4)]:
            x = np.arange(0., 32., .5)
            z = grading.grade_points(x, x*0+y, x*0+100., [low, high])
            np.testing.assert_allclose(z, expected, atol=.015)

    def test_two_wheel_tracks_on_each_carriageway_keep_their_road_plane(self):
        from fast import _ef
        from test_bridge_surfaces import top_at
        low, high = self.pair()
        low.road_half = high.road_half = 2.
        high.xy[:, 1] = 2.8

        def grade(xy):
            return 100. + 1.4*np.clip(xy[:, 1]/2.8, 0., 1.)

        # The portal lies in another tile. The same source plans are available on both sides.
        patches = roads.approach_faces([], [low, high], 2., grade)
        query = np.array([[16.3, y] for y in (-.8, .8, 2., 3.6)])
        grid = np.array([[16., -2.], [18., -2.], [18., 0.], [16., 0.],
                         [18., 2.], [16., 2.], [18., 4.], [16., 4.]])
        triangles = np.array([[0,1,2], [0,2,3], [3,2,4], [3,4,5], [5,4,6], [5,6,7]])
        vertices = np.column_stack([grid, grade(grid)])
        extra, faces, _ = _ef.structure_cut(vertices, triangles, np.empty((0,3)), np.empty((0,3)), .5,
                                            np.empty((0,3)), 4., approaches=patches)
        surface = (np.vstack([vertices, extra]), faces, None, ["road"], np.zeros(len(faces), int))
        np.testing.assert_allclose(top_at(surface, "road", query), [100.,100.,101.4,101.4], atol=.005)

    def test_one_shared_node_alone_does_not_bind_an_independent_road(self):
        low, _ = self.pair(common=False)
        self.assertEqual(low.fork_peers, [None, None])

class SplitWidthsTest(unittest.TestCase):
    def features(self, widths=(), lanes=None, turns=False):
        feats = features([[(-80., 0.),(-60.,0.)],
                          [(-60.,0.), (0.,0.), (60.,0.)],
                          [(60.,0.), (0.,4.), (-60.,0.)],
                          [(60.,0.),(80.,0.)]], ["secondary"] * 4, widths=widths,
                         flags=[(1, "is_bridge", .4, .6), (1, "is_tunnel", .7, .8),
                                (2, "is_bridge", .4, .6)])
        feats.rules["connectors"] = rules([(i, n, s, s) for i, ends in enumerate(
            [("a","west"), ("west","east"), ("east","west"), ("east","b")])
            for s,n in enumerate(ends)])
        feats.rules["oneway"] = rules([(1, 1.),(2, 1.)], "float")
        if lanes:
            feats.attrs["osm_lanes"] = np.array(lanes)
        if turns:
            feats.attrs["osm_turn_lanes"] = np.array([None, "through|right", None, None])
        return feats

    def test_split_structures_share_the_unbranched_through_carriageway(self):
        f = self.features()
        ground = roads.road_specs(f)
        np.testing.assert_allclose([s.width for s in ground], [8.,4.,4.,8.])
        self.assertEqual(roads.bridge_specs(f)[2].width,4.)
        self.assertEqual(roads.tunnel_specs(f)[1].width,4.)

    def test_undivided_width_measurements_determine_space_on_each_arm(self):
        f = self.features(widths=[(0, 10.), (3, 10.)])
        self.assertEqual(roads.bridge_specs(f)[1].width, 5.)

    def test_a_side_road_at_the_fork_prevents_lane_count_inference(self):
        f = self.features()
        f.attrs["class"][3] = "tertiary"
        self.assertEqual(roads.tunnel_specs(f)[1].width, 7.)

    def test_surveyed_and_lane_widths_stay_with_their_own_direction(self):
        f = self.features(widths=[(1,5.75)], lanes=[np.nan,np.nan,2,np.nan])
        expected = [5.75, roads.carriageway("secondary","paved",False,None,True,2)]
        self.assertEqual([s.width for s in roads.road_specs(f)[1:3]], expected)
        self.assertEqual([s.width for s in roads.bridge_specs(f)[1:3]], expected)

    def test_turn_lane_marks_pavement_wider_than_the_through_lane(self):
        f = self.features(turns=True)
        self.assertEqual(roads.bridge_specs(f)[1].width,7.)


if __name__ == "__main__":
    unittest.main()
