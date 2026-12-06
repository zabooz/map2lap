"""Wheel support inside neighbouring mountain-road pavements."""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import fast
import grading
import roads


class PavementEdgesTest(unittest.TestCase):
    def assert_surface(self, plans, terrain, queries, expected):
        patches = roads.approach_faces([], plans, 2., terrain)
        x, y = np.meshgrid(np.arange(-8., 10., 2.), np.arange(-8., 18., 2.))
        xy = np.column_stack((x.ravel(), y.ravel()))
        vertices = np.column_stack((xy, terrain(xy)))
        n = len(x[0])
        a = (np.arange(x.shape[0]-1)[:,None]*n + np.arange(n-1)).ravel()
        tris = np.vstack((np.c_[a,a+1,a+n+1],np.c_[a,a+n+1,a+n]))
        new, faces, _ = fast._ef.structure_cut(vertices, tris, np.empty((0,3)), np.empty((0,3)), .5,
                                               np.empty((0,3)), 4., approaches=patches)
        surface = np.vstack((vertices, new))[faces]
        for q, h in zip(queries, expected):
            hits = []
            for t in surface:
                spans = t[1:, :2] - t[0, :2]
                if abs(np.linalg.det(spans)) < 1e-10:
                    continue
                u,v = np.linalg.solve(spans.T,q-t[0,:2])
                if min(u,v,1-u-v)>=-1e-8:
                    hits.append(t[0,2]+u*(t[1,2]-t[0,2])+v*(t[2,2]-t[0,2]))
            self.assertTrue(hits)
            np.testing.assert_allclose(hits, h, atol=.02)

    def test_banked_switchback_shares_one_id_and_keeps_each_wheel_on_its_leg(self):
        x=np.arange(-16.,20.,4.)
        low=np.c_[x,np.full(len(x),.65)]
        high=np.c_[x[::-1],np.full(len(x),10.65)]
        plan=grading.Plan(np.vstack((low,high)),np.r_[np.full(len(x),100.),np.full(len(x),109.)],5.,road_half=2.75)
        plan.rid=73
        plan.bank=np.r_[np.full(len(x),.05),np.zeros(len(x))]
        def terrain(p):
            y=p[:,1]-.65
            return np.where(y<2.75,100.+.05*y,np.where(y<=7.25,100.+.05*2.75+(y-2.75)*8.8625/4.5,109.))
        self.assert_surface([plan],terrain,[[0.6,2.7],[.6,8.15]], [100.+.05*2.05,109.])

    def test_each_stripe_stays_on_its_leg_where_the_mapped_shoulders_overlap(self):
        # Serra: 8.44 m between two 8.6 m carriageways, with 6 m of retaining height.
        # The shoulders overlap in plan but the two 15 cm stripes still fit on their own levels.
        x = np.arange(-16., 20., 4.)
        low_y, high_y = .65, 9.09
        low = grading.Plan(np.c_[x, x*0.+low_y], x*0.+100., 6., road_half=4.3)
        high = grading.Plan(np.c_[x[::-1], x*0.+high_y], x*0.+106., 6., road_half=4.3)
        low.rid = high.rid = 29
        def terrain(points):
            y = points[:, 1] - low_y
            return 100. + np.clip((y - 3.1) / 2.24, 0., 1.) * 6.
        outside_stripe = 4.3 - roads.EDGE_LINE["inset"] + roads.EDGE_LINE["w"]/2
        joined = grading.Plan(np.vstack((low.xy, high.xy)), np.r_[low.z, high.z], 6., road_half=4.3)
        joined.rid = low.rid
        for plans in ([joined], [low, high], [high, low]):
            with self.subTest(pieces=len(plans), first_height=plans[0].z[0]):
                self.assert_surface(plans, terrain,
                                    [[.7, low_y+outside_stripe], [.7, high_y-outside_stripe],
                                     [.7, low_y], [.7, high_y]], [100., 106., 100., 106.])

    def test_unequal_half_widths_keep_both_outer_stripe_edges(self):
        # Both stripes fit with 4 cm to spare. Sharing the loss in proportion
        # to road width would put the wall through the wider road's stripe.
        x = np.arange(-16., 20., 4.)
        low_y, high_y = .65, .65+8.59
        low = grading.Plan(np.c_[x, x*0.+low_y], x*0.+100., 8., road_half=6.5)
        high = grading.Plan(np.c_[x[::-1], x*0.+high_y], x*0.+106., 4., road_half=2.5)
        low.rid = high.rid = 32
        def terrain(points):
            y = points[:, 1] - low_y
            return 100. + np.clip((y - 5.2) / 2.2, 0., 1.) * 6.
        shoulder = roads.EDGE_LINE["inset"] - roads.EDGE_LINE["w"]/2
        self.assert_surface([low, high], terrain,
                            [[.7, low_y+low.road_half-shoulder], [.7, high_y-high.road_half+shoulder]],
                            [100., 106.])

    def test_bank_between_switchback_edges_meets_both_pavements_without_teeth(self):
        # A diagonal Irohazaka bank is three metres wide. The lattice crosses its
        # lower and upper lips at different stations along otherwise straight roads.
        axis = np.array([.8, .6])
        normal = np.array([-.6, .8])
        stations = np.arange(-16., 21., 4.)
        spacing, half = 8.6, 2.75
        low = grading.Plan(stations[:, None]*axis, stations*0.+100., 5., road_half=half)
        high = grading.Plan(stations[::-1, None]*axis+spacing*normal, stations*0.+105., 5., road_half=half)
        low.rid = high.rid = 32

        def terrain(points):
            # The continuous grading has already begun blending toward the higher road
            # inside each carriageway. The corrected lips move back onto their own roads.
            return 100. + 5.*np.clip((points @ normal-1.6)/(spacing-3.2), 0., 1.)

        offsets = np.array([half, half+.25, spacing-half-.25, spacing-half])
        sites = np.arange(-2., 2.1, .5)[:, None, None]*axis + offsets[None, :, None]*normal
        expected = 100. + 5.*(offsets-half)/(spacing-2.*half)
        self.assert_surface([low, high], terrain, sites.reshape(-1, 2), np.tile(expected, len(sites)))
        banks = []
        all_faces = roads.approach_faces([], [low, high], 2., terrain, bank_faces=banks)
        self.assertTrue(banks)
        bank = np.vstack(banks)
        across = bank[:, :2] @ normal
        self.assertGreaterEqual(across.min(), half-1e-8)
        self.assertLessEqual(across.max(), spacing-half+1e-8)
        # The cutter takes the first patch at a point. Both road lips take
        # precedence if a slanted or sharply turning bank overlaps their corners.
        np.testing.assert_array_equal(all_faces[-len(bank):], bank)

    def test_shelf_meets_the_original_ground_around_a_tight_return_only(self):
        # The inner edge winds around a radius smaller than one lattice cell
        # on this 4.3 m return. The last row of the straight shelf is angled
        # into the apex and must meet the existing ground at its curved tip.
        x = np.arange(-16., 1., 4.)
        low, high = np.c_[x, x*0.], np.c_[x[::-1], x*0.+8.6]
        angles = np.linspace(-np.pi/2., np.pi/2., 5)
        bend = np.c_[4.3*np.cos(angles), 4.3*(1.+np.sin(angles))]
        xyz = np.vstack((low, bend[1:-1], high))
        levels = np.r_[x*0.+100., 100.+5.*np.arange(1,4)/4., x*0.+105.]
        joined = grading.Plan(xyz, levels, 5., road_half=2.75)
        joined.rid = 32
        def terrain(points):
            return 100. + 5.*np.clip((points[:, 1]-1.6)/5.4, 0., 1.)
        tip = [-.11928, 2.92045]  # 2.75 m toward the inside of the last facing row
        self.assert_surface([joined], terrain, [tip, [-6., 2.75]],
                            [float(terrain(np.asarray([tip]))[0]), 100.])
        # A map-way end at a straight shelf is not a turn. In particular the
        # high side of a retaining wall must not creep back into its stripe.
        low = grading.Plan(np.c_[np.arange(-16., 21., 4.), np.zeros(10)], np.full(10,100.), 5., road_half=2.75)
        high = grading.Plan(high, x*0.+105., 5., road_half=2.75)
        low.rid = high.rid = 32
        self.assert_surface([low, high], terrain, [[0., 2.75]], [100.])

    def test_superposed_stripes_keep_the_graded_transition(self):
        x = np.arange(-16., 20., 4.)
        low = grading.Plan(np.c_[x, x*0.], x*0.+100., 6., road_half=4.3)
        high = grading.Plan(np.c_[x[::-1], x*0.+7.8], x*0.+106., 6., road_half=4.3)
        low.rid = high.rid = 32
        def terrain(points):
            return 100. + np.clip((points[:, 1] - 3.) / 1.8, 0., 1.) * 6.
        # Both drawn stripes occupy the same interval. Keep the existing central
        # lattice vertex on the slope, while both road centres retain their heights.
        queries = np.array([[0., 4.], [0., 0.], [0., 7.8]])
        self.assert_surface([low, high], terrain, queries, terrain(queries))

    def test_secondary_above_service_road_obeys_their_shared_cut(self):
        x=np.arange(-16.,20.,4.)
        y=np.full(len(x),.65)
        cut=np.full((len(x)-1,6),np.nan)
        cut[:,0]=3.75   # The planner recorded a between-road cut; there is no separate cutting top.
        upper=grading.Plan(np.c_[x,y],np.full(len(x),1658.5),6.,cut=cut,road_half=5.)
        lower=grading.Plan(np.c_[x[::-1],y+7.5],np.full(len(x),1655.9),4.,road_half=2.75)
        upper.rid,lower.rid=1,2
        def terrain(p):
            return np.where(p[:,1]<4.40,1658.5,1655.9)
        self.assert_surface([upper,lower],terrain,[[.8,4.10],[.8,6.0]], [1658.5,1655.9])

    def test_level_or_crossing_roads_do_not_constrain_the_surface(self):
        x = np.arange(-12., 16., 4.)
        base = grading.Plan(np.c_[x, x*0.], x*0.+100., 4., road_half=3.)
        near = grading.Plan(np.c_[x, x*0.+8.], x*0.+100.3, 4., road_half=3.)
        crossing = grading.Plan(np.c_[x*0.+2., x], x*0.+105., 4., road_half=3.)
        def no_samples(_):
            self.fail("there are no parallel road levels to sample")
        self.assertEqual(len(roads.approach_faces([], [base, near, crossing], 2., no_samples)), 0)

    def test_adjacent_tile_boxes_share_identical_surface_across_the_seam(self):
        x = np.arange(-37., 39., 3.73)
        y = np.full(len(x), .65)
        plans = [grading.Plan(np.c_[x, y], x*.025+100., 4., road_half=2.75),
                 grading.Plan(np.c_[x, y+10.], x*.025+109., 4., road_half=2.75)]
        for plan in plans:
            plan.rid = 42
        def terrain(xy):
            return 100.+xy[:,0]*.025+np.clip((xy[:,1]-.65-2.75)/4.5, 0., 1.)*9.
        def seam(box):
            triangles = roads.approach_faces([], plans, 2., terrain, box=box).reshape(-1,3,3)
            crosses = (triangles[:,:,0].min(axis=1)<=0.) & (triangles[:,:,0].max(axis=1)>=0.)
            return triangles[crosses]
        left, right = seam((-25., -10., 0., 21.)), seam((0., -10., 25., 21.))
        self.assertGreater(len(left), 0)
        np.testing.assert_allclose(left, right, rtol=0., atol=1e-10)


if __name__ == "__main__":
    unittest.main()
