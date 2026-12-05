"""The two approaches to a short bridge across an unresolved crest or hollow."""
import os
import sys
import unittest
from unittest.mock import patch

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import grading
import roads
from test_roads import FRAME


class BridgeCrestTest(unittest.TestCase):
    def terrain(self, x):
        # A steep terrain ridge where one coarse DEM pixel contains the deck and both road ends.
        return 100. + .08 * x + 12. * np.maximum(0., 1. - np.abs(x - 6.) / 32.)

    def parts(self, x):
        lat, lon, _ = FRAME.enu_to_geodetic(x, np.zeros(len(x)), 0.)
        return np.c_[lon, lat], roads.Spec(8., "paved", False, "primary")

    def elev(self, lat, lon):
        x, _, _ = FRAME.geodetic_to_enu(lat, lon, np.zeros(len(lat)))
        return self.terrain(x)

    def assert_continuous_profile(self):
        length = 12.
        d = np.arange(0., 162., 2.)
        near, far = self.terrain(-d), self.terrain(length + d)
        jf = grading.joint_banks(near, far, length, coarse=True)
        for side, x in enumerate([-d[::-1], length + d]):
            at = 1 - side
            abut, across = [False, False], [None, None]
            abut[at], across[at] = True, (jf, side) if jf is not None else None
            plan, = grading.plan_roads(FRAME, [self.parts(x)], self.elev, abut=[abut], across=[across], cuts=False)
            xall = np.arange(-160., 174., 2.)
            full, = grading.plan_roads(FRAME, [self.parts(xall)], self.elev, cuts=False)
            # Across the short span the interpolation of the terrain samples misses only its summit.
            np.testing.assert_allclose(plan.z, np.interp(plan.xy[:, 0], full.xy[:, 0], full.z), atol=.2)

    def test_short_coarse_bridge_follows_the_smoothed_continuous_road(self):
        self.assert_continuous_profile()

    def test_short_bridge_over_a_broad_coarse_depression_keeps_road_smoothing(self):
        # The road climbs across a stream. The DEM samples at both abutments
        # include its channel, so splitting the road pins both ends in the dip.
        self.terrain = lambda x: 100. + .04 * x - 3. * np.exp(-((x - 6.) / 20.) ** 2)
        self.assert_continuous_profile()

    def test_lidar_crest_long_span_and_single_steep_approach_keep_their_road_ends(self):
        d = np.arange(0., 162., 2.)
        near, far = self.terrain(-d), self.terrain(12. + d)
        from grading.profiles import AcrossDeckProfile
        for a, b, length, coarse in [(near, far, 12., False), (near, far, 100., True),
                                      (near, 105.+.08*d, 12., True)]:
            self.assertNotIsInstance(grading.joint_banks(a, b, length, coarse=coarse), AcrossDeckProfile)

    def test_mapped_underpasses_and_observations_take_precedence_on_coarse_ground(self):
        from grading.abutments import _Abutments
        from grading.profiles import AcrossDeckProfile
        import roadz

        class Planner(_Abutments):
            frame = FRAME

            def _coarse(self, key):
                return True

            def _cell_enu(self, key):
                return self.cell

        pl = Planner()
        pl.elev = self.elev
        span = np.array([[0., 0.], [12., 0.]])
        approaches = [np.array([[-160., 0.], [0., 0.]]), np.array([[12., 0.], [172., 0.]])]
        crossed = np.array([[6., -20.], [6., 20.]])
        for obstacle in (None, "road", "rail", "surveyed_ground", "surveyed_deck"):
            with self.subTest(obstacle=obstacle), patch.object(roadz, "PROVIDER") as provider:
                provider.enabled = True
                level_measured = {"surveyed_ground": 0, "surveyed_deck": 1}.get(obstacle)
                provider.observed.side_effect = lambda frame, xy, half, level: (
                    np.full(len(xy), 100.) if level == level_measured else None)
                ground = [(g, 4., "primary") for g in approaches]
                if obstacle == "road":
                    ground.append((crossed, 3., "residential"))
                pl.cell = {"ground": ground, "ground_ids": [("road", 0, 40., 10.)] * len(ground),
                           "rail_ground": [crossed] if obstacle == "rail" else []}
                self.assertEqual(isinstance(pl._joint_calc(span), AcrossDeckProfile), obstacle is None)


if __name__ == "__main__":
    unittest.main()
