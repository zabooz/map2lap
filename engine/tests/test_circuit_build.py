"""Circuit kind, lap and timing through the build, track library and rebuild."""

from concurrent.futures import Future
from contextlib import redirect_stdout
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock

import numpy as np

REPO = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(REPO / "src"), str(REPO / "tools")]
import from_debug
import generator
import measure
import server
from app import circuitlap, mytracks, trackcode, trackedits, trackhistory
from track import kn5


PINS = [(46.65, 14.62), (46.66, 14.63)]
COORDS = [PINS[0], PINS[1], (46.651, 14.631), PINS[0]]
DATELINE_LAP = [(-16.8, 179.998), (-16.8, -179.998), (-16.799, -179.998), (-16.799, 179.998), (-16.8, 179.998)]
SAVED_TIMING = {"line_m": 120.0, "twice": [[10.0, 50.0]]}


class CircuitBuildTest(unittest.TestCase):
    def setUp(self):
        tmp = self.enterContext(tempfile.TemporaryDirectory())
        self.root = Path(tmp)
        self.work = self.root / "out/tracks/test"
        self.anchor = self.work / "tiles/anchor.json"
        self.installed = self.root / "content/tracks/test"
        self.enterContext(mock.patch.object(mytracks, "ROOT", str(self.root)))
        self.enterContext(mock.patch.object(generator.make_track_folder, "AC", str(self.root)))

    def draft_files(self):
        paths = [Path(trackedits.path_of("test")), Path(trackhistory.path_of("test"))]
        paths[0].parent.mkdir(parents=True, exist_ok=True)
        for path in paths:
            path.write_text("{}", encoding="utf-8")
        return paths

    def build_anchor(self, *, kind="circuit", area=None, line=None, route_result=None, **settings):
        """Run the generator through its anchor write with the tile work isolated."""
        tile = Future()
        tile.set_result((0, 0, 0.0))
        pool = mock.MagicMock()
        pool.__enter__.return_value.submit.return_value = tile
        log = []
        with (mock.patch.object(generator, "ROOT", str(self.root)),
              mock.patch.object(generator, "road_rules", return_value={"country": "AUT", "left_hand": False, "mph": False}),
              mock.patch.object(generator, "corridor_tiles", return_value=[(0, 0)]),
              mock.patch.object(generator, "area_tiles", return_value=[(0, 0)]),
              mock.patch.object(generator.parallel, "pool", return_value=pool),
              mock.patch.object(generator.make_obj, "main", return_value=(0, 0, 0, [])),
              mock.patch.object(generator, "_open_route", return_value=(*route_result, None, None) if route_result else None,
                                side_effect=AssertionError("Unexpected open routing") if route_result is None else None),
              mock.patch.object(generator, "extend", side_effect=AssertionError("Unexpected Route run-off or approach"))):
            generator._build(PINS, 120.0, "test", "Test", log.append, False, area, None, None, "obj", line,
                             kind=kind, **settings)
        return json.loads(self.anchor.read_text(encoding="utf-8")), log

    def test_circuit_anchor_is_a_closed_lap_with_timing(self):
        lap = circuitlap.Lap(COORDS, 3000.0, [(300.0, 600.0)], [0.0, 1000.0])
        with mock.patch.object(generator, "circuit_route", return_value=lap) as route:
            anchor, log = self.build_anchor(line=None)
        self.assertNotIn("pedestrian_roads", anchor)
        self.assertNotIn("connect_raceways", anchor)
        route.assert_called_once_with([(lat, generator.wrap_lon(lon)) for lat, lon in PINS])
        self.assertEqual(anchor["kind"], "circuit")
        self.assertEqual(anchor["aid"], generator.build_tiles.AID)
        self.assertEqual(anchor["route"][0], anchor["route"][-1])
        self.assertEqual(anchor["line"], [list(p) for p in COORDS])
        self.assertEqual(anchor["timing"]["start_m"], 0.0)
        metres = np.linalg.norm(np.diff(anchor["route"], axis=0), axis=1).sum()
        lo, hi = anchor["timing"]["twice"][0]
        self.assertAlmostEqual(lo, metres / 10, places=2)
        self.assertAlmostEqual(hi, metres / 5, places=2)
        self.assertTrue(any(line.startswith("Circuit, lap ") for line in log))

    def test_selected_streets_follow_the_lap_through_build_and_saved_line_rebuild(self):
        streets = [{"id": "test", "coords": [[14.62, 46.65], [14.63, 46.66]]}]
        lap = circuitlap.Lap(COORDS, 3000., [], [0., 1000.])
        with (mock.patch.dict(os.environ, M2L_PEDESTRIAN_ROADS="1"),
              mock.patch.object(generator, "_mixed_course", return_value=(mock.Mock(streets=streets), lap)) as solve,
              mock.patch.object(generator, "circuit_route", side_effect=AssertionError("unexpected OSRM call"))):
            anchor, _ = self.build_anchor()
            self.assertEqual(anchor["routed_streets"], streets)
            import compare_parts
            with mock.patch.object(compare_parts, "TRACKS", str(self.work.parent)):
                self.assertEqual(compare_parts.not_this_code(["test"]), [])
            self.assertTrue(anchor["pedestrian_roads"])
            self.assertEqual(solve.call_args.args[0], PINS, "Build and preview must snap the same exact pin coordinates")
            self.assertEqual(solve.call_args.args[1:], (True, {"pedestrian_roads": True}))
            (self.installed / "data").mkdir(parents=True)
            mytracks.save(self.installed, anchor)
            (self.installed / "data/map2lap_route.txt").write_text(
                "anchor 46.65 14.62\n0 0\n100 0\n100 -100\n0 0\n", encoding="utf-8")
            with mock.patch.object(generator.make_track_folder, "AC", str(self.root)):
                saved, timing = generator._saved_circuit("test")
            restored, _ = self.build_anchor(line=saved, circuit_timing=timing)
            self.assertEqual(restored["routed_streets"], streets)
            solve.assert_called_once()

    def test_debug_anchor_preserves_placed_timing_and_uses_given_line(self):
        with mock.patch.object(generator, "circuit_route", side_effect=AssertionError("Circuit re-routed a saved lap")):
            anchor, _ = self.build_anchor(line=(COORDS, len(COORDS) - 1), circuit_timing=SAVED_TIMING)
        self.assertEqual(anchor["kind"], "circuit")
        self.assertEqual(anchor["route"][0], anchor["route"][-1])
        self.assertEqual(anchor["timing"], {"start_m": 0.0, **SAVED_TIMING})

    def test_live_circuit_across_the_antimeridian_has_a_local_anchor(self):
        lap = circuitlap.Lap(DATELINE_LAP, 1075.0, [], [0.0, 430.0])
        with mock.patch.object(generator, "circuit_route", return_value=lap):
            anchor, _ = self.build_anchor()
        self.assertEqual(anchor["line"], [list(p) for p in DATELINE_LAP])
        self.assert_local_dateline_anchor(anchor)

    def assert_local_dateline_anchor(self, anchor):
        self.assertAlmostEqual(abs(anchor["lon"]), 180.0, places=5)
        self.assertTrue(-180.0 <= anchor["lon"] < 180.0)
        self.assertAlmostEqual(anchor["lat"], -16.7995, places=5)
        self.assertEqual(anchor["route"][0], anchor["route"][-1])
        route = np.asarray(anchor["route"])
        self.assertLess(np.abs(route).max(), 250.0)
        self.assertGreater(route[1, 0], route[0, 0])

    def test_route_and_area_anchors_record_their_kind(self):
        route, _ = self.build_anchor(kind="route", line=(COORDS, len(COORDS) - 1))
        area, _ = self.build_anchor(kind="route", area=[46.6, 14.6, 46.7, 14.7])
        self.assertEqual(route["kind"], "route")
        self.assertEqual(area["kind"], "area")

    def test_route_within_loop_gap_keeps_lap_timing_and_has_no_runoff(self):
        points = [*COORDS[:-1], (PINS[0][0] - 0.00027, PINS[0][1])]
        for line in (None, (points, len(points) - 1)):
            with self.subTest(saved=line is not None):
                anchor, _ = self.build_anchor(kind="route", line=line, route_result=(points, 3000.0))
                self.assertEqual("route", anchor["kind"])
                self.assertIsNone(anchor["timing"])
                self.assertEqual(len(points), len(anchor["route"]))

    def test_saved_route_outside_loop_gap_keeps_ab_timing(self):
        points = [*COORDS[:-1], (PINS[0][0] - 0.001, PINS[0][1])]
        anchor, _ = self.build_anchor(kind="route", line=(points, len(points) - 1))
        self.assertGreater(anchor["timing"]["finish_m"], anchor["timing"]["start_m"])

    def previous_track(self):
        (self.installed / "data").mkdir(parents=True)
        mytracks.save(self.installed, {"title": "Original"})

    @staticmethod
    def make_folder(*args, root, **kwargs):
        """Keep the caller's staging location while omitting the minimap and textures."""
        (Path(root) / "data").mkdir(exist_ok=True)
        return root

    def finish_circuit(self, **inputs):
        """Install the test circuit through the real route writer, with a stand-in KN5."""
        anchor = {"kind": "circuit", "route": [[0., 0.], [0., 100.], [50., 50.], [0., 0.]], "lat": 46.65, "lon": 14.62,
                  "aid": generator.build_tiles.AID, "tiles": [[0, 0]], "points": PINS, "width": 120, "length_m": 242.0,
                  "timing": {"start_m": 0.0, "twice": SAVED_TIMING["twice"]}, **inputs}
        self.anchor.parent.mkdir(parents=True)
        self.anchor.write_text(json.dumps(anchor), encoding="utf-8")
        self.previous_track()

        lane = self.installed / "ai/fast_lane.ai"
        lane.parent.mkdir()
        lane.write_bytes(b"old AI")

        def convert(_obj, kn5, anchor_path, prepare_output=None, **kwargs):
            """Write a stand-in KN5 and the converter's placed timing metres."""
            if prepare_output is not None:
                kn5 = prepare_output(False, 20)
            self.assertFalse((Path(kn5).parent / generator.fastlane.FILE).exists())
            self.assertEqual(lane.read_bytes(), b"old AI")
            path = Path(anchor_path)
            saved = json.loads(path.read_text(encoding="utf-8"))
            saved["timing"].update(line_m=SAVED_TIMING["line_m"], sector_m=[241.0])
            path.write_text(json.dumps(saved), encoding="utf-8")
            Path(kn5).write_bytes(b"kn5")
            return kn5

        progress = mock.Mock()
        def regenerate_line(*args, **kwargs):
            progress.assert_called_with("ai_line", 0, 0)

        with (mock.patch.object(generator.farview, "build", return_value=None),
              mock.patch.object(generator, "where", return_value=("", "")),
              mock.patch.object(generator.settings, "load", return_value={"track_debug": False}),
              mock.patch.object(generator.make_track_folder, "make", side_effect=self.make_folder) as make,
              mock.patch.object(generator.obj_to_kn5, "convert", side_effect=convert),
              mock.patch("track.fastlane.regenerate", side_effect=regenerate_line) as regenerate):
            result = generator._finish("test", "Test", self.work, anchor, np.asarray(anchor["route"]), COORDS, [], (0, 0, 0),
                                       0, lambda msg: None, progress, False, None)
        return result, progress, regenerate, make

    def test_mixed_circuit_rebuild_keeps_the_exact_map_origin(self):
        # The middle of two longitudes on the Elkhart Lake circuit is one float away from its printed value.
        origin = 43.8316602, -88.02700279999999
        self.finish_circuit(lat=origin[0], lon=origin[1], pedestrian_roads=True)
        saved = generator.SavedLine.read(self.installed / generator.fastlane.ROUTE)
        self.assertEqual(saved.anchor, origin)

    def test_circuit_is_not_point_to_point(self):
        result, progress, regenerate, make = self.finish_circuit()
        route = (self.installed / generator.fastlane.ROUTE).read_text(encoding="utf-8")
        self.assertEqual(route.splitlines()[0], "anchor 46.65000000 14.62000000")
        progress.assert_has_calls([mock.call("kn5", 0, 0), mock.call("ai_line", 0, 0), mock.call("clean", 0, 0)])
        self.assertEqual(Path(regenerate.call_args.args[0]).name, "test.kn5")
        self.assertEqual(Path(result["kn5"]), self.installed / "test.kn5")
        self.assertTrue(regenerate.call_args.kwargs["circuit"])
        self.assertEqual("circuit", result["kind"])
        self.assertFalse(make.call_args.kwargs["point_to_point"])
        self.assertTrue(make.call_args.kwargs["extra_description"].startswith("Circuit, lap "))
        info = mytracks.load(self.installed)
        self.assertEqual(info["kind"], "circuit")
        self.assertEqual(info["timing"], {**SAVED_TIMING, "sector_m": [241.0]})
        self.assertEqual(trackcode.decode(info["code"])["kind"], "circuit")
        self.assertEqual(info["route_end"], len(COORDS) - 1)

    def test_a_build_removes_the_paint_record_of_the_kn5_it_replaces(self):
        """An Editor Save's regional paint record names the kn5 it wrote: beside a new build of the track it no longer fits,
        and the Editor would refuse the track (tracknative.Stale) until the record is gone."""
        from app import tracknative
        anchor = {"kind": "circuit", "route": [[0., 0.], [0., 100.], [50., 50.], [0., 0.]], "lat": 46.65, "lon": 14.62,
                  "tiles": [[0, 0]], "points": PINS, "width": 120, "length_m": 242.0,
                  "timing": {"start_m": 0.0, "twice": SAVED_TIMING["twice"]}}
        self.anchor.parent.mkdir(parents=True)
        self.anchor.write_text(json.dumps(anchor), encoding="utf-8")
        record = self.installed / tracknative.SOURCE_FILE
        self.previous_track()
        record.parent.mkdir(parents=True, exist_ok=True)
        record.write_text("{}", encoding="utf-8")

        def convert(_obj, kn5, anchor_path, prepare_output=None, **kwargs):
            kn5 = prepare_output(False, 20)
            self.assertFalse((Path(kn5).parent / tracknative.SOURCE_FILE).exists())
            self.assertTrue(record.exists())
            Path(kn5).write_bytes(b"kn5")
            return kn5

        with (mock.patch.object(generator.farview, "build", return_value=None),
              mock.patch.object(generator, "where", return_value=("", "")),
              mock.patch.object(generator.settings, "load", return_value={"track_debug": False}),
              mock.patch.object(generator.make_track_folder, "make", side_effect=self.make_folder),
              mock.patch.object(generator.obj_to_kn5, "convert", side_effect=convert) as converted,
              mock.patch("track.fastlane.regenerate")):
            generator._finish("test", "Test", self.work, anchor, np.asarray(anchor["route"]), COORDS, [], (0, 0, 0),
                              0, lambda msg: None, lambda *progress: None, False, None)
        converted.assert_called_once()
        self.assertFalse(record.exists())

    def test_a_failed_kn5_write_keeps_the_installed_kn5(self):
        anchor = {"kind": "circuit", "route": [[0., 0.], [0., 100.], [50., 50.], [0., 0.]], "lat": 46.65, "lon": 14.62,
                  "tiles": [[0, 0]], "points": PINS, "width": 120, "length_m": 242.0,
                  "timing": {"start_m": 0.0, "twice": SAVED_TIMING["twice"]}}
        self.anchor.parent.mkdir(parents=True)
        self.anchor.write_text(json.dumps(anchor), encoding="utf-8")
        self.previous_track()
        previous, other = self.installed / "test.kn5", self.installed / "stale.kn5"
        previous.write_bytes(b"installed track")
        other.write_bytes(b"stale")

        def finish(convert):
            with (mock.patch.object(generator.farview, "build", return_value=None),
                  mock.patch.object(generator, "where", return_value=("", "")),
                  mock.patch.object(generator.settings, "load", return_value={"track_debug": False}),
                  mock.patch.object(generator.make_track_folder, "make", side_effect=self.make_folder),
                  mock.patch.object(generator.obj_to_kn5, "convert", side_effect=convert),
                  mock.patch.object(generator.fastlane, "regenerate"),
                  mock.patch.object(generator.dnfparking, "install")):
                generator._finish("test", "Test", self.work, anchor, np.asarray(anchor["route"]), COORDS, [], (0, 0, 0),
                                  0, lambda msg: None, lambda *progress: None, False, None)

        def full(*args, prepare_output, **kwargs):
            prepare_output(False, 20)
            raise OSError("disk full")

        with self.assertRaisesRegex(OSError, "disk full"):
            finish(full)
        self.assertEqual(b"installed track", previous.read_bytes())

        def written(*args, prepare_output, **kwargs):
            model = Path(prepare_output(False, 20))
            model.write_bytes(b"new kn5")
            return str(model)

        finish(written)
        self.assertEqual(b"new kn5", previous.read_bytes())
        self.assertFalse(other.exists(), "another kn5 of the old build stays")

    def test_result_tells_whether_the_ai_line_was_made(self):
        """A skipped AI line (fastlane.regenerate False: no driveable road at a metre, ...) leaves the track installed;
        the result says so, for the page's build steps."""
        anchor = {"kind": "circuit", "route": [[0., 0.], [0., 100.], [50., 50.], [0., 0.]], "lat": 46.65, "lon": 14.62,
                  "tiles": [[0, 0]], "points": PINS, "width": 120, "length_m": 242.0,
                  "timing": {"start_m": 0.0, "twice": SAVED_TIMING["twice"]}}
        self.anchor.parent.mkdir(parents=True)
        self.anchor.write_text(json.dumps(anchor), encoding="utf-8")
        self.previous_track()

        def convert(_obj, kn5, anchor_path, prepare_output=None, **kwargs):
            kn5 = prepare_output(False, 20)
            Path(kn5).write_bytes(b"kn5")
            return kn5

        for made in (True, False, None):
            anchor["generate_ai_line"] = made is not None
            lane = self.installed / generator.fastlane.FILE
            lane.parent.mkdir(exist_ok=True)
            lane.write_bytes(b"old AI")
            progress = mock.Mock()
            with self.subTest(made=made), \
                    mock.patch.object(generator.farview, "build", return_value=None), \
                    mock.patch.object(generator, "where", return_value=("", "")), \
                    mock.patch.object(generator.settings, "load", return_value={"track_debug": False}), \
                    mock.patch.object(generator.make_track_folder, "make", side_effect=self.make_folder), \
                    mock.patch.object(generator.obj_to_kn5, "convert", side_effect=convert), \
                    mock.patch.object(generator.fastlane, "regenerate", return_value=made) as regenerate, \
                    mock.patch.object(generator.dnfparking, "install"):
                result = generator._finish("test", "Test", self.work, anchor, np.asarray(anchor["route"]), COORDS, [],
                                           (0, 0, 0), 0, lambda msg: None, progress, False, None)
                self.assertIs(made, result.get("ai_line"))
                if made is None:
                    regenerate.assert_not_called()
                    self.assertFalse(lane.exists())
                    self.assertNotIn(mock.call("ai_line", 0, 0), progress.call_args_list)
                    self.assertTrue((self.installed / generator.fastlane.ROUTE).is_file())

    def test_installed_rebuild_drops_draft_and_history(self):
        files = self.draft_files()
        anchor, _ = self.build_anchor(kind="route", line=(COORDS, len(COORDS) - 1))
        self.assertTrue(all(path.exists() for path in files), "OBJ-only builds keep the draft")
        self.previous_track()

        def convert(*args, prepare_output, **kwargs):
            model = Path(prepare_output(True, 1))
            self.assertTrue(all(path.exists() for path in files))
            model.write_bytes(b"new kn5")
            return str(model)

        with (mock.patch.object(generator.farview, "build", return_value=None),
              mock.patch.object(generator, "where", return_value=("", "")),
              mock.patch.object(generator.settings, "load", return_value={"track_debug": False}),
              mock.patch.object(generator.make_track_folder, "make", side_effect=self.make_folder),
              mock.patch.object(generator.obj_to_kn5, "convert", side_effect=convert),
              mock.patch.object(generator.fastlane, "regenerate"),
              mock.patch.object(generator.dnfparking, "install")):
            generator._finish("test", "Test", self.work, anchor, np.asarray(anchor["route"]), COORDS, [], (0, 0, 0),
                              0, lambda msg: None, lambda *progress: None, False, None)
        self.assertEqual([], [path for path in files if path.exists()])

    def rebuild(self):
        """Finish a Route with the real folder, settings and KN5 writers and a small stand-in road."""
        anchor, _ = self.build_anchor(kind="route", line=(COORDS, len(COORDS) - 1))

        def convert(*args, prepare_output, **kwargs):
            model = prepare_output(True, 1)
            kn5.write_streamed(model, [], [], kn5.Node(1, "root", 1, matrix=tuple(np.eye(4).ravel())), [], 0)
            return model

        with (mock.patch.object(generator.gates, "build", return_value=None),
              mock.patch.object(generator.farview, "build", return_value=None),
              mock.patch.object(generator, "where", return_value=("", "")),
              mock.patch.object(generator.settings, "load", return_value={"track_debug": False}),
              mock.patch.object(generator.make_track_folder, "read_obj", return_value=None),
              mock.patch.object(generator.make_track_folder, "write_map"),
              mock.patch.object(generator.obj_to_kn5, "convert", side_effect=convert),
              mock.patch.object(generator.fastlane, "regenerate")):
            return generator._finish("test", "Test", self.work, anchor, np.asarray(anchor["route"]), COORDS, [],
                                     (0, 0, 0), 0, lambda msg: None, mock.Mock(), False, None)

    def installed_route(self):
        """An existing installation with user files and an Editor draft outside the track."""
        files = self.draft_files()
        for name in ("test.kn5", "map.png", "ui/preview.png", "data/map2lap_route.txt", "ai/fast_lane.ai",
                     "extension/personal.ini", "skins/user/paint.dds"):
            path = self.installed / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"old " + name.encode())
        mytracks.save(self.installed, {"title": "Original"})
        return {p: p.read_bytes() for p in [*files, *self.installed.rglob("*")] if p.is_file()}

    def test_failed_recipe_replacement_keeps_the_whole_installation_and_draft(self):
        existing = self.installed_route()
        os.utime(self.installed / mytracks.FILE, (1, 1))
        replace = os.replace

        def full(source, target):
            if Path(target).name == "map2lap.json":
                raise OSError("disk full")
            return replace(source, target)

        with mock.patch.object(os, "replace", side_effect=full), self.assertRaisesRegex(OSError, "disk full"):
            self.rebuild()
        with mock.patch.object(server.settings, "ac_path", return_value=str(self.root)):
            server._tidy_failed("test", False, 100)
        self.assertEqual(list(self.installed.parent.iterdir()), [self.installed])
        self.assertEqual(existing, {p: p.read_bytes() for p in existing if p.exists()})

    def test_missing_recipe_cannot_be_masked_by_the_previous_one(self):
        existing = self.installed_route()
        with (mock.patch.object(mytracks, "save"), mock.patch.object(generator.dnfparking, "install"),
              self.assertRaisesRegex(RuntimeError, "incomplete")):
            self.rebuild()
        self.assertEqual(existing, {p: p.read_bytes() for p in existing})

    def test_last_step_runs_beside_the_old_track_then_returns_only_installed_paths(self):
        existing = self.installed_route()

        def finish(model):
            self.assertNotEqual(model.parent, self.installed)
            self.assertTrue(model.is_file())
            self.assertEqual("Test", mytracks.load(model.parent)["title"])
            self.assertEqual(existing, {p: p.read_bytes() for p in existing if p.exists()})

        with mock.patch.object(generator.dnfparking, "install", side_effect=finish) as done:
            result = self.rebuild()
        done.assert_called_once()
        self.assertEqual(self.installed, Path(result["track"]))
        self.assertEqual(self.installed / "test.kn5", Path(result["kn5"]))
        self.assertEqual("Test", mytracks.load(self.installed)["title"])
        self.assertEqual(list(self.installed.parent.iterdir()), [self.installed])
        for name in ("extension/personal.ini", "skins/user/paint.dds"):
            self.assertEqual((self.installed / name).read_bytes(), existing[self.installed / name])
        self.assertFalse(Path(trackedits.path_of("test")).exists())

    def test_first_build_failure_leaves_no_track(self):
        with (mock.patch.object(generator.dnfparking, "install", side_effect=OSError("interrupted")),
              self.assertRaisesRegex(OSError, "interrupted")):
            self.rebuild()
        self.assertEqual([], list(self.installed.parent.glob("*")))

    def test_locked_folder_or_failed_second_rename_preserves_installation(self):
        existing = self.installed_route()
        rename = os.rename
        for fail_first in (True, False):
            def locked(source, destination):
                if Path(source if fail_first else destination) == self.installed:
                    if fail_first or not Path(source).name.startswith(server.trackcopy.OLD):
                        raise PermissionError("locked")
                return rename(source, destination)

            with (self.subTest(fail_first=fail_first), mock.patch.object(os, "rename", side_effect=locked),
                  self.assertRaises((server.trackcopy.Refused, OSError))):
                self.rebuild()
            self.assertEqual(list(self.installed.parent.iterdir()), [self.installed])
            self.assertEqual(existing, {p: p.read_bytes() for p in existing if p.exists()})

    def test_foreign_track_appearing_during_a_build_is_not_replaced(self):
        def finish(model):
            self.installed.mkdir(exist_ok=True)
            (self.installed / "another.kn5").write_bytes(b"other")

        with (mock.patch.object(generator.dnfparking, "install", side_effect=finish),
              self.assertRaisesRegex(RuntimeError, "changed|exists")):
            self.rebuild()
        self.assertEqual([p.name for p in self.installed.iterdir()], ["another.kn5"])

    def test_build_progress_counts_only_phases_for_this_build(self):
        for area, phase, step, steps in [(False, "ai_line", 7, 8), (False, "clean", 8, 8),
                                         (True, "download", 1, 6), (True, "tiles", 2, 6), (True, "clean", 6, 6)]:
            with self.subTest(area=area, phase=phase):
                self.assertEqual(generator.build_progress(phase, 0, 0, area=area),
                                 {"phase": phase, "done": 0, "total": 0, "step": step, "steps": steps})

    def test_refused_start_finish_keeps_the_installed_track(self):
        files = self.draft_files()
        anchor = {"kind": "circuit", "route": [[0., 0.], [0., 100.], [50., 50.], [0., 0.]], "lat": 46.65, "lon": 14.62,
                  "tiles": [[0, 0]], "points": PINS, "width": 120, "length_m": 242.0,
                  "timing": {"start_m": 0.0, "twice": [[0., 242.]]}}
        self.anchor.parent.mkdir(parents=True)
        self.anchor.write_text(json.dumps(anchor), encoding="utf-8")
        obj_dir = self.work / "obj"
        obj_dir.mkdir()
        (obj_dir / "track.obj").touch()
        (obj_dir / "track.mtl").touch()
        self.previous_track()
        previous_kn5 = self.installed / "test.kn5"
        previous_kn5.write_bytes(b"installed track")
        previous_route = self.installed / "data/map2lap_route.txt"
        previous_route.write_bytes(b"installed route")

        with (mock.patch.object(generator.farview, "build", return_value=None),
              mock.patch.object(generator, "where", return_value=("", "")),
              mock.patch.object(generator.settings, "load", return_value={"track_debug": False}),
              mock.patch.object(generator.make_track_folder, "make", side_effect=self.make_folder)):
            with self.assertRaisesRegex(RuntimeError, "No place for start/finish"):
                generator._finish("test", "Test", self.work, anchor, np.asarray(anchor["route"]), COORDS, [], (0, 0, 0),
                                  0, lambda msg: None, lambda *progress: None, False, None)
        self.assertTrue(previous_kn5.exists(), "Placement refusal removed the installed KN5")
        self.assertEqual(previous_kn5.read_bytes(), b"installed track")
        self.assertEqual(previous_route.read_bytes(), b"installed route")
        self.assertTrue(all(path.exists() for path in files))

    def post_build(self, path, body):
        """Send a build POST to the handler and capture the worker arguments without starting it."""
        request = json.dumps(body).encode()
        handler = object.__new__(server.Handler)
        handler.command, handler.path = "POST", path
        handler.headers = {"Host": "127.0.0.1", "Content-Type": "application/json", "Content-Length": str(len(request))}
        handler.rfile, handler.wfile = io.BytesIO(request), io.BytesIO()
        handler.send_response, handler.send_header, handler.end_headers = mock.Mock(), mock.Mock(), mock.Mock()
        with (mock.patch.object(server.settings, "ac_path", return_value=str(self.root)),
              mock.patch.object(server.settings, "is_ac", return_value=True),
              mock.patch.object(server.settings, "load", return_value={"clean": False, "cores": 100, "cache_gb": 0}),
              mock.patch.object(server.csp, "busy", return_value=False),
              mock.patch.object(server.trackcopy, "busy", return_value=False),
              mock.patch.dict(server.job, state="idle", log=[]),
              mock.patch.dict(server.running, clearing=False),
              mock.patch.dict(server.updater.state, state="idle"),
              mock.patch.object(server.threading, "Thread") as thread):
            handler.do_POST()
        self.assertEqual(handler.send_response.call_args.args[0], 200, handler.wfile.getvalue())
        return thread.call_args.kwargs["args"][0]

    def test_build_passes_circuit(self):
        args = self.post_build("/api/build", {"name": "test", "points": PINS, "kind": "circuit"})
        self.assertIn("--circuit", args[:args.index("--")])

    def test_rebuild_passes_circuit(self):
        (self.installed / "data").mkdir(parents=True)
        mytracks.save(self.installed, {"title": "Test", "points": PINS, "width": 120, "kind": "circuit"})
        args = self.post_build("/api/rebuild", {"name": "test"})
        self.assertIn("--circuit", args[:args.index("--")])
        self.assertEqual("test", args[args.index("--circuit-source") + 1])

    def test_build_as_copy_reads_the_original_circuit(self):
        (self.installed / "data").mkdir(parents=True)
        mytracks.save(self.installed, {"title": "Test", "points": PINS, "width": 120, "kind": "circuit"})
        args = self.post_build("/api/rebuild", {"name": "test", "copy": True})
        self.assertEqual("test_2", args[args.index("--name") + 1])
        self.assertEqual("test", args[args.index("--circuit-source") + 1])

    def test_build_as_copy_passes_the_route_with_saved_ai_moves(self):
        (self.installed / "data").mkdir(parents=True)
        mytracks.save(self.installed, {"title": "Test", "points": PINS, "edits": {"aiCorrections": [{"id": "m"}]}})
        args = self.post_build("/api/rebuild", {"name": "test", "copy": True})
        self.assertIn("--ai-source", args[:args.index("--")])
        self.assertEqual("test", args[args.index("--ai-source")+1])

    def test_rebuild_uses_the_full_installed_lap_without_routing_and_rechecks_the_grid(self):
        (self.installed / "data").mkdir(parents=True)
        mytracks.save(self.installed, {"title": "Test", "points": PINS, "kind": "circuit", "timing": SAVED_TIMING,
                                      "line": COORDS[:2]})  # The line in metadata is only the map preview.
        (self.installed / "data/map2lap_route.txt").write_text(
            "anchor 46.65 14.62\n0 0\n100 0\n100 -100\n0 0\n", encoding="utf-8")
        with (mock.patch.object(generator.make_track_folder, "AC", str(self.root)),
              mock.patch.object(generator, "circuit_route", side_effect=AssertionError("Rebuild called OSRM"))):
            saved, timing = generator._saved_circuit("test")
            anchor, _ = self.build_anchor(line=saved, circuit_timing=timing)
        self.assertEqual((46.65, 14.62), (anchor["lat"], anchor["lon"]))
        self.assertEqual([[0, 0], [100, 0], [100, 100], [0, 0]], anchor["route"])
        self.assertEqual({"start_m": 0.0, "twice": [[10.0, 50.0]]}, anchor["timing"])

    def test_listing_keeps_circuit_distinct_from_route(self):
        for name, extra in (("route", {"track_version": "old"}), ("test", {"kind": "circuit"}),
                            ("area", {"area": [46.6, 14.6, 46.7, 14.7]})):
            folder = self.installed.with_name(name)
            (folder / "data").mkdir(parents=True)
            (folder / f"{name}.kn5").write_bytes(b"kn5")
            mytracks.save(folder, {"title": name, "points": PINS, "width": 120, **extra})
        with mock.patch.object(mytracks.version, "outdated", side_effect=lambda ver: ver == "old"):
            tracks = {track["name"]: track for track in mytracks.listing(self.root)}
        self.assertEqual(tracks["route"]["kind"], "route")
        self.assertEqual(tracks["area"]["kind"], "area")
        self.assertEqual(tracks["test"]["kind"], "circuit")
        self.assertTrue(tracks["route"]["outdated"])

    def test_import_without_map_points_keeps_built_and_official_tracks_in_the_editor(self):
        for name, info in (("built", {"points": PINS, "width": 120}),
                           ("published", {"points": PINS, "width": 120, "official": {"id": "published", "version": 1}}),
                           ("imported", {"kind": "circuit", "kunos": {"folder": "ks_test", "layout": "club"}})):
            folder = self.installed.with_name(name)
            (folder / "data").mkdir(parents=True)
            (folder / f"{name}.kn5").write_bytes(b"kn5")
            mytracks.save(folder, {"title": name, "track_version": mytracks.version.TRACK_VERSION, **info})
        tracks = {t["name"]: t for t in mytracks.listing(self.root)}
        self.assertEqual(set(tracks), {"built", "published", "imported"})
        self.assertIn("code", tracks["built"])
        self.assertEqual(tracks["published"]["official"]["id"], "published")
        imported = tracks["imported"]
        self.assertEqual(imported["points"], [])
        self.assertTrue(imported["edited"])
        self.assertIsNone(imported["saved"])
        self.assertNotIn("code", imported)

    def test_listing_recovers_circuit_kind_and_timing_from_work(self):
        anchor = {"kind": "circuit", "route": [[0., 0.], [0., 100.], [50., 50.], [0., 0.]], "lat": 46.65, "lon": 14.62,
                  "tiles": [[0, 0]], "points": PINS, "width": 120, "length_m": 242.0,
                  "timing": {"start_m": 0.0, **SAVED_TIMING}}
        self.anchor.parent.mkdir(parents=True)
        self.anchor.write_text(json.dumps(anchor), encoding="utf-8")
        (self.installed / "data").mkdir(parents=True)
        (self.installed / "ui").mkdir()
        (self.installed / "ui/ui_track.json").write_text('{"author":"Map2Lap"}', encoding="utf-8")
        with mock.patch.object(mytracks, "ROOT", str(self.root)):
            tracks = mytracks.listing(self.root)
        self.assertEqual(tracks[0]["kind"], "circuit")
        self.assertEqual(tracks[0]["timing"], SAVED_TIMING)
        self.assertEqual(tracks[0]["route_end"], len(anchor["route"]) - 1)

    def test_from_debug_passes_saved_line_and_circuit_timing(self):
        info = {"title": "Test", "points": PINS, "width": 120, "kind": "circuit", "timing": SAVED_TIMING,
                "route_end": 3}
        (self.root / "map2lap.json").write_text(json.dumps(info), encoding="utf-8")
        (self.root / "map2lap_route.txt").write_text("anchor 46.65 14.62\n0 0\n0 -100\n50 -50\n0 0\n", encoding="utf-8")
        with (mock.patch.object(sys, "argv", ["from_debug.py", str(self.root), "--upto", "obj"]),
              mock.patch.object(from_debug, "differences", return_value=[]),
              mock.patch.object(generator, "build", return_value={"work": str(self.work)}) as build,
              redirect_stdout(io.StringIO())):
            from_debug.main()
        kwargs = build.call_args.kwargs
        self.assertEqual(kwargs["kind"], "circuit")
        self.assertEqual(kwargs["circuit_timing"], SAVED_TIMING)
        line = kwargs["line"]
        np.testing.assert_array_equal(line.xy[0], line.xy[-1])
        self.assertEqual(line.end, 3)

    def test_from_debug_keeps_the_stage_approach_in_the_original_frame(self):
        stage = {"approach": [[-100, 40], [-44, 40]], "gate_approach_count": 1, "start_m": 0., "finish_m": 350.}
        xy = np.array([[0., 40.], [300., 40.], [400., 40.]])
        original = {"points": PINS, "width": 120, "length_m": 300., "lat": PINS[0][0], "lon": PINS[0][1],
                    "tiles": [[0, 0]], "rules": {"country": "AT"}, "timing": stage}
        # A retained stage with only its coordinates still uses the generator's tile filenames.
        self.anchor.parent.mkdir(parents=True)
        signs = self.anchor.parent / f"signs_{generator.build_tiles.AID}_0_0.json"
        signs.write_text(json.dumps({"towns": {"places": [[4, 7, "village", "Igls"]]}}), encoding="utf-8")
        report = self.installed / "data"  # Track Debug copies both files from here verbatim.
        report.mkdir(parents=True)

        def convert(*args, prepare_output, **kwargs):
            model = Path(prepare_output(True, 6))
            model.touch()
            return str(model)

        with (mock.patch.object(generator.gates, "build", return_value=None),
              mock.patch.object(generator.farview, "build", return_value=None),
              mock.patch.object(generator, "where", return_value=("", "")),
              mock.patch.object(generator.settings, "load", return_value={"track_debug": False}),
              mock.patch.object(generator.make_track_folder, "make", side_effect=self.make_folder),
              mock.patch.object(generator.obj_to_kn5, "convert", side_effect=convert),
              mock.patch.object(generator.fastlane, "regenerate")):
            generator._finish("test", "Test", self.work, original, xy, PINS, [], (0, 0, 0), 0,
                              lambda msg: None, mock.Mock(), False, None)
        settlements = json.loads((report / "map2lap_settlements.json").read_bytes())
        self.assertEqual(settlements["places"], [[4, -7, "village", "Igls"]])
        with (mock.patch.object(sys, "argv", ["from_debug.py", str(report), "--upto", "obj"]),
              mock.patch.object(from_debug, "differences", return_value=[]),
              mock.patch.object(generator, "build", return_value={"work": str(self.work)}) as build,
              redirect_stdout(io.StringIO())):
            from_debug.main()
        kwargs = build.call_args.kwargs
        anchor, _ = self.build_anchor(kind=kwargs["kind"], line=kwargs["line"])
        self.assertEqual([anchor["lat"], anchor["lon"]], list(PINS[0]))
        self.assertEqual(anchor["timing"], stage)
        self.assertEqual(anchor["route"], [[0, 40], [300, 40], [400, 40]])
        self.assertEqual(anchor["length_m"], 300.)

    def test_from_debug_can_build_a_saved_lap_across_the_antimeridian(self):
        info = {"title": "Test", "points": DATELINE_LAP[:2], "width": 120, "kind": "circuit", "timing": SAVED_TIMING,
                "route_end": len(DATELINE_LAP) - 1}
        (self.root / "map2lap.json").write_text(json.dumps(info), encoding="utf-8")
        lat, lon = np.asarray(DATELINE_LAP).T
        east, north, _ = generator.geodesy.EnuFrame(-16.7995, -180.0).geodetic_to_enu(lat, lon)
        detail = "anchor -16.7995 -180\n" + "".join(f"{x:.2f} {-y:.2f}\n" for x, y in zip(east, north))
        (self.root / "map2lap_route.txt").write_text(detail, encoding="utf-8")

        def build(_points, _width, _name, _title, *, upto, **settings):
            self.assertEqual(upto, "obj")
            self.build_anchor(**settings)
            return {"work": str(self.work)}

        with (mock.patch.object(sys, "argv", ["from_debug.py", str(self.root), "--upto", "obj"]),
              mock.patch.object(from_debug, "differences", return_value=[]),
              mock.patch.object(generator, "build", side_effect=build),
              mock.patch.object(generator, "circuit_route", side_effect=AssertionError("Circuit re-routed a saved lap")),
              redirect_stdout(io.StringIO())):
            from_debug.main()
        anchor = json.loads(self.anchor.read_text(encoding="utf-8"))
        self.assert_local_dateline_anchor(anchor)
        self.assertAlmostEqual(anchor["length_m"], 1075.0, delta=5.0)
        self.assertEqual(anchor["timing"], {"start_m": 0.0, **SAVED_TIMING})

    def test_measure_preserves_test_track_kind(self):
        entry = {"title": "Test", "points": PINS, "width": 120, "kind": "circuit"}
        with (mock.patch.dict(os.environ), mock.patch.object(measure, "HERE", str(self.root)),
              mock.patch.object(generator.parallel, "SHARE", 1.0), mock.patch.object(generator, "build") as build):
            measure.build_one({"test": entry}, "test", False, 0.5)
        self.assertEqual(build.call_args.kwargs["kind"], "circuit")
        self.assertEqual(trackcode.decode(measure.code(entry))["kind"], "circuit")


if __name__ == "__main__":
    unittest.main()
