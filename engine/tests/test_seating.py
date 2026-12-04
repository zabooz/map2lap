"""Roadside seating shares the Library assets and the mapped road clearance rule."""
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest import mock

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT / "engine"))
import geodesy
import mapgeom
import pois
import roads
from app import builtinobjects, modeldata
from scenery import seating


class SeatingTest(unittest.TestCase):
    def test_map_query_uses_tables_and_source_identity(self):
        columns, where, values = pois.WHAT["picnic_tables"]
        self.assertIn("leisure", columns)
        self.assertIn("leisure = 'picnic_table'", where)
        self.assertNotIn("picnic_site", where)
        self.assertEqual(("type", "id"), values)

    def test_all_six_library_variants_share_the_generator_glb(self):
        assets = {asset["builtin"]["name"]: asset for asset in builtinobjects.catalogue(ROOT)}
        for key in ("picnic-bench", "picnic-bench-compact", "picnic-bench-rustic",
                    "park-bench-classic", "park-bench-backless", "park-bench-rustic"):
            asset = assets[key]
            self.assertEqual("prop", asset["category"])
            folder = builtinobjects.folder(ROOT, asset["id"])
            raw = (folder / asset["model"]["file"]).read_bytes()
            self.assertEqual(seating.raw(key), raw)
            self.assertTrue(modeldata.load(raw).primitives)

    def test_cell_overlap_does_not_duplicate_a_table_or_a_bench(self):
        frame = geodesy.EnuFrame(47, 12)
        lon0, lat0, lon1, lat1 = 12.0001, 47.0001, 12.00012, 47.00012
        row = (lon0, lat0, lon1, lat1, "way", "10")
        features = mapgeom.build("infrastructure", ["bench", "other"],
                                 [(mapgeom.POINT, [[[(lon0, lat0)]]]),
                                  (mapgeom.POINT, [[[(lon1, lat1)]]])])
        features.attrs.update({"class": np.array(["bench", "information"]),
                               "src_record": np.array(["n21@2", "n5@1"]),
                               "tags": np.array(['{"backrest":"no","direction":"N"}', "{}"])})
        md = mock.Mock()
        md.pois.return_value = [row]
        md.cell.return_value = SimpleNamespace(layers={"infrastructure": features})
        with mock.patch.object(roads, "cells_of_tile", return_value=(1, 2)):
            bench, table = seating.sites(frame, md, 0, 0)
            self.assertEqual(("way/10", "picnic table"), (table.source, table.sort))
            self.assertTrue(np.allclose([table.x, table.y],
                                       frame.geodetic_to_enu((lat0 + lat1) / 2, (lon0 + lon1) / 2)[:2]))
            self.assertEqual(("node/21", "bench", ("park-bench-backless",), 0.),
                             (bench.source, bench.sort, bench.variants, bench.bearing))
            self.assertEqual([], seating.sites(frame, md, -1, 0))

    def test_whole_rotated_model_must_clear_road_triangle(self):
        site = seating.Site("node/42", 0., 0., "picnic table", seating.PICNIC)
        ground = lambda x, y: np.zeros_like(x)
        placed = seating.place(site, ground, (), (), None)
        self.assertIsNotNone(placed)
        key, pivot, parts = placed
        self.assertIn(key, seating.PICNIC)
        self.assertEqual((0., 0., 0.), pivot)
        _, p, uv, faces, normals = parts[0]
        self.assertEqual(len(p), len(normals))
        corner = p[np.argmax(p[:, 0]), :2]
        road = np.array([corner + [-.03, 0.], corner + [.03, .03], corner + [.03, -.03]])[None]
        self.assertIsNone(seating.place(site, ground, (road,), (), None))
        self.assertIsNotNone(seating.place(site, ground, (road + 5.,), (), None))

    def test_classic_bench_keeps_both_materials_and_faces_the_mapped_direction(self):
        import io
        site = seating.Site("node/43", 0., 0., "bench", ("park-bench-classic",), 0.)
        _, _, parts = seating.place(site, lambda x, y: np.zeros_like(x), (), (), None)
        self.assertEqual(2, len({m for m, *_ in parts}))
        self.assertTrue(np.all(parts[0][1][parts[0][1][:, 2] > .7, 1] < 0))
        mtl = io.StringIO()
        with tempfile.TemporaryDirectory() as folder:
            seating.write_textures(folder, mtl)
            for name, *_ in parts:
                self.assertIn(f"newmtl {name}\n", mtl.getvalue())
                self.assertTrue((Path(folder) / (name + ".png")).is_file())

    def test_seating_is_omitted_in_water_or_on_a_steep_slope(self):
        site = seating.Site("node/43", 0., 0., "picnic table", seating.PICNIC)
        self.assertIsNone(seating.place(site, lambda x, y: x * 2, (), (), None))
        self.assertIsNone(seating.place(site, lambda x, y: np.zeros_like(x), (), (), lambda x, y: True))

    def test_a_bench_with_no_mapped_bearing_can_stand_across_a_slope(self):
        bench = ("park-bench-backless",)
        ground = lambda x, y: x * .3
        mapped = seating.Site("node/42", 0., 0., "bench", bench, 0.)
        free = seating.Site("node/42", 0., 0., "bench", bench)
        self.assertIsNone(seating.place(mapped, ground, (), (), None))
        _, pivot, _ = seating.place(free, ground, (), (), None)
        self.assertEqual((0., 0.), pivot[:2])


if __name__ == "__main__":
    unittest.main()
