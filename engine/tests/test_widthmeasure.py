"""Photographic widths are local estimates, never a guess carried across an unreadable road."""
from pathlib import Path
import sys
import unittest

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import widthmeasure as wm


def sections(widths, shift=0, pavement=(117, 118, 125), field=(81, 115, 64)):
    """Synthetic cross sections with a verge and a broken marking. Pure."""
    road = np.abs(wm.OFFSETS - shift) < np.asarray(widths)[:, None] / 2
    rgb = np.where(road[:, :, None], pavement, field)
    rgb[::2, abs(wm.OFFSETS - shift) < 0.2] = 220
    noise = np.random.default_rng(42).normal(0, 3, rgb.shape)
    return (rgb + noise).clip(0, 255).astype(np.uint8)


def contrast(road, verge, width, count=7, shoulder=None):
    """Uniform photo rows with optionally paved shoulders on both sides. Pure."""
    distance = abs(wm.OFFSETS)
    light = np.where(distance < width/2, road, verge)
    if shoulder is not None:
        light[(distance >= width/2) & (distance < width/2 + 2)] = shoulder
    return np.tile(light[None, :, None], (count, 1, 3)).astype(np.uint8)


def measure(*pieces):
    """Proposals for consecutive sets of rows on a nominal seven-metre road. Pure."""
    rgb = np.concatenate(pieces)
    return wm.measure(rgb, np.full(len(rgb), 7.), list(map(len, pieces)))


class TestWidths(unittest.TestCase):
    def test_recover_only_locally_confirmed_widths_across_a_change_in_contrast(self):
        # A dark road between pale verges gives way to pale concrete beside dark verges.
        # The full window sees both colours equally often on and off the road.
        pieces = [contrast(100, 170, 7), contrast(100, 170, 8, 6), contrast(170, 100, 6),
                  contrast(170, 100, 7, 6), contrast(170, 100, 6)]
        found = measure(*pieces)
        for item, width in zip(found, [7, 8, 6, 7, 6], strict=True):
            self.assertIsNotNone(item)
            self.assertEqual(item["width"], width)
            self.assertLess(item["confidence"], .7)

    def test_a_paved_shoulder_counted_only_at_one_scale_stays_unreadable(self):
        first = contrast(100, 170, 7, shoulder=154)
        second = contrast(110, 170, 7)
        self.assertEqual(measure(first)[0]["width"], 7)
        self.assertEqual(measure(first, second)[0]["width"], 11)
        found = measure(first, second, contrast(170, 100, 6), contrast(170, 100, 7, 6))
        self.assertIsNone(found[0])
        self.assertEqual(found[1]["width"], 7)

    def test_a_lone_or_missing_neighbour_cannot_confirm_a_local_result(self):
        dark, light = contrast(100, 170, 7), contrast(170, 100, 6)
        self.assertIsNone(measure(dark, dark, light)[-1])
        self.assertEqual(measure(dark, dark, light, np.zeros_like(light))[-2:], [None, None])

    def test_local_retries_keep_valid_estimates_and_their_confidence(self):
        dark, light = contrast(100, 170, 7), contrast(170, 100, 6)
        found = measure(*([dark]*7 + [light]))
        self.assertEqual(found[:-1], [{"width": 7., "confidence": 1.}]*7)
        self.assertIsNone(found[-1])

    def test_learns_the_colour_of_this_road_and_tracks_a_wider_bend(self):
        for pavement in ((93, 92, 95), (187, 131, 77)):
            rgb = sections([6]*8 + [9]*8 + [6]*8, pavement=pavement)
            found = wm.measure(rgb, np.full(len(rgb), 6.), [8, 8, 8])
            for item, want in zip(found, [6, 9, 6], strict=True):
                self.assertAlmostEqual(item["width"], want, delta=.25)
                self.assertGreaterEqual(item["confidence"], .75)

    def test_mapped_line_well_off_the_middle_or_big_change_needs_review(self):
        for width, shift in [(7, 2.), (13, 0.)]:
            rgb = sections([width]*8, shift)
            item, = wm.measure(rgb, np.full(8, 6.), [8])
            self.assertAlmostEqual(item["width"], width, delta=.25)
            self.assertLess(item["confidence"], .7)

    def test_missing_and_indistinguishable_pixels_teach_nothing(self):
        for colour in (0, 112, 255):
            rgb = np.full((8, len(wm.OFFSETS), 3), colour, np.uint8)
            self.assertEqual(wm.measure(rgb, np.full(8, 7.), [8]), [None])

    def test_no_invented_width_from_trees_a_tile_edge_or_neighbours(self):
        rgb = sections([7]*32)
        rgb[8:16] = [81, 115, 64]
        rgb[16:24, wm.OFFSETS > 2] = 0
        rgb[24:30] = 0
        first, trees, gap, few = wm.measure(rgb, np.full(32, 7.), [8]*4)
        self.assertAlmostEqual(first["width"], 7, delta=.25)
        self.assertIsNone(trees)
        self.assertIsNone(gap)
        self.assertIsNone(few)

    def test_scattered_readings_and_short_stretches_need_review(self):
        rgb = sections([5]*4 + [10]*4 + [7]*3)
        unsure, short = wm.measure(rgb, np.full(11, 7.), [8, 3])
        self.assertLess(unsure["confidence"], .7)
        self.assertLess(short["confidence"], .7)

    def test_paired_edge_paint_keeps_similar_paved_verges_out(self):
        rgb = sections([11]*8)
        # A painted edge on either side of the travelled way. Outside is a grey shoulder.
        rgb[:, abs(wm.OFFSETS) == 3.375] = 224
        item, = wm.measure(rgb, np.full(8, 7.), [8])
        self.assertAlmostEqual(item["width"], 7, delta=.25)

    def test_road_with_a_dashed_lane_line_or_a_lone_shoulder_is_not_narrowed(self):
        rgb = sections([11]*8)
        rgb[:, wm.OFFSETS == 3.375] = 224
        rgb[::3, wm.OFFSETS == -3.375] = 224
        item, = wm.measure(rgb, np.full(8, 10.), [8])
        self.assertAlmostEqual(item["width"], 11, delta=.25)

    def test_paint_still_follows_the_road_past_a_parking_bay_on_one_side(self):
        rgb = sections([13]*7, shift=-3)
        rgb[:, abs(wm.OFFSETS) == 3.375] = 220
        # A few other bright cars beside the road are not a continuous marking.
        for i in range(7):
            rgb[i, wm.OFFSETS == -8.125+i*.5] = 238
        item, = wm.measure(rgb, np.full(7, 7.), [7])
        self.assertAlmostEqual(item["width"], 7, delta=.25)
        self.assertGreaterEqual(item["confidence"], .7)

    def test_patchy_paint_needs_the_support_of_nearby_clear_markings(self):
        rgb = sections([13]*7, shift=3)
        rgb[:, wm.OFFSETS == -3.375] = 220
        # A low-contrast right-hand line, clearly painted in only two rows.
        rgb[:, (wm.OFFSETS > 2) & (wm.OFFSETS < 5)] = 110
        rgb[:, wm.OFFSETS == 3.375] = np.array([146, 117, 118, 112, 121, 142, 120])[:, None, None]
        rgb[6, wm.OFFSETS == 7.875] = 240
        item, = wm.measure(rgb, np.full(7, 7.), [7])
        self.assertAlmostEqual(item["width"], 7, delta=.25)
