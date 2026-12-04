"""OSM barriers keep clear of the built carriageways."""
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

from test_roads import FRAME, features, flat

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from scenery import fences


class OpenCarriagewayClearance(unittest.TestCase):
    def test_wall_keeps_clear_of_an_open_tunnel_section(self):
        road = features([[(70, 80), (170, 80)]], ["primary"], widths=[(0, 8.)],
                        flags=[(0, "is_tunnel", 0.1, 0.9)])
        wall = features([[(120, 45), (120, 115)]], ["wall"], subtypes=["barrier"])
        layers = {"roads": road, "infrastructure": wall}
        md = SimpleNamespace(cell=lambda *_args, **_kw: SimpleNamespace(layers=layers))
        axis = road.xy_in(FRAME)[0, 1]
        meadow = np.full((16, 16), "gc_meadow")
        spec, = fences.roadsmod.road_specs(road)
        lon, lat = road.parts(0)[0][0].T
        with patch.object(fences.roadsmod, "cells_of_tile", return_value=[None]), \
             patch.object(fences.groundcover, "materials", return_value=meadow):
            visible, collision = fences.build(FRAME, md, 0, 0, flat, open_tunnels=lambda *_: [(lat, lon, spec)])
        self.assertIsNotNone(visible)
        self.assertIsNotNone(collision)
        for points, _, triangles in (visible, collision):
            north = points[triangles, 1] - axis
            self.assertTrue((north < 0.).any() and (north > 0.).any(), "the adjoining wall still stands")
            clearance = fences.CLEAR_M + spec.width / 2
            self.assertTrue(((north <= -clearance).all(1) | (north >= clearance).all(1)).all())


class RacewayBarriers(unittest.TestCase):
    def build(self, road_class, barrier_class, tags=None, stands=(), tyre_lines=()):
        road = features([[(35, 100), (205, 100)]], [road_class], widths=[(0, 9.)])
        barrier = features([[(60., 112.), (165., 112.)]], [barrier_class], subtypes=["barrier"])
        if tags is not None:
            barrier.attrs["tags"] = np.array([tags])
        md = SimpleNamespace(cell=lambda *_args, **_kw: SimpleNamespace(layers={"roads": road, "infrastructure": barrier}))
        with patch.object(fences.roadsmod, "cells_of_tile", return_value=[None]), \
             patch.object(fences.groundcover, "materials", return_value=np.full((128, 128), "gc_meadow")), \
             patch.object(fences, "_tyre_lines", return_value=tyre_lines, create=True):
            return fences.build(FRAME, md, 0, 0, flat, grandstands=stands)

    def test_raceway_uses_modular_barriers_and_keeps_mapped_material(self):
        (race, _, _), _ = self.build("raceway", "wall")
        (street, _, _), _ = self.build("primary", "wall")
        (brick, _, _), _ = self.build("raceway", "wall", '{"material":"brick", "height":"1.8"}')
        self.assertGreater(len(race), 2 * len(street))
        self.assertAlmostEqual(np.max(brick[:, 2]), float(flat(0., 0.)) + 1.8, places=2)
        self.assertLess(len(brick), len(race))

    def test_catch_fence_leans_toward_the_course_in_front_of_a_stand(self):
        stand = np.array([[75., 126.], [146., 126.], [146., 136.], [75., 136.]])
        (p, _, _), (collision, _, _) = self.build("raceway", "wall", stands=(stand,))
        top = p[np.isclose(p[:, 2], p[:, 2].max(), atol=.03)]
        self.assertGreater(p[:, 2].max(), float(flat(0., 0.)) + 3.)
        self.assertLess(top[:, 1].max(), 111.95)
        self.assertGreater(collision[:, 2].max(), float(flat(0., 0.)) + 2.)
        wrong_side = stand - [0., 40.]
        (below, _, _), _ = self.build("raceway", "wall", stands=(wrong_side,))
        self.assertLess(below[:, 2].max(), float(flat(0., 0.)) + 2.)

    def test_mapped_tyres_are_stack_meshes_with_continuous_collision(self):
        tyre = ("tyres", "w100", {}, np.array([[80., 119.], [90., 119.], [98., 122.]]))
        (p, uv, _), (collision, _, _) = self.build("raceway", "unknown", tyre_lines=(tyre,))
        self.assertGreater(len(p), 400)
        self.assertGreater(np.ptp(p[:, 1]), 3.4)
        self.assertGreater(collision[:, 0].max(), 97.)
        self.assertLess(len(collision), len(p) // 4)
        self.assertEqual(uv.shape, (len(p), 2))
        self.assertTrue({fences.RACE_RED % fences.ATLAS, fences.RACE_WHITE % fences.ATLAS}
                        <= set(np.floor(uv[:, 0] * fences.ATLAS)))
        (combined, combined_uv, _), _ = self.build("raceway", "wall", tyre_lines=(tyre,))
        self.assertGreater(len(combined), len(p))
        self.assertEqual(combined_uv.shape, (len(combined), 2))

    def test_wall_crossing_the_road_keeps_its_original_kind(self):
        pts = np.array([[60., 86.], [60., 106.], [60., 120.]])
        segs = np.array([[35., 100., 205., 100.]])
        _, adjacent, catch = fences._race_panels(pts, segs, np.array([4.5]), np.array(["raceway"]), np.empty((0, 4)))
        self.assertFalse(adjacent.any())
        self.assertFalse(catch.any())

    def test_service_road_behind_the_wall_keeps_the_race_barrier_continuous(self):
        road = np.array([0., 0., 140., 0.])
        wall = np.array([[10., 9.], [55., 10.], [100., 43.], [125., 43.]])
        lanes = np.vstack([road, np.c_[wall[:-1], wall[1:]] + [0., 4., 0., 4.]])
        widths = np.array([6., 2.5, 2.5, 2.5])
        classes = np.array(["raceway", "service", "service", "service"])
        towards, adjacent, _ = fences._race_panels(wall, lanes, widths, classes, np.empty((0, 4)))
        self.assertTrue(adjacent.all(), adjacent)
        self.assertTrue((towards[:, 1] < 0.).all())

        lanes[1:] -= [0., 8., 0., 8.]
        _, adjacent, _ = fences._race_panels(wall, lanes, widths, classes, np.empty((0, 4)))
        self.assertFalse(adjacent[-1])
