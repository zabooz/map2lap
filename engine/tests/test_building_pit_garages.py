"""Pit garages are identified by their mapped use and face the mapped pit lane."""
from pathlib import Path
import sys
import unittest

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import buildings as bld
from buildings import industrial
from geodesy import EnuFrame
from test_buildings import Feats


RING = np.array([[0., 0.], [25., 0.], [25., -2.], [62., -2.], [62., 10.], [0., 10.]])
LANE = np.array([[[-6., -10.], [68., -10.]]])


class PitGarageTest(unittest.TestCase):
    def test_named_pit_building_needs_a_pit_lane_on_its_frontage(self):
        layout = industrial.pit_fronts(RING, LANE)
        self.assertEqual(layout, (0, 2))
        self.assertTrue(industrial.pit_building({"name": "Box", "class": ""}, layout))
        self.assertFalse(industrial.pit_building({"name": "Box", "class": ""}, ()))
        self.assertFalse(industrial.pit_building({"name": "Fan Shop", "class": "retail"}, layout))

    def test_garage_doors_repeat_along_both_mapped_pit_facing_walls(self):
        spec = bld.plan(RING, {"class": "pit_building"})
        spec.pit_fronts = industrial.pit_fronts(RING, LANE)
        panels = industrial.industrial_openings(spec, 0., 0.)
        gates = [p for p in panels if p.kind == "gate"]
        self.assertGreater(len(gates), 6)
        self.assertEqual({p.edge for p in gates}, {0, 2})
        self.assertTrue(all(p.height <= spec.height for p in gates))
        drawn = bld.build([(spec, 0., 0.)])
        self.assertIn(bld.SURFACE_MATERIALS["ind"], {drawn[4][m] for m in drawn[3]})

    def test_tile_builds_a_mapped_box_next_to_the_pit_lane(self):
        frame = EnuFrame(47.22, 14.76)
        ring = np.r_[RING, RING[:1]] + [40., 45.]
        lat, lon, _ = frame.enu_to_geodetic(ring[:, 0], ring[:, 1], 0.)
        feature = Feats(["pit-building"], [np.c_[lon, lat]], name=["Box"])
        items = bld.tile_buildings(frame, 0., 0., 256., 256., [feature], lambda la, lo: np.zeros_like(la),
                                   venue_context=lambda: ([], LANE + [40., 45.], []))
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0][0].cls, "pit_building")
        self.assertEqual(len(items[0][0].pit_fronts), 2)
