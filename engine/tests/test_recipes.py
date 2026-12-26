"""A track's recipe (data/map2lap.json) that cannot be read is never overwritten, and costs no retained source."""

import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from app import mytracks, tracksource


class RecipeTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.enterContext(mock.patch.object(mytracks, "ROOT", str(self.root)))
        self.ac = self.root / "ac"
        self.track = self.ac / "content" / "tracks" / "t"
        (self.track / "data").mkdir(parents=True)
        self.file = self.track / mytracks.FILE

    def test_a_damaged_recipe_is_not_replaced_from_the_work_folder(self):
        self.file.write_text("{damaged", encoding="utf-8")
        with mock.patch.object(mytracks, "_from_work", return_value={"title": "rebuilt"}):
            self.assertIsNone(mytracks.load(str(self.track)))
        self.assertEqual(self.file.read_text(encoding="utf-8"), "{damaged")

    def test_a_missing_recipe_is_filled_in(self):
        with mock.patch.object(mytracks, "_from_work", return_value={"title": "rebuilt"}):
            self.assertEqual(mytracks.load(str(self.track)), {"title": "rebuilt"})
        self.assertEqual(json.loads(self.file.read_text(encoding="utf-8")), {"title": "rebuilt"})

    def test_a_save_that_fails_keeps_the_old_recipe(self):
        mytracks.save(str(self.track), {"title": "old"})
        with self.assertRaises(TypeError):
            mytracks.save(str(self.track), {"title": "new", "bad": object()})
        self.assertEqual(mytracks.load(str(self.track)), {"title": "old"})
        self.assertEqual(os.listdir(self.track / "data"), ["map2lap.json"])

    def test_a_save_waits_out_a_reader_of_the_file(self):
        replace, calls = os.replace, []

        def busy_once(source, target):      # (Windows refuses to replace a file another process has open)
            calls.append(target)
            if len(calls) == 1:
                raise PermissionError("in use")
            replace(source, target)
        with mock.patch.object(mytracks.os, "replace", busy_once):
            mytracks.save(str(self.track), {"title": "new"})
        self.assertEqual(mytracks.load(str(self.track)), {"title": "new"})

    def test_overlapping_saves_each_write_their_own_file(self):
        replace, pending = os.replace, [{"title": "other"}]

        def save_meanwhile(source, target):
            if pending:
                other = threading.Thread(target=mytracks.save, args=(str(self.track), pending.pop()))
                other.start()
                other.join()
            replace(source, target)
        with mock.patch.object(mytracks.os, "replace", save_meanwhile):
            mytracks.save(str(self.track), {"title": "new"})
        self.assertEqual(mytracks.load(str(self.track)), {"title": "new"})

    def test_tidy_removes_what_a_killed_stage_left(self):
        import server
        with tempfile.TemporaryDirectory() as temp:
            left = [Path(temp, "ac/content/tracks/road__stage1_tmp"), Path(temp, "out/tracks/road__stage2_tmp")]
            kept = [Path(temp, "ac/content/tracks/road__stage1_tmpx"), Path(temp, "out/tracks/road2__stage1_tmp")]
            for folder in left + kept:
                folder.mkdir(parents=True)
            with mock.patch.object(server, "ROOT", temp), mock.patch.object(server.settings, "ac_path", return_value=str(Path(temp, "ac"))):
                server._tidy_stages("road")
            self.assertEqual([f.exists() for f in left + kept], [False, False, True, True])

    def test_tidy_deletes_nothing_while_a_recipe_cannot_be_read(self):
        source = Path(tracksource.root()) / "t_1"
        source.mkdir(parents=True)
        (source / tracksource.AC_FOLDER).write_text(tracksource._same_folder(str(self.ac)), encoding="utf-8")
        self.file.write_text("{damaged", encoding="utf-8")
        tracksource.tidy(str(self.ac))
        self.assertTrue(source.is_dir())
        mytracks.save(str(self.track), {"title": "readable, names no source"})
        tracksource.tidy(str(self.ac))
        self.assertFalse(source.exists())


if __name__ == "__main__":
    unittest.main()
