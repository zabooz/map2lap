"""The give-way plate in generated streets and the Editor library."""
import io
import math
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "src"), str(ROOT / "engine")]
from app import builtinobjects, modeldata
from scenery import propsmesh, trafficsigns


class GiveWayTest(unittest.TestCase):
    def test_packed_sign_texture_only_carries_its_own_artwork(self):
        image, = modeldata.load(trafficsigns.asset("giveway").read_bytes()).images
        # Three flat-colour atlas cells compress to a few KiB, even with filtering margins.
        self.assertLess(len(image), 4096)
        painted = Image.open(io.BytesIO(image)).convert("RGB")
        atlas = propsmesh.atlas()
        for cell in (propsmesh.METAL, propsmesh.GIVEWAY, propsmesh.SIGNBACK):
            x, y = propsmesh._cell_box(cell)
            box = (x, y, x + propsmesh.CELL, y + propsmesh.CELL)
            self.assertEqual(painted.crop(box).tobytes(), atlas.crop(box).tobytes())

    def test_country_override_and_per_sign_fallback(self):
        variants = {"AT": "at-giveway.glb", "GB": "test-gb.glb"}
        with patch.dict(trafficsigns.MODELS, giveway=variants):
            self.assertEqual(trafficsigns.asset("giveway", "GB").name, "test-gb.glb")
            for country in ("AT", "FR", None):
                self.assertEqual(trafficsigns.asset("giveway", country).name, "at-giveway.glb")

    def test_painted_face_toward_arriving_traffic_for_either_kerb(self):
        for country, left_hand in (("AT", False), ("US", False), ("GB", True), (None, False)):
            with self.subTest(country=country):
                # Incoming traffic drives south. The placement row points across the road to its kerb.
                row = [0, 0, 0, 0, 0 if left_hand else 180, 1, 3, 0]
                _, (points, uv, faces), _, _ = propsmesh.build(["giveway"], [row], country=country, left_hand=left_hand)
                normals = np.cross(points[faces[:, 1]] - points[faces[:, 0]], points[faces[:, 2]] - points[faces[:, 0]])
                atlas = propsmesh.ATLAS
                cells = np.floor(uv[faces].mean(axis=1) * [atlas, -atlas] + [0, atlas]).astype(int)
                cells = cells[:, 0] + atlas * cells[:, 1]
                self.assertEqual(cells[normals[:, 1] > .1].tolist(), [propsmesh.GIVEWAY])
                self.assertEqual(cells[normals[:, 1] < -.1].tolist(), [propsmesh.SIGNBACK])


if __name__ == "__main__":
    unittest.main()
