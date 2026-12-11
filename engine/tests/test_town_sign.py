"""The Austrian place-name sign as a manually placeable Library model."""
import io
import sys
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'src'), str(ROOT / 'engine')]
from app import builtinobjects, modeldata


class TownSignTest(unittest.TestCase):
    def test_library_sign_has_two_faces_and_only_solid_supports(self):
        name = 'at-town-sign'
        self.assertIn(name, builtinobjects.ROADSIDE_TITLES)
        raw, category, collision = builtinobjects._source(name)
        self.assertEqual(raw, (ROOT / 'assets/traffic-signs/at-town-sign.glb').read_bytes())
        self.assertEqual((category, collision), ('prop', 'mesh'))
        model = modeldata.load(raw)
        low, high = np.asarray(model.bounds)
        self.assertAlmostEqual(high[0] - low[0], 1.5, places=4)
        self.assertAlmostEqual(low[1], 0, places=4)
        solids = {m['name'] for m in model.materials if m['extras']['map2lapCollision']}
        self.assertEqual(solids, {'Galvanized posts'})
        self.assertEqual(len(model.images), 1)
        printed = [p for p in model.primitives if model.materials[p.material]['name'] == 'Printed sign faces']
        normals = np.concatenate([p.normals for p in printed])
        self.assertTrue(np.any(normals[:, 2] > .99) and np.any(normals[:, 2] < -.99))
        # glTF UVs start at the top left. Only the artwork facing departing traffic carries the red bar.
        atlas = np.asarray(Image.open(io.BytesIO(model.images[0])).convert('RGB'), dtype=int)
        red = (atlas[:, :, 0] > atlas[:, :, 2] + 70) & (atlas[:, :, 0] > atlas[:, :, 1] + 70)
        for side in (1, -1):
            uvs = np.concatenate([p.uvs[p.normals[:, 2] * side > .99] for p in printed])
            self.assertGreater(np.ptp(uvs[:, 0]), .9)
            top, bottom = np.rint(np.array([uvs[:, 1].min(), uvs[:, 1].max()]) * len(atlas)).astype(int)
            self.assertEqual(red[top:bottom].any(), side < 0)


if __name__ == '__main__':
    unittest.main()
