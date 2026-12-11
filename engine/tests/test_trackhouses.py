"""Generator roof profiles and facade finishes applied to one Editor house."""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "src"))
import generator
from app import trackhouses


class HouseTest(unittest.TestCase):
    def test_pitched_roofs_rise_above_the_same_eave(self):
        ring = np.array([[-5., -4.], [5., -4.], [5., 4.], [-5., 4.]])
        params = dict(roof="flat", roof_height=0., pitch=25)
        for shape in ("gabled", "hipped", "skillion", "pyramidal"):
            parts = trackhouses.roof_mesh(ring, 8., params, shape)
            positions = np.concatenate([p["pos"] for _, p, _ in parts])
            self.assertGreater(positions[:, 1].max(), 9., shape)
        flat = trackhouses.roof_mesh(ring, 8., params, "flat")
        np.testing.assert_allclose(flat[0][1]["pos"][:, 1], 8.)

    def test_replacing_roof_keeps_a_lower_porch_and_neighbour_in_the_same_mesh(self):
        from track import kn5, obj_to_kn5
        from pathlib import Path
        from tempfile import TemporaryDirectory
        ring = [[0., 0.], [8., 0.], [8., -6.], [0., -6.]]
        triangle = np.array([[0., 7., 0.], [8., 7., 0.], [4., 9., -3.]])
        roofs = np.vstack([triangle, triangle - [0., 5., 0.], triangle + [12., 0., 0.]])
        def mesh(p, triangles, slot, shown):
            node = obj_to_kn5.mesh_nodes("roof", slot, False, p, np.zeros((len(p), 2)), triangles)[0]
            return {"name": "nocol_bld" if shown else "1WALL_bldcol", "material": slot, "renderable": shown,
                    "data": (node.vertices, node.indices.reshape(-1, 3))}
        meshes = [mesh(roofs, np.arange(9).reshape(3, 3), 0, True), mesh(triangle * [1, 0, 1] + [0, 7., 0],
                                                                          np.array([[0, 1, 2]]), 1, False)]
        scan = {"meshes": meshes, "materials": [kn5.Material(m, "ksPerPixel", 0, 0, 0, [], []) for m in ("rsl_00_1", "pnl_00_1")]}
        listing = {"tile": {"kinds": ["house", "house"], "parents": [-1, -1],
                            "faces": [[[0, 0, 2], [1, 0, 1]], [[0, 2, 1]]],
                            "details": [{"footprint": ring, "parameters": {"roof": "gabled"}}, {}]}}
        with TemporaryDirectory() as folder:
            path = Path(folder, "track.kn5")
            path.touch()
            out, objects = trackhouses.extend(path, scan, listing, [{"id": "tile#0", "roof": "flat"}])
        self.assertEqual(listing["tile"]["faces"][1], objects["tile"]["faces"][1])
        self.assertIn([1, 0, 1], objects["tile"]["faces"][0])
        self.assertNotIn([1, 0, 1], out["wall_hidden"])
        points = np.vstack([m["data"][0]["pos"] for m in out["meshes"][2:]])
        self.assertEqual(set(points[:, 1]), {2., 4., 7.})
        self.assertEqual(listing["tile"]["faces"][0], [[0, 0, 2], [1, 0, 1]])

    def test_copy_carries_the_footprint_and_roof_bearing_to_the_new_house(self):
        from app import placement
        ring = [[0., 0.], [8., 0.], [8., -6.], [0., -6.]]
        details = {"footprint": ring, "parameters": {"roof_direction": 90., "roof_height": 2.}}
        matrix = np.c_[placement.turning(90) * 2, [100., 0., 120.]]
        moved = placement.house_pose(details, matrix)
        self.assertEqual(moved["parameters"]["roof_direction"], 0.)
        self.assertEqual(moved["parameters"]["roof_height"], 4.)
        np.testing.assert_allclose(moved["footprint"], [[100, 120], [100, 104], [88, 104], [88, 120]])
        self.assertEqual(details["footprint"], ring)

    def test_roof_and_facade_colours_use_generator_palettes_and_keep_glass(self):
        from PIL import Image
        from scenery import facades
        source = facades.sheet(Image.new("RGB", (1024, 1024), "white"), (1, 1, 1), False)
        result = trackhouses.sheet(source, "", "", colour="rose")
        self.assertEqual(source.getpixel((104, 370)), result.getpixel((104, 370)))
        r, g, b = result.getpixel((4, 12))
        self.assertGreater(r, g)
        red = np.asarray(trackhouses.roof_texture("rsl", "terracotta"))
        grey = np.asarray(trackhouses.roof_texture("rsl", "anthracite"))
        self.assertGreater(red[:,:,0].mean(), grey[:,:,0].mean())
        self.assertGreater(np.std(grey[:,:,0]), 0)

    def test_facade_and_window_are_independent(self):
        from PIL import Image
        from scenery import facades
        source = facades.sheet(Image.new("RGB", (1024, 1024), "white"), (1, 1, 1), False)
        facade = trackhouses.sheet(source, "clay", "")
        windows = trackhouses.sheet(source, "", "glazed")
        self.assertEqual(source.getpixel((104, 370)), facade.getpixel((104, 370)))
        self.assertNotEqual(source.getpixel((4, 12)), facade.getpixel((4, 12)))
        self.assertEqual(source.getpixel((4, 12)), windows.getpixel((4, 12)))
        self.assertNotEqual(source.getpixel((104, 370)), windows.getpixel((104, 370)))


if __name__ == "__main__":
    unittest.main()
