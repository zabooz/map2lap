"""kn5._swap_in: the new track file goes in although another program still holds the old one for a moment."""
import os
import sys
import tempfile
import threading
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from track import kn5  # noqa: E402


class Swap(unittest.TestCase):
    def test_waits_for_a_reader_to_let_go(self):
        with tempfile.TemporaryDirectory() as d:
            old, new = Path(d, "a.kn5"), Path(d, "a.kn5.tmp")
            old.write_bytes(b"old"), new.write_bytes(b"new")
            held = open(old, "rb")
            threading.Timer(0.3, held.close).start()
            kn5._swap_in(str(new), str(old))
            self.assertEqual(old.read_bytes(), b"new")


if __name__ == "__main__":
    unittest.main()
