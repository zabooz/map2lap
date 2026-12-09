"""A lobby's driving checksum: equal for the same driving geometry, blind to textures, line endings and build times."""
import json
from pathlib import Path
import sys
import tempfile
import unittest

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app.lobbydigest import driving_checksum  # noqa: E402
from track import kn5  # noqa: E402

IDENTITY = (1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)
SURFACES = "[SURFACE_0]\nKEY=ROAD\nFRICTION=0.99\n"


def mesh(name, shift=0.0):
    """A one-triangle road mesh; shift moves its first vertex along x."""
    v = np.zeros(3, kn5.VERTEX)
    v["pos"] = [(shift, 0, 0), (1, 0, 0), (0, 0, 1)]
    v["normal"] = (0, 1, 0)
    v["uv"] = [(0, 0), (1, 0), (0, 1)]
    return kn5.Node(2, name, 1, vertices=v, indices=np.array([0, 1, 2], "<u2"), bs_center=(0, 0, 0), bs_radius=1)


def track(folder, *, texture=b"\x00" * 16, shift=0.0, pit=(0, 0, 0), surfaces=SURFACES, built=1.0):
    """A minimal track folder: one kn5 with a road and an AC_PIT_1 point, surfaces.ini and map2lap.json."""
    folder.mkdir(parents=True, exist_ok=True)
    m = list(IDENTITY)
    m[12:15] = pit
    root = kn5.Node(1, "root", 1, matrix=IDENTITY, children=[
        mesh("1ROAD_0", shift), kn5.Node(1, "AC_PIT_1", 1, matrix=tuple(m))])
    material = kn5.Material("road", "ksPerPixel", 0, 0, 0, [], [("txDiffuse", 0, "road.dds")])
    kn5.write(folder / "track.kn5", [("road.dds", texture)], [material], root)
    (folder / "data").mkdir(exist_ok=True)
    (folder / "data" / "surfaces.ini").write_bytes(surfaces.encode())
    (folder / "data" / "map2lap.json").write_text(json.dumps({"built": built}))
    return folder


class DrivingChecksum(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def checksum(self, name, **kw):
        return driving_checksum(track(self.root / name, **kw))

    def test_same_tracks_give_the_same_checksum(self):
        a = self.checksum("a")
        self.assertRegex(a, r"^[0-9a-f]{64}$")
        self.assertEqual(a, self.checksum("b"))

    def test_a_texture_byte_does_not_change_it(self):
        self.assertEqual(self.checksum("a"), self.checksum("b", texture=b"\x01" + b"\x00" * 15))

    def test_crlf_in_surfaces_ini_does_not_change_it(self):
        self.assertEqual(self.checksum("a"), self.checksum("b", surfaces=SURFACES.replace("\n", "\r\n")))

    def test_a_vertex_moved_1_mm_changes_it(self):
        self.assertNotEqual(self.checksum("a"), self.checksum("b", shift=0.001))

    def test_an_ac_pit_1_empty_moved_changes_it(self):
        self.assertNotEqual(self.checksum("a"), self.checksum("b", pit=(0, 0, 0.5)))

    def test_map2lap_json_does_not_change_it(self):
        self.assertEqual(self.checksum("a"), self.checksum("b", built=2.0))

    def test_surfaces_ini_counts(self):
        self.assertNotEqual(self.checksum("a"), self.checksum("b", surfaces=SURFACES.replace("0.99", "0.98")))


if __name__ == "__main__":
    unittest.main()
