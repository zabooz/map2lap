"""Earthworks of a side road meeting a sloping through carriageway."""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import grading


class JunctionCutTest(unittest.TestCase):
    def test_side_road_cut_gives_way_with_its_road(self):
        x = np.arange(-40., 41., 4.)
        main = grading.Plan(np.c_[x, x * 0.], 100. + .25 * x, 8., road_half=5.)
        main.rid = 1
        y = np.arange(0., 41., 4.)
        cuts = np.tile([7., 102., 14., 7., 102., 14.], (len(y) - 1, 1))
        branch = grading.Plan(np.c_[y * 0., y], 100. - .25 * y, 3., road_half=2., cut=cuts)
        branch.rid = 2
        branch.free = True, False
        x, y = np.meshgrid(np.arange(-14., 14.1, .5), [0., 1.5, 3., 4.5])
        x, y = x.ravel(), y.ravel()
        base = 97. + .25 * x
        through = grading.grade_points(x, y, base, [main])
        for plans in ([main, branch], [branch, main]):
            np.testing.assert_allclose(grading.grade_points(x, y, base, plans), through, atol=.01, rtol=0.)
        # Beyond the junction the branch still cuts a terrace into the hillside.
        x, y, base = np.array([10.]), np.array([18.]), np.array([97.])
        terrace = grading.grade_points(x, y, base, [main, branch])
        self.assertGreater(terrace[0], base[0] + 1.)


if __name__ == "__main__":
    unittest.main()
