"""Bridge rail selection follows the generated profile and leaves adjoining structural concrete intact."""
from pathlib import Path
import sys
import unittest

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import editorrailings
import roadmesh
from track import kn5


class DrawnRailTest(unittest.TestCase):
    """A guard rail drawn by hand in the Editor: stations along the clicked line, from the line kerbs use."""

    def test_stations_stand_on_the_line_with_the_beam_to_its_left_about_two_metres_apart(self):
        line = [[0, 10, -i * 0.5, 2] for i in range(41)]            # 20 m north (AC z is south), 10 m up
        got = np.array(editorrailings.stations(line, flip=False))
        np.testing.assert_allclose(got[[0, -1], :3], [[0, 10, 0], [0, 10, -20]])
        self.assertEqual(len(got), 11)
        np.testing.assert_allclose(got[:, 3:5], [[-1, 0]] * 11, atol=1e-9)       # west: left of the way
        np.testing.assert_allclose(np.array(editorrailings.stations(line, flip=True))[:, 3:5], [[1, 0]] * 11, atol=1e-9)


class RailingTest(unittest.TestCase):
    def test_red_guardrail_has_steel_shape_and_red_atlas_colour(self):
        from scenery import bridgerails, catalogue
        self.assertIn("bridge_steel_red", catalogue.names())
        p, uv, faces = bridgerails.build("bridge_steel_red", bridgerails.SAMPLE)
        steel, silver_uv, steel_faces = bridgerails.build("bridge_steel", bridgerails.SAMPLE)
        np.testing.assert_array_equal(p, steel)
        np.testing.assert_array_equal(faces, steel_faces)
        self.assertFalse(np.array_equal(uv, silver_uv))
        *_, atlas = catalogue.build("bridge_steel_red")
        u, v = np.mean(uv, axis=0)
        red, green, blue = atlas.getpixel((int(atlas.width*u), int(atlas.height*(1-v))))
        self.assertEqual((154, 78, 70), (red, green, blue))

    def test_selects_both_windings_and_caps_of_only_the_clicked_curved_parapet(self):
        edge = [[0, 0], [3, 0], [5, 1]]
        norm = [[0, 1], [0, 1], [-.4472, .8944]]
        p, t, uv = roadmesh.barrier_solid(edge, norm, [0, .1, .2], [.18, .84, .18])
        # Include another complete side with identical longitudinal UVs and a slab sharing the outer feet.
        points = np.vstack([p, p + [0, 8, 0], [0, 0, 0], [3, 0, .1], [0, 8, 0]])
        v = np.zeros(len(points), kn5.VERTEX)
        v["pos"] = points[:, [0, 2, 1]] * [1, 1, -1]
        v["uv"] = np.vstack([uv, uv, [[0, 0], [0, .1], [1, 0]]]) * [1, -1]
        front = np.vstack([t, t + len(p), np.arange(len(points)-3, len(points))])
        faces = np.vstack([front, front[:, ::-1]])
        for seed in (0, len(t)-1, len(front)):
            selected, stations = editorrailings.concrete(v, faces, seed)
            np.testing.assert_array_equal(selected, np.r_[np.arange(len(t)), len(front) + np.arange(len(t))])
            np.testing.assert_allclose(np.array(stations)[:, :3], [[0, 0, 0], [3, .1, 0], [5, .2, -1]], atol=.001)
        with self.assertRaises(ValueError):
            editorrailings.concrete(v, faces, len(front)-1)


if __name__ == "__main__":
    unittest.main()
