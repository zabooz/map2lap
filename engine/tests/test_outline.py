"""make_track_folder.write_map: outline.png is what Content Manager lays over its pictures, one per layout."""
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from track import make_track_folder  # noqa: E402

# a wide road surface all over the place, the route across its middle
V = np.array([[0, 0, 0], [400, 0, 0], [400, 0, 400], [0, 0, 400]], float)
ROADS = {"1ROAD": [(0, 1, 2), (0, 2, 3)]}


def written(route):
    with tempfile.TemporaryDirectory() as root:
        Path(root, "ui").mkdir()
        Path(root, "data").mkdir()
        make_track_folder.write_map(root, None, route, None, None, (V, ROADS))
        with Image.open(Path(root, "ui", "outline.png")) as image:
            return np.asarray(image.convert("RGBA"))


class Outline(unittest.TestCase):
    def test_a_route_is_drawn_alone_in_white(self):
        got = written([(20.0, -200.0), (380.0, -200.0)])
        shown = got[..., 3] > 128
        self.assertTrue(shown.any())
        self.assertLess(shown.mean(), 0.1)                  # (the line and its ends, no ground)
        middle = got[got.shape[0] // 2, got.shape[1] // 2]
        self.assertTrue((middle > 200).all())
        self.assertEqual(int(got[5, 5, 3]), 0)

    def test_an_area_keeps_its_roads(self):
        self.assertGreater((written(None)[..., 3] > 128).mean(), 0.5)


if __name__ == "__main__":
    unittest.main()
