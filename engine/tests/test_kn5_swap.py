"""kn5._swap_in: the new track file goes in although another program still holds the old one for a moment."""
import sys
import tempfile
import threading
import unittest
from unittest import mock
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from track import kn5  # noqa: E402


class Swap(unittest.TestCase):
    def test_a_persistently_locked_file_is_left_alone_after_retrying(self):
        with tempfile.TemporaryDirectory() as d:
            old, new = Path(d, "a.kn5"), Path(d, "a.kn5.tmp")
            old.write_bytes(b"old")
            new.write_bytes(b"new")
            with mock.patch.object(kn5.os, "replace", side_effect=PermissionError) as replace:
                with self.assertRaises(PermissionError):
                    kn5._swap_in(new, old, waits=(0, 0))
            self.assertEqual(replace.call_count, 3)
            self.assertEqual(old.read_bytes(), b"old")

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
