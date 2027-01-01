"""Track Studio's pictures for AC: compressed on the server, remembered, and close to what was drawn."""
import io
import os
from pathlib import Path
import struct
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "src"))
import numpy as np
from PIL import Image

from app import studiotextures


def png(pixels):
    buffer = io.BytesIO()
    Image.fromarray(pixels).save(buffer, "PNG")
    return buffer.getvalue()


def request(*pictures):
    return struct.pack(f"<{len(pictures) + 1}I", len(pictures), *map(len, pictures)) + b"".join(pictures)


def answers(raw):
    count, = struct.unpack_from("<I", raw)
    sizes, at, out = struct.unpack_from(f"<{count}I", raw, 4), 4 * (count + 1), []
    for size in sizes:
        out.append(raw[at:at + size])
        at += size
    assert at == len(raw)
    return out


class StudioTextures(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        patch = mock.patch.object(studiotextures, "CACHE", self.folder)
        patch.start()
        self.addCleanup(patch.stop)

    def test_verge_keeps_the_footway_across_each_block_in_its_own_format(self):
        for code in (1, 3, 7):
            with self.subTest(format=code):
                def colour(rgb):
                    image = Image.new("RGB", (4, 4), rgb)
                    return studiotextures.dds_mipmaps(image, alpha=code == 3, bc7=code == 7)[148 if code == 7 else 128:]

                path, grass = colour((128, 128, 128)), colour((0, 192, 0))
                left = bytes([255, 255, 0, 0] * 4)
                right = left[::-1]
                result = studiotextures.verge(bytes([code]) + path + grass + left + path + grass + right)
                self.assertEqual(len(result), 2 * len(path))
                image = Image.frombytes("RGBA", (4, 8), result, "bcn", (code, "BC" + str(code)))
                red = np.asarray(image)[:, :, 0]
                np.testing.assert_array_equal(red > 64, np.frombuffer(left + right, np.uint8).reshape(8, 4) > 0)

    def test_bad_verge_block_counts_and_formats_fail_closed(self):
        for raw in (b"", b"\x07", bytes(49), b"\x03" + bytes(47), b"\x07" + bytes(49)):
            with self.assertRaises(ValueError):
                studiotextures.verge(raw)

    def test_partial_verge_coverage_blends_the_fourth_channel_too(self):
        for code in (3, 7):
            with self.subTest(format=code):
                def colour(value):
                    image = Image.new("RGBA", (4, 4), (90, 90, 90, value))
                    return studiotextures.dds_mipmaps(image, alpha=True, bc7=code == 7)[148 if code == 7 else 128:]

                raw = bytes([code]) + colour(40) + colour(200) + bytes([128] * 16)
                mixed = Image.frombytes("RGBA", (4, 4), studiotextures.verge(raw), "bcn", (code, "BC" + str(code)))
                self.assertAlmostEqual(mixed.getpixel((0, 0))[3], 120, delta=3)

    def test_pictures_come_back_in_order_with_all_mips_and_their_four_channels(self):
        x = np.linspace(0, 255, 64).astype(np.uint8)
        # Weights: a share of zero in the fourth channel must not erase the others.
        mask = np.zeros((32, 64, 4), np.uint8)
        mask[..., 0], mask[..., 1] = x, 255 - x
        plain = np.full((4, 4, 3), (200, 40, 90), np.uint8)
        first, second = answers(studiotextures.compress(request(png(mask), png(plain))))
        self.assertEqual((b"DDS ", b"DX10", 32, 64, 7), (first[:4], first[84:88], *struct.unpack_from("<2I", first, 12), struct.unpack_from("<I", first, 28)[0]))
        for dds, pixels in ((first, mask), (second, np.dstack([plain, np.full((4, 4), 255, np.uint8)]))):
            with Image.open(io.BytesIO(dds)) as image:
                self.assertLess(np.abs(np.asarray(image.convert("RGBA")).astype(int) - pixels).max(), 12)

    def test_leaves_stay_as_dense_far_away_and_never_become_half_transparent(self):
        """AC draws 40 % alpha as 40 % of the pixels, so far crowns looked like a fly screen (seen on Ha Long, 2026-12-25)."""
        leaves = np.zeros((64, 64, 4), np.uint8)
        leaves[..., 1] = 120
        # Round leaves of several pixels, as in an atlas. Noise of single pixels has too few steps of alpha in its next mip level.
        y, x = np.mgrid[:64, :64]
        for cx, cy, r in np.random.default_rng(1).uniform((0, 0, 3), (64, 64, 7), (18, 3)):
            leaves[..., 3][(x - cx)**2 + (y - cy)**2 < r * r] = 255
        raw = png(leaves)
        plain, = answers(studiotextures.compress(request(raw)))
        dds, = answers(studiotextures.compress(struct.pack("<2I", 1, len(raw) | studiotextures.LEAVES) + raw))
        self.assertNotEqual(plain, dds, "the same picture as a mask is another file")
        at, shares = 128, []
        for side in (64, 32, 16, 8):
            size = side * side
            one = struct.pack("<4s7I", b"DDS ", 124, 0x81007, side, side, size, 0, 0) + dds[32:128] + dds[at:at + size]
            with Image.open(io.BytesIO(one)) as image:
                alpha = np.asarray(image.convert("RGBA"))[..., 3]
            self.assertTrue(np.isin(alpha, (0, 255)).all(), side)
            shares.append(float((alpha == 255).mean()))
            at += size
        self.assertLess(max(shares) - min(shares), .08, shares)

    def test_a_picture_is_compressed_once(self):
        body = request(png(np.full((8, 8, 3), 77, np.uint8)))
        with mock.patch.object(studiotextures, "encode", wraps=studiotextures.encode) as encode:
            self.assertEqual(studiotextures.compress(body), studiotextures.compress(body))
            self.assertEqual(1, encode.call_count)
        self.assertEqual(1, len(list(self.folder.rglob("*.dds"))))

    def test_broken_requests_are_refused(self):
        good = request(png(np.zeros((8, 8, 3), np.uint8)))
        for body in (b"", b"\1\0", good[:-1], good + b"x", request(b"no picture"), request(png(np.zeros((6, 8, 3), np.uint8))), struct.pack("<I", 2**31)):
            with self.subTest(body=body[:20]), self.assertRaises(ValueError):
                studiotextures.compress(body)
        self.assertEqual([], list(self.folder.rglob("*.dds")))


if __name__ == "__main__":
    unittest.main()
