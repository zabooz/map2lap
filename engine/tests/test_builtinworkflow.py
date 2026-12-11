"""Place our shipped scenery, save it, transfer it without caches, and save again with native trees and lights intact."""
from pathlib import Path
import shutil
import sys
from unittest import mock

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from test_trackcopy import Base
from app import builtinobjects, modeltrees, objectlibrary, trackedits, trackcopy, trackview
from scenery import treefx
from track import kn5, objectlist


class WorkflowTest(Base):
    def test_winter_parking_preserves_geometry_and_chooses_cars_by_spot(self):
        from app import parkedmodels, seasons
        part = Path(self.ac, "t_2_1.obj")
        tile = objectlist.TileList()
        tile.parked = [{"at": [x, 1, -6], "basis": np.eye(3).ravel().tolist(), "key": "p1_zenvo_a"}
                       for x in range(-20, 20, 3)]
        tile.save(part)
        parkedmodels.finish_build(self.kn5, [part])
        folder = Path(self.kn5).parent
        script = folder / "extension" / parkedmodels.SCRIPT
        stock = script.read_bytes()
        seasons.install(folder, "winter")
        winter = script.read_text()
        rows = [line.split() for line in winter.split("[[\n")[1].split("\n]]")[0].splitlines()]
        self.assertEqual({14}, {len(row) for row in rows})
        self.assertEqual({"0", "1"}, {row[-1] for row in rows})
        self.assertEqual([int(parkedmodels.snowy_spot(float(row[10]), float(row[12]))) for row in rows],
                         [int(row[13]) for row in rows])
        self.assertIn("v[14]", winter)
        bank = folder / parkedmodels.FOLDER
        snowy, = bank.glob("winter*.kn5")
        source, covered = (kn5.read(file) for file in (bank / "models.kn5", snowy))
        snow = next(i for i, mat in enumerate(covered["materials"]) if mat.name == "m2l_parked_snow")
        surfaces = covered["root"].children
        self.assertTrue(any(mesh.material == snow for mesh in surfaces))
        self.assertTrue(any(mesh.material != snow for mesh in surfaces))
        for mesh in surfaces:
            faces = mesh.indices.reshape(-1, 3)
            normals = mesh.vertices["normal"][faces].mean(axis=1)
            if mesh.material == snow:
                self.assertTrue((normals[:, 1] > .60).all())
        self.assertEqual(sum(m.indices.size for m in source["root"].children), sum(m.indices.size for m in surfaces))
        stamp = snowy.stat().st_mtime_ns
        seasons.install(folder, "summer")
        self.assertEqual(stock, script.read_bytes())
        seasons.install(folder, "winter")
        self.assertEqual(winter, script.read_text())
        self.assertEqual(stamp, snowy.stat().st_mtime_ns)

    def test_winter_spot_covers_three_fifths_of_positions(self):
        from app.parkedmodels import snowy_spot
        covered = sum(snowy_spot(x, z) for x in range(-125, 126) for z in range(-125, 126))
        self.assertAlmostEqual(covered / 251**2, 0.60, delta=.002)

    def test_winter_hay_caps_follow_saved_bales_and_preserve_the_clear_neighbour(self):
        from io import BytesIO
        from PIL import Image
        from app import balesnow, seasons, trackmodels
        models = []
        for n, key in enumerate(builtinobjects.HAY_BALES):
            for x in (3, 5):  # At z=0 the position draw is 148 (snow) or 235 (clear).
                models.append({**self.add(key), "at": [x + 251 * n, 0, 0]})
        self.keep(models)
        trackcopy.save(self.ac, self.name, "hay", "Hay")
        folder = Path(self.root).parent / "hay"
        ext = folder / "extension"
        bank = ext / balesnow.FILE
        original = bank.read_bytes()
        bank.unlink()  # An earlier saved track has its portable models, but no winter caps yet.
        # A missing Editor snapshot for a different object must not prevent the saved KN5 from being driven.
        unrelated = folder / trackmodels.BUNDLE / "assets" / "incomplete" / "asset.json"
        unrelated.parent.mkdir()
        unrelated.write_bytes(b"")
        seasons.install(folder, "winter")
        self.assertEqual(bank.read_bytes(), original)
        self.assertIn("local hasBales = true", (ext / "map2lap_snow_cover.lua").read_text())
        winter = kn5.read(bank)
        self.assertEqual(winter["materials"][0].blend, 1)
        with Image.open(BytesIO(winter["textures"][0][2])) as dust:
            self.assertEqual(dust.getpixel((0, 0))[3], 0)
            self.assertAlmostEqual(dust.getpixel((dust.width - 1, 0))[3] / 255, .45, delta=.01)
        meshes = winter["root"].children
        self.assertTrue(all(m.visible and m.transparent and m.name.startswith("nocol_") for m in meshes))
        original_meshes = kn5.read(folder / "hay.kn5")["root"].children
        originals = [m for m in original_meshes if m.cls == 2]
        objects = trackview.list_of(folder / "hay.kn5")
        expected = []
        for model in models[::2]:
            for index, first, count in objects[model["id"]]["faces"][0]:
                mesh = originals[index]
                if not mesh.renderable or not mesh.visible:
                    continue
                faces = mesh.indices.reshape(-1, 3)[first:first + count]
                top = mesh.vertices["normal"][faces, 1].max(axis=1) > .55
                expected.extend(mesh.vertices["pos"][faces[top]].reshape(-1, 3))
        points = np.concatenate([m.vertices["pos"][m.indices] for m in meshes])
        expected = np.asarray(expected)
        self.assertEqual(len(expected), len(points))
        def sorted_points(p):
            return p[np.lexsort((p[:, 1], p[:, 2], p[:, 0]))]
        np.testing.assert_allclose(sorted_points(points), sorted_points(expected) + [0, .004, 0], atol=1e-6)
        for group in range(len(builtinobjects.HAY_BALES)):
            self.assertTrue(np.any(abs(points[:, 0] - (3 + 251 * group)) < 1))
        seasons.install(folder, "summer")
        self.assertIn("ACTIVE=0", (ext / "map2lap_seasons.ini").read_text())

    def test_town_name_follows_placement_and_remains_editable_after_save(self):
        from app import trackinspect, trackmodels
        from scenery import townsignasset
        Path(self.root, "data/map2lap_settlements.json").write_text(
            '{"version":1,"places":[[18,12,"town","Kitzbühel"],[8000,200,"town","Wörgl"]]}', encoding="utf-8")
        first = self.add("at-town-sign")
        self.assertEqual(trackmodels.original(self.ac, self.name, first["asset"]), townsignasset.named_glb("Kitzbühel"))
        self.keep([first])
        key = first["id"] + "#0"
        now = trackedits.load(self.ac, self.name)
        info = trackinspect.object_info(self.ac, self.name, key, now["base"])
        self.assertEqual(info["details"]["town_name"], "Kitzbühel")
        renamed = trackedits.model(self.ac, self.name, {"base": now["base"], "revision": now["revision"],
                                  "sign": key, "town_name": "St. Johann in Tirol"})["model"]
        self.assertEqual(first["id"], renamed["id"])
        self.assertNotEqual(first["asset"], renamed["asset"])
        self.keep([renamed])
        trackcopy.save(self.ac, self.name, "tyrol", "Tyrol")
        self.assertEqual(trackmodels.original(self.ac, "tyrol", renamed["asset"]), townsignasset.named_glb("St. Johann in Tirol"))

    def test_generated_town_sign_retains_road_direction_and_pose_when_renamed(self):
        from app import placement
        entry = self.objects["t_0_0"]
        entry["kinds"][0] = "town sign"
        entry["details"] = [{"asset": "at-town-sign", "town_name": "Innsbruck", "turn": 85}, *[{} for _ in range(5)]]
        objectlist.write(self.kn5, self.objects)
        pose = {"id": "t_0_0#0", "x": 4, "y": 2, "z": -1, "turn": 10, "scale": 1.25}
        self.keep([], [pose])
        now = trackedits.load(self.ac, self.name)
        answer = trackedits.model(self.ac, self.name, {"base": now["base"], "revision": now["revision"],
                                  "sign": pose["id"], "town_name": "Igls"})
        instance = answer["model"]
        self.assertEqual(instance["replaces"], pose["id"])
        np.testing.assert_allclose(np.reshape(instance["basis"], (3, 3)), placement.turning(85))
        self.assertEqual(answer["placed"], [{**pose, "id": instance["id"] + "#0"}])
        self.keep([instance], [pose, *answer["placed"]])
        trackcopy.save(self.ac, self.name, "igls", "Igls")
        saved = trackview.list_of(trackview.kn5_path(self.ac, "igls"))
        self.assertEqual(saved["t_0_0"]["faces"][0], [], "old sign poles must leave with their board")
        self.assertTrue(saved["t_0_0"]["faces"][1], "the adjacent object's collision must survive")


    def test_a_turned_and_resized_generated_sign_keeps_its_baked_heading(self):
        from app import placement
        details = {"asset": "at-town-sign", "town_name": "Achenkirch", "turn": 85}
        entry = {"kinds": ["town sign"], "parents": [-1], "at": [[0, 0, 0]], "details": [details]}
        pose = {"id": "towns#0", "x": 4, "y": 2, "z": -1, "turn": 30, "scale": 1.5}
        moved = placement.list_placed({"towns": entry}, [pose])["towns"]["details"][0]
        self.assertAlmostEqual(moved["turn"], 115)
        self.assertAlmostEqual(moved["scale"], 1.5)
        self.assertEqual(details["turn"], 85)

    def test_only_the_two_delineator_lenses_return_headlight_illumination_on_save(self):
        from app import trackvariation
        models = [self.add(key) for key in ("at-delineator", "at-snow-delineator")]
        self.keep(models)
        trackcopy.save(self.ac, self.name, "reflectors", "Reflectors")
        folder = Path(self.ac, "content/tracks/reflectors")
        data = kn5.read(folder / "reflectors.kn5")
        lenses = [i for i, mat in enumerate(data["materials"]) if any(p[0] == "m2lRetroreflective" and p[1] == 1 for p in mat.props)]
        self.assertEqual(len(lenses), 2)
        meshes = list(kn5.walk_meshes(data["root"]))
        for i in lenses:
            triangles = sum(len(mesh.indices) // 3 for mesh in meshes if mesh.material == i)
            self.assertEqual(triangles, 12)  # six existing faces per painted lens, no extra glow geometry
        config = (folder / "extension" / trackvariation.FILE).read_text()
        names = {data["materials"][i].name for i in lenses}
        line = next(line for line in config.splitlines() if line.startswith("MATERIALS = "))
        self.assertEqual(set(line.removeprefix("MATERIALS = ").split(", ")), names)
        self.assertIn("SHADER = ksPerPixelReflection", config)
        self.assertIn("extBounceBack, 20", config)

    def setUp(self):
        super().setUp()
        patch = mock.patch.object(objectlibrary, "ROOT", self.ac)
        patch.start(); self.addCleanup(patch.stop)
        Path(self.ac, "assets").mkdir()
        Path(self.ac, "assets/builtin-objects.json").write_text('{"version":1}', encoding="utf-8")

    def add(self, species):
        meta = next(a for a in builtinobjects.catalogue(self.ac) if a["builtin"]["name"] == species)
        now = trackedits.load(self.ac, self.name)
        result = trackedits.model(self.ac, self.name, {"base": now["base"], "revision": now["revision"], "model": meta["id"], "at": [20, 0, 5]})
        return result["model"]

    def keep(self, models, placed=(), deleted=(), object_sorts=()):
        now = trackedits.load(self.ac, self.name)
        return trackedits.save_telling(self.ac, self.name, {"base": now["base"], "revision": now["revision"], "id": "builtins",
            "deleted": list(deleted), "models": models, "placed": list(placed), "object_sorts": list(object_sorts)})

    def test_tree_is_drawn_via_native_lods_and_moves_with_the_same_model_matrix(self):
        instance = self.add("spruce")
        pose = {"id": instance["id"] + "#0", "x": 3, "y": 2, "z": -1, "turn": 90, "scale": 1.5}
        delta = self.keep([instance], [pose])["treefx"]
        self.assertEqual([instance["id"] + "#0"], list(delta["trees"]))
        np.testing.assert_allclose(delta["trees"][instance["id"] + "#0"]["pos"], [23, 2, 4])
        self.assertEqual([], delta["gone"])
        view = trackview.index(self.ac, self.name)
        self.assertEqual(1, view["treefx"])
        trees = trackview.treefx(self.ac, self.name)
        self.assertEqual([instance["id"] + "#0"], trees["ids"])
        np.testing.assert_allclose(trees["pos"], [23, 2, 4])
        self.assertEqual([90], trees["angle"])
        self.assertEqual([1.5], trees["size"])
        self.assertEqual([600, 700, 800], [l["distance"] for l in trackview.treefx_model(self.ac, self.name, trees["models"][0])["lods"]])
        self.assertFalse(any("m2l_model" in m["name"] for m in view["meshes"]))
        self.assertEqual({"trees": {}, "gone": [instance["id"] + "#0"]}, self.keep([])["treefx"])

    def test_three_authored_deciduous_models_place_save_and_shed_leaves(self):
        import io
        from PIL import Image
        from app import seasons
        from scenery import trees

        expected = {"broadleaf_1": ("Broadleaf 1", (556, 299, 136)),
                    "broadleaf_2": ("Broadleaf 2", (483, 267, 131)),
                    "littleleaf_linden": ("Littleleaf Linden", (556, 299, 136))}
        catalogue = {item["builtin"]["name"]: item for item in builtinobjects.catalogue(self.ac)}
        self.assertTrue(expected.keys() <= catalogue.keys(), "The three authored trees must appear alongside Broadleaf")
        self.assertEqual("broadleaf", treefx.model_of("linden"))
        choices = trees.placements([("deciduous", rank, 0, 1700, 0, 12, rank / 1000) for rank in range(1000)],
                                   zone="temperate", country="AT")
        self.assertEqual({"broadleaf", "birch"}, {t["model"] for t in choices})
        bindings = []
        for key, (title, tris) in expected.items():
            entry = catalogue[key]
            self.assertEqual((title, "tree", "none", key), (entry["name"], entry["category"], entry["collision"],
                                                            entry["native_tree"]["model"]))
            self.assertLess(entry["model"]["bytes"], 69428)
            binding = self.add(key)
            bindings.append(binding)
            self.keep(bindings)
            viewed = trackview.treefx_model(self.ac, self.name, modeltrees.named(binding["asset"]))
            self.assertTrue(viewed["seasonal"]["deciduous"])
            self.assertEqual(tris, tuple(len(lod["parts"][0]["indices"]) // 3 for lod in viewed["lods"]))
        trackcopy.save(self.ac, self.name, "deciduous", "Deciduous")
        track = Path(self.ac, "content/tracks/deciduous")
        seasons.install(track, "winter")
        folder = track / "extension/trees"
        lines = (folder / "trees_seasonal.txt").read_text().splitlines()
        placements = [row for line in lines if (row := treefx.parse(line))]
        self.assertEqual(3, len(placements))
        for row in placements:
            tree = treefx.read_bin(folder / (row["model"] + ".bin"))
            self.assertEqual("winter", tree["seasonal"]["season"])
            self.assertIn(tree["seasonal"]["species"], expected)
            for lod in tree["lods"]:
                part = lod["parts"][0]
                atlas = np.asarray(Image.open(io.BytesIO(tree["textures"][part["diffuse"]])).convert("RGBA"))
                wood = (part["uv"] > .5).all(axis=1)
                self.assertGreater(np.ptp(part["pos"][wood, 1]), 6)
                self.assertTrue((atlas[256:, 256:, 3] == 255).all())
                self.assertFalse(atlas[:256, :, 3].any() or atlas[256:, :256, 3].any())

    def test_library_tree_spacing_restores_native_instances_after_save(self):
        first, second = self.add('spruce'), self.add('spruce')
        self.keep([first, second])
        def spacing(distance):
            now = trackedits.load(self.ac, self.name)
            setting = trackedits.tree_spacing(self.ac, self.name, {**now, 'distance': distance, 'targets': None})['tree_spacing']
            trackedits.save(self.ac, self.name, {**now, 'id': f'spacing{distance}', 'tree_spacing': setting})
            return setting
        self.assertEqual(len(spacing(3)['hidden']), 1)
        trackcopy.save(self.ac, self.name)
        def lines():
            return [t for line in Path(self.root, 'extension/trees/trees.txt').read_text().splitlines() if (t := treefx.parse(line))]
        self.assertEqual(len(lines()), 1)
        trackedits.clear(self.name)
        spacing(0)
        trackcopy.save(self.ac, self.name)
        self.assertEqual(len(lines()), 2)

    def test_native_tree_survives_cache_free_transfer_without_duplicate_lines_or_kn5_geometry(self):
        instance = self.add("olive")
        self.keep([instance])
        trackcopy.save(self.ac, self.name, "native_tree", "Native tree")
        target = Path(self.ac, "content/tracks/native_tree")
        model_name = modeltrees.named(instance["asset"])
        self.assertTrue((target / "extension/trees" / (model_name + ".bin")).is_file())
        license = target / "data/map2lap_models/assets" / instance["asset"] / "LICENSE.txt"
        self.assertIn("Copyright (c) 2026 zabooz", license.read_text(encoding="utf-8"))
        for relative in ("cache", "out"):
            path = Path(self.ac, relative).resolve()
            self.assertTrue(path.is_relative_to(Path(self.ac).resolve()))
            shutil.rmtree(path, ignore_errors=True)
        Path(self.ac, "assets/builtin-objects.json").unlink()
        self.assertEqual(1, trackview.index(self.ac, "native_tree")["treefx"])
        trackcopy.save(self.ac, "native_tree", "native_again", "Native again")
        copied = Path(self.ac, "content/tracks/native_again")
        lines = [t for line in (copied / "extension/trees/trees.txt").read_text().splitlines() if (t := treefx.parse(line))]
        self.assertEqual([model_name], [t["model"] for t in lines])
        saved = kn5.scan(copied / "native_again.kn5")
        self.assertFalse(any("m2l_model" in m["name"] for m in saved["meshes"]))
        self.assertIn("LIST_0 = trees/trees.txt", (copied / "extension/map2lap_ground.ini").read_text())

    def test_placed_lamp_writes_real_night_light_config_and_only_solid_collision(self):
        instance = self.add("streetlight")
        self.keep([instance])
        trackcopy.save(self.ac, self.name, "lamp", "Lamp")
        target = Path(self.ac, "content/tracks/lamp")
        saved = kn5.scan(target / "lamp.kn5")
        lamp = next(i for i, m in enumerate(saved["materials"]) if any(p[0] == "m2lLamp" and p[1] == 1 for p in m.props))
        self.assertTrue(any(m["name"].startswith("1WALL_m2l_model_") for m in saved["meshes"]))
        self.assertFalse(any(m["name"].startswith("1WALL_") and m["material"] == lamp for m in saved["meshes"]))
        config = (target / "extension/map2lap_ground.ini").read_text()
        self.assertIn(saved["materials"][lamp].name, config)
        self.assertIn("[LIGHT_SERIES_...]", config)
        self.assertIn("NIGHT_SMOOTH", config)

    def test_delete_all_can_name_a_library_tree_even_though_it_has_no_kn5_faces(self):
        instance = self.add("spruce")
        self.keep([instance])
        path, scan, objects = trackedits.context(self.ac, self.name, trackedits.load(self.ac, self.name)["base"])
        self.assertIn("Spruce", trackview.counts_of(scan, objects)[1])
        self.keep([instance], object_sorts=["Spruce"])
        trackcopy.save(self.ac, self.name, "gone", "Gone")
        lines = Path(self.ac, "content/tracks/gone/extension/trees/trees.txt").read_text()
        self.assertFalse(any(treefx.parse(line) for line in lines.splitlines()))

    def test_a_treefx_package_cannot_promise_mesh_collision_that_treefx_does_not_write(self):
        meta = next(a for a in builtinobjects.catalogue(self.ac) if a["builtin"]["name"] == "spruce")
        now = trackedits.load(self.ac, self.name)
        with self.assertRaises((trackedits.Invalid, ValueError)):
            trackedits.model(self.ac, self.name, {"base": now["base"], "revision": now["revision"], "model": meta["id"], "at": [20, 0, 5], "collision": "mesh"})

    def test_an_insert_only_updates_the_added_native_tree(self):
        first = self.add("spruce")
        self.keep([first])
        second = self.add("spruce")
        delta = self.keep([first, second])
        self.assertEqual({second["id"] + "#0"}, set(delta["treefx"]["trees"]))
        rock = self.add("rock_0")
        self.assertIsNone(self.keep([first, second, rock])["treefx"])

    def test_a_mixed_group_keeps_native_trees_and_ordinary_rocks_in_one_draft(self):
        library = {a["builtin"]["name"]: a for a in builtinobjects.catalogue(self.ac)}
        now = trackedits.load(self.ac, self.name)
        result = trackedits.model(self.ac, self.name, {"base": now["base"], "revision": now["revision"], "instances": [
            {"model": library[species]["id"], "at": [20 + k, 0, 5], "turn": 30, "scale": 1.2}
            for k, species in enumerate(("spruce", "shrub", "rock_0"))]})
        self.keep(result["models"], result["placed"])
        view = trackview.index(self.ac, self.name)
        self.assertEqual(3, len(view["models"]))
        self.assertEqual(2, view["treefx"])
        self.assertEqual(2, len(trackview.treefx(self.ac, self.name)["ids"]))
        self.assertTrue(any("m2l_model" in m["name"] for m in view["meshes"]))

    def test_rebuilding_with_no_parking_removes_the_generated_bank_and_keeps_other_assets(self):
        from app import parkedmodels, trackmodels
        part = Path(self.ac, "t_2_1.obj")
        tile = objectlist.TileList()
        tile.parked = [{"at": [5, 0, 0], "key": "p1_ford_a", "basis": np.eye(3).ravel().tolist()}]
        tile.save(part)
        parkedmodels.finish_build(self.kn5, [part])
        root = Path(self.root)
        unrelated = root / trackmodels.BUNDLE / "assets" / ("a" * 64)
        unrelated.mkdir()
        objectlist.TileList().save(part)
        parkedmodels.finish_build(self.kn5, [part])
        self.assertTrue(unrelated.is_dir())
        self.assertFalse((root / trackmodels.BUNDLE / "compiled.json").exists())
        self.assertFalse((root / parkedmodels.FOLDER / "models.kn5").exists())
        self.assertNotIn(parkedmodels.SCRIPT, (root / "extension/ext_config.ini").read_text())

    def test_generated_cars_can_be_copied_thinned_and_restored_after_transfer(self):
        from app import parkedmodels, trackmodels
        part = Path(self.ac, "t_2_1.obj")
        tile = objectlist.TileList()
        # A curb facing east on a 7% grade, as on Royal View Road.
        tilt = np.arctan(.07)
        c, s = np.cos(tilt), np.sin(tilt)
        basis = [0, -s, c, 0, c, s, -1, 0, 0]
        tile.parked = [{"at": [x, 1, -6], "basis": basis, "key": "p1_zenvo_a", "paint": "Silver"} for x in (4, 8)]
        tile.save(part)
        parkedmodels.finish_build(self.kn5, [part])
        now = trackedits.load(self.ac, self.name)
        first, second = now["models"]
        _, meta = trackmodels.resolve(self.ac, self.name, first["asset"])
        self.assertIn("Silver", meta["name"])
        template = trackedits.copy_template(self.ac, self.name, {**now, "object": first["id"] + "#0"})
        copied = trackedits.copy_template(self.ac, self.name, {**now, **template, "at": [12, 1, -6]})
        self.assertEqual(basis, copied["model"]["basis"])
        pose = {"id": second["id"] + "#0", "x": -2, "y": 2, "z": 4, "turn": 90, "scale": 1.5}
        self.keep([first, second, copied["model"]], [pose, *copied["placed"]])
        now = trackedits.load(self.ac, self.name)
        targets = [first["id"] + "#0"]
        thinning = trackedits.car_density(self.ac, self.name, {**now, "percent": 0, "targets": targets})
        trackedits.save(self.ac, self.name, {**now, **thinning, "id": "thin"})
        target = Path(self.ac, "content/tracks/travelling")
        trackcopy.save(self.ac, self.name, "travelling", "Travelling")

        def check(folder, count):
            script = (folder / "extension" / parkedmodels.SCRIPT).read_text()
            rows = script.split("[[\n")[1].split("\n]]")[0].splitlines()
            self.assertEqual(count, len(rows))
            self.assertEqual({"0"}, {row.split()[0] for row in rows})
            transforms = [np.array(row.split()[1:], float).reshape(4, 3) for row in rows]
            moved = next(m for m in transforms if np.allclose(m[3], [6, 3, -2]))
            right, up, forward = np.reshape(basis, (3, 3)).T
            np.testing.assert_allclose(moved[:3], 1.5 * np.array([-forward, up, right]), atol=1e-6)
            copy = next(m for m in transforms if np.allclose(m[3], [12, 1, -6]))
            np.testing.assert_allclose(copy[:3], np.reshape(basis, (3, 3)).T)
            saved = kn5.scan(folder / (folder.name + ".kn5"))
            proxies = [m for m in saved["meshes"] if "m2l_model" in m["name"]]
            self.assertEqual(24 * count, sum(m["indices"] // 3 for m in proxies))
            self.assertTrue(all(not m["renderable"] for m in proxies))
            from scenery import parkedcars
            corners = parkedcars.corners(parkedcars.bounds("p1_zenvo_a")) @ moved[:3] + moved[3]
            with (folder / (folder.name + ".kn5")).open("rb") as stream:
                vertices = np.concatenate([kn5.mesh_arrays(stream, m)[0]["pos"] for m in proxies])
            for point in corners:
                self.assertLess(np.linalg.norm(vertices - point, axis=1).min(), 1e-5)
            self.assertEqual(1, len(list((folder / "data/map2lap_models/assets").iterdir())))

        check(target, 2)
        for directory in ("out", "cache"):
            shutil.rmtree(Path(self.ac, directory), ignore_errors=True)
        now = trackedits.load(self.ac, "travelling")
        self.assertEqual(3, len(now["models"]))
        self.assertEqual(targets, now["car_density"]["hidden"])
        restored = trackedits.car_density(self.ac, "travelling", {**now, "percent": 100, "targets": targets})
        trackedits.save(self.ac, "travelling", {**now, **restored, "id": "restore"})
        trackcopy.save(self.ac, "travelling")
        check(target, 3)

    def test_parked_cars_share_one_native_model_and_keep_their_credits_beside_a_fountain(self):
        car, fountain = self.add("p1_zenvo_a"), self.add("fountain")
        self.keep([car, fountain])
        from app import trackmodels
        compact, _ = trackmodels.extend(self.ac, self.name, kn5.scan(self.kn5), {}, [car], for_save=True)
        budget = trackmodels.save_size(self.ac, self.name, [car], compact)
        view = trackview.index(self.ac, self.name)
        self.assertEqual(["mesh", "mesh"], [m["collision"] for m in view["models"]])
        self.assertEqual("car", view["objects"][car["id"]]["kinds"][0])
        trackcopy.save(self.ac, self.name, "car_and_fountain", "Car and fountain")
        target = Path(self.ac, "content/tracks/car_and_fountain")
        saved = kn5.scan(target / "car_and_fountain.kn5")
        self.assertTrue(any(m["name"].startswith("1WALL_m2l_model_") for m in saved["meshes"]))
        for instance in (car, fountain):
            package = target / "data/map2lap_models/assets" / instance["asset"]
            credit = "ProbablyNotG" if instance == car else "zabooz"
            self.assertIn(credit, (package / "LICENSE.txt").read_text(encoding="utf-8"))
            self.assertTrue((package / "original/model.glb").is_file())
        bank_file = target / "extension/map2lap_cars/models.kn5"
        self.assertGreater(budget, bank_file.stat().st_size)
        bank = kn5.scan(bank_file)
        self.assertEqual(3364, sum(m["indices"] // 3 for m in bank["meshes"]))

    def test_replacing_a_generator_treefx_tree_removes_its_old_line_and_keeps_height_and_turn(self):
        tree = {"model": "spruce", "pos": [12, 0, 15], "angle": 30, "size": 1, "width": 1}
        objectlist.write(self.kn5, self.objects, {"next": 1, "trees": {"0": tree}})
        folder = Path(self.root, "extension/trees")
        folder.mkdir(parents=True)
        treefx.write_models(folder, ["spruce"])
        treefx.write_text(folder, {"next": 1, "trees": {"0": tree}})
        library = next(a for a in builtinobjects.catalogue(self.ac) if a["builtin"]["name"] == "birch")
        now = trackedits.load(self.ac, self.name)
        result = trackedits.model(self.ac, self.name, {"base": now["base"], "revision": now["revision"], "model": library["id"],
            "replace": "trees#0", "keep_height": True})
        self.keep([result["model"]], result["placed"])
        index = trackview.index(self.ac, self.name)
        self.assertIn("trees#0", index["model_replacements"])
        matrix = np.asarray(index["model_matrices"][result["model"]["id"]]).reshape(4, 4).T
        np.testing.assert_allclose(matrix[:3, 3], tree["pos"])
        self.assertAlmostEqual(30, np.degrees(np.arctan2(matrix[0, 2], matrix[0, 0])))
        target_height = library["geometry"]["bounds"][1][1] - library["geometry"]["bounds"][0][1]
        self.assertAlmostEqual(treefx.size("spruce")[0] / target_height, np.linalg.norm(matrix[:3, 1]))
        trackcopy.save(self.ac, self.name, "replaced", "Replaced")
        lines = Path(self.ac, "content/tracks/replaced/extension/trees/trees.txt").read_text()
        rows = [t for line in lines.splitlines() if (t := treefx.parse(line))]
        self.assertEqual(1, len(rows))
        self.assertNotEqual("spruce", rows[0]["model"])
