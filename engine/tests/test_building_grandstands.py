"""Mapped grandstands have footprint-shaped tiers and an open spectator side."""
import json
from pathlib import Path
import sys
import tempfile
import unittest

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
import buildings as bld
from buildings.grandstands import fit_grandstand, stand_earthwork
from buildings.sites import stand_over_way
from geodesy import EnuFrame
from scenery import structurecut
from test_buildings import Feats


RECTANGLE = np.array([[0., 0.], [48., 0.], [48., 9.], [0., 9.]])


def upward(mesh):
    """Top-facing triangles of a building mesh. Pure."""
    points = mesh[0][mesh[2]]
    normal = np.cross(points[:, 1] - points[:, 0], points[:, 2] - points[:, 0])
    return points[normal[:, 2] > 1e-8]


def top_at(faces, point):
    """Top-facing mesh height above one XY sample. Pure."""
    heights = []
    for face in faces:
        matrix = (face[1:, :2] - face[0, :2]).T
        uv = np.linalg.solve(matrix, point - face[0, :2])
        if np.all(uv >= -1e-6) and uv.sum() <= 1 + 1e-6:
            heights.append(face[0, 2] + uv @ (face[1:, 2] - face[0, 2]))
    return max(heights, default=-np.inf)


class GrandstandTest(unittest.TestCase):
    def test_open_grandstand_uses_steps_and_seats_without_facade_windows(self):
        spec = bld.plan(RECTANGLE, {"class": "grandstand", "height": 5.})
        self.assertFalse(spec.windows)
        self.assertFalse(spec.house)
        drawn = bld.build([(spec, 0., 0.)])
        tops = upward(drawn)
        self.assertGreater(len(np.unique(tops[:, :, 2].mean(1).round(3))), 6)
        self.assertLessEqual(tops[:, :, 2].max(), 5.)
        self.assertNotIn(bld.FACADE, {drawn[4][m] for m in drawn[3]})

    def test_curved_tiers_fill_the_mapped_band_without_cutting_the_curve(self):
        x = np.array([-24., -12., 0., 12., 24.])
        front = np.array([4.5, 1.2, 0., 1.2, 4.5])
        back = front + np.array([6., 8., 9., 8., 6.])
        ring = np.r_[np.c_[x, front], np.c_[x, back][::-1]]
        spec = bld.plan(ring, {"class": "grandstand"})
        mesh = bld.build([(spec, 0., 0.)])
        p = mesh[0]
        self.assertTrue(np.all(p[:, 1] >= np.interp(p[:, 0], x, front) - 1e-6))
        self.assertTrue(np.all(p[:, 1] <= np.interp(p[:, 0], x, back) + 1e-6))
        self.assertGreater(len(np.unique(upward(mesh)[:, :, 2].mean(1).round(3))), 6)

    def test_lowest_tier_faces_the_raceway_even_with_a_road_behind_it(self):
        target = np.array([[[-10., 21.], [60., 21.]]])
        spec = bld.plan(RECTANGLE, {"class": "grandstand", "height": 5.})
        bld.face_grandstand(spec, target)
        tops = upward(bld.build([(spec, 0., 0.)]))
        heights = tops[:, :, 2].mean(1)
        first = tops[np.isclose(heights, min(heights))]
        self.assertGreater(first[:, :, 1].min(), 7.)

    def test_mapped_canopy_is_open_above_the_low_seats_and_shares_collision(self):
        spec = bld.plan(RECTANGLE, {"class": "grandstand", "height": 8., "roof_shape": "skillion", "roof_height": 1.})
        items = [(spec, 0., 0.)]
        drawn, collision = bld.build(items), bld.collision_mesh(items)
        self.assertAlmostEqual(drawn[0][:, 2].max(), 8.)
        self.assertAlmostEqual(collision[0][:, 2].max(), 8.)
        self.assertLess(len(collision[0]), len(drawn[0]))
        faces = collision[0][collision[2]]
        front = faces[np.all(np.isclose(faces[:, :, 1], 0.), axis=1)]
        self.assertFalse(any(f[:, 2].min() < 3. < f[:, 2].max() for f in front))

    def test_curved_gabled_canopy_reaches_mapped_height_without_extending_footprint(self):
        ring = RECTANGLE + np.array([[0., 0.], [0., 2.], [0., 0.], [0., -1.]])
        spec = bld.plan(ring, {"class": "grandstand", "height": 9., "roof_shape": "gabled",
                               "roof_height": 1.8})
        p = bld.build([(spec, 0., 0.)])[0]
        self.assertAlmostEqual(p[:, 2].max(), 9.)
        self.assertTrue(np.all(p[:, 1] >= 2. * p[:, 0] / 48. - 1e-6))
        self.assertTrue(np.all(p[:, 1] <= 8. + p[:, 0] / 48. + 1e-6))

    def test_map_cell_roof_direction_survives_the_building_object_export(self):
        for mapped, expected in ((np.float32("nan"), None), (np.float32(0), 0.)):
            with self.subTest(mapped=mapped), tempfile.TemporaryDirectory() as work:
                spec = bld.plan(RECTANGLE, {"class": "grandstand", "roof_direction": mapped})
                objects = []
                mesh, = bld.build_parts([(spec, 0., 0.)], objects=objects)
                shape = Path(work) / "stand.cdae"
                bld.write_objects(str(shape), mesh, objects[0])
                data = json.loads(shape.with_suffix(".objects.json").read_text())
                self.assertEqual(data["buildings"][0]["details"]["parameters"]["roof_direction"], expected)

    def test_setback_does_not_make_an_internal_wall_across_the_seats(self):
        ring = np.array([[0., 0.], [20., 0.], [20., 4.], [48., 4.], [48., 12.], [0., 12.]])
        spec = bld.plan(ring, {"class": "grandstand", "height": 5.})
        drawn = bld.build([(spec, 0., 0.)])
        faces = drawn[0][drawn[2]]
        across = faces[np.all(np.isclose(faces[:, :, 0], 20.), axis=1)]
        for face in across:
            self.assertLessEqual(face[:, 1].max(), 4. + 1e-6)

    def test_interior_terrain_is_sampled_in_the_tile_build(self):
        frame = EnuFrame(47.22, 14.76)
        ring = np.r_[RECTANGLE, RECTANGLE[:1]] + [20., 30.]
        lat, lon, _ = frame.enu_to_geodetic(ring[:, 0], ring[:, 1], 0.)
        stand = Feats(["stand"], [np.c_[lon, lat]], **{"class": ["grandstand"], "height": [4.]})

        def slope(la, lo):
            x, y, _ = frame.geodetic_to_enu(la, lo, 0.)
            return 5.2 * np.exp(-((x - 37.) / 6.) ** 2 - ((y - 34.) / 2.4) ** 2)

        items = bld.tile_buildings(frame, 0., 0., 256., 256., [stand], slope)
        top = upward(bld.collision_mesh(items))
        for x in (35., 37., 39.):
            self.assertGreater(top_at(top, np.array([x, 34.])), 5.2 * np.exp(-((x - 37.) / 6.) ** 2))

    def test_a_named_grandstand_without_roof_data_stays_open(self):
        tags = {"class": "grandstand", "name": "Start/Ziel Tribüne"}
        self.assertIsNone(bld.plan(RECTANGLE, tags).roof)
        self.assertEqual(bld.plan(RECTANGLE, {**tags, "covered": "yes"}).roof, "flat")
        self.assertEqual(bld.plan(RECTANGLE, {**tags, "roof_shape": "gabled"}).roof, "gabled")
        self.assertIsNone(bld.plan(RECTANGLE, {**tags, "roof_shape": "no"}).roof)

    def test_seats_have_a_visible_underside_and_front_edge(self):
        spec = bld.plan(RECTANGLE, {"class": "grandstand", "height": 5.})
        p, _, tris, mats, palette, _ = bld.build([(spec, 0., 0.)])
        seats = p[tris[mats == palette.index(bld.PANEL)]]
        normals = np.cross(seats[:, 1] - seats[:, 0], seats[:, 2] - seats[:, 0])
        self.assertTrue(np.any(normals[:, 2] < -1e-8))
        self.assertTrue(np.any(normals[:, 2] > 1e-8))
        self.assertTrue(np.any(normals[:, 1] < -1e-8))

    def test_slope_and_end_hill_do_not_bend_the_seats_or_flat_canopy(self):
        ring = RECTANGLE * [2., 1.]
        spec = bld.plan(ring, {"class": "grandstand", "height": 7., "roof_shape": "flat"})

        def hillside(xy):
            x = xy[:, 0]
            return .04 * x + 1.2 * np.exp(-((x - 96.) / 6.) ** 2)

        fit_grandstand(spec, 0., 5.1, hillside)
        p, _, tris, mats, palette, _ = bld.build([(spec, 0., 5.1)])
        for material in (bld.PANEL, bld.ROOF_METAL):
            faces = p[tris[mats == palette.index(material)]]
            normals = np.cross(faces[:, 1] - faces[:, 0], faces[:, 2] - faces[:, 0])
            tops = faces[normals[:, 2] > 1e-8]
            levels = np.unique(tops[:, :, 2].mean(1).round(3))
            self.assertEqual(len(levels), spec.grandstand_layout.rows if material == bld.PANEL else 1)
            self.assertLess(float(np.ptp(tops[:, :, 2], axis=1).max()), 1e-8)

    def test_an_interior_hill_is_cut_instead_of_setting_the_height_of_the_stand(self):
        spec = bld.plan(RECTANGLE, {"class": "grandstand", "height": 4.})

        def hillside(xy):
            return 7. * np.exp(-((xy[:, 0] - 25.) / 6.) ** 2 - ((xy[:, 1] - 6.) / 2.) ** 2)

        fit_grandstand(spec, 0., 0., hillside, excavate=True)
        layout = spec.grandstand_layout
        self.assertLess(layout.datum, 1.)
        cuts = stand_earthwork([(spec, 0., 0.)], 0., 0.)
        self.assertTrue(len(cuts))
        self.assertLessEqual(cuts[:, :, 2].max(), 5.)
        self.assertGreaterEqual(cuts[:, :, 1].min(), -1e-6)
        self.assertLessEqual(cuts[:, :, 1].max(), 9. + 1e-6)

    def test_a_road_edge_under_a_stand_prevents_the_earthwork(self):
        street = np.array([[-10., -4.], [60., -4.]])
        self.assertTrue(stand_over_way(RECTANGLE, [(street, 4.5)]))
        self.assertFalse(stand_over_way(RECTANGLE, [(street, 1.5)]))

    def test_cut_clears_the_tapered_ends_and_leaves_ground_outside(self):
        x = np.array([104.52, 121.07, 133.47, 137.15, 141.21])
        front = np.array([241.95, 241.52, 241.57, 240.26, 240.9])
        back = np.array([250.43, 252.23, 251.15, 250.55, 249.67])
        ring = np.r_[np.c_[x, front], np.c_[x, back][::-1]]
        spec = bld.plan(ring, {"class": "grandstand", "height": 4.})
        fit_grandstand(spec, 0., 7., lambda xy: np.where(xy[:, 1] > 243., 7., 0.), excavate=True)
        items = [(spec, 0., 7.)]
        floors = stand_earthwork(items, 0., 0.).round(5)
        points = np.array([[103., 240., 7.], [143., 240., 7.], [143., 254., 7.], [103., 254., 7.]])
        triangles = np.array([[0, 1, 2], [0, 2, 3]])
        depth = np.full((len(floors), 3), bld.STAND_CUT_DEPTH_M)
        points, triangles, _ = structurecut.cut(points, triangles, floors, np.full_like(depth, np.inf),
                                                depths=depth, lays=np.ones(len(floors), bool))
        faces = upward((points, None, triangles))
        stand = bld.build(items)
        deck = upward((stand[0], None, stand[2][stand[3] == stand[4].index(bld.CONCRETE)]))
        for sample in deck.mean(axis=1):
            height = top_at(faces, sample[:2])
            self.assertTrue(np.isfinite(height))
            self.assertLess(height, sample[2])
        self.assertAlmostEqual(top_at(faces, np.array([120., 240.2])), 7.)

    def test_long_stand_keeps_its_front_at_grade_on_a_steady_hill(self):
        ring = RECTANGLE * [3., 1.]
        spec = bld.plan(ring, {"class": "grandstand", "height": 4.})

        def hillside(xy):
            x, y = xy.T
            return .06 * x + .2 * y + 3. * np.exp(-((x - 118.) / 4.) ** 2 - ((y - 6.) / 2.) ** 2)

        fit_grandstand(spec, 0., 11., hillside, excavate=True)
        deck = upward(bld.collision_mesh([(spec, 0., 11.)]))
        near = np.array([[8., .15], [72., .15], [136., .15]])
        clearance = np.array([top_at(deck, xy) for xy in near]) - hillside(near)
        self.assertTrue(np.all(np.abs(clearance) < .5), clearance)
        self.assertLess(float(np.ptp(clearance)), .25)

    def test_a_front_cut_blends_into_the_bank_before_reaching_the_road(self):
        spec = bld.plan(RECTANGLE, {"class": "grandstand", "height": 4.})

        def hillside(xy):
            x, y = xy.T
            return 3. * np.exp(-((x - 26.) / 6.) ** 2 - (y / 3.) ** 2)

        road = [(np.array([[-5., -4.], [53., -4.]]), 2.)]
        fit_grandstand(spec, 0., 3., hillside, excavate=True, corridors=road)
        floors = stand_earthwork([(spec, 0., 3.)], 0., 0.)
        front = top_at(floors, np.array([26., 0.]))
        apron = top_at(floors, np.array([26., -1.]))
        self.assertGreater(apron, front)
        self.assertLess(apron - bld.STAND_CUT_DEPTH_M, hillside(np.array([[26., -1.]]))[0])
        self.assertEqual(top_at(floors, np.array([26., -3.])), -np.inf)
