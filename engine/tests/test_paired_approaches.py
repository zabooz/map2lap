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

    def test_one_shared_node_alone_does_not_bind_an_independent_road(self):
        low, _ = self.pair(common=False)
        self.assertEqual(low.fork_peers, [None, None])


if __name__ == "__main__":
    unittest.main()
