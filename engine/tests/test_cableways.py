"""Mapped four-seat gondolas, country variants and tile ownership at the Rossbach road crossing."""
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "src"), str(ROOT / "engine"), str(ROOT / "tools/data")]
from scenery import cableways
from build_cableways import pack_rows
from track.objectlist import TileList


class CablewayTest(unittest.TestCase):
    def test_library_exposes_the_generator_models_under_seilbahn(self):
        from app import objectlibrary
        records = {r["builtin"]["name"]: r for r in objectlibrary.listing(query="Seilbahn")["items"]}
        for key, collision in (("rossbach-tower", "mesh"), ("rossbach-upper-terminal", "mesh"), ("rossbach-cabin", "none")):
            item = records[key]
            self.assertEqual(item["collision"], collision)
            self.assertEqual(objectlibrary.original(item["id"]), (cableways.PACK / (key + ".glb")).read_bytes())

    def test_country_selects_cabin_and_tower_as_one_variant(self):
        default = cableways.variant("AT")
        self.assertEqual(default.cabin, "rossbach-cabin")
        self.assertEqual(cableways.variant(None), default)
        self.assertEqual(cableways.variant("JP"), default)
        swiss = default._replace(cabin="swiss-cabin", tower="swiss-tower")
        with patch.dict(cableways.VARIANTS, CH=swiss):
            self.assertEqual(cableways.variant("CH"), swiss)
            self.assertEqual(cableways.variant("IT"), default)

    def test_only_active_above_ground_four_seat_gondolas_are_packed(self):
        nodes = [dict(type="node", id=i, lon=i, lat=47, tags=t) for i, t in
                 enumerate(({}, {"aerialway": "pylon", "height": "15"}, {}), 1)]
        ways = []
        for i, extra in enumerate(({}, {"aerialway": "chair_lift"}, {"aerialway:occupancy": "8"},
                                   {"tunnel": "yes"}, {"abandoned": "yes"}, {"location": "underground"}), 10):
            ways.append(dict(type="way", id=i, nodes=[1, 2, 3], tags={
                "name": "Example", "aerialway": "gondola", "aerialway:occupancy": "4", **extra}))
        rows = pack_rows(nodes + ways)
        self.assertEqual([r["id"] for r in rows], [10])
        self.assertEqual(rows[0]["nodes"][1], [2, 2, 47, "pylon", 15.0])
        with self.assertRaises(ValueError):
            pack_rows(nodes[:-1] + ways)

    def test_crossing_spans_survive_tiles_without_either_support(self):
        row = dict(id=202, name="Testbahn", nodes=[
            [1, 0, 0, "station", None], [2, 0, 0, "pylon", 15.0], [3, 0, 0, "station", None]])
        xy = np.array([[-22., 30.], [256., 30.], [600., 30.]])
        ground = lambda x, y: np.zeros_like(x)
        boxes = [(0., 0., 256., 256.), (256., 0., 512., 256.)]
        records = []
        for box in boxes:
            objects = TileList()
            groups, textures = cableways.tile([(row, xy)], box, ground, "CH", objects)
            self.assertTrue(textures)
            self.assertTrue(any("cable" == s for s in objects.sorts))
            self.assertTrue(any("gondola cabin" == s for s in objects.sorts))
            self.assertTrue(all(k[1] in ("cableway", "cablewaycol") for k in groups))
            self.assertTrue(all(d["name"] == "Testbahn" for d in objects.details))
            records.append(objects)
        self.assertNotIn("gondola tower", records[0].sorts)
        self.assertEqual(records[1].sorts.count("gondola tower"), 1)

    def test_uncovered_station_ends_get_a_return_wheel_without_local_branding(self):
        row = dict(id=202, name="Testbahn", nodes=[
            [1, 0, 0, "station", None], [2, 0, 0, "pylon", None], [3, 0, 0, "station", None]])
        listed = TileList()
        _, _ = cableways.tile([(row, np.array([[10., 20.], [60., 20.], [110., 20.]]))],
                              (0, 0, 256, 256), lambda x, y: np.zeros_like(x), "CH", listed)
        self.assertEqual(listed.sorts.count("gondola station"), 2)
        self.assertFalse(any("rossbach-upper-terminal" == d.get("asset") for d in listed.details))

    def test_station_replaces_its_building_and_collision_but_keeps_adjacent_house(self):
        from track import make_obj
        import tempfile
        edge = np.array([[0., 0.], [8., 0.], [8., 28.]])
        building = [[0, 0], [8, 0], [8, 28], [0, 28]]
        neighbour = [[0, 0], [8, 0], [8, -8], [0, -8]]
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            shapes = [(key, [("wall", np.zeros((6, 3)), None, None, None)]) for key in ("bld", "bldcol")]
            data = {key: {"pos": [0, 0, 0], "shape": key+".cdae"} for key, _ in shapes}
            for key, _ in shapes:
                houses = [{"item": i, "house": key == "bld", "at": [0, 0, 0], "details": {"footprint": ring}}
                          for i, ring in enumerate((building, neighbour))]
                (path/(key+".objects.json")).write_text(json.dumps({"buildings": houses,
                    "pieces": [[0, None], [1, None]], "runs": [[0, 3], [1, 3]]}))
            listed = TileList()
            vertices, houses = make_obj._buildings_listed(listed, data, shapes, temp, [edge])
            self.assertEqual(listed.kinds, ["house"])
            for name in ("bld", "bldcol"):
                self.assertEqual(vertices[name].tolist(), [-2, -2, -2, 0, 0, 0])

    def test_shipped_crossing_is_georeferenced_and_the_station_is_local(self):
        from geodesy import EnuFrame
        frame = EnuFrame(47.047366, 12.85055)
        lines = list(cableways.near(frame, (-256., -256., 256., 256.)))
        rossbach, = [r for r, xy in lines if r["id"] == 4697517]
        self.assertEqual(sum(p[3] == "pylon" for p in rossbach["nodes"]), 9)
        self.assertIn(11191472256, cableways.TERMINALS)
        self.assertNotIn(rossbach["nodes"][0][0], cableways.TERMINALS)
        self.assertGreater(len(cableways.snapshot()[0]), 1)


if __name__ == "__main__":
    unittest.main()
