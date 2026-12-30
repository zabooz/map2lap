"""A browser export can only install one complete Studio track in a new AC folder."""
import io
import os
from unittest import mock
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

from app import mytracks, studioinstall, studioseason, studiotrees, weather
from track import kn5


class StudioInstall(unittest.TestCase):
    def test_scenery_defines_the_night_condition_for_its_lamps_and_windows(self):
        fixed = studioinstall.static_files()
        self.assertIn("ac.TrackCondition('NIGHT_SMOOTH')", fixed[studioinstall.SCRIPT])
        self.assertIn("[INCLUDE: common/conditions.ini]", fixed[studioinstall.CONFIG].splitlines())

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.ac = Path(temp.name)
        self.tracks = self.ac / "content/tracks"
        (self.ac / "acs.exe").write_bytes(b"")
        self.tracks.mkdir(parents=True)
        self.name = "m2l_studio_test"
        self.existing = self.tracks / self.name
        self.existing.mkdir()
        (self.existing / "keep").write_text("unchanged", encoding="utf-8")

    def reject(self, files, match=None):
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as archive:
            for name, value in files.items():
                archive.writestr(f"content/tracks/{self.name}/{name}", value)
        length = data.tell()
        data.seek(0)
        with self.assertRaisesRegex(ValueError, match or "."):
            studioinstall.install(self.ac, data, length)
        self.assertEqual(list(self.tracks.iterdir()), [self.existing])
        self.assertEqual(list(self.existing.iterdir()), [self.existing / "keep"])
        self.assertEqual((self.existing / "keep").read_text(encoding="utf-8"), "unchanged")

    def test_only_the_expected_files_and_paths(self):
        for name in ("../../outside", "..\\keep", "extension/other.lua", "data/script.lua", "files.dll",
                     "data/map2lap.json:alt", "sub/../map.png"):
            with self.subTest(name=name):
                self.reject({name: "extra"}, "Unexpected")
        self.assertFalse((self.ac / "content/outside").exists())

    def test_incomplete_or_corrupt_archive_never_appears(self):
        self.reject({"map.png": b"not a map"})
        with self.assertRaises(ValueError):
            studioinstall.install(self.ac, io.BytesIO(b"bad"), 3)
        with self.assertRaises(ValueError):
            studioinstall.install(self.ac, io.BytesIO(), studioinstall.MAX_UPLOAD+1)
        self.assertEqual(list(self.tracks.iterdir()), [self.existing])

    def test_only_the_top_level_drawing_supplies_installation_metadata(self):
        # A converted track can carry other layouts in folders of its own.
        with zipfile.ZipFile(io.BytesIO(), "w") as archive:
            for sub, title in (("layout/", "Secondary"), ("", "Main")):
                archive.writestr(f"content/tracks/{self.name}/{sub}data/studio.m2l.json", json.dumps({"name": title}))
            self.assertEqual(studioinstall._project(archive)["name"], "Main")

    def archive(self, scenery=False, road_faces=1, pits=False, lights=0, verges=(), lap=False, **replace):
        matrix = tuple(np.eye(4).ravel())
        gates = ("TIME_0", "TIME_1", "TIME_2") if lap else ("AB_START", "AB_FINISH")
        points = ["AC_START_0", "AC_PIT_0", "AC_HOTLAP_START_0", *(f"AC_{gate}_{side}" for gate in gates for side in "LR")]
        road = kn5.Node(2, "1ROAD_studio_0", 1, visible=1, vertices=np.zeros(3, kn5.VERTEX),
                        indices=np.tile([0, 1, 2], road_faces), bs_center=(0., 0., 0.), bs_radius=1.)
        root = kn5.Node(1, "Root", 1, matrix=matrix, children=[road]+[kn5.Node(1, key, 1, matrix=matrix) for key in points])
        if pits:
            from dataclasses import replace as rename
            root.children.append(rename(road, name="1PIT_studio_0"))
        if verges:
            from dataclasses import replace as rename
            root.children.extend(rename(road, name=name) for name in verges)
        if lights:
            from dataclasses import replace as rename
            root.children.extend(rename(road, name=f"KS_START_LIGHT_{i}") for i in range(lights))
        material = kn5.Material("Asphalt", "ksPerPixel", 0, 0, 0, [], [])
        model = self.ac / "test.kn5"
        kn5.write(model, [], [material], root)
        picture = io.BytesIO()
        Image.new("RGB", (4, 4), "white").save(picture, "PNG")
        png = picture.getvalue()
        files = {self.name+".kn5": model.read_bytes(), "data/surfaces.ini": studioinstall.static_files()["data/surfaces.ini"],
                 "map.png": png, "ui/outline.png": png, "ui/preview.png": png,
                 "data/map2lap.json": '{"length_m":120,"edits":{"source":"ignored"}}', "ui/ui_track.json": '{"pitboxes":"1"}',
                 "data/studio.m2l.json": json.dumps(dict(name="Ridge", closed=False, width=9, version=1, nodes=[{}, {}])),
                 "data/map2lap_route.txt": " \n0 0\n120 0\n",
                 "data/map.ini": "[PARAMETERS]\nWIDTH=256\nHEIGHT=42\nMARGIN=2\nSCALE_FACTOR=1\n"
                                 "X_OFFSET=2\nZ_OFFSET=4\nDRAWING_SIZE=10\nMAX_SIZE=1000\n"}
        if scenery:
            road.name = "nocol_studio_0_0"
            kn5.write(model, [], [material], kn5.Node(1, "Root", 1, matrix=matrix, children=[road]))
            files.update(studioinstall.static_files())
            files.update({"extension/map2lap_studio.kn5": model.read_bytes(),
                          "extension/map2lap_studio.json": "[[0,0,500]]",
                          "extension/map2lap_studio_1.json": "[[0,0,0,0,300,[[1,0,0,0,1,0,0,0,1,4,0,5]]]]"})
        if lights:
            files["data/startinglights.ini"] = "[SETTINGS]\nEMISSIVE=255,0,0,255\nINTENSITY=2\nDIFFUSE=0.3\n"
        else:
            files.pop("data/startinglights.ini", None)
        binary = io.BytesIO()
        with zipfile.ZipFile(binary, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for path, value in (files | replace).items():
                archive.writestr(f"content/tracks/{self.name}/{path}", value)
        binary.seek(0)
        return binary, len(binary.getvalue())

    def test_a_large_painted_layout_installs_without_raising_other_metadata_limits(self):
        plan = dict(name="Paint", closed=False, width=9, version=1, nodes=[{}, {}],
                    ground=[dict(texture=None, size=6, strength=1, soft=.2, path=[[123.45, 456.78]] * 1000)] * 500)
        text = json.dumps(plan)
        self.assertGreater(len(text), 8 * 1024**2)
        result = studioinstall.install(self.ac, *self.archive(**{"data/studio.m2l.json": text}))
        self.assertEqual((self.tracks / result["name"] / "data/studio.m2l.json").read_text(), text)
        with self.assertRaisesRegex(ValueError, "metadata"):
            studioinstall.install(self.ac, *self.archive(**{"data/map2lap.json": text}))
        self.assertEqual(studioinstall.MAX_PROJECT, 256 * 1024**2)
        with mock.patch.object(studioinstall, "MAX_PROJECT", len(text) - 1), self.assertRaisesRegex(ValueError, "blueprint"):
            studioinstall.install(self.ac, *self.archive(**{"data/studio.m2l.json": text}))

    def test_geo_blueprint_keeps_its_anchor_and_only_its_own_model_notices(self):
        notices = ["© Creator A\r\n", "© Creator B\n"]
        project = dict(name="Coast", closed=False, width=9, version=1, nodes=[{}, {}],
                       geo=[-34.6038995, -58.38160004], credits={"licenses": notices})
        files = {"data/studio.m2l.json": json.dumps(project),
                 "data/map2lap_route.txt": "anchor -34.60389950 -58.38160004\n0 0\n120 0\n",
                 "ui/credits.txt": "\n\n".join(notices)}
        result = studioinstall.install(self.ac, *self.archive(**files))
        target = self.tracks / result["name"]
        for path, text in files.items():
            self.assertEqual((target / path).read_bytes(), text.encode("utf-8"))
        for other in ({"ui/credits.txt": "different"}, {"ui/credits.txt": None},
                      {"ui/credits.txt/file.ini": "other"}):
            bad = {k: v for k, v in (files | other).items() if v is not None}
            with self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.archive(**bad))

    def test_an_anchor_must_be_valid_and_match_the_blueprint(self):
        def check(head, **metadata):
            plan = dict(name="Coast", closed=False, width=9, version=1, nodes=[{}, {}], **metadata)
            bad = {"data/studio.m2l.json": json.dumps(plan), "data/map2lap_route.txt": head + "\n0 0\n120 0\n"}
            with self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.archive(**bad))
        check("anchor 42.9 9.36")
        check("anchor 42.9 9.36", geo=[-42.9, 9.36])
        check(" ", geo=[42.9, 9.36])
        for geo in ([91, 4], [1, -181], [True, 1], ["42", 6], [1], None, [0, 0, 0]):
            check(" ", geo=geo)

    def test_lanes_for_traffic_are_checked_and_announced(self):
        lane = dict(id=1, name="Lane 1 (1)", role=1, loop=False, points=[[0, 0, 0], [8, 0, 0], [16, 0, 0]])
        good = dict(lanes=[lane], intersections=[], areas=[], songDivider=0,
                    rules=dict(laneRoles=[dict(name="Road", priority=0, speedLimit=110)]))
        result = studioinstall.install(self.ac, *self.archive(**{"data/traffic.json": json.dumps(good)}))
        track = self.tracks / result["name"]
        self.assertEqual(json.loads((track / "data/traffic.json").read_text()), good)
        self.assertEqual(json.loads((track / "data/map2lap.json").read_text())["lanes"], 1)
        closing = dict(good, songDivider=1, lanes=[dict(lane, params={"songMerge": 2}), dict(lane, id=2, name="Lane 2 (2)")])
        result = studioinstall.install(self.ac, *self.archive(**{"data/traffic.json": json.dumps(closing)}))
        self.assertEqual(json.loads((self.tracks / result["name"] / "data/map2lap.json").read_text())["lanes"], 2)
        plain = studioinstall.install(self.ac, *self.archive())
        self.assertNotIn("lanes", json.loads((self.tracks / plain["name"] / "data/map2lap.json").read_text()))
        for bad in (dict(good, lanes=[]), dict(good, script="x.lua"), dict(good, lanes=[dict(lane, params={"a": 1})]), dict(good, lanes=[dict(lane, params={"songMerge": 1})]), dict(good, songDivider=7),
                    dict(good, lanes=[dict(lane, points=[[0, 0, 0], [8, 0, "x"], [9, 0, 0]])]), dict(good, lanes=[dict(lane, name="Lane 9 (9)")])):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.archive(**{"data/traffic.json": json.dumps(bad)}))

    def test_traffic_may_run_on_every_drawn_track(self):
        from app import studiodesign
        for text in (studioinstall.static_files()["data/surfaces.ini"], *(studiodesign.surfaces(w).decode() for w in studiodesign.SCRIPTS)):
            physics = text.partition("[_SCRIPTING_PHYSICS]")[2].partition("[")[0]
            self.assertIn("ALLOW_NEW_MODE_SCRIPTS=1", physics)

    def test_zip_stays_on_the_track_volume_and_tidy_only_removes_abandoned_work(self):
        with mock.patch.object(tempfile, "TemporaryFile", wraps=tempfile.TemporaryFile) as create:
            studioinstall.install(self.ac, *self.archive())
        where = Path(create.call_args.kwargs["dir"])
        self.assertEqual(where.parent, self.tracks)
        self.assertFalse(where.exists())
        active = self.tracks / f".studio-map2lap-{os.getpid()}-12345678"
        stale = self.tracks / ".studio-map2lap-99999-87654321"
        other = self.tracks / ".studio-private"
        for folder in (active, stale, other):
            (folder / "track").mkdir(parents=True)
        with mock.patch.object(studioinstall.system, "is_python", side_effect=lambda pid: int(pid) == os.getpid()):
            studioinstall.tidy(self.ac)
        self.assertFalse(stale.exists())
        for folder in (active, other, self.existing):
            self.assertTrue(folder.is_dir())

    def test_a_drawn_grid_may_be_as_large_as_track_studio_allows(self):
        gates = [f"AC_{gate}_{side}" for gate in ("AB_START", "AB_FINISH") for side in "LR"]
        points = {name: (0., 0., 0.) for name in ["AC_HOTLAP_START_0", *gates] + [f"AC_{key}_{i}" for i in range(33) for key in ("START", "PIT")]}
        studioinstall._check_grid(points, False, 32)
        with self.assertRaises(ValueError):
            studioinstall._check_grid(points, False, 33)

    def test_native_start_lights_use_six_exact_lens_names_and_a_fixed_switch(self):
        for count in (5, 7):
            with self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.archive(lights=count))
        with self.assertRaises(ValueError):
            studioinstall.install(self.ac, *self.archive(lights=6, **{"data/startinglights.ini": "changed"}))
        result = studioinstall.install(self.ac, *self.archive(lights=6))
        self.assertIn("INTENSITY=2", (self.tracks/result["name"]/"data/startinglights.ini").read_text())

    def test_driveable_apron_uses_the_same_pit_contact_as_song_tracks(self):
        result = studioinstall.install(self.ac, *self.archive(pits=True))
        surfaces = (self.tracks / result["name"] / "data/surfaces.ini").read_text(encoding="utf-8")
        self.assertIn("KEY=PIT", surfaces)
        self.assertIn("IS_PITLANE=1", surfaces)
        self.assertNotIn("KEY=WALL", surfaces)

    def test_kerbs_and_runoff_have_defined_contact_and_unknown_surfaces_stay_out(self):
        names = ["1KERB_studio_left_0", "1GRAVEL_studio_right_0"]
        result = studioinstall.install(self.ac, *self.archive(verges=names))
        surfaces = (self.tracks / result["name"] / "data/surfaces.ini").read_text(encoding="utf-8")
        for key in ("KERB", "GRAVEL"):
            self.assertIn("KEY=" + key, surfaces)
        with self.assertRaisesRegex(ValueError, "Unknown Studio mesh"):
            studioinstall.install(self.ac, *self.archive(verges=["1SAND_studio_0"]))

    def test_cached_client_cannot_install_an_oversized_collider_with_valid_indices(self):
        with self.assertRaisesRegex(ValueError, "collision"):
            studioinstall.install(self.ac, *self.archive(road_faces=65536))
        self.assertEqual(list(self.tracks.iterdir()), [self.existing])

    def test_preserve_existing_folder_and_recheck_the_game_before_publish(self):
        def running():
            raise RuntimeError("game opened")
        with self.assertRaisesRegex(RuntimeError, "game opened"):
            studioinstall.install(self.ac, *self.archive(), may_install=running)
        self.assertEqual(list(self.tracks.iterdir()), [self.existing])
        result = studioinstall.install(self.ac, *self.archive())
        self.assertEqual(result, {"title": "Ridge (2)", "name": self.name+"_2"})
        copy = self.tracks / result["name"]
        self.assertTrue((copy / (copy.name+".kn5")).exists())
        self.assertEqual(mytracks.saved_in_editor(self.ac, copy.name), "Ridge (2)")
        info, = mytracks.listing(self.ac)
        self.assertTrue(info["edited"] and info["studio"])
        self.assertNotIn("edits", info)

    def test_a_new_version_takes_the_place_of_the_track_it_is_named_for(self):
        first = studioinstall.install(self.ac, *self.archive())["name"]
        track = self.tracks / first
        (track / "ai").mkdir()
        (track / "ai/fast_lane.ai").write_bytes(b"of the old road")
        project = json.dumps(dict(name="Ridge", closed=False, width=12, version=1, nodes=[{}, {}, {}]))
        result = studioinstall.install(self.ac, *self.archive(**{"data/studio.m2l.json": project}), replace=first)
        self.assertEqual(result, {"title": "Ridge (2)", "name": first}, "beside another Ridge it keeps its number")
        self.assertEqual({track, self.existing}, set(self.tracks.iterdir()))
        self.assertEqual(json.loads((track / "data/studio.m2l.json").read_text())["width"], 12)
        self.assertTrue((track / (first+".kn5")).is_file())
        self.assertFalse((track / "ai/fast_lane.ai").exists(), "the line of the old road does not fit the new one")
        renamed = json.dumps(dict(name="Summit", closed=False, width=9, version=1, nodes=[{}, {}]))
        result = studioinstall.install(self.ac, *self.archive(**{"data/studio.m2l.json": renamed}), replace=first)
        self.assertEqual(result, {"title": "Summit (2)", "name": first})

    def test_a_copy_of_a_numbered_track_gets_the_next_number(self):
        def layout(name):
            return {"data/studio.m2l.json": json.dumps(dict(name=name, closed=False, width=9, version=1, nodes=[{}, {}]))}
        base = self.existing.name
        second = studioinstall.install(self.ac, *self.archive(**layout("Ridge")))
        self.assertEqual({"title": "Ridge (2)", "name": base+"_2"}, second)
        self.name = second["name"]      # The page names the folder after the drawing, which is called "Ridge (2)" now.
        self.assertEqual({"title": "Ridge (3)", "name": base+"_3"}, studioinstall.install(self.ac, *self.archive(**layout("Ridge (2)"))))
        self.assertEqual({"title": "Ridge (2)", "name": base+"_2"}, studioinstall.install(self.ac, *self.archive(**layout("Ridge (2)")), replace=base+"_2"))
        # A number that the author chose stays while its folder is free.
        self.name = base+"_1998"
        self.assertEqual({"title": "Ridge (1998)", "name": base+"_1998"}, studioinstall.install(self.ac, *self.archive(**layout("Ridge (1998)"))))

    def test_only_an_untouched_studio_track_is_replaced(self):
        first = studioinstall.install(self.ac, *self.archive())["name"]
        track = self.tracks / first
        kept = (track / "data/map2lap.json").read_bytes()

        def refused(name=first, **options):
            with self.assertRaisesRegex(ValueError, "new track"):
                studioinstall.install(self.ac, *self.archive(**options), replace=name)
            self.assertEqual(kept, (track / "data/map2lap.json").read_bytes())
            self.assertEqual({track, self.existing}, set(self.tracks.iterdir()))
        for name in (self.name, "m2l_studio_gone", "../m2l_studio_test", ""):
            with self.subTest(name):
                refused(name)
        for folder in ("data/map2lap_editor", "data/map2lap_recordings"):
            with self.subTest(folder):
                (track / folder).mkdir()
                (track / folder / "work.json").write_text("{}")
                refused()
                (track / folder / "work.json").unlink()
        with mock.patch("app.trackedits.changes", return_value=3), self.subTest("a draft in the Editor"):
            refused()
        # The drawing of an opened track needs that very track for its landscape.
        with self.subTest("its own original"):
            refused(**{"data/studio.m2l.json": json.dumps(dict(name="Ridge", closed=False, width=9, version=1, nodes=[{}, {}], source=first))})

    def test_a_track_that_the_editor_cannot_open_is_replaced_unless_a_draft_is_left(self):
        """The painted ground of an opened track comes without the record that the Editor asks for."""
        from app import draftstore, trackedits, tracknative
        first = studioinstall.install(self.ac, *self.archive())["name"]
        draft = self.ac / "draft.json"
        with (mock.patch.object(trackedits, "path_of", return_value=str(draft)),
              mock.patch.object(trackedits, "changes", side_effect=tracknative.Stale("no record"))):
            self.assertTrue(studioinstall.replaceable(self.ac, first))
            draftstore.active(draft).write_text("{}")
            self.assertFalse(studioinstall.replaceable(self.ac, first))

    def test_a_lap_drawn_from_a_song_needs_one_point_only(self):
        """Its road is a band, which has a shape of its own."""
        def lap(*curves):
            nodes = [{"curve": {"kind": kind}} for kind in curves]
            return {"data/studio.m2l.json": json.dumps(dict(name="Ballad", closed=True, width=15, version=1, nodes=nodes))}
        name = studioinstall.install(self.ac, *self.archive(lap=True, **lap("band")))["name"]
        info = json.loads((self.tracks / name / "data/map2lap.json").read_text())
        self.assertEqual("circuit", info["kind"])
        for curves in ((), ("auto",)):
            with self.subTest(curves), self.assertRaisesRegex(ValueError, "blueprint"):
                studioinstall.install(self.ac, *self.archive(lap=True, **lap(*curves)))

    def test_a_track_in_use_stays_whole(self):
        from app import trackcopy
        first = studioinstall.install(self.ac, *self.archive())["name"]
        rename = os.rename

        def in_use(source, target):
            if Path(source) == self.tracks / first:
                raise PermissionError
            rename(source, target)
        with mock.patch.object(trackcopy.os, "rename", side_effect=in_use), self.assertRaises(trackcopy.Refused):
            studioinstall.install(self.ac, *self.archive(), replace=first)
        self.assertTrue((self.tracks / first / (first+".kn5")).is_file())

    def test_malformed_models_routes_and_map_settings_are_not_published(self):
        bad = {self.name+".kn5": b"sc6969", "map.png": b"\x89PNG\r\n\x1a\n", "data/map2lap_route.txt": "invalid", "data/map.ini": "[OTHER]\nPATH=bad",
               "ui/ui_track.json": '{"pitboxes": 999}', "data/map2lap.json": '{"length_m": -1}'}
        for path, value in bad.items():
            with self.subTest(path=path), self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.archive(**{path: value}))
        self.assertEqual(list(self.tracks.iterdir()), [self.existing])

    def test_scripts_and_config_must_match_the_shipped_files(self):
        for path in ("extension/map2lap_studio.lua", "extension/ext_config.ini", "data/surfaces.ini"):
            with self.subTest(path=path):
                self.reject({path: "changed"}, "modified")

    def test_plants_come_as_treefx_with_the_shipped_models_only(self):
        ext, line = "extension/", "tree: studio_{}.bin; pos=1.00, -2.50, 3.00; angle=90; size=1.000; width=1.100\n"
        script = studioinstall.static_files()[ext+"ext_config.ini"]
        raw = studiotrees.model("halong_bush")
        good = {ext+"trees/trees.txt": studiotrees.MARK+line.format("halong_bush")+line.format("halong_bush_g1"), ext+"ext_config.ini": studiotrees.CONFIG,
                ext+"trees/studio_halong_bush.bin": raw, ext+"trees/studio_halong_bush_g1.bin": raw}
        for scenery, config in ((False, studiotrees.CONFIG), (True, script+studiotrees.CONFIG)):
            result = studioinstall.install(self.ac, *self.archive(scenery=scenery, **(good | {ext+"ext_config.ini": config})))
            self.assertEqual(raw, (self.tracks / result["name"] / ext / "trees/studio_halong_bush.bin").read_bytes())
        for change in ({ext+"trees/studio_halong_bush.bin": b"other"}, {ext+"trees/studio_unknown.bin": raw}, {ext+"ext_config.ini": script},
                       {ext+"trees/trees.txt": good[ext+"trees/trees.txt"]+line.format("rio_banana")}, {ext+"trees/trees.txt": studiotrees.MARK+line.format("halong_bush")},
                       {ext+"trees/trees.txt": good[ext+"trees/trees.txt"]+"os.exit()\n"}):
            with self.subTest(change=list(change)), self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.archive(**(good | change)))

    def test_project_plants_keep_their_species_and_distinct_crown(self):
        from scenery import treefx

        for species in ("spruce", "broadleaf_2"):
            with self.subTest(species=species):
                key = "forest_" + species
                self.assertTrue(studiotrees.known(key))
                name = "studio_" + key + "_g1.bin"
                model = "extension/trees/" + name
                raw = treefx.without_spots(treefx.bin_bytes(species))
                line = f"tree: {name}; pos=4.00, 1.00, 5.00; angle=90; size=1.000; width=1.100\n"
                plants = {studiotrees.LIST: studiotrees.MARK + line, "extension/ext_config.ini": studiotrees.CONFIG, model: raw}
                track = studioinstall.install(self.ac, *self.archive(scenery=False, **plants))["name"]
                self.assertEqual((self.tracks / track / model).read_bytes(), raw)
        for key in ("forest_/tmp/file", "forest_../spruce", "forest_broadleaf_3", "forest_nothing"):
            self.assertFalse(studiotrees.known(key))

    def seasonal(self, season, world=None, plants="", **replace):
        """The archive of a drawing in a season, with its files as the page gets them from Map2Lap."""
        plan = dict(name="Ridge", closed=False, width=9, version=1, nodes=[{}, {}], season=season)
        config = studiotrees.CONFIG if plants else ""
        files = {"data/studio.m2l.json": json.dumps(plan | ({"fastDesign": {"world": world}} if world else {})),
                 **studioseason.files(season, world, plants), "extension/ext_config.ini": config + studioseason.CONFIG}
        if plants:
            files[studiotrees.LIST] = plants
            files |= {f"extension/trees/{name}": studiotrees.model(name[7:-4]) for name in studiotrees.models(plants)}
        return self.archive(**(files | replace))

    def test_a_track_drawn_in_winter_is_white_without_a_play(self):
        plants = studiotrees.MARK + "tree: studio_halong_bush.bin; pos=4.00, 1.00, 5.00; angle=90; size=1.000; width=1.100\n"
        for season, listing in (("winter", plants), ("winter", ""), ("autumn", plants)):
            with self.subTest(season=season, plants=bool(listing)):
                track = self.tracks / studioinstall.install(self.ac, *self.seasonal(season, plants=listing))["name"]
                self.assertEqual(season, mytracks.load(track)["season"])
                ini = (track / "extension/map2lap_seasons.ini").read_text()
                self.assertIn(f"NAME=M2L_SEASON_{season.upper()}\nINPUT=ONE\nLUT=(|0=0.", ini)
                self.assertEqual(season == "winter", (track / "extension/map2lap_snow_cover.lua").is_file())
                self.assertEqual(bool(listing), (track / "extension/trees/trees_seasonal.txt").is_file())
                config = (track / "extension/ext_config.ini").read_bytes()
                # Play writes its own block in place of this one and never a second.
                weather.install_track(track, {**weather.DEFAULT, "season": "summer"})
                played = (track / "extension/ext_config.ini").read_bytes()
                self.assertEqual([1, 1], [text.count(b"[INCLUDE: map2lap_seasons.ini]") for text in (config, played)])
                self.assertIn("LUT=(|0=0|1=0|)", (track / "extension/map2lap_seasons.ini").read_text())

    def test_only_the_files_of_the_drawn_season_are_installed(self):
        season = "extension/map2lap_seasons.ini"
        for change in ({season: "changed"}, {"extension/map2lap_snow_cover.lua": "os.exit()"}, {"extension/trees/m2l_runtime_other.bin": b"x"},
                       {"extension/ext_config.ini": ""}):
            with self.subTest(change=list(change)), self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.seasonal("winter", **change))
        for wrong in ("summer", "spring", 1):
            with self.subTest(season=wrong), self.assertRaises(ValueError):
                studioseason.files(wrong, None, "")
        for world, trees in (("gone", ""), (None, "tree: ../../x.bin; pos=1.00, 1.00, 1.00; angle=1; size=1.000; width=1.000\n")):
            with self.subTest(world=world), self.assertRaises(ValueError):
                studioseason.files("winter", world, trees)

    def test_the_page_writes_the_settings_that_an_install_expects(self):
        page = (ROOT / "ui/src/studio/export/season.ts").read_text(encoding="utf-8")
        self.assertIn(f"SEASON_CONFIG={json.dumps(studioseason.CONFIG)};", page)

    def test_a_planet_and_a_summer_track_have_no_season(self):
        for plan in ({}, {"season": "winter", "fastDesign": {"world": "lava"}}):
            self.assertIsNone(studioseason.of(plan))
        self.assertEqual("winter", studioseason.of({"season": "winter", "fastDesign": {"world": "touge"}}))
        name = studioinstall.install(self.ac, *self.archive())["name"]
        self.assertNotIn("season", mytracks.load(self.tracks / name))

    def test_a_track_with_plants_gives_way_to_its_next_version(self):
        """The trees of the old version go with it."""
        listing, model = studiotrees.LIST, "extension/trees/studio_halong_bush.bin"
        plants = {listing: studiotrees.MARK+"tree: studio_halong_bush.bin; pos=4.00, 1.00, 5.00; angle=90; size=1.000; width=1.100\n",
                  "extension/ext_config.ini": studiotrees.CONFIG, model: studiotrees.model("halong_bush")}
        name = studioinstall.install(self.ac, *self.archive(**plants))["name"]
        for version in (plants, {}):
            with self.subTest(plants=bool(version)):
                self.assertTrue(studioinstall.replaceable(self.ac, name))
                self.assertEqual(name, studioinstall.install(self.ac, *self.archive(**version), replace=name)["name"])
                self.assertEqual([bool(version)]*2, [(self.tracks / name / path).is_file() for path in (listing, model)])

    def test_every_plant_of_the_designs_has_a_treefx_model(self):
        from track import songdesign
        text = json.dumps(songdesign.WORLDS)
        import re
        for name in sorted({*re.findall(r"tree/([a-z_]+)", text), "ash", "fir", "firb", "maple", "spruce", "spruceb", "atlas_date", "olive", "dry_shrub",
                            "acacia", "redwood_fern", "norway_birch", "amalfi_pine", "halong_bamboo", "rio_banana"}):
            with self.subTest(name=name):
                self.assertTrue(studiotrees.known(name))
        self.assertFalse(studiotrees.known("../x") or studiotrees.known("nothing"))

    def test_install_checks_the_selected_design_sources_and_exact_scripts(self):
        from app import studiodesign
        world = "jungle"
        ext = "extension/"
        paths = {ext+name: data for name, data in studiodesign.files(world).items()}
        config = ext+"ext_config.ini"
        paths[config] = studioinstall.static_files()[config]+studiodesign.config(world)
        paths["data/studio.m2l.json"] = json.dumps(dict(name="Ridge", closed=False, width=9, version=1,
                                                       nodes=[{}, {}], fastDesign={"world": world}))
        source = ext+"map2lap_fireflies.csv"
        paths[source] = "1.5,2,-3\n"
        for name, bad in ((source, "bad,2,3"), (ext+"map2lap_fireflies.lua", "changed"),
                          (ext+"map2lap_flurry.lua", "changed"), (config, paths[config]+"[EXTRA]")):
            with self.subTest(path=name), self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.archive(scenery=True, **(paths | {name: bad})))
        result = studioinstall.install(self.ac, *self.archive(scenery=True, **paths))
        self.assertEqual((self.tracks / result["name"] / source).read_text(), paths[source])

    def test_animated_water_only_installs_the_bundled_scripts_and_local_pngs(self):
        from track import wateranimation
        fixed = wateranimation.templates()
        ext = "extension/studio_"
        png = io.BytesIO()
        Image.new("RGBA", (512, 512), "blue").save(png, "PNG")
        paths = {ext + name + ".png": png.getvalue() for name in ("water", "foam", "waves")}
        config = studioinstall.CONFIG
        surfaces = ["nocol_studio_water_0_0", "nocol_studio_foam_1_0"]
        paths[config] = ""
        for kind in ("water", "foam"):
            path = ext + kind
            paths[path + ".lua"] = fixed[path + ".lua"]
            paths[config] += fixed[path + ".ini"]
            self.assertIn("MESHES = nocol_studio_" + kind + "_?", paths[config])
            self.assertIn("studio_waves.png", paths[path + ".lua"])
        for path, data in paths.items():
            broken = data + "changed" if isinstance(data, str) else b"not an image"
            for bad in (paths | {path: broken}, {k: v for k, v in paths.items() if k != path}):
                with self.subTest(path=path), self.assertRaises(ValueError):
                    studioinstall.install(self.ac, *self.archive(verges=surfaces, **bad))
        with self.assertRaises(ValueError):
            studioinstall.install(self.ac, *self.archive(verges=surfaces, **(paths | {ext + "river.lua": "other"})))
        with self.assertRaisesRegex(ValueError, "water display"):
            studioinstall.install(self.ac, *self.archive(**paths))
        with self.assertRaisesRegex(ValueError, "water display"):
            studioinstall.install(self.ac, *self.archive(verges=surfaces))
        result = studioinstall.install(self.ac, *self.archive(verges=surfaces, **paths))
        self.assertEqual((self.tracks / result["name"] / config).read_text(), paths[config])
        # Water can remain after every other object is deleted and vice versa.
        paths[config] = studioinstall.static_files()[config] + fixed[ext + "foam.ini"]
        del paths[ext + "water.png"], paths[ext + "water.lua"]
        result = studioinstall.install(self.ac, *self.archive(scenery=True, verges=surfaces[1:], **paths))
        self.assertEqual((self.tracks / result["name"] / config).read_text(), paths[config])

    def test_desert_accepts_only_the_bundled_sand_and_pit_contact(self):
        from app import studiodesign
        from track import make_track_folder, songtrack
        paths = {"extension/"+key: data for key, data in studiodesign.files("desert").items()}
        paths["extension/ext_config.ini"] = studiodesign.config("desert")
        paths["extension/map2lap_desert.csv"] = "sand,0,1,2,3\n"
        paths["data/studio.m2l.json"] = json.dumps(dict(name="Sand", closed=False, width=9, version=1,
                                                       nodes=[{}, {}], fastDesign={"world": "desert"}))
        with self.assertRaisesRegex(ValueError, "bundled Studio file"):
            studioinstall.install(self.ac, *self.archive(**paths))
        paths["data/surfaces.ini"] = songtrack.surfaces("morocco")+make_track_folder.MODE_SCRIPTS+make_track_folder.PIT_SURFACE
        result = studioinstall.install(self.ac, *self.archive(verges=["1GRAVEL_ground_studio_0"], **paths))
        self.assertEqual((self.tracks / result["name"] / "data/surfaces.ini").read_text(), paths["data/surfaces.ini"])

    def test_reflection_grid_and_light_offsets_must_fit_the_installed_table(self):
        from app import studiodesign
        from track import make_track_folder, songtrack, songwet
        paths = {"extension/"+key: data for key, data in studiodesign.files("city").items()}
        paths["data/surfaces.ini"] = songtrack.surfaces("city")+make_track_folder.MODE_SCRIPTS+make_track_folder.PIT_SURFACE
        config = "extension/ext_config.ini"
        paths[config] = studioinstall.static_files()[config]+studiodesign.config("city")
        paths["data/studio.m2l.json"] = json.dumps(dict(name="Ridge", closed=False, width=9, version=1,
                                                       nodes=[{}, {}], fastDesign={"world": "city"}))
        table = songwet.glints([[12, 8, 24, .7, .5, 1]])
        spec = json.loads(table["map2lap_glints.json"]) | dict(width=9, tile=16, dampness=1)
        grid, image = "extension/map2lap_glints.json", "extension/map2lap_glints.png"
        paths[grid] = json.dumps(spec)
        paths[image] = table["map2lap_glints.png"]
        for name, bad in [(image, b"wrong"), (image, songwet.glints([])["map2lap_glints.png"]),
                          (grid, json.dumps(spec | dict(grid=[0, 0, 8000, 8000]))),
                          (grid, json.dumps(spec | dict(size=[0, 0, 0, 0]))), (grid, json.dumps(spec | dict(lua="file")))]:
            with self.subTest(path=name), self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.archive(scenery=True, **(paths | {name: bad})))
        result = studioinstall.install(self.ac, *self.archive(scenery=True, **paths))
        self.assertEqual((self.tracks / result["name"] / image).read_bytes(), paths[image])

    def test_window_masks_are_local_numbered_pictures_and_must_match_an_existing_model_part(self):
        image = io.BytesIO()
        Image.new("L", (4, 4), 192).save(image, "PNG")
        png = image.getvalue()
        sheet = "extension/studio_window_1.png"
        area = "extension/map2lap_studio_1.json"

        def cell(glow):
            return json.dumps([[0, 0, 0, 0, 300, [[1, 0, 0, 0, 1, 0, 0, 0, 1, 4, 0, 5]], {"glow": glow}]])

        good = {sheet: png, area: cell([[0, 1]])}
        made = studioinstall.install(self.ac, *self.archive(scenery=True, **good))
        self.assertEqual((self.tracks / made["name"] / sheet).read_bytes(), png)
        for changes in ({sheet: b"bad"}, {area: cell([[7, 1]])}, {area: cell([[0, 3]])}, {area: cell([[0, 0]])},
                        {"extension/studio_window_2.png": png}, {area: cell([[0, "x"]])}, {area: cell([[0, 1], [0, 1]])}):
            with self.subTest(changes=list(changes)), self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.archive(scenery=True, **(good | changes)))
        with self.assertRaises(ValueError):
            studioinstall.install(self.ac, *self.archive(scenery=True, **{area: cell([[0, 1]])}))

    def test_cells_can_only_request_numeric_animation_and_light_parameters(self):
        row = [0, 0, 0, 0, 300, [[1, 0, 0, 0, 1, 0, 0, 0, 1, 4, 0, 5]]]
        motion, light = [2, 6, 1, 0, 0, 0, 0, .6, 0], [4, 1, .6, .3, 18]
        studioinstall._check_cells([[*row, {"motion": motion, "light": light}]], {0})
        studioinstall._check_cells([[*row, {"room": [3, 0, 0, .35, -1.5]}]], {0})
        studioinstall._check_cells([[*row, {"light": light, "offset": [-1, 7.5, 0]}]], {0})
        studioinstall._check_cells([[*row, {"light": light, "offset": [-9, 5, 2, 9, 5, 2]}]], {0})
        studioinstall._check_cells([[*row, {"light": light, "night": True, "glow": [[0, -1]]}]], {0})
        for fx in ({"night": True}, {"glow": [[1, True]]}, {"glow": [[-1, 1]]}, {"glow": [[1, -2]]},
                   {"glow": [[1, "../../../file.png"]]}, {"glow": []}, {"light": light, "night": "true"}):
            with self.assertRaises(ValueError):
                studioinstall._check_cells([[*row, fx]], {0})
        for bad in ([1, "lamp", 0], [1, 2], [1, 0, 500], [], [1, 2, 3, 4], [1, 2, 3]*33):
            with self.assertRaises(ValueError):
                studioinstall._check_cells([[*row, {"light": light, "offset": bad}]], {0})
        for bad in (["path", 1, 0, 0, 0], [1, -3, 0, 0, 0], [1, 0, 1, 1, 1e5], [True, 1, 1, 1, 1]):
            with self.assertRaises(ValueError):
                studioinstall._check_cells([[*row, {"room": bad}]], {0})
        for fx in ({"script": "custom"}, {"motion": motion[:6]}, {"light": [4, 1, 1, 1, -6]},
                   {"motion": [7, *motion[1:]]}, {"light": [1, True, 2, 3, 4]}, {"motion": [2, 0, *motion[2:]]}):
            with self.subTest(fx=fx), self.assertRaises(ValueError):
                studioinstall._check_cells([[*row, fx]], {0})

    def test_scenery_regions_match_the_index_and_hold_only_valid_frames(self):
        manifest = "extension/map2lap_studio.json"
        page = "extension/map2lap_studio_1.json"
        for path, value in ((manifest, "[[0,0,300],[1024,0,300]]"), (manifest, "[[0,0,-1]]"),
                            (manifest, "[]"), (page, "[[0,0,0,0,300,[[4,5]]]]"),
                            (page, "[[0,0,0,0,300,[]]]"), (page, "[[0,0,0,0,300,[[1,0,0,0,1,0,0,0,1,true,0,0]]]]"),
                            ("extension/map2lap_studio_3.json", "[]")):
            with self.subTest(path=path, value=value), self.assertRaises(ValueError):
                studioinstall.install(self.ac, *self.archive(scenery=True, **{path: value}))
        self.assertEqual(list(self.tracks.iterdir()), [self.existing])
        result = studioinstall.install(self.ac, *self.archive(scenery=True))
        self.assertTrue((self.tracks / result["name"] / page).exists())


if __name__ == "__main__":
    unittest.main()
