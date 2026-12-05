"""The car body must fit across the full route and between consecutive stations."""
import sys
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "src")]
from track import aicorridor


def strip(x0, x1, z0, z1, y=0.):
    """Two upward-facing triangles of a horizontal strip at y. Pure."""
    return np.array([[[x0, y, z0], [x1, y, z1], [x1, y, z0]],
                     [[x0, y, z0], [x0, y, z1], [x1, y, z1]]])


class RoadPrism(unittest.TestCase):
    def test_vertical_face_crossing_the_car_without_a_vertex_inside(self):
        floor = np.array([[0, 100, -4], [2, 100, -4], [1, 100, 4.]])
        walls = np.array([[[1, 96, -8], [1, 96, 8], [1, 108, 0]],
                          [[1, 90, -8], [1, 94, 8], [1, 92, 0]],
                          [[1, 103, -8], [1, 103, 8], [1, 108, 0]],
                          [[1, 99, 5], [1, 104, 7], [1, 99, 7]]])
        rows, points = aicorridor.prism_contacts(floor, walls, 0.04, 2.)
        np.testing.assert_array_equal(rows, [0])
        self.assertAlmostEqual(points[0, 1], 102.)

    def test_polygon_distinguishes_contact_inside_one_side_of_a_tile_triangle(self):
        floor = np.array([[0., 0, 0], [1., 0, 0], [0, 0, 1.]])
        wall = np.array([[[.25, -2., -2.], [.25, -2., 4.], [.25, 4., 1.]]])
        ids, polygon = aicorridor.prism_contacts(floor, wall, .04, 2., polygons=True)
        np.testing.assert_array_equal(ids, [0])
        np.testing.assert_allclose(polygon[0, :, 0], .25)
        np.testing.assert_allclose([polygon[0, :, 2].min(), polygon[0, :, 2].max()], [0., .75], atol=1e-10)
        self.assertAlmostEqual(polygon[0, :, 1].min(), .04)
        self.assertAlmostEqual(polygon[0, :, 1].max(), 2.)

    def test_clearance_follows_banked_and_sloping_road_at_the_contact(self):
        floor = np.array([[0, 90., 0], [4, 94., 0], [0, 92., 4]])
        below = floor - [0, 1, 0]
        body = floor + [0, 1, 0]
        invalid = np.zeros((3, 3))
        rows, points = aicorridor.prism_contacts(np.array([floor, floor, invalid]),
                                                  np.array([below, body, body]), .04, 2.)
        np.testing.assert_array_equal(rows, [1])
        x, y, z = points[0]
        self.assertAlmostEqual(y - (90 + x + z / 2), 1.)


