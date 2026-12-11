"""Verge geometry and its source opacity survive a regional library colour edit."""
import io
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "src"))
import generator  # noqa: F401; runtime engine imports
from app import trackedits, trackheights, tracksurfaces, trackverges
from test_trackheights import raster
from track import kn5
from track.textures import dds_mipmaps


class VergeTest(unittest.TestCase):
    def test_bridge_and_built_stitch_recolour_preserves_physics_positions_and_world_repeat(self):
        names = ["1ROAD_deck_0_0", "nocol_road_asphalt_2lane_0_0", "1ROAD_stitch_9"]
        key = "a" * 64
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            Image.new("RGB", (8, 8), (90, 60, 30)).save(root / "colour.png")
            path = root / "source.kn5"
            path.touch()
            v = np.zeros(4, kn5.VERTEX)
            v["pos"] = [[0, 1, 0], [4, 1, 0], [0, 2, 8], [4, 2, 8]]
            tri = np.array([[0, 2, 1], [1, 2, 3]], dtype="<u2")
            scan = {"meshes": [{"name": n, "indices": 6, "vertices": 4, "material": 0, "data": (v, tri)} for n in names],
                    "textures": [], "materials": [kn5.Material("ground", "ksMultilayer", 0, 0, 0, [], [])]}
            edits = [{"mesh": n, "faces": [[1, 1]], "material": key} for n in names]
            with mock.patch.object(trackverges.trackwalls, "asset_files", return_value=(root, {"repeat": [2, 4]})):
                result = trackverges.extend("", "", path, scan, edits)
            self.assertEqual([[0, 1, 1], [1, 1, 1], [2, 1, 1]], sorted(result["wall_hidden"]))
            self.assertEqual(1, len(result["wall_images"]))
            for sub in result["meshes"][3:]:
                vertices, faces = sub["data"]
                np.testing.assert_array_equal(vertices["pos"][faces], v["pos"][tri[1:]])
                np.testing.assert_allclose(vertices["uv"], vertices["pos"][:, [0, 2]] / [2, 4])
                self.assertEqual(sub["name"].split("_")[0], sub["verge_source"]["mesh"].split("_")[0])

    def test_partial_asphalt_finish_keeps_the_whole_original_collision_in_save(self):
        material = kn5.Material("asphalt", "ksPerPixel", 0, 0, 0, [], [])
        v = np.zeros(4, kn5.VERTEX)
        v["pos"] = [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]]
        tri = np.array([[0, 1, 2], [1, 3, 2]], dtype="<u2")
        name, key = "1ROAD_deck_0_0", "a" * 64
        scan = {"meshes": [{"name": name, "indices": 6, "vertices": 4, "material": 0, "data": (v, tri)}],
                "materials": [material], "textures": []}
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path = root / "road.kn5"
            path.touch()
            Image.new("RGB", (4, 4)).save(root / "colour.png")
            with mock.patch.object(trackverges.trackwalls, "asset_files", return_value=(root, {"repeat": [2, 2]})):
                result = trackverges.extend("", "", path, scan, [{"mesh": name, "faces": [[1, 1]], "material": key}],
                                            for_save=True)
        self.assertEqual([], result["wall_hidden"])
        self.assertEqual({0: 0}, result["finish_renderable"])
        self.assertEqual([name], [m["name"] for m in result["meshes"] if m["name"].startswith("1ROAD_")])
        drawn = result["meshes"][1:]
        self.assertEqual([0, 1], sorted(m["material"] for m in drawn))
        for mesh in drawn:
            self.assertTrue(mesh["name"].startswith("nocol_"))
            vertices, faces = mesh["data"]
            np.testing.assert_array_equal(vertices["pos"][faces], v["pos"][tri[mesh["material"]:mesh["material"]+1]])

    def test_approach_strip_and_deck_share_the_existing_finish_and_road_light(self):
        def piece(name, material, z0, z1, height=0):
            vertices = np.zeros(4, kn5.VERTEX)
            vertices["pos"] = [[0, height, z0], [4, height, z0], [0, height, z1], [4, height, z1]]
            tri = np.array([[0, 2, 1], [1, 2, 3]], dtype="<u2")
            return {"name": name, "indices": 6, "vertices": 4, "material": material, "data": (vertices, tri)}
        light = [(k, v, (0, 0), (0, 0, 0), (0, 0, 0, 0)) for k, v in (("ksAmbient", .41), ("ksDiffuse", .27))]
        materials = [kn5.Material(n, "ksPerPixel", 0, 0, 0, light, []) for n in ("ground_0_0", "asphalt")]
        deck, strip = "1ROAD_deck_asphalt_0_0", "1GRAVEL_ground_0_0_1"
        meshes = [piece(deck, 1, 0, 8), piece(strip, 1, -.5, 0), piece("1ROAD_ground_0_0", 0, -8, 0),
                  piece("1ROAD_deck_asphalt_0_1", 1, 0, 8, 4)]
        scan = {"meshes": meshes, "materials": materials, "textures": []}
        key = "a" * 64
        saved = {"surfaces": [{"mesh": deck, "material": key, "faces": [[0, 2]]}]}
        self.assertTrue(trackedits._needs_material_save(saved))
        self.assertFalse(trackedits._needs_material_save({**saved, "road_finish_joints": 1}))
        with self.assertRaisesRegex(ValueError, "asphalt strip"):
            tracksurfaces.checked([{**saved["surfaces"][0], "mesh": "1ROAD_ground_0_0"}], scan)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path = root / "road.kn5"
            path.touch()
            Image.new("RGB", (4, 4)).save(root / "colour.png")
            for clicked in (deck, strip):
                edits = [{"mesh": clicked, "faces": [[0, 2]], "material": key}]
                with mock.patch.object(trackverges.trackwalls, "asset_files", return_value=(root, {"repeat": [2, 2]})):
                    result = trackverges.extend("", "", path, scan, edits)
                self.assertEqual({deck, strip}, {m["verge_source"]["mesh"] for m in result["meshes"][4:]})
                self.assertEqual(light, result["materials"][-1].props)
                self.assertEqual(1, len({m["material"] for m in result["meshes"][4:]}))

    def test_older_verge_assignment_can_be_resaved_without_changing_the_edit(self):
        surface = {"mesh": "nocol_road_edge_dirt_1_0", "material": "b" * 64, "faces": [[0, 1]]}
        self.assertTrue(trackedits._needs_material_save({"surfaces": [surface]}))
        self.assertFalse(trackedits._needs_material_save({"surfaces": [surface], "matte_verges": True}))
        self.assertFalse(trackedits._needs_material_save({"surfaces": [{"mesh": surface["mesh"], "faces": [[0, 1]]}]}))

    def test_save_updates_legacy_stock_and_painted_verge_textures(self):
        from app import trackdetail
        source = Image.new("RGBA", (16, 16), (170, 155, 140, 0))
        source.paste((170, 155, 140, 255), (4, 0, 12, 16))
        buf = io.BytesIO()
        source.save(buf, "PNG")
        png = buf.getvalue()
        dds = dds_mipmaps(source, alpha=True, smallest=1)
        old = "map2lap_verge_" + "a" * 16 + "_" + "b" * 64 + ".dds"
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "old.kn5"
            path.write_bytes(b"header" + png + dds)
            textures = [("edge_dirt.png", 6, len(png)), (old, 6 + len(png), len(dds)),
                        ("asphalt.png", 6, len(png))]
            materials = [kn5.Material(Path(name).stem, "ksPerPixelAT", 0, 1, 0, [], [("txDiffuse", 0, name)])
                         for name, _, _ in textures]
            scan = {"materials": materials, "textures": textures, "meshes": []}
            with mock.patch("app.tracknative.inherited", return_value={}):
                table, _, _, _, _, _, files = trackdetail.saved(tmp, "old", "base", [], scan, None, path)
            self.assertIsNotNone(table)
            self.assertEqual(set(files["replace"]), {"edge_dirt.png", old})
            for raw in files["replace"].values():
                with Image.open(io.BytesIO(raw)) as image:
                    self.assertLessEqual(image.convert("L").getpixel((8, 8)), 126)
                    np.testing.assert_array_equal(image.getchannel("A"), source.getchannel("A"))

    def test_pale_library_gravel_is_toned_down_inside_the_original_cutout(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "colour.png"
            source = Image.new("RGBA", (16, 16), (90, 60, 30, 0))
            source.paste((90, 60, 30, 255), (4, 0, 12, 16))
            Image.new("RGB", (16, 16), (164, 155, 140)).save(path)
            raw = trackverges._decal(dds_mipmaps(source, alpha=True), path, (1.6, 1.6))
            with Image.open(io.BytesIO(raw)) as out:
                np.testing.assert_array_equal(out.getchannel("A"), source.getchannel("A"))
                self.assertLessEqual(out.convert("L").getpixel((8, 8)), 126)
                r, g, b = out.getpixel((8, 8))[:3]
                self.assertGreater(r, g)
                self.assertGreater(g, b)

    def test_only_visible_selected_faces_get_colour_inside_the_existing_alpha(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            src = Image.new("RGBA", (16, 16), (90, 60, 30, 0))
            src.paste((90, 60, 30, 255), (4, 0, 12, 16))
            image = dds_mipmaps(src, alpha=True, smallest=1)
            path = root / "source.kn5"
            path.write_bytes(image)
            Image.new("RGB", (16, 16), (40, 100, 160)).save(root / "colour.png")
            verts = np.zeros(18, kn5.VERTEX)
            verts["pos"][:, 0] = np.arange(18)
            faces = np.arange(18, dtype="<u2").reshape(-1, 3)
            name, key = "nocol_road_edge_dirt_1_0", "b" * 64
            scan = {"meshes": [{"name": name, "indices": 18, "vertices": 18, "material": 0, "data": (verts, faces)}],
                    "textures": [("edge.dds", 0, len(image))], "wall_hidden": [[0, 1, 1]],
                    "materials": [kn5.Material("edge_dirt", "ksPerPixelAT", 0, 1, 0, [], [("txDiffuse", 0, "edge.dds")])]}
            edits = [{"mesh": name, "material": key, "faces": [[0, 5]]}, {"mesh": name, "faces": [[3, 1]]}]
            with mock.patch.object(trackverges.trackwalls, "asset_files", return_value=(root, {"repeat": [1.6, 1.6]})):
                result = trackverges.extend("", "", path, scan, edits)
            result["points"] = {}
            for mesh in result["meshes"]:
                mesh.update(center=[0, 0, 0], radius=20)
            moved = trackheights.moved(path, result, {}, [{**raster(peak=0), "mesh_offsets": {"0": [[6, 1000, 0, 0]]}}])
            self.assertEqual(1, moved.vertices[1]["pos"][3, 1])
            patch = result["meshes"][1]
            self.assertEqual([[0, 1], [2, 1], [4, 1]], patch["verge_source"]["faces"])
            v, tri = patch["data"]
            np.testing.assert_array_equal(v[tri], verts[faces[[0, 2, 4]]])
            self.assertEqual(scan["materials"][0].shader, result["materials"][patch["material"]].shader)
            with Image.open(io.BytesIO(next(iter(result["wall_images"].values())))) as changed:
                np.testing.assert_array_equal(changed.getchannel("A"), src.getchannel("A"))
                np.testing.assert_allclose(changed.getpixel((8, 8))[:3], (40, 100, 160), atol=8)


if __name__ == "__main__":
    unittest.main()
