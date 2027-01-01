"""Studio embeds only trusted, world-specific effects. The route supplies numeric positions."""
from base64 import b64decode
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "src"), str(ROOT / "engine"), str(ROOT / "tools")]
from app import studiodesign
from track import kn5, songsky


class StudioEffects(unittest.TestCase):
    def test_browser_and_installer_share_portable_planets_and_sand(self):
        # A ZIP built on Linux must pass the Windows installer's byte-for-byte comparison.
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, songsky.MODELS)
            path.write_bytes(studiodesign.files("space")[songsky.MODELS])
            model = kn5.read(path)
        white = model["textures"][0][2]
        sand = studiodesign.files("ocean")["map2lap_sand.png"]
        for name, image in (("planet", white), ("sand", sand)):
            with self.subTest(texture=name):
                # Stored PNG blocks have no compressor-dependent choice of matches.
                copy = io.BytesIO()
                Image.open(io.BytesIO(image)).save(copy, "PNG", compress_level=0)
                self.assertTrue(image == copy.getvalue(), name)
        for mesh in kn5.walk_meshes(model["root"]):
            for name in ("normal", "tangent"):
                with self.subTest(mesh=mesh.name, direction=name):
                    # Axis-aligned components differed in their last double-precision bits.
                    values = mesh.vertices[name]
                    zeros = values[np.abs(values) < 1e-14]
                    self.assertEqual(zeros.tobytes(), bytes(zeros.nbytes))

    def test_energy_reader_ships_with_its_effects_as_a_module_only(self):
        for world in studiodesign.SCRIPTS:
            with self.subTest(world=world):
                self.assertEqual("map2lap_energy.lua" in studiodesign.files(world), world in ("norway", "redwood", "lava"))
                self.assertNotIn("SCRIPT=map2lap_energy.lua", studiodesign.config(world))

    def test_sand_is_shared_by_the_dunes_and_the_medina_only(self):
        from track import make_track_folder, songtrack
        bundle = studiodesign.bundle()
        surfaces = {world: b64decode(bundle["assets"][recipe["surfaces"]]).decode()
                    for world, recipe in bundle["worlds"].items()}
        for world, text in surfaces.items():
            sandy = world in {"desert", "morocco"}
            self.assertEqual("WAV=sand.wav" in text, sandy)
            self.assertEqual("_EXT_SURFACE_TYPE=SAND" in text, sandy)
            self.assertEqual(text, songtrack.surfaces("morocco" if sandy else world)+make_track_folder.MODE_SCRIPTS+make_track_folder.PIT_SURFACE)
            self.assertNotIn("KEY=WALL", text)
        self.assertEqual(bundle["worlds"]["morocco"]["surfaces"], bundle["worlds"]["desert"]["surfaces"])

    def test_only_wet_songs_use_the_wet_shader_with_studio_asphalt(self):
        for world in studiodesign.SCRIPTS:
            wet = world in {"city", "ice", "ocean", "favelas"}
            files = studiodesign.files(world)
            self.assertEqual("SCRIPT=map2lap_studiowet.lua" in studiodesign.config(world), wet)
            self.assertEqual("map2lap_studiowet.lua" in files, wet)
            if wet:
                self.assertEqual(files["map2lap_wet.hlsl"], (ROOT / "src/track/map2lap_wet.hlsl").read_bytes())

    def test_towns_keep_songs_shared_room_templates_and_original_night_pass(self):
        for world, example, share in (("morocco", "kasbah", 90), ("favelas", "casa1", 51),
                                      ("halong", "tube1", 118), ("amalfi", "casa1", 100)):
            files = studiodesign.files(world)
            self.assertEqual(files["map2lap_rooms.lua"], (ROOT / "src/track/map2lap_rooms.lua").read_bytes())
            self.assertEqual(files["map2lap_rooms.kn5"][:6], b"sc6969")
            windows = json.loads(files["map2lap_rooms.json"])
            self.assertEqual(json.loads(files["map2lap_room_style.json"]), {"grid":world!="morocco", "share":share})
            self.assertTrue(windows[example])
            self.assertNotIn("scooter", windows)
            self.assertNotIn("map2lap_"+world+".kn5", files)
        self.assertNotIn("map2lap_rooms.lua", studiodesign.files("alpine"))

    def test_morocco_uses_the_original_surf_shader_without_a_second_scenery_library(self):
        fixed = studiodesign.files("morocco")
        song = (ROOT / "src/track/map2lap_morocco.lua").read_bytes()
        script = fixed["map2lap_morocco.lua"]
        self.assertTrue(script.endswith(song[song.index(b"local sea, clock"):]))
        self.assertNotIn(b"map2lap_rooms", script)
        self.assertNotIn(b"map2lap_morocco.kn5", script)
        self.assertNotIn("map2lap_morocco.json", fixed)
        self.assertNotIn("map2lap_morocco.kn5", fixed)
        config = studiodesign.config("morocco")
        self.assertIn("SCRIPT=map2lap_morocco.lua", config)
        self.assertIn("Materials = studio_?_morocco_water", config)

    def test_coastal_water_uses_only_the_matching_song_pass_once(self):
        for world in ("morocco", "halong", "amalfi", "norway"):
            config = studiodesign.config(world)
            self.assertEqual(config.count("[Material_Water]"), 1)
            self.assertIn(f"Materials = studio_?_{world}_water\nType = SEA", config)
            self.assertNotIn("tunnel_lens", config)
            self.assertNotIn("[TREES]", config)

    def test_grass_uses_the_exported_road_materials_including_all_repairs(self):
        from track import songamalfiroad, songhalongroad, songredwoodroad
        for world, variants in (("alpine", ()), ("touge", ("touge_drain",)), ("halong", songhalongroad.NAMES[1:]),
                                ("amalfi", songamalfiroad.NAMES[1:]), ("redwood", songredwoodroad.NAMES[1:])):
            with self.subTest(world=world):
                config = studiodesign.config(world)
                line = next(row for row in config.splitlines() if row.startswith("OCCLUDING_MATERIALS"))
                shoulder = "alpine" if world == "touge" else world
                road = ["Asphalt", "Pit paving", "Pit markings", shoulder+"_shoulder", *variants]
                self.assertEqual(set(line.split(" = ")[1].split(", ")), {"studio_?_"+name for name in road})

    def test_world_files_share_the_original_scripts_and_only_select_matching_effects(self):
        pack = studiodesign.bundle()
        self.assertEqual(set(pack["worlds"]), set(studiodesign.songdesign.WORLDS))
        scripts = {"alpine": ["alpinesky"], "space": ["moon", "forcefield"], "ice": ["moon", "flurry", "frost"],
                   "ocean": ["ocean", "drips", "flurry"], "jungle": ["moon", "fireflies"],
                   "lava": ["moon", "embers", "magma"], "desert": ["moon", "desert"],
                   "city": ["moon"], "alien": ["moon"], "touge": ["tougesky"], "redwood": ["redwoodair"],
                   "norway": ["norwaysky"]}
        for world, recipe in pack["worlds"].items():
            fixed = studiodesign.files(world)
            files = {path: b64decode(pack["assets"][key]) for path, key in recipe["assets"].items()}
            self.assertEqual(fixed, files)
            config = recipe["config"]
            for name in scripts.get(world, []):
                path = "map2lap_"+name+".lua"
                self.assertIn("SCRIPT="+path+"\n", config)
                self.assertEqual(files[path], (ROOT / "src/track" / path).read_bytes())
            self.assertNotIn("map2lap_soundtrack", config)
            if world in ("alpine", "amalfi", "favelas", "grandprix", "halong", "morocco", "norway", "redwood", "touge", "ocean"):
                self.assertNotIn("map2lap_planets.kn5", files)
            else:
                self.assertEqual(files["map2lap_planets.kn5"][:6], b"sc6969")
                for planet in json.loads(files["map2lap_planets.json"])["planets"]:
                    self.assertIn("map2lap_planet_"+planet["kind"]+".png", files)
        self.assertNotIn("map2lap_touge.lua", studiodesign.files("touge"))
        self.assertNotIn("map2lap_norway.lua", studiodesign.files("norway"))
        self.assertNotIn("map2lap_redwood.lua", studiodesign.files("redwood"))
        self.assertIn("GRASS_FX", pack["worlds"]["alpine"]["config"])
        self.assertIn("map2lap_alpine_range.png", studiodesign.files("alpine"))
        self.assertNotIn("map2lap_alpine_range.png", studiodesign.files("morocco"))

    def test_norway_lights_accept_only_the_level_depth_and_project_bounds(self):
        source = "map2lap_norwaysky.json"
        valid = dict(sea=-12., fathoms=14., bounds=[-250, -360, 540, 860])
        studiodesign.validate(source, json.dumps(valid))
        for bad in (dict(sea=True), dict(sea=float("nan")), dict(fathoms=-1), dict(bounds=[]),
                    dict(bounds=[0, 0, -1, 200]), dict(bounds=[0, 0, 200, 1e10]), dict(music={"energy": []})):
            with self.subTest(data=bad), self.assertRaises(ValueError):
                studiodesign.validate(source, json.dumps({**valid, **bad}))

    def test_only_bounded_numeric_sources_are_accepted(self):
        for name, valid, bad in [
            ("map2lap_drips.json", "[[1,2,3,7,5,0,0,0]]", "[[1,2,3,7,0,0,0,0]]"),
            ("map2lap_fireflies.csv", "1.5,2,-3\n", "1,2,x\n"),
            ("map2lap_desert.csv", "flare,0,1.5,2,3\n", "pump,0,1,2,3\n"),
            ("map2lap_boundary.csv", "0,0,0\n1,0,2\n\n3,3,3\n4,3,4\n", "1,2,NaN"),
        ]:
            with self.subTest(name=name):
                studiodesign.validate(name, valid)
                with self.assertRaises(ValueError):
                    studiodesign.validate(name, bad)
        with self.assertRaises(ValueError):
            studiodesign.validate("map2lap_custom.lua", "1,2,3")
        with self.assertRaises(ValueError):
            studiodesign.files("../outside")


if __name__ == "__main__":
    unittest.main()