class FullCarriageway(unittest.TestCase):
    def test_built_edge_mark_supersedes_a_wider_map_and_ignores_the_other_level(self):
        import road_obstacles
        path = np.array([[0., 0.], [1., 0.]])
        normal = np.array([[0., 1.], [0., 1.]])
        marks = [('nocol_road_edge_dirt', strip(-1., 2., 4.22, 5.82, 0.)),
                 ('nocol_road_paint', np.concatenate([strip(-1., 2., 3.92, 4.07, 0.), strip(-1., 2., 3., 3.15, 5.)]))]
        lo, hi = road_obstacles.lane_limits(path, normal, np.zeros(2), np.full(2,-5.), np.full(2,5.), marks)
        np.testing.assert_allclose(hi, [3.92, 3.92])
        np.testing.assert_allclose(lo, [-5., -5.])

    def test_raised_deck_or_other_physical_surface_can_enter_the_lower_lane(self):
        import road_obstacles
        self.assertTrue(road_obstacles.blocker('1ROAD_deck_asphalt_0_0'))
        self.assertTrue(road_obstacles.blocker('1GRASS_raised_island'))
        self.assertFalse(road_obstacles.blocker('nocol_building'))
        self.assertFalse(road_obstacles.blocker('1ROAD_ground_0_0'))

    def test_missing_outer_floor_is_partially_checked_and_absent_floor_is_unmeasured(self):
        import road_obstacles
        stations = np.array([3., 4., 5., 6., 6.4])
        heights = np.zeros((5, 3))
        heights[2, -1] = np.nan
        heights[3:] = np.nan
        checked = road_obstacles.coverage(stations, heights)
        self.assertAlmostEqual(checked["full"], 1.)
        self.assertAlmostEqual(checked["partial"], 1.)
        self.assertAlmostEqual(checked["missing"], 1.4)
        self.assertEqual(checked["gaps"], [(4., 5., "partial"), (5., 6.4, "missing")])

    def test_painted_terrain_supplies_missing_width_and_bounds_an_overwide_map(self):
        import road_obstacles
        path = np.array([[0.,0.], [1.,0.], [2.,0.]])
        side = np.array([[0.,1.]] * 3)
        def paint(xz):
            return ((xz[:,1] >= -3) & (xz[:,1] <= 4)).astype(int)
        lo, hi = road_obstacles.painted_limits(path, side, np.array([0.,-5.,-6.]), np.array([0.,5.,6.]),
                                               np.array([True,True,False]), paint, 10.)
        np.testing.assert_allclose(lo, [-3., -3., -6.], atol=.126)
        np.testing.assert_allclose(hi, [4., 4., 6.], atol=.126)

    def test_two_edge_stripes_still_bound_the_lane_above_a_falling_verge(self):
        import road_obstacles
        path = np.array([[0., 0.], [1., 0.]])
        normal = np.array([[0., 1.], [0., 1.]])
        marks = [('nocol_road_edge_dirt', strip(-1., 2., 4.22, 5.82, -1.25)),
                 ('nocol_road_paint', np.concatenate([strip(-1., 2., 3.92, 4.07, 0.), strip(-1., 2., -4.07, -3.92, .1)]))]
        lo, hi = road_obstacles.lane_limits(path, normal, np.zeros(2), np.full(2,-5.), np.full(2,5.), marks)
        np.testing.assert_allclose(hi, [3.92, 3.92])
        np.testing.assert_allclose(lo, [-3.92, -3.92])

    def test_draped_edge_is_confirmed_by_its_continuation_on_the_road(self):
        import road_obstacles
        path = np.column_stack([np.arange(5.), np.zeros(5)])
        side = np.tile([0., 1.], (5, 1))
        stripes = np.concatenate([strip(-.1, 1.5, 3.92, 4.07), strip(1.5, 2.5, 3.92, 4.07, -1.9), strip(2.5, 4.1, 3.92, 4.07),
                                  strip(-.1, 4.1, -4.07, -3.92), strip(-.1, 4.1, 3.32, 3.47, -4.)])
        lo, hi = road_obstacles.lane_limits(path, side, np.zeros(5), np.full(5,-5.), np.full(5,5.),
                                             [('nocol_road_paint_test', stripes)])
        np.testing.assert_allclose(hi, [3.92] * 5)

    def test_one_visible_terrain_edge_does_not_establish_a_full_width(self):
        import road_obstacles
        path = np.array([[0., 0.], [1., 0.]])
        side = np.tile([0., 1.], (2, 1))
        def paint(xz):
            return np.int8(xz[:, 1] > -3.)
        lo, hi = road_obstacles.painted_limits(path, side, np.zeros(2), np.zeros(2),
                                               np.ones(2, bool), paint, 10.)
        self.assertFalse(((hi > lo) & (hi >= 0)).any())

    def test_entire_draped_strip_continues_between_visible_ends(self):
        import road_obstacles
        path = np.column_stack([np.arange(12.), np.zeros(12)])
        side = np.tile([0., 1.], (12, 1))
        stripes = np.concatenate([strip(-.1, 1.5, 3.92, 4.07), strip(1.5, 9.5, 3.92, 4.07, -1.15), strip(9.5, 11.1, 3.92, 4.07),
                                  strip(-.1, 11.1, -4.07, -3.92)])
        lo, hi = road_obstacles.lane_limits(path, side, np.zeros(12), np.full(12,-5.), np.full(12,5.),
                                             [('nocol_road_paint_test', stripes)])
        np.testing.assert_allclose(hi, [3.92] * 12)

    def test_exported_timing_gate_outside_tile_files_is_checked_in_obj(self):
        import tempfile
        from unittest.mock import patch
        import measure
        parts = 'out/tracks/sample/obj/parts'
        with tempfile.TemporaryDirectory() as folder, patch.object(measure, 'HERE', folder):
            directory = Path(folder) / parts
            directory.mkdir(parents=True)
            (directory / 'gates.obj').write_text('o 1WALL_gate\nv 0 0 0\nv 0 1 0\nv 1 0 0\nvt 0 0\nf 1/1 2/1 3/1\n')
            meshes = []
            measure._track_parts('sample', (-2, -2, 2, 2), obstacles=meshes, markers=[])
            self.assertEqual([name for name, tri in meshes], ['1WALL_gate'])

    def test_edge_sidewalk_bounds_an_unlined_road_but_an_island_does_not(self):
        import road_obstacles
        path = np.column_stack([np.arange(5.), np.zeros(5)])
        side = np.tile([0., 1.], (5, 1))
        marker = '1KERB_walkcol_kerbstone_1_2'
        walks = np.concatenate([strip(-1., 6., 3.64, 5.2, .15), strip(-1., 6., -3.7, -3.2, .15)])
        lo, hi = road_obstacles.lane_limits(path, side, np.zeros(5), np.full(5,-4.), np.full(5,4.),
                                             [(marker, walks)])
        self.assertTrue(road_obstacles.marker(marker))
        np.testing.assert_allclose(hi, [3.64] * 5)
        np.testing.assert_allclose(lo, [-4.] * 5)
        lines = strip(-1., 6., 3.9, 4.)
        _, marked = road_obstacles.lane_limits(path, side, np.zeros(5), np.full(5,-4.), np.full(5,4.),
                                               [(marker, walks), ('nocol_road_paint_test', lines)])
        np.testing.assert_allclose(marked, [3.9] * 5)

    def test_curbside_car_must_fit_the_actual_bay_and_leave_the_travel_lane_clear(self):
        import road_obstacles
        car = np.array([[-2., 0., 1.8], [2., 0., 3.7], [2., 1.4, 3.7], [-2., 1.4, 1.8]])
        spot = [0., -2.75, 0., 0.]  # ENU, curb 1.25 m to its right.
        curb = strip(-8., 8., 4., 5.5, .15)
        def parked(points=car, bay=spot, edge=4., kerb=curb):
            return road_obstacles.in_curb_bay(points, bay, np.array([0., 0., 0.]), np.array([0., 1.]),
                                              -4., edge, kerb)
        self.assertTrue(parked())
        self.assertFalse(parked(car - [0., 0., .2]))  # Still in the 2.5 m space, protrudes into traffic.
        self.assertFalse(parked(car + [2., 0., 0.]))  # Nose extends past the actual marked space.
        self.assertFalse(parked(edge=3.5))            # A painted travel edge precedes the sidewalk.
        self.assertFalse(parked(bay=[0., -2.75, 6., 0.]))
        self.assertFalse(parked(kerb=curb + [0., 4., 0.]))
        # The body's complete footprint can belong to a bay even when the route passes beneath it.
        self.assertFalse(road_obstacles.in_curb_bay(car, spot, np.array([0., -1.5, 0.]), np.array([0., 1.]),
                                                    -4., 4., curb))

    def test_parapet_at_exact_abutment_uses_its_own_built_deck_edge(self):
        import road_obstacles
        line = np.array([[0., 0., 0.], [2., 0., 0.]])
        deck = strip(0., 2., -4.95, 4.95)
        cap = np.array([[[1.8, .14, 4.57], [2., .13, 4.57], [2., .18, 4.95]]])
        def on_shelf(wall=cap, actual=deck, y=0., across=np.array([0., 1.])):
            return road_obstacles.on_deck_shelf(wall, [(line, 9.)], actual, np.array([2.02, y, 0.]), across)
        self.assertTrue(on_shelf())
        self.assertFalse(on_shelf(cap - [0., 0., .20]))  # A wall entering the actual 9-m-wide road.
        self.assertFalse(on_shelf(actual=strip(0., 2., -5.95, 5.95)))  # The editor changed the deck.
        self.assertFalse(on_shelf(y=-1.))
        self.assertFalse(on_shelf(across=np.array([1., 0.])))

    def test_slab_extension_supporting_a_parapet_is_outside_the_lanes(self):
        import road_obstacles
        path = np.array([[0., 0.], [1., 0.]])
        side = np.array([[0., 1.], [0., 1.]])
        deck = np.array([[[-1., 0., -4.45], [2., 0., -4.45], [2., 0., 4.45]],
                         [[-1., 0., -4.45], [2., 0., 4.45], [-1., 0., 4.45]]])
        rail = np.array([[[-1., 0., 4.07], [2., 0., 4.07], [2., .8, 4.45]],
                         [[-1., 0., 4.07], [2., .8, 4.45], [-1., .8, 4.45]]])
        markers = [('1ROAD_deck_test', deck), ('1WALL_deck_con_test', rail)]
        lo, hi = road_obstacles.lane_limits(path, side, np.zeros(2), np.full(2,-4.45), np.full(2,4.45), markers)
        np.testing.assert_allclose(hi, [4., 4.])
        np.testing.assert_allclose(lo, [-4.45, -4.45])

    def test_narrow_post_between_samples_across_the_other_lane_and_valid_portal(self):
        import road_obstacles
        stations = np.array([0., 1., 2.])
        offsets = np.tile([-4., 0., 4.], (3, 1))
        ribbon = np.zeros((3, 3, 3))
        ribbon[:, :, 0] = stations[:, None]
        ribbon[:, :, 2] = offsets
        post = np.array([[[.45, 0., 2.8], [.55, .91, 2.8], [.55, 0., 2.9]]])
        ceiling = np.array([[[0., 3., -4.], [2., 3., 4.], [0., 3., 4.]]])
        wall = post + [0, 0, 1.4]
        meshes = [('1WALL_fountain', post), ('1WALL_portal', np.concatenate([wall, ceiling])),
                  ('1WALL_lower', post - [0, 8., 0]), ('1WALL_slab', ceiling - [0, 3., 0])]
        contacts = road_obstacles.obstructions(stations, ribbon, offsets, meshes)
        self.assertEqual(len(contacts), 1)
        contact = contacts[0]
        self.assertEqual(contact['mesh'], '1WALL_fountain')
        self.assertAlmostEqual(contact['m'], .55)
        self.assertAlmostEqual(contact['height'], .91)
        self.assertAlmostEqual(contact['inside'], 1.2)


if __name__ == '__main__':
    unittest.main()
