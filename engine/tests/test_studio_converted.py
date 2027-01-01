"""An installed track that Studio opened comes back as a new Studio track, with nothing in it but moved places."""
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "src"), str(ROOT / "engine")]
import numpy as np
from PIL import Image

from app import studioinstall, studiotrees
from track import kn5, objectlist

CARS = "local placements = [[\n3 1 0 0 0 1 0 0 0 1 {} 5.5 -7\n]]\nlocal loader = true\n"
CELLS = "[[{},0,0,0,300,[[1,0,0,0,1,0,0,0,1,4,0,5]]]]"
TREES = "; list\ntree: spruce.bin; pos={}, 50.00, -6.00; angle=1; size=0.5; width=1\n"


class Converted(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.ac = Path(temp.name)
        self.tracks = self.ac / "content/tracks"
        (self.ac / "acs.exe").write_bytes(b"")
        self.origin = self.tracks / "hill"
        picture = io.BytesIO()
        Image.new("RGB", (4, 4), "white").save(picture, "PNG")
        self.png = picture.getvalue()
        points = [f"AC_{key}_{i}" for key in ("START", "PIT") for i in range(14)]
        self.model = self.kn5(points + ["AC_HOTLAP_START_0", "AC_AB_START_L", "AC_AB_START_R", "AC_AB_FINISH_L", "AC_AB_FINISH_R"])
        self.objects = {"schema": objectlist.SCHEMA, "kn5": "old", "objects": {},
                        "treefx": {"next": 1, "trees": {"0": {"model": "spruce", "pos": [1, 50, -6], "angle": 1, "size": .5, "width": 1}}}}
        self.files = {"extension/ext_config.ini": "[TREES]\n", "extension/map2lap_weather.lua": "local sun = 1\n", "extension/trees/spruce.bin": b"\1\2",
                      "extension/map2lap_parked_cars.lua": CARS.format(1), "extension/trees/trees.txt": TREES.format("1.00"),
                      "data/surfaces.ini": "[SURFACE_0]\n", "data/map2lap_objects.json": json.dumps(self.objects)}
        for path, value in {**self.files, "hill.kn5": self.model, "ai/fast_lane.ai": b"old line", "data/map2lap_ai.json": "{}", "data/map2lap.json": '{"title":"Hill"}'}.items():
            target = self.origin / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(value if isinstance(value, bytes) else value.encode())

    def kn5(self, points, faces=1):
        """A KN5 with one road mesh and these marks."""
        matrix = tuple(np.eye(4).ravel())
        road = kn5.Node(2, "1ROAD_ground_0_0", 1, visible=1, vertices=np.zeros(3, kn5.VERTEX), indices=np.tile([0, 1, 2], faces),
                        bs_center=(0., 0., 0.), bs_radius=1.)
        root = kn5.Node(1, "map2lap", 1, matrix=matrix, children=[road, *(kn5.Node(1, key, 1, matrix=matrix) for key in points)])
        model = self.ac / "hill.kn5"
        kn5.write(model, [], [kn5.Material("ground", "ksPerPixel", 0, 0, 0, [], [])], root)
        return model.read_bytes()

    def library(self, *numbers):
        """A model library with one triangle per number."""
        parts = [kn5.Node(2, f"nocol_studio_{i}_0", 1, visible=1, vertices=np.zeros(3, kn5.VERTEX), indices=np.array([0, 1, 2]),
                          bs_center=(0., 0., 0.), bs_radius=1.) for i in numbers]
        model = self.ac / "library.kn5"
        kn5.write(model, [], [kn5.Material("ground", "ksPerPixel", 0, 0, 0, [], [])], kn5.Node(1, "map2lap", 1, matrix=tuple(np.eye(4).ravel()), children=parts))
        return model.read_bytes()

    def design(self, **replace):
        """What a design adds to an opened track."""
        fixed = studioinstall.static_files()
        return {"extension/map2lap_studio.kn5": self.library(0), "extension/map2lap_studio.json": "[[0,0,500]]", "extension/map2lap_studio_1.json": CELLS.format(0),
                "extension/map2lap_studio.lua": fixed["extension/map2lap_studio.lua"],
                "extension/ext_config.ini": self.files["extension/ext_config.ini"] + "\n" + fixed["extension/ext_config.ini"], **replace}

    def archive(self, drop=(), **replace):
        name = "m2l_studio_hill"
        project = {"name": "Hill", "closed": False, "width": 8, "version": 1, "nodes": [{}, {}], "source": "hill"}
        files = {name + ".kn5": self.model, "map.png": self.png, "ui/outline.png": self.png, "ui/preview.png": self.png,
                 "data/map2lap.json": '{"length_m":200}', "ui/ui_track.json": '{"pitboxes":"14","city":"Hakone"}',
                 "data/studio.m2l.json": json.dumps(project), "data/map2lap_route.txt": "anchor 46.6 14.3\n0 0\n200 0\n",
                 "data/map.ini": "[PARAMETERS]\nWIDTH=256\nHEIGHT=42\nMARGIN=2\nSCALE_FACTOR=1\nX_OFFSET=2\nZ_OFFSET=4\nDRAWING_SIZE=10\nMAX_SIZE=1000\n",
                 **self.files, **replace}
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as archive:
            for path, value in files.items():
                if path not in drop:
                    archive.writestr(f"content/tracks/{name}/{path}", value)
        length = data.tell()
        data.seek(0)
        return data, length

    def test_moved_cars_and_trees_arrive_and_the_lists_belong_to_the_new_file(self):
        moved = json.loads(json.dumps(self.objects))
        moved["treefx"]["trees"]["0"]["pos"] = [9, 51, -6]
        result = studioinstall.install(self.ac, *self.archive(**{
            "extension/map2lap_parked_cars.lua": CARS.format(9.25), "extension/trees/trees.txt": TREES.format("9.00"),
            "data/map2lap_objects.json": json.dumps(moved)}))
        root = self.tracks / result["name"]
        self.assertIn(" 9.25 5.5 -7", (root / "extension/map2lap_parked_cars.lua").read_text())
        listed = json.loads((root / "data/map2lap_objects.json").read_text())
        self.assertEqual(listed["treefx"]["trees"]["0"]["pos"], [9, 51, -6])
        self.assertEqual(listed["kn5"], objectlist.state_of(root / (root.name + ".kn5")))
        self.assertEqual(json.loads((root / "ui/ui_track.json").read_text())["city"], "Hakone")
        # The line belongs to the old road. Map2Lap makes a new one before a race.
        self.assertFalse((root / "ai/fast_lane.ai").exists() or (root / "data/map2lap_ai.json").exists())
        self.assertEqual((self.origin / "ai/fast_lane.ai").read_bytes(), b"old line")

    def test_what_stood_where_road_was_built_may_be_gone(self):
        bare = json.loads(json.dumps(self.objects))
        bare["treefx"]["trees"] = {}
        result = studioinstall.install(self.ac, *self.archive(**{
            "extension/map2lap_parked_cars.lua": CARS.replace("3 1 0 0 0 1 0 0 0 1 {} 5.5 -7", ""), "extension/trees/trees.txt": "; list\n",
            "data/map2lap_objects.json": json.dumps(bare)}))
        self.assertEqual((self.tracks / result["name"] / "extension/trees/trees.txt").read_text(), "; list\n")
        # Nothing may come twice or anew.
        twice = TREES.format("9.00") + TREES.format("9.00").split("\n", 1)[1]
        with self.assertRaisesRegex(ValueError, "more than its places"):
            studioinstall.install(self.ac, *self.archive(**{"extension/trees/trees.txt": twice}))

    def test_a_new_start_brings_the_grid_of_a_drawn_road(self):
        def marked(slots, *gates):
            names = [f"AC_{key}_{i}" for key in ("START", "PIT") for i in range(slots)] + ["AC_HOTLAP_START_0"]
            return self.kn5(names + [f"AC_{gate}_{side}" for gate in gates for side in "LR"])
        route, lap = ("AB_START", "AB_FINISH"), ("TIME_0", "TIME_1", "TIME_2")
        band = {"name": "Hill", "closed": True, "width": 8, "version": 1, "nodes": [{"curve": {"kind": "band"}}], "source": "hill"}
        two = {**band, "nodes": [{"curve": {"kind": "auto"}}] * 2}
        for slots, gates, change, good in ((4, route, {}, True), (4, route[:1], {}, False), (3, route, {}, False), (4, lap, {}, False),
                                           (4, lap, {"data/studio.m2l.json": json.dumps(band)}, True), (4, route, {"data/studio.m2l.json": json.dumps(two)}, True)):
            files = {"m2l_studio_hill.kn5": marked(slots, *gates), "ui/ui_track.json": '{"pitboxes":"4"}', **change}
            with self.subTest(slots=slots, gates=gates, change=change):
                if good:
                    studioinstall.install(self.ac, *self.archive(**files))
                else:
                    with self.assertRaisesRegex(ValueError, "grid or timing"):
                        studioinstall.install(self.ac, *self.archive(**files))

    def test_nothing_but_places_may_change(self):
        cars, trees = "extension/map2lap_parked_cars.lua", "extension/trees/trees.txt"
        for path, value, reason in ((cars, CARS.format(9) + "os.execute('x')", "more than its places"), (cars, CARS.format("os.exit()"), "float"),
                                    (cars, CARS.format("nan"), "more than its places"),
                                    (trees, TREES.format("9.00").replace("spruce", "other"), "more than its places"),
                                    ("extension/map2lap_weather.lua", "changed", "was changed"), ("extension/ext_config.ini", "[SCRIPT_...]", "was changed"),
                                    ("extension/new.lua", "x", "Unexpected"), ("ai/fast_lane.ai", b"x", "Unexpected"), ("../../outside", "x", "Unexpected")):
            with self.subTest(path=path, value=value), self.assertRaisesRegex(ValueError, reason):
                studioinstall.install(self.ac, *self.archive(**{path: value}))
        with self.assertRaisesRegex(ValueError, "incomplete"):
            studioinstall.install(self.ac, *self.archive(drop=("extension/trees/spruce.bin",)))
        self.assertEqual([p.name for p in self.tracks.iterdir()], ["hill"])

    def test_a_design_comes_beside_what_the_track_has(self):
        result = studioinstall.install(self.ac, *self.archive(**self.design()))
        root = self.tracks / result["name"]
        self.assertTrue((root / "extension/ext_config.ini").read_text().startswith("[TREES]\n\n[SCRIPT_...]\nSCRIPT=map2lap_studio.lua\n"))
        self.assertEqual((root / "extension/map2lap_weather.lua").read_text(), "local sun = 1\n")
        self.assertEqual(json.loads((root / "extension/map2lap_studio.json").read_text()), [[0, 0, 500]])

    def test_the_plants_of_a_design_join_the_trees_of_the_track(self):
        """In the object list too: the Editor writes trees.txt anew from it."""
        trees, bush = "extension/trees/trees.txt", {"extension/trees/studio_halong_bush.bin": studiotrees.model("halong_bush")}
        added = studiotrees.MARK + "tree: studio_halong_bush.bin; pos=4.00, 1.00, 5.00; angle=90; size=1.000; width=1.100\n"
        result = studioinstall.install(self.ac, *self.archive(**bush, **{trees: TREES.format("1.00") + added}))
        root = self.tracks / result["name"]
        self.assertEqual((root / trees).read_text(), TREES.format("1.00") + added)
        listed = json.loads((root / "data/map2lap_objects.json").read_text())["treefx"]
        self.assertEqual((2, {"model": "studio_halong_bush", "pos": [4, 1, 5], "angle": 90, "size": 1, "width": 1.1}), (listed["next"], listed["trees"]["1"]))
        for change in ({trees: TREES.format("1.00") + added + "os.exit()\n"}, {trees: TREES.format("1.00") + added.replace("bush", "fan")},
                       {trees: TREES.format("1.00").replace("spruce", "other") + added}, {"extension/trees/studio_halong_bush.bin": b"other"}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.archive(**{**bush, trees: TREES.format("1.00") + added, **change}))

    def test_a_track_without_trees_gets_a_list_and_its_setting(self):
        trees, config = "extension/trees/trees.txt", "extension/ext_config.ini"
        (self.origin / trees).unlink()
        self.files.pop(trees)
        # Studio appends its own LF-delimited section to the exact original bytes.
        # Let both line endings travel through the ZIP unchanged, on every platform.
        lf, crlf = b"[LIGHTING]\n", b"[LIGHTING]\r\n"
        for own, changed in ((lf, crlf), (crlf, lf)):
            with self.subTest(original=own):
                (self.origin / config).write_bytes(own)
                extra = b"\n" + studiotrees.CONFIG.encode("ascii")
                added = {trees: studiotrees.MARK + "tree: studio_halong_bush.bin; pos=4.00, 1.00, 5.00; angle=90; size=1.000; width=1.100\n",
                         "extension/trees/studio_halong_bush.bin": studiotrees.model("halong_bush"), config: own + extra}
                result = studioinstall.install(self.ac, *self.archive(**added))
                self.assertTrue((self.tracks / result["name"] / config).read_bytes().startswith(added[config]))
                with self.assertRaises(ValueError):
                    studioinstall.install(self.ac, *self.archive(**{**added, config: own}))
                with self.assertRaisesRegex(ValueError, "original track was changed"):
                    studioinstall.install(self.ac, *self.archive(**{**added, config: changed + extra}))

    def test_a_design_brings_only_known_scripts_and_whole_scenery(self):
        lua, config, index = ("extension/" + name for name in ("map2lap_studio.lua", "ext_config.ini", "map2lap_studio.json"))
        for change, drop, reason in (({lua: "os.exit()"}, (), "modified"), ({config: "[TREES]\n\n[SCRIPT_...]\nSCRIPT=other.lua\n"}, (), "was changed"),
                                     ({config: "[TREES]\n"}, (), "incomplete"), ({}, (index,), "incomplete"), ({}, ("extension/map2lap_studio_1.json",), "region index"),
                                     ({"extension/map2lap_studio_1.json": CELLS.format(7)}, (), "scenery"), ({"data/startinglights.ini": "[X]"}, (), "modified")):
            with self.subTest(change=change, drop=drop), self.assertRaisesRegex(ValueError, reason):
                studioinstall.install(self.ac, *self.archive(drop=drop, **self.design(**change)))
        with self.assertRaisesRegex(ValueError, "incomplete"):
            studioinstall.install(self.ac, *self.archive(**{config: self.design()[config]}))

    def test_a_design_adds_to_the_scenery_of_a_track_drawn_in_studio(self):
        own = self.design()
        for path, value in own.items():
            (self.origin / path).write_bytes(value if isinstance(value, bytes) else value.encode())
        joined = {**own, "extension/map2lap_studio.kn5": self.library(0, 1), "extension/map2lap_studio.json": "[[0,0,500],[900,0,500]]",
                  "extension/map2lap_studio_2.json": CELLS.format(1)}
        for files in (own, joined):
            result = studioinstall.install(self.ac, *self.archive(**files))
            self.assertEqual(len(list((self.tracks / result["name"] / "extension").glob("map2lap_studio_*.json"))), len(files) - 4)
        with self.assertRaisesRegex(ValueError, "was changed"):
            studioinstall.install(self.ac, *self.archive(**{**joined, "extension/map2lap_studio_1.json": CELLS.format(1)}))

    def test_a_mesh_as_large_as_in_the_original_stays_and_a_larger_one_is_refused(self):
        marks = [f"AC_{key}_{i}" for key in ("START", "PIT") for i in range(14)] + ["AC_HOTLAP_START_0", "AC_AB_START_L", "AC_AB_START_R", "AC_AB_FINISH_L", "AC_AB_FINISH_R"]
        large, larger = (self.kn5(marks, faces=kn5.MAX_COLLISION_FACES + n) for n in (5, 6))
        (self.origin / "hill.kn5").write_bytes(large)
        studioinstall.install(self.ac, *self.archive(**{"m2l_studio_hill.kn5": large}))
        with self.assertRaisesRegex(ValueError, "Oversized"):
            studioinstall.install(self.ac, *self.archive(**{"m2l_studio_hill.kn5": larger}))

    def test_the_original_has_to_be_there_and_cannot_be_a_path(self):
        project = {"name": "Hill", "closed": False, "width": 8, "version": 1, "nodes": [{}, {}]}
        for source in ("gone", "../hill", "", 4):
            with self.subTest(source=source), self.assertRaisesRegex(ValueError, "original"):
                studioinstall.install(self.ac, *self.archive(**{"data/studio.m2l.json": json.dumps({**project, "source": source})}))


if __name__ == "__main__":
    unittest.main()
