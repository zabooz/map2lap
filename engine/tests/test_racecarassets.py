import io
import json
from pathlib import Path
import struct
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from track import kn5
from app import racecarassets as assets


def make_car(ac):
    folder = Path(ac, "content/cars/sport")
    (folder / "data").mkdir(parents=True)
    (folder / "data/lods.ini").write_text("[LOD_0]\nFILE=main.kn5\n[LOD_1]\nFILE=medium.kn5\n")
    material = kn5.Material("paint", "ksPerPixel", 0, 0, 0, [], [("txDiffuse", 0, "Paint.DDS")])
    vertices = np.zeros(3, kn5.VERTEX)
    vertices["pos"] = [(0, 0, 0), (1, 0, 0), (0, 1, 0)]
    vertices["normal"][:, 2] = 1
    mesh = kn5.Node(2, "body", 1, visible=1, vertices=vertices, indices=[0, 1, 2], bs_center=(0, 0, 0))
    pose = np.eye(4)
    pose[3, 2] = 2
    body = kn5.Node(1, "bodywork", 1, matrix=pose.flatten(), children=[mesh, mesh])
    root = kn5.Node(1, "car", 1, matrix=np.eye(4).flatten(), children=[body])
    image = io.BytesIO()
    Image.new("RGB", (4, 4), "red").save(image, "PNG")
    for name, textures in [("main", [("Paint.DDS", image.getvalue())]), ("medium", [])]:
        (folder / (name + ".kn5")).write_bytes(b"".join(kn5.header_bytes(textures, [material]) + kn5.node_bytes(root)))
    for skin in ("01_white", "02_blue"):
        (folder / "skins" / skin).mkdir(parents=True)
    Image.new("RGB", (4, 4), "blue").save(folder / "skins/02_blue/paint.dds", "PNG")
    return folder


class RaceAssetsTest(unittest.TestCase):
    def test_car_folder_ending_in_b_can_name_the_main_texture_donor(self):
        with tempfile.TemporaryDirectory() as ac:
            root = make_car(ac).rename(Path(ac, "content/cars/car_b"))
            (root / "data/lods.ini").unlink()
            (root / "main.kn5").rename(root / "car_b.kn5")
            (root / "medium.kn5").rename(root / "car_b_lod_b.kn5")
            self.assertIn("source=main", assets.manifest(ac, "car_b", "")["materials"][0]["map"])

    def test_skins_share_b_geometry_and_resolve_case_insensitive_overrides(self):
        with tempfile.TemporaryDirectory() as ac:
            make_car(ac)
            default = assets.manifest(ac, "sport", "")
            blue = assets.manifest(ac, "sport", "02_blue")
            self.assertEqual(default["geometry"], blue["geometry"])
            self.assertNotEqual(default["materials"][0]["map"], blue["materials"][0]["map"])
            for view, channel in [(default, 0), (blue, 2)]:
                raw, _ = assets.serve(ac, view["materials"][0]["map"])
                self.assertGreater(Image.open(io.BytesIO(raw)).convert("RGB").getpixel((0, 0))[channel], 240)
            raw, _ = assets.serve(ac, blue["geometry"])
            size, = struct.unpack_from("<I", raw)
            parts = json.loads(raw[4:4+size])
            self.assertEqual(parts, [{"material": 0, "vertices": 6, "indices": 6}])
            positions = np.frombuffer(raw, "<f4", 6 * 8, 4 + size).reshape(6, 8)
            self.assertTrue(np.all(positions[:, 2] == -2), "AC's forward axis points toward preview north")


if __name__ == "__main__":
    unittest.main()
