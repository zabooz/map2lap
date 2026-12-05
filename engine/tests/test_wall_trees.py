"""A tree's wood can meet masonry across tile boundaries while its crown may overhang."""
from pathlib import Path
import tempfile
import sys
import unittest

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
import generator
from track import buildscenery, objectlist
from scenery import treefx


class WallTreeTest(unittest.TestCase):
    def test_only_stems_intersecting_the_sloping_solid_are_removed(self):
        # The front of a 1 m thick wall runs along east, crossing a tile seam.
        profile = dict(base=[[254, 0], [258, 0]], toward=[[0, -1]] * 2,
                       thick=[1, 1], foot=[0, 4], top=[3, 7], parapet=True)
        with tempfile.TemporaryDirectory() as folder:
            parts = [str(Path(folder) / f"t_{i}_0.obj") for i in [0, 1]]
            source = objectlist.TileList()
            source.new("parapet", 254, 0, 0, details={"wall": profile})
            source.save(parts[0])
            plants = objectlist.TileList()
            coords = [(257, 3.5, -.5), (257, 6.4, -.5), (257, -20, -.5),
                      (257, 3.5, .08), (257, 3.5, .8), (257, 6.1, -.5)]
            plants.treefx = [treefx.placement("broadleaf", p, 0, 10, .75) for p in coords]
            plants.save(parts[1])
            buildscenery.clear_wall_trees(parts)
            self.assertEqual(objectlist.load_side(parts[1])["treefx"],
                             [plants.treefx[i] for i in (1, 2, 4)])

    def test_wall_does_not_change_tree_spacing_choices_further_along_track(self):
        with tempfile.TemporaryDirectory() as folder:
            part = str(Path(folder) / "t_0_0.obj")
            source = objectlist.TileList()
            positions = [(0, 0, 0)] + [(x + dx, 0, 0) for x in range(20, 120, 10) for dx in (0, 1)]
            source.treefx = [treefx.placement("broadleaf", p, 0, 10, .75) for p in positions]
            source.save(part)
            buildscenery.thin_trees([part], 2.)
            outside = objectlist.load_side(part)["treefx"][1:]
            source.save(part)
            panel = [[-1, -1, -1, 3], [1, -1, -1, 3], [1, 1, -1, 3], [-1, 1, -1, 3]]
            buildscenery.finish_trees([part], 2., [panel])
            self.assertEqual(objectlist.load_side(part)["treefx"], outside)

    def test_stem_contact_with_a_mapped_stone_wall(self):
        from scenery import fences
        panels = []
        fences._slab(fences.Builder(), (0, 0), (3, 0), 0, 0, -.3, 2., .3,
                     fences.STONE, fences.CAP, wall_panels=panels)
        with tempfile.TemporaryDirectory() as folder:
            part = str(Path(folder) / "t_0_0.obj")
            source = objectlist.TileList()
            source.treefx = [treefx.placement("birch", p, 20, 7, .55)
                             for p in [(1, 0, .24), (1, 3, .24), (1, 0, 1.)]]
            source.treefx += [treefx.placement("shrub", (2, 1, z), 0, 1.5, 1.) for z in (.1, .5)]
            source.save(part)
            buildscenery.clear_wall_trees([part], panels)
            self.assertEqual(objectlist.load_side(part)["treefx"], [source.treefx[i] for i in (1, 2, 4)])


if __name__ == "__main__":
    unittest.main()
