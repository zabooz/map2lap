"""Compact previews are derived from the song assets at UI build time."""
from base64 import b64decode
import io
from pathlib import Path
import shutil
import subprocess
import sys
import unittest
import zlib

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
import studio_scenery


class StudioScenery(unittest.TestCase):
    def test_cutouts_keep_one_opacity_bit_per_original_texel(self):
        from base64 import b64encode
        # The alpha reference in KN5 and GLB is 0.4. Padding at the end of one row
        # must not shift texels in the next. Two plants sharing a picture share the mask.
        rgba = np.zeros((2, 5, 4), dtype=np.uint8)
        rgba[:, :, 3] = [[0, 101, 102, 103, 255], [255, 0, 255, 0, 0]]
        pic = io.BytesIO()
        Image.fromarray(rgba).save(pic, format="PNG")
        leaf = dict(texture="leaf", cutout=True)
        models = {"fir": dict(parts=[leaf]), "ash": dict(parts=[leaf, dict(texture="bark")])}
        masks = studio_scenery._cutouts(models, dict(leaf=b64encode(pic.getvalue())))
        self.assertEqual(list(masks), ["leaf"])
        mask = masks["leaf"]
        self.assertEqual((mask["width"], mask["height"]), (5, 2))
        bits = np.frombuffer(zlib.decompress(b64decode(mask["data"])), "u1")
        np.testing.assert_array_equal(np.unpackbits(bits, bitorder="little")[:10], [0, 0, 1, 1, 1, 1, 0, 1, 0, 0])

    def test_night_pass_is_local_to_the_same_house_as_the_daytime_mesh(self):
        import json
        from app import studiodesign
        from track import songrooms

        for key, world in [("medina:kasbah", "morocco"), ("favelas:casa0", "favelas"),
                           ("halong:tube1", "halong"), ("amalfi:casa1", "amalfi")]:
            role = key.split(":")[1]
            model = studio_scenery._export_model(key, {})
            pane = model["windows"]
            names = sorted(json.loads(studiodesign.files(world)["map2lap_rooms.json"]))
            self.assertEqual(names[pane["id"]-1], role)
            panes = dict(songrooms._templates([(role,)], world))
            _, mesh = songrooms._windows(role, panes[role])
            raw = zlib.decompress(b64decode(pane["data"]))
            data = np.frombuffer(raw, "<f4", count=pane["vertices"]*8).reshape(-1, 8)
            np.testing.assert_allclose(data[:, :3]+model["origin"], mesh.vertices["pos"], atol=1e-4)
            np.testing.assert_array_equal(data[:, 6], mesh.vertices["uv"][:, 0])
        self.assertNotIn("windows", studio_scenery._export_model("medina:tower0", {}))

    def test_a_design_grandstand_keeps_its_paints_its_board_and_every_lamp(self):
        import json
        import studio_rules
        from track import songdesign

        places = json.loads(studio_rules.OUTPUT.read_text(encoding="utf-8"))["bulbs"]
        for world in ("amalfi", "halong", "morocco", "norway", "redwood", "touge"):
            with self.subTest(world):
                key = songdesign.WORLDS[world]["stand"]
                model = studio_scenery._export_model(key, {})
                parts = {p["name"]: p for p in model["parts"]}

                def vertices(part):
                    raw = zlib.decompress(b64decode(part["data"]))
                    return np.frombuffer(raw, "<f4", count=part["vertices"]*8).reshape(-1, 8)
                uv = vertices(parts["banner"])[:, 6:]
                np.testing.assert_allclose([uv.min(axis=0), uv.max(axis=0)], [[0., 0.], [1., 1.]], atol=1e-6)
                self.assertGreater(max(parts["lamp"]["emissive"]), .5)
                # Every glass has a place in the rules, and every place lies in a glass.
                glass, lamps = vertices(parts["lamp"])[:, :3], np.reshape(places[key], (-1, 3))
                gaps = np.linalg.norm(glass[:, None]-lamps[None], axis=2)
                self.assertLess(gaps.min(axis=1).max(), .3)
                self.assertLess(gaps.min(axis=0).max(), .3)
                self.assertGreater(sum("texture" in p for p in model["parts"]), 0)

    def test_browser_rules_follow_the_song_sources(self):
        import json
        import studio_rules
        from track import songjungle, songkarst, songscenery, songrails

        rules = studio_rules.rules()
        self.assertEqual(json.loads(studio_rules.OUTPUT.read_text(encoding="utf-8")), rules)
        self.assertEqual(rules["shoulder"], songscenery.SHOULDER_WIDTH)
        village = rules["touge"]["sites"]
        self.assertEqual([row[0] for row in village["tofu"]], ["tofu", "couped"])
        self.assertEqual(sum(row[0] == "lantern" for row in village["shrine"]), 4)
        self.assertEqual(village["station"][0][1:3], [0., 7.2])
        self.assertEqual(rules["inset"], songrails.INSET)
        species = rules["coasts"]["halong"]["plants"]
        self.assertEqual([(p["role"], p["low"], p["high"]) for p in species], list(songkarst.CANOPY))
        self.assertEqual([p["weight"] for p in species], list(songkarst.CHANCE))
        from track import songcostiera
        plants = rules["coasts"]["amalfi"]["plants"]
        self.assertEqual([p["role"] for p in plants], [p[0] for p in songcostiera.CANOPY])
        self.assertEqual([p["weight"] for p in plants], list(songcostiera.HIGH))
        self.assertEqual([p["shore"] for p in plants], list(songcostiera.LOW))
        axis = np.arange(0., 120., 10.)
        species = songjungle._habitats(axis, axis, np.random.default_rng(42))
        for rule, (role, _, count, density, low, high, size, _) in zip(rules["jungle"], species, strict=True):
            self.assertEqual([rule[k] for k in ("role", "count", "density", "low", "high", "size")],
                             [role, count, density, low, high, size])
        self.assertEqual(rules["jungle"][-1]["conditions"], [["woods", ">", .08], ["flowers", "<", .47]])
        self.assertIn(dict(role="kelp", count=215, low=51., high=99., size=1.44), rules["ocean"])
        for world in ("jungle", "ocean"):
            for entry in rules[world]:
                self.assertTrue(list(studio_scenery._primitives(world + ":" + entry["role"])))

    def test_coasts_tijuca_and_atlas_share_the_original_treefx_foliage_in_the_browser(self):
        from scenery import treefx

        # Preserve the trunk pivot, alpha and all branches at the finest detail.
        names = ["rio_embauba", "rio_jucara", "rio_banana", "atlas_date", "atlas_dateb",
                 "shrub_flowers", "jungle_bush", "olive", "acacia", "dry_shrub",
                 "halong_bamboo", "halong_bush", "halong_fan"]
        keys = ["tree/" + name for name in names]
        kit = studio_scenery.export_pack(keys)
        compact = studio_scenery.pack(keys)
        self.assertEqual(len(kit["sheets"]), 8)
        for key, name in zip(keys, names):
            with self.subTest(name=name):
                path = ROOT / "assets/music" / (name + ".bin")
                source = treefx.read_bin(path if path.is_file() else io.BytesIO(treefx.bin_bytes(name)))
                original, = source["lods"][0]["parts"]
                part, = kit["models"][key]["parts"]
                raw = zlib.decompress(b64decode(part["data"]))
                vertices = np.frombuffer(raw, "<f4", part["vertices"] * 8).reshape(-1, 8)
                np.testing.assert_allclose(vertices[:, :3], original["pos"], atol=1e-5)
                np.testing.assert_allclose(vertices[:, 6:], original["uv"], atol=1e-5)
                np.testing.assert_array_equal(np.frombuffer(raw, "<u4", offset=vertices.nbytes), original["indices"])
                self.assertTrue(part["cutout"])
                with Image.open(io.BytesIO(b64decode(kit["sheets"][part["texture"]]))) as image:
                    self.assertIn("A", image.getbands())
                    self.assertEqual(image.size, Image.open(io.BytesIO(source["textures"][original["diffuse"]])).size)
                self.assertIn(compact["models"][key]["sheet"], compact["sheets"])

    def test_unmarked_neon_road_keeps_the_cassette_panels_without_the_lights(self):
        sheets = {}
        road = studio_scenery._road("cassette", sheets, True)
        bare = road["bare"]
        self.assertEqual(bare["metres"], road["metres"])
        self.assertEqual(bare["lines"]["centre"], "double")
        self.assertEqual(bare["texture"], "cassette_road_bare")
        self.assertIn(road["counts"][3], sheets)

        def pixels(tile):
            with Image.open(io.BytesIO(b64decode(sheets[tile["texture"]]))) as image:
                return np.asarray(image).astype(float)

        lit, panel = pixels(road), pixels(bare)
        self.assertEqual(lit.shape, panel.shape)
        # The two light strips sit 15 cm either side of the centre at 64 pixels per metre.
        middle = lit.shape[1]//2
        for column in (middle-10, middle+10):
            self.assertGreater(lit[:, column, 2].mean()-panel[:, column, 2].mean(), 120)
        # Inside the plate the same enamel, bevels and surface streaks remain after WebP compression.
        self.assertLess(np.abs(lit[:, 100:155]-panel[:, 100:155]).mean(), 4)
        self.assertGreater(panel[:, middle-30:middle+30, 2].std(), 4)

    def test_all_designs_share_their_song_road_families_including_wet_and_emissive_finishes(self):
        sheets = {}
        roads = studio_scenery.road_kit(sheets, True)
        self.assertEqual(set(roads), set(studio_scenery.songdesign.WORLDS))
        self.assertEqual(roads["alpine"], roads["morocco"])
        self.assertEqual(roads["favelas"]["metres"], 32.)
        self.assertNotEqual(roads["favelas"]["texture"], roads["alpine"]["texture"])
        self.assertNotEqual(roads["halong"]["texture"], roads["alpine"]["texture"])
        self.assertEqual([m["texture"] for m in roads["halong"]["variants"]], ["halong_patched", "halong_slabs"])
        self.assertEqual([m["texture"] for m in roads["amalfi"]["variants"]], ["amalfi_patched", "amalfi_basalt"])
        self.assertEqual([m["texture"] for m in roads["norway"]["variants"]],
                         ["norway_road_sealed", "norway_road_patched", "norway_road_drift"])
        self.assertIn("norway_pit", sheets)
        self.assertIn("norway_pit_nm", sheets)
        self.assertEqual(roads["grandprix"]["texture"], "grandprix_road")
        self.assertEqual([m["texture"] for m in roads["grandprix"]["variants"]], ["grandprix_road_joint"])
        self.assertIn(roads["grandprix"]["pit"]+"_nm", sheets)
        self.assertEqual(roads["touge"]["texture"], "touge_road")
        self.assertNotEqual(sheets["touge_road"], sheets["alpine_road"])
        self.assertEqual(roads["redwood"]["texture"], "redwood_road")
        self.assertEqual([m["texture"] for m in roads["redwood"]["variants"]],
                         ["redwood_road_sealed", "redwood_road_patched", "redwood_road_needles"])
        self.assertIn(roads["redwood"]["pit"]+"_nm", sheets)
        self.assertNotIn(roads["amalfi"]["texture"], (roads["alpine"]["texture"], roads["halong"]["texture"]))
        self.assertIn(roads["alpine"]["normal"], sheets)
        self.assertIn(roads["favelas"]["normal"], sheets)
        rio = roads["favelas"]
        self.assertEqual([m["texture"] for m in rio["variants"]], ["favelas_repair", "favelas_setts"])
        for material in [rio, *rio["variants"]]:
            with Image.open(io.BytesIO(b64decode(sheets[material["texture"]]))) as image:
                self.assertEqual(image.height, 2048)
            self.assertIn(material["normal"], sheets)
            self.assertEqual(material["metres"], rio["metres"])
        self.assertTrue(roads["ice"]["wet"])
        self.assertTrue(roads["space"]["emissive"])
        self.assertEqual(roads["city"]["texture"], roads["space"]["texture"])
        self.assertFalse(roads["alpine"].get("emissive"))
        for road in roads.values():
            with Image.open(io.BytesIO(b64decode(sheets[road["texture"]]))) as image:
                self.assertGreaterEqual(image.height, 1024)
                self.assertGreater(np.asarray(image).std(), 4)

    def test_grand_prix_fixtures_keep_their_own_paints_and_sockets(self):
        keys = ["grandprix:rail", "grandprix:grandstand", "grandprix_gate:startsign", "grandprix_gate:finishsign",
                "grandprix_pitlane:pair", "grandprix_pitwall:Wall0", "grandprix_pitstand:Stand0"]
        models = studio_scenery.export_pack(keys)["models"]
        self.assertAlmostEqual(models[keys[0]]["size"][0], 4.)
        self.assertAlmostEqual(models[keys[4]]["size"][0], 19.2)
        self.assertGreater(models[keys[4]]["origin"][2], 14.)
        self.assertGreater(models[keys[2]]["size"][1], models[keys[3]]["size"][1])  # start lamp pods
        for key in keys:
            self.assertTrue(all(p.get("texture") for p in models[key]["parts"]), key)
            self.assertEqual(studio_scenery.preview(key)["origin"], models[key]["origin"])
        self.assertTrue(any(p.get("transparent") for p in models[keys[5]]["parts"]))
        self.assertTrue(any(p.get("emissive") for p in models[keys[6]]["parts"]))

    def test_paved_shoulders_drains_and_retaining_walls_use_the_original_tiles(self):
        from track import songdesign
        sheets = {}
        studio_scenery.verge_kit(sheets, True)
        for world, recipe in songdesign.WORLDS.items():
            with self.subTest(world=world):
                road = recipe["road"]
                self.assertIn(road.get("shoulder", road["material"])+"_shoulder", sheets.keys())
                if world in songdesign.DAYLIGHT:
                    self.assertIn(world+"_masonry", sheets.keys())
                    self.assertIn(world+"_masonry_nm", sheets.keys())
        self.assertNotIn("touge_shoulder", sheets.keys())
        for key in ("alpine_shoulder", "cassette_shoulder", "favelas_shoulder", "favelas_drain", "favelas_walk",
                    "mars_kerb", "city_concrete", "morocco_masonry", "morocco_masonry_nm", "alpine_masonry", "favelas_masonry"):
            with self.subTest(key=key), Image.open(io.BytesIO(b64decode(sheets[key]))) as image:
                self.assertGreater(np.asarray(image).std(), 2)
                if key == "favelas_drain":
                    self.assertEqual(image.size, (128, 2048))

    def test_ground_kit_uses_song_scans_at_their_world_scale_and_shares_normal_maps(self):
        from track import songalpine, songatlas

        sheets = {}
        terrain = studio_scenery.ground_kit(sheets, True, worlds=("alpine", "morocco"))
        for world, song in [("alpine", songalpine), ("morocco", songatlas)]:
            layers = terrain[world]["layers"]
            self.assertEqual([layer["metres"] for layer in layers], [v[2] for v in song.LAYERS.values()])
            for layer, channel in zip(layers, "RGBA"):
                with Image.open(io.BytesIO(b64decode(sheets[layer["texture"]]))) as image:
                    self.assertEqual(image.size, (2048, 2048))
                    rgb = np.asarray(image).astype(float)
                    self.assertGreater(rgb.std(axis=(0, 1)).mean(), 4)
                    np.testing.assert_allclose(rgb.mean(axis=(0, 1)), song.GRADE[channel][0], atol=4)
                with Image.open(io.BytesIO(b64decode(sheets[layer["normal"]]))) as image:
                    self.assertEqual(image.size, (2048, 2048))
            with Image.open(io.BytesIO(b64decode(sheets[terrain[world]["cliff"]["texture"]]))) as image:
                self.assertEqual(image.size, (2048, 2048))
        self.assertEqual(terrain["alpine"]["layers"][1]["normal"], terrain["morocco"]["layers"][1]["normal"])
        self.assertNotEqual(terrain["alpine"]["layers"][1]["texture"], terrain["morocco"]["layers"][1]["texture"])

    def test_space_ground_keeps_the_road_luminous_and_the_asteroid_soil_dark(self):
        from track import songcassette
        sheets = {}
        layer, = studio_scenery.ground_kit(sheets, False, ["space"])["space"]["layers"]
        image = np.array(Image.open(io.BytesIO(b64decode(sheets[layer["texture"]]))))
        np.testing.assert_allclose(image.mean((0, 1)), songcassette.NIGHT_GRAPHITE, atol=4)
        self.assertGreater(float(image[:, :, 0].std()), 2.)

    def test_alpine_sky_fades_to_a_single_colour_below_the_ground(self):
        sheets = {}
        studio_scenery.panoramas(sheets, True)
        sky = np.array(Image.open(io.BytesIO(b64decode(sheets["alpine_sky"]))))
        self.assertGreaterEqual(sky.shape[1], 2048)
        self.assertLess(float(np.max(sky[-8:].std(axis=1))), 2.)
        self.assertGreater(float(np.max(sky[:270].std(axis=1))), 4.)

    def test_studio_keeps_the_highest_tree_detail_and_native_building_textures(self):
        pack = studio_scenery.export_pack(["tree/fir", "alpine_farmhouse"])
        fir = pack["models"]["tree/fir"]["parts"]
        triangles = sum((len(zlib.decompress(b64decode(p["data"])))-32*p["vertices"])//12 for p in fir)
        self.assertGreater(triangles, 9000)
        house = pack["models"]["alpine_farmhouse"]["parts"]
        textures = [Image.open(io.BytesIO(b64decode(pack["sheets"][p["texture"]]))).size
                    for p in house if "texture" in p]
        self.assertIn((2048, 2048), textures)
        self.assertIn((2048, 1024), textures)

    def test_preview_has_the_song_cliff_worlds_and_skips_export_only_normals(self):
        from track import songmars

        sheets = {}
        terrain = studio_scenery.ground_kit(sheets, False)
        self.assertEqual(set(terrain), set(studio_scenery.songdesign.WORLDS))
        self.assertEqual({world for world, spec in terrain.items() if "cliff" in spec}, songmars.CLIFF_WORLDS)
        for spec in terrain.values():
            for layer in spec["layers"] + ([spec["cliff"]] if "cliff" in spec else []):
                self.assertNotIn("normal", layer)
                self.assertIn(layer["texture"], sheets)

    @unittest.skipUnless(shutil.which("lua") or shutil.which("luajit"), "Lua unavailable")
    def test_csp_loads_and_releases_cells_in_batches(self):
        subprocess.run([shutil.which("lua") or "luajit", Path(__file__).with_name("studio_scenery.lua"),
                        ROOT / "src/track/map2lap_studio.lua"], check=True)

    def test_keep_the_real_farm_foundation_and_colours_in_a_small_mesh(self):
        model = studio_scenery.preview("alpine_farmhouse")
        self.assertAlmostEqual(model["bottom"], -2)
        self.assertAlmostEqual(model["size"][0], 15.5, delta=.2)
        triangles = np.frombuffer(b64decode(model["data"]), np.uint8).reshape(-1, 12)
        self.assertGreater(len(triangles), 40)
        self.assertLessEqual(len(triangles), 1100)
        self.assertGreater(len(np.unique(triangles[:, 9:], axis=0)), 4)
        self.assertGreater(triangles[:, :9].max(), 240)

    def test_a_ha_long_model_is_one_house_in_its_own_photos_and_plain_colours(self):
        pack = studio_scenery.export_pack(["halong:tube1", "halong_buffalostand"])
        house = pack["models"]["halong:tube1"]
        self.assertLess(house["size"][0], 6.)  # the kit holds forty models at the same origin
        parts = {part["name"]: part for part in house["parts"]}
        self.assertTrue(any("texture" in part for part in parts.values()))
        self.assertNotIn("texture", parts["glass"])
        self.assertLess(max(parts["glass"]["colour"][:3]), .1)
        self.assertIn("texture", pack["models"]["halong_buffalostand"]["parts"][0])

    def test_one_city_block_and_one_house_with_the_kit_level_of_detail(self):
        self.assertAlmostEqual(studio_scenery.preview("towers#0")["size"][1], 51.2, delta=.1)
        self.assertEqual(studio_scenery.preview("favelas:casa1lod")["bottom"], -4)
        self.assertGreater(studio_scenery.preview("tree/spruce")["size"][1], 12)

    def test_export_keeps_original_geometry_materials_and_placement_bounds(self):
        keys = ["tree/fir", "rainforest:treefern", "rainforest:palm", "alpine_farmhouse"]
        full, preview = studio_scenery.export_pack(keys), studio_scenery.pack(keys)
        for key in keys:
            model = full["models"][key]
            for field in ("size", "bottom"):
                self.assertEqual(model[field], preview["models"][key][field])
            for part in model["parts"]:
                raw = zlib.decompress(b64decode(part["data"]))
                count = part["vertices"]
                vertices = np.frombuffer(raw, "<f4", count=count*8).reshape(-1, 8)
                indices = np.frombuffer(raw, "<u4", offset=count*32)
                self.assertLess(indices.max(), count)
                self.assertTrue(np.all(np.isfinite(vertices)))
                self.assertGreater(np.linalg.norm(vertices[:, 3:6], axis=1).mean(), .95)
                if part.get("texture"):
                    self.assertIn(part["texture"], full["sheets"])
        fir = full["models"]["tree/fir"]["parts"][0]
        self.assertGreater(fir["vertices"], 1500)
        self.assertTrue(fir["cutout"])
        self.assertEqual(full["models"]["rainforest:treefern"]["parts"][0]["texture"],
                         full["models"]["rainforest:palm"]["parts"][0]["texture"])

    def test_fitted_pit_modules_retain_two_bays_and_exclude_the_authored_track_floor(self):
        for asset in ("alpine_pitlane", "pitlane", "redwood_pitlane"):
            key = asset+":pair"
            full = studio_scenery.export_pack([key])["models"][key]
            small = studio_scenery.preview(key)
            self.assertEqual(full["size"], small["size"])
            self.assertEqual(full["origin"], small["origin"])
            # The two neon canopies have a 22 mm expansion joint.
            self.assertAlmostEqual(full["size"][0], 19.2, delta=.03)
            self.assertLess(full["size"][2], 15.)
            for part in full["parts"]:
                raw = zlib.decompress(b64decode(part["data"]))
                vertices = np.frombuffer(raw, "<f4", count=part["vertices"]*8).reshape(-1, 8)
                self.assertTrue(np.all(np.isfinite(vertices)))
                self.assertLessEqual(np.abs(vertices[:, 0]).max(), 9.61)
                self.assertGreater((vertices[:, 2]+full["origin"][2]).min(), 9.)
                self.assertGreater(np.linalg.norm(vertices[:, 3:6], axis=1).min(), .95)

    def test_touge_preserves_the_shop_and_lamp_finishes(self):
        models = studio_scenery.export_pack(["touge:tofu", "touge:pole"])["models"]
        self.assertTrue(any(p.get("texture") for p in models["touge:tofu"]["parts"] if p["name"] == "sign"))
        self.assertTrue(any(p.get("emissive") for p in models["touge:pole"]["parts"]))

    def test_redwood_full_height_tree_uses_the_same_foot_as_its_sleeve(self):
        pack = studio_scenery.export_pack(["tree/redwood_a", "redwood:trunka", "redwood_life:neon"])["models"]
        trunk, tree = pack["redwood:trunka"], pack["tree/redwood_a"]
        self.assertEqual(tree["origin"], [0., 0., 0.])
        self.assertEqual(trunk["origin"], tree["origin"])
        self.assertAlmostEqual(tree["size"][1]+tree["bottom"], 80.)
        self.assertTrue(any("emissive" in p for p in pack["redwood_life:neon"]["parts"]))

    def test_song_gate_towers_vaults_and_spinning_fans_are_separate_parts(self):
        keys = ["alpine_gate:tower", "alpine_gate:beam", "alpine_gate:board", "vault_ice:bay",
                "vault_ice:portal", "vault_ice:mount", "vault_ice:rotor", "tunnel_lit", "fan:spinner", "fan:case"]
        pack = studio_scenery.export_pack(keys)["models"]
        self.assertAlmostEqual(pack[keys[1]]["size"][0], 2., delta=.12)
        self.assertGreater(pack[keys[2]]["origin"][1], 3.)
        self.assertGreater(pack[keys[3]]["size"][2], 17.9)
        self.assertFalse(any("rotor" in m["name"] for m in pack[keys[3]]["parts"]))
        self.assertTrue(any("rotor" in m["name"] for m in pack[keys[6]]["parts"]))
        self.assertTrue(any(m.get("emissive") for m in pack["tunnel_lit"]["parts"]))
        self.assertTrue(any(m["name"]=="glass" for m in pack["tunnel_lit"]["parts"]))

    def test_curved_structures_keep_their_full_section_and_the_aquarium_alpha(self):
        for full in (False, True):
            sheets = {}
            kit = studio_scenery.shell_kit(sheets, full)
            def vertices(key, role):
                part = next(p for p in kit[key] if p["name"] == role)
                data = zlib.decompress(b64decode(part["data"]))
                return np.frombuffer(data, dtype="<f4", count=part["vertices"]*8).reshape(-1, 8)
            for cave in ("glacier", "lavatube"):
                p = vertices(cave+":bay", "liner")
                np.testing.assert_allclose([min(p[:, 2]), max(p[:, 2])], [-18., 0.], atol=.0001)
                self.assertLess(min(p[:, 0]), -20.)
                self.assertGreater(max(p[:, 0]), 20.)
                self.assertTrue(any(m["name"] == "face" for m in kit[cave+":portal"]))
            for key in ("tunnel", "tunnel_lit"):
                tags = {part["name"] for part in kit[key]}
                self.assertIn("panel", tags)
                self.assertNotIn("glass", tags)
            self.assertIn("overpass:Gateway", kit)
            self.assertIn("overpass:Cinema", kit)
            self.assertIn("overpass:Works", kit)
            self.assertIn("wasteland:arch", kit)
            pane, = kit["aquarium:pane"]
            self.assertTrue(pane["transparent"])
            self.assertFalse(pane.get("cutout"))
            image = Image.open(io.BytesIO(b64decode(sheets[pane["texture"]])))
            self.assertIn("A", image.getbands())
            self.assertLess(image.getextrema()[-1][0], 90)
            p = vertices("aquarium:pane", "pane")
            self.assertEqual(sum(p[:, 2] == 0.), 39)
            self.assertEqual({m["name"] for m in kit["aquarium:ring"]}, {"clasp", "rib", "inlay", "guide"})
            self.assertTrue(all(m["texture"] in sheets for model in kit.values() for m in model if "texture" in m))

    def test_jet_rotors_have_separate_centres_and_ice_fans_own_their_bearings(self):
        pack = studio_scenery.export_pack(["jet:rotor", "jet:case", "glacier:mount", "glacier:rotor"])["models"]
        self.assertLess(pack["jet:rotor"]["size"][0], 2.)
        self.assertGreater(pack["jet:rotor"]["origin"][0], 5.)
        self.assertTrue(all(m["name"] != "screen" for m in pack["jet:case"]["parts"]))
        np.testing.assert_allclose(pack["glacier:rotor"]["origin"], [5.45, 6.8, -7.45], atol=.03)
        self.assertGreater(len(pack["glacier:mount"]["parts"]), 2)

    def test_unknown_roles_and_paths_fail_the_build(self):
        for key in ("medina:missing", "../outside", "towers#2222"):
            with self.assertRaises(ValueError):
                studio_scenery.preview(key)

    def test_trees_keep_the_leaf_cutouts_and_share_sheets_between_roles(self):
        previews = studio_scenery.pack(["tree/fir", "rainforest:treefern", "rainforest:palm"])
        self.assertEqual(len(previews["sheets"]), 2)
        for key, model in previews["models"].items():
            faces = len(b64decode(model["data"]))//12
            self.assertLessEqual(faces, 500 if key == "tree/fir" else 900)
            self.assertEqual(len(b64decode(model["uv"])), faces*6)
            self.assertIn(model["sheet"], previews["sheets"])
        a, b = previews["models"]["rainforest:treefern"], previews["models"]["rainforest:palm"]
        self.assertEqual(a["sheet"], b["sheet"])


if __name__ == "__main__":
    unittest.main()
