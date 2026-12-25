"""track/layouts.py: more stages of one route (its own start and finish), each a layout of the track in AC."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
import usermarks  # noqa: E402
from track import layouts  # noqa: E402

LINE = np.c_[np.zeros(101), np.arange(0.0, 1010.0, 10.0)]          # 1 km north


class Cut(unittest.TestCase):
    def test_a_stage_has_its_road_a_run_off_and_the_approach_to_its_grid(self):
        got = layouts.cut(LINE, 300.0, 700.0)
        np.testing.assert_allclose(got["xy"][0], [0, 300])
        np.testing.assert_allclose(got["xy"][got["end"]], [0, 700])
        self.assertAlmostEqual(got["finish_m"], 400.0)
        self.assertGreater(got["xy"][-1][1], 800)
        np.testing.assert_allclose(got["approach"][-1], [0, 290], atol=10)
        self.assertLess(got["approach"][0][1], 200)

    def test_a_finish_before_the_start_runs_the_road_the_other_way(self):
        got = layouts.cut(LINE, 700.0, 300.0)
        np.testing.assert_allclose(got["xy"][[0, got["end"]]], [[0, 700], [0, 300]])
        self.assertGreater(got["approach"][0][1], 800)

    def test_too_short_a_stage_is_refused(self):
        with self.assertRaises(ValueError):
            layouts.cut(LINE, 300.0, 350.0)


class Mark(unittest.TestCase):
    def test_a_stage_travels_with_the_marks(self):
        mark = {"kind": "layout", "name": "Downhill", "start": [40.0, -3.0], "end": [40.001, -3.0]}
        self.assertEqual(usermarks.checked([mark]), [mark])
        for name in ("", "x" * 41, 5, None):
            with self.assertRaises(ValueError):
                usermarks.checked([{**mark, "name": name}])


class Folder(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.main, self.stage = Path(temp.name, "road"), Path(temp.name, "road__1")
        files = {"road__1.kn5": b"mesh", "map2lap_dnf.kn5": b"dnf", "data/surfaces.ini": b"s", "data/map.ini": b"m",
                 "data/map2lap_editor/x.zip": b"z", "ai/fast_lane.ai": b"ai", "map.png": b"png",
                 "ui/preview.png": b"p", "ui/ui_track.json": json.dumps({"name": "Road", "length": "400"}).encode(),
                 "models.ini": b"[MODEL_0]\nFILE=road__1.kn5\n\n[MODEL_1]\nFILE=map2lap_dnf.kn5\n"}
        for name, raw in files.items():
            (self.stage / name).parent.mkdir(parents=True, exist_ok=True)
            (self.stage / name).write_bytes(raw)
        (self.main / "data").mkdir(parents=True)
        (self.main / "road.kn5").write_bytes(b"main")

    def test_a_stage_becomes_a_layout_of_the_track(self):
        layouts.add(self.main, self.stage, 1, "Road", "Downhill")
        self.assertFalse(self.stage.exists())
        ini = (self.main / "models_stage1.ini").read_text()
        for name in ("road_stage1.kn5", "map2lap_dnf_stage1.kn5"):
            self.assertIn(f"FILE={name}", ini)
            self.assertTrue((self.main / name).is_file())
        for name in ("stage1/data/surfaces.ini", "stage1/ai/fast_lane.ai", "stage1/map.png", "ui/stage1/preview.png"):
            self.assertTrue((self.main / name).is_file(), name)
        self.assertFalse((self.main / "stage1/data/map2lap_editor").exists())
        self.assertEqual(json.loads((self.main / "ui/stage1/ui_track.json").read_text())["name"], "Road - Downhill")

    def test_a_stage_that_fails_halfway_is_removed_by_the_next_build(self):
        (self.stage / "ui/ui_track.json").write_text("{broken")
        with self.assertRaises(ValueError):
            layouts.add(self.main, self.stage, 1, "Road", "Downhill")
        layouts.remove(self.main)
        self.assertEqual(sorted(p.name for p in self.main.rglob("*") if p.is_file()), ["road.kn5"])

    def test_removing_the_layouts_leaves_the_track(self):
        layouts.add(self.main, self.stage, 1, "Road", "Downhill")
        layouts.remove(self.main)
        self.assertEqual(sorted(p.name for p in self.main.rglob("*") if p.is_file()), ["road.kn5"])


if __name__ == "__main__":
    unittest.main()
