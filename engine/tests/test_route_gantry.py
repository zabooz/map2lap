"""Start and finish posts stand outside the stage's built road."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'src'), str(ROOT / 'engine')]
from scenery import gates
from track import editorinfo, make_obj, obj_to_kn5


class StageGantry(unittest.TestCase):
    def stage(self, deck=False, median=False):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        (root/'parts').mkdir()
        (root/'textures').mkdir()
        anchor = dict(tiles=[[0, 0]], route=[[10, 30], [190, 30]], timing=dict(start_m=30., finish_m=140.))
        info = root/'anchor.json'
        info.write_text(json.dumps(anchor))
        terrain = make_obj.Obj(root/'parts/t_0_0.obj', header=False)
        def surface(name, low, high, height):
            p = np.array([[0, low, height], [200, low, height], [200, high, height], [0, high, height]])
            terrain.add(name, "road", p, p[:, :2], np.array([[0, 1, 2], [0, 2, 3]]))
        surface("1ROAD_ground_0_0", 10., 50., 0.)
        if deck:
            surface("1ROAD_deck_0_0", 26., 34., 6.)
        terrain.close()
        def paint(xz):
            north = -xz[:, 1]
            return ((north >= 25) & (north <= 36) | (median & (north >= 36.8) & (north <= 40.))).astype(np.int8)
        with patch.object(editorinfo, "road_paint", return_value=paint), patch.object(gates, "_tex_span", return_value=[2., 2.]):
            gates.build(root, root, log=lambda _: None)
        self.posts = obj_to_kn5.read_obj(root/'parts/gates.obj')["1WALL_gate_post_finish"][1]
        return json.loads(info.read_text())['timing']

    def test_texture_detail_inside_a_lane_does_not_narrow_the_stage_gantry(self):
        timing = self.stage()
        for gate in timing['gates'].values():
            self.assertAlmostEqual(gate['left'], 6., delta=.07)
            self.assertAlmostEqual(gate['right'], 5., delta=.07)
        self.assertAlmostEqual(-self.posts[:, 2].min(), 36. + gates.POST_GAP + gates.POST_W / 2, delta=.07)
        self.assertAlmostEqual(-self.posts[:, 2].max(), 25. - gates.POST_GAP - gates.POST_W / 2, delta=.07)
        nodes = obj_to_kn5.ab_gates({}, [], timing)
        self.assertAlmostEqual(nodes[0].matrix[14], -36., delta=.07)
        self.assertAlmostEqual(nodes[1].matrix[14], -25., delta=.07)

    def test_gate_on_deck_uses_its_edges_over_wider_painted_ground(self):
        gate = self.stage(deck=True)['gates']['finish']
        self.assertAlmostEqual(gate['left'], 4.)
        self.assertAlmostEqual(gate['right'], 4.)

    def test_post_reaches_past_adjacent_pavement_if_the_median_would_put_it_in_a_lane(self):
        gate = self.stage(median=True)['gates']['finish']
        self.assertGreaterEqual(-self.posts[:, 2].min() - gates.POST_W, 40.)
        # A car on the adjacent lane must never cross the actual timing line.
        self.assertLess(gate['left'], 6.8)
        self.assertAlmostEqual(gate['left'], 6., delta=.07)


if __name__ == '__main__':
    unittest.main()
