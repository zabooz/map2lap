"""Ground across the two carriageways of a mountain switchback."""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import grading


class HairpinTest(unittest.TestCase):
    def legs(self, rise, split):
        x = np.arange(0., 62., 2.)
        low = np.c_[x, np.zeros(len(x))]
        high = np.c_[x[::-1], np.full(len(x), 8.5)]
        low_z = np.full(len(x), 100.)
        high_z = low_z + rise
        parts = [(low, low_z), (high, high_z)] if split else [(np.vstack([low, high]), np.r_[low_z, high_z])]
        plans = [grading.Plan(xy, z, 7., road_half=4.) for xy, z in parts]
        for plan in plans:
            plan.rid = 42
        return plans

    def test_both_legs_of_one_road_keep_their_road_surface(self):
        # Serra's two plans and Irohazaka's single plan have the same road ID on both levels.
        y = np.array([-3., 0., 3., 5.5, 8.5, 11.5])
        for split in [False, True]:
            with self.subTest(split=split):
                result = grading.grade_points(np.full(len(y), 20.), y, np.full(len(y), 103.), self.legs(6., split))
                np.testing.assert_allclose(result, [100.] * 3 + [106.] * 3, atol=.02)

    def test_nearby_legs_still_blend_on_level_pavement(self):
        y = np.linspace(0., 8.5, 35)
        z = grading.grade_points(np.full(len(y), 20.), y, np.full(len(y), 100.), self.legs(.3, False))
        self.assertTrue(np.all(np.diff(z) >= -1e-6))
        self.assertLess(np.max(np.diff(z)), .02)
        self.assertAlmostEqual(z[len(y) // 2], 100.15, places=3)

    def test_at_grade_crossing_of_one_road_keeps_its_blend(self):
        x = np.arange(-40., 42., 2.)
        roads = [grading.Plan(np.c_[x, x * 0.], 100. + .12 * x, 6., road_half=4.),
                 grading.Plan(np.c_[x * 0., x], 100. - .1 * x, 6., road_half=4.)]
        x, y = np.meshgrid(np.arange(-6., 6.5, .5), np.arange(-6., 6.5, .5))
        def surface():
            return grading.grade_points(x.ravel(), y.ravel(), np.full(x.size, 100.), roads)
        reference = surface()
        for road in roads:
            road.rid = 42
        np.testing.assert_allclose(surface(), reference, atol=.01, rtol=0.)


if __name__ == "__main__":
    unittest.main()
