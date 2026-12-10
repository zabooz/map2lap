"""Mapped signs use source tags and share their models with the Editor Library."""
from pathlib import Path
import math
import sys
import unittest

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT / "engine"))
from app import builtinobjects
from scenery import informationsigns as signs
from scenery import seating


class InformationSignsTest(unittest.TestCase):
    def test_six_variants_are_library_models(self):
        names = {m["builtin"]["name"]: m for m in builtinobjects.catalogue(ROOT)}
        self.assertEqual(6, len(signs.TITLES))
        for key in signs.TITLES:
            self.assertEqual("prop", names[key]["category"])
            self.assertEqual(seating.raw(key), (builtinobjects.folder(ROOT, names[key]["id"]) / "original/model.glb").read_bytes())

    def test_site_type_follows_mapped_information_tags(self):
        self.assertEqual("park-sign-nature", signs.site("node/1", 0., 0.,
            {"information":"board","board_type":"nature"}).variants[0])
        self.assertEqual("park-sign-map", signs.site("node/2", 0., 0., {"information":"map"}).variants[0])
        self.assertIsNone(signs.site("node/3", 0., 0., {"information":"office"}))

    def test_mapped_arrow_uses_its_bearing_and_omits_sample_arms(self):
        tags = {"information":"guidepost","hiking":"yes","direction_east":"Tauernberghütte"}
        self.assertEqual([(90., ("Tauernberghütte",))], signs.arms(tags))
        site = signs.site("node/4", 0., 0., tags)
        parts, images = signs.prepare(site, [], "AT")
        _, pivot, meshes = seating.place(site, lambda x, y: np.zeros_like(x), (), (), None, parts)
        points = np.concatenate([p for _,p,*_ in meshes])
        self.assertGreater(points[:,0].max(), .6)
        self.assertGreater(points[:,0].min(), -.13)
        self.assertEqual((0.,0.,0.),pivot)
        self.assertTrue(images)
        road = np.array([[[.55,-.03],[.65,-.03],[.60,.05]]])
        self.assertIsNone(seating.place(site, lambda x, y: np.zeros_like(x), (road,), (), None, parts))

    def test_missing_direction_does_not_create_fictional_arrows(self):
        site = signs.site("node/5", 0., 0., {"information":"guidepost","hiking":"yes","destination":"Glocknerhaus"})
        self.assertEqual("park-sign-directions",site.variants[0])
        self.assertIsNone(site.bearing)

    def test_board_texture_depends_on_actual_content(self):
        one = signs.site("node/6", 0., 0., {"information":"board","name":"Energiedusche Wasserfall"})
        two = signs.site("node/7", 0., 0., {"information":"board","name":"Untertauern"})
        _, a = signs.prepare(one, [], "AT")
        _, b = signs.prepare(two, [], "AT")
        self.assertEqual(1,len(a))
        self.assertNotEqual(a,b)

    def test_texture_name_follows_pixels_not_png_bytes(self):
        # zlib-ng compresses one image to other bytes on AVX-512 than on AVX2; a lobby's joiner must get the host's
        # node names. Here a lower compress level stands in for the other CPU.
        from PIL import Image
        from unittest import mock
        image = Image.new("RGB", (64, 32), "#eee8d7")
        image.putpixel((3, 5), (10, 20, 30))
        name, raw = signs._texture(image)
        save = Image.Image.save
        with mock.patch.object(Image.Image, "save", lambda self, fp, **kw: save(self, fp, compress_level=1, **kw)):
            other, other_raw = signs._texture(image)
        self.assertNotEqual(raw, other_raw)
        self.assertEqual(name, other)
        self.assertNotEqual(name, signs._texture(Image.new("RGB", (64, 32), "#eee8d7"))[0])


if __name__ == "__main__":
    unittest.main()
