"""The asphalt's wear (buildoptions, roadtex.make_surfaces): a look, per track."""
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "src"), str(ROOT / "engine")]
from app import buildoptions, trackcode  # noqa: E402
from scenery import roadtex  # noqa: E402


def asphalt(wear):
    with tempfile.TemporaryDirectory() as d:
        roadtex.make_surfaces(d, wear=wear)
        with Image.open(Path(d, "road_asphalt.png")) as im:
            return np.asarray(im.convert("L"), float)


class Wear(unittest.TestCase):
    def test_new_is_darker_and_worn_out_is_cracked(self):
        self.assertLess(asphalt("new").mean(), asphalt("standard").mean())
        self.assertEqual(asphalt("standard").std(), 0.0)          # (as before: one colour)
        self.assertGreater(asphalt("broken").std(), asphalt("worn").std())

    def test_it_is_a_build_choice_that_a_track_code_carries(self):
        self.assertEqual(buildoptions.checked({})["asphalt"], "standard")
        with self.assertRaises(ValueError):
            buildoptions.checked({"asphalt": "lava"})
        code = trackcode.encode({"points": [[1, 2], [1, 3]], "width": 100, "asphalt": "broken"})
        self.assertEqual(trackcode.decode(code)["asphalt"], "broken")
        self.assertTrue(code.startswith(trackcode.MARKS_PREFIX))          # (an older app must refuse it)
        self.assertEqual(buildoptions.environment({"asphalt": "worn"})["BNE_ASPHALT"], "worn")


if __name__ == "__main__":
    unittest.main()
