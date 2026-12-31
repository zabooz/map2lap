"""Studio aerial references and width readings use the same local, attributed orthophotos."""
import base64
import io
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import studiophotos as photos
import imagery


def picture(rgb):
    stream = io.BytesIO()
    Image.fromarray(rgb).save(stream, "PNG")
    return stream.getvalue()


def tile(lat, lon, z=19):
    return [z, *(int(k//256) for k in imagery.mercator_px(lat, lon, z))]


class StudioPhotos(unittest.TestCase):
    def setUp(self):
        raw = patch.object(imagery.Imagery, "raw", return_value=None)
        self.raw = raw.start()
        self.addCleanup(raw.stop)

    def test_only_real_photos_from_the_region_are_returned_with_credit(self):
        rgb = np.zeros((256, 256, 3), np.uint8)
        rgb[128:] = 150
        self.raw.side_effect = lambda src, *_: picture(rgb if src.name == "austria" else rgb*0)
        data = photos.aerial({"tile": tile(47., 13.)})
        self.assertIn("basemap.at", data["credit"])
        self.assertEqual(data["source"], "austria")
        im = Image.open(io.BytesIO(base64.b64decode(data["photo"])))
        self.assertEqual(im.size, (256, 256))
        self.assertEqual(im.format, "JPEG")
        self.raw.reset_mock()
        self.assertIsNone(photos.aerial({"tile": tile(0, 0)})["photo"])
        self.raw.assert_not_called()

    def test_exact_quadrant_of_parent_when_native_zoom_is_missing(self):
        rgb = np.zeros((256, 256, 3), np.uint8)
        rgb[:128, 128:] = np.arange(128)[None, :, None] + 50
        self.raw.side_effect = lambda src, z, *_: picture(rgb) if z == 18 else None
        data = photos.aerial({"tile": [19, 280797, 184116]})
        im = Image.open(io.BytesIO(base64.b64decode(data["photo"])))
        self.assertAlmostEqual(im.getpixel((128, 128))[0], 114, delta=3)

    def test_missing_invalid_or_blank_pictures_cannot_be_measured(self):
        for raw in [None, b"broken", picture(np.full((256, 256, 3), 255, np.uint8))]:
            self.raw.return_value = raw
            self.assertIsNone(photos.aerial({"tile": tile(47., 13.)})["photo"])
            body = {"geo": [47, 13], "spans": [[[i*3, 0, 1, 0, 8] for i in range(6)]]}
            self.assertEqual(photos.widths(body)["readings"], [None])

    def test_registers_enu_south_and_finds_a_real_width_across_tile_seams(self):
        lat, lon = 47., 13.
        # Eastbound, 62 m south of the anchor, surface about 7 m wide.
        _, py = imagery.mercator_px(lat, lon, 19)
        step = imagery.ground_res(lat, 19)

        def fetch(src, z, x, y):
            north = (py - y*256 - np.arange(256) - .5) * step
            rgb = np.where((abs(north+62) < 3.5)[:, None], (134, 136, 137), (31, 123, 48))
            return picture(np.repeat(rgb[:, None, :], 256, axis=1).astype(np.uint8))

        self.raw.side_effect = fetch
        spans = [[[3*i, 62, 1, 0, 8] for i in range(k, k+8)] for k in [0, 8, 16, 24]]
        data = photos.widths({"geo": [lat, lon], "spans": spans})
        self.assertTrue(any("basemap.at" in credit for credit in data["credits"]))
        for row in data["readings"]:
            self.assertAlmostEqual(row["width"], 7, delta=.25)
            self.assertGreaterEqual(row["confidence"], .7)

    def test_invalid_or_unbounded_requests_rejected_before_fetching(self):
        for key in [None, {}, [8, 1, 2], [19, -1, 0], [19, 2**19, 0], [19, 1, False], ["url", 1, 1]]:
            with self.assertRaises(ValueError):
                photos.aerial({"tile": key})
        span = [[3*i, 0, 1, 0, 6] for i in range(6)]
        for geo in [[False, 1], [91, 1], [1, -181], [0, 1, 2], [0, float("nan")]]:
            with self.assertRaises(ValueError):
                photos.widths({"geo": geo, "spans": [span]})
        for spans in [[], [span]*9, [span*3], [span, [[200000, 1, 1, 0, 8]]*6],
                      [[["1", 1, 1, 1, 4]]*6], [[[1, 1, 1, 0, float("inf")]]*6],
                      [[[1, 1, 0, 0, 6]]*6], [[[]]*6], [None]]:
            with self.assertRaises(ValueError):
                photos.widths({"geo": [47, 13], "spans": spans})
        self.raw.assert_not_called()

    def test_partial_white_coverage_and_transparency_cannot_draw_a_road_edge(self):
        lat, lon = 47., 13.
        _, py = imagery.mercator_px(lat, lon, 19)
        step = imagery.ground_res(lat, 19)
        body = {"geo": [lat, lon], "spans": [[[i*3, 0, 1, 0, 7] for i in range(7)]]}

        def fetch(src, z, x, y):
            south = (y*256 + np.arange(256) + .5 - py) * step
            rgb = np.where((abs(south) < 3.5)[:, None], (134, 136, 137, 255), (31, 123, 48, 255))
            rgb[abs(south) < .15] = 255  # a narrow white centre line is fine
            if outside:
                rgb[south > 2] = outside
            return picture(np.repeat(rgb[:, None, :], 256, axis=1).astype(np.uint8))

        self.raw.side_effect = fetch
        outside = None
        self.assertAlmostEqual(photos.widths(body)["readings"][0]["width"], 7, delta=.25)
        for outside in [(255, 255, 255, 255), (110, 150, 70, 0)]:
            with self.subTest(outside=outside):
                samples, *_ = photos._sample(np.array([[lat, lat - .00005]]), np.full((1, 2), lon))
                self.assertTrue(samples[0, 0].any())
                self.assertFalse(samples[0, 1].any())
                self.assertEqual(photos.widths(body)["readings"], [None])

    def test_upsampling_a_coarse_photo_cannot_create_a_confident_reading(self):
        lat, lon = 47., 13.
        _, py = imagery.mercator_px(lat, lon, 17)
        step = imagery.ground_res(lat, 17)

        def fetch(src, z, x, y):
            if z != 17:
                return None
            north = (py - y*256 - np.arange(256) - .5) * step
            rgb = np.where((abs(north) < 3.5)[:, None], (134, 136, 137), (31, 123, 48))
            return picture(np.repeat(rgb[:, None, :], 256, axis=1).astype(np.uint8))

        self.raw.side_effect = fetch
        body = {"geo": [lat, lon], "spans": [[[i*3, 0, 1, 0, 7] for i in range(7)]]}
        item, = photos.widths(body)["readings"]
        self.assertAlmostEqual(item["width"], 7, delta=1)
        self.assertLess(item["confidence"], .7)

    def test_high_latitude_without_coverage_is_a_missing_reading(self):
        spans = [[[3*i, 0, 1, 0, 8] for i in range(k, k+8)] for k in range(0, 64, 8)]
        result = photos.widths({"geo": [84., 23.], "spans": spans})
        self.assertEqual(result["readings"], [None]*8)
        self.raw.assert_not_called()
