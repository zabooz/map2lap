"""Layercake readers publish complete version pins without sharing temporary files."""
from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import sys
import tempfile
import threading
import time
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import netfetch  # noqa: E402
import osmtags  # noqa: E402

URL = osmtags.URL


class VersionTest(unittest.TestCase):
    def test_offline_editor_can_open_an_older_settlement_pin_without_marking_it_unreachable(self):
        with tempfile.TemporaryDirectory() as folder:
            pin = Path(folder, "settlements", "pinned")
            pin.parent.mkdir()
            pin.write_text('"yesterday"\n12345\n0\n')
            reader = osmtags.OsmTags(folder, netfetch.Fetcher(offline=True), sub="settlements")
            self.assertEqual(reader.version()[0], '"yesterday"')
            self.assertFalse((pin.parent / "unreachable").exists())

    def test_independent_readers_can_publish_the_same_version_together(self):
        for sub in ('pois', 'osmtags', 'settlements'):
            with self.subTest(layer=sub), tempfile.TemporaryDirectory() as folder:
                fetched, written = threading.Barrier(2), threading.Barrier(2)
                replace, attempted = os.replace, set()

                def get(*args, **kwargs):
                    # Both readers missed the pin before either download finishes.
                    fetched.wait(timeout=5)
                    return SimpleNamespace(headers={'etag': '"v1"', 'content-range': 'bytes 0-15/1234'})

                def publish(source, target):
                    # Reproduce the logged race: both files closed, neither renamed yet.
                    if source not in attempted:
                        attempted.add(source)
                        written.wait(timeout=5)
                    replace(source, target)

                readers = [osmtags.OsmTags(folder, SimpleNamespace(get=get), sub=sub) for _ in range(2)]
                with patch.object(osmtags.os, 'replace', side_effect=publish), ThreadPoolExecutor(2) as pool:
                    futures = [pool.submit(reader.version) for reader in readers]
                    versions = [future.result(timeout=10)[0] for future in futures]
                self.assertEqual(versions, ['"v1"', '"v1"'])
                pin = Path(folder, sub, 'pinned')
                self.assertEqual(pin.read_text().splitlines()[:2], ['"v1"', '1234'])
                fetcher = Mock()
                self.assertEqual(osmtags.OsmTags(folder, fetcher, sub=sub).version()[0], '"v1"')
                fetcher.get.assert_not_called()
                self.assertEqual(list(pin.parent.glob('*.tmp')), [])

    def test_publication_retries_a_temporary_windows_rename_collision(self):
        with tempfile.TemporaryDirectory() as folder:
            fetcher = Mock()
            fetcher.get.return_value = SimpleNamespace(headers={'etag': '"v1"', 'content-range': 'bytes 0-15/1234'})
            reader = osmtags.OsmTags(folder, fetcher, sub='pois')
            replace = os.replace
            attempts = []

            def publish(source, target):
                attempts.append(source)
                if len(attempts) == 1:
                    raise PermissionError('another publisher is replacing the pin')
                replace(source, target)

            with patch.object(osmtags.os, 'replace', side_effect=publish):
                self.assertEqual(reader.version()[0], '"v1"')
            self.assertEqual(len(attempts), 2)
            self.assertEqual(list(Path(folder, 'pois').glob('*.tmp')), [])

    def test_failed_publication_keeps_the_old_pin_and_removes_its_temporary_file(self):
        with tempfile.TemporaryDirectory() as folder:
            pin = Path(folder, 'pois', 'pinned')
            pin.parent.mkdir()
            old = '"old"\n100\n0\n'
            pin.write_text(old)
            fetcher = Mock()
            fetcher.get.return_value = SimpleNamespace(headers={'etag': '"new"', 'content-range': 'bytes 0-15/1234'})
            reader = osmtags.OsmTags(folder, fetcher, sub='pois')
            with patch.object(osmtags.os, 'replace', side_effect=OSError('cannot publish')):
                with self.assertRaisesRegex(OSError, 'cannot publish'):
                    reader.version()
            self.assertEqual(pin.read_text(), old)
            self.assertEqual(list(pin.parent.glob('*.tmp')), [])



class MarkerTest(unittest.TestCase):
    """The unreachable marker (osmtags.RETRY_S, shared by every process and later build) only when the host failed:
    not for this process's own short states (an open breaker, a dropped prefetch, its request budget)."""

    def version_raising(self, error):
        with tempfile.TemporaryDirectory() as folder:
            fetcher = Mock()
            fetcher.get.side_effect = error
            with self.assertRaises(type(error)):
                osmtags.OsmTags(folder, fetcher).version()
            return Path(folder, 'osmtags', 'unreachable').exists()

    def test_an_open_breaker_leaves_no_marker(self):
        self.assertFalse(self.version_raising(
            netfetch.HostUnavailable('data.openstreetmap.us unavailable for 30 s (circuit open)', URL, 'data.openstreetmap.us')))

    def test_a_dropped_prefetch_leaves_no_marker(self):
        self.assertFalse(self.version_raising(netfetch.Deferred('prefetch dropped', URL, 'data.openstreetmap.us')))

    def test_a_full_request_slot_leaves_no_marker(self):
        self.assertFalse(self.version_raising(
            netfetch.RateLimited('no free request slot within 3 s', URL, 'data.openstreetmap.us')))

    def test_a_failed_request_still_marks_unreachable(self):
        self.assertTrue(self.version_raising(netfetch.FetchFailed(f'{URL}: HTTP 500', URL, 'data.openstreetmap.us', status=500)))

    def test_offline_still_marks_unreachable(self):
        self.assertTrue(self.version_raising(netfetch.Offline(f'offline: {URL}', URL, 'data.openstreetmap.us')))

    def test_the_block_lasts_a_quarter_of_an_hour(self):
        self.assertEqual(osmtags.RETRY_S, 900)

    def test_a_weekly_rewrite_moves_to_the_new_version_without_a_marker(self):
        class Server:
            """The old version's range reads (If-Match) answer 412, the version request the new ETag."""
            def request(self, url, headers, timeout):
                if 'If-Match' in headers:
                    return 412, {}, b''
                return 206, {'etag': '"new"', 'content-range': 'bytes 0-15/100000000'}, b'PAR1' + bytes(12)
        with tempfile.TemporaryDirectory() as folder:
            pin = Path(folder, 'osmtags', 'pinned')
            pin.parent.mkdir()
            pin.write_text(f'"old"\n100000000\n{time.time() - 3 * 86400}\n')
            reader = osmtags.OsmTags(folder, netfetch.Fetcher(transport=Server(), sleep=lambda s: None))
            _, remote = reader.version()
            for k in range(6):                      # (overture.Reader: a cell's range reads all run to their end)
                with self.assertRaises(osmtags.rangeread.Changed):
                    remote.blocks(2 * k, 2 * k + 1)
            reader._forget()                        # (OsmTags.cell on Changed)
            self.assertEqual(reader.version()[0], '"new"')
            self.assertFalse(Path(folder, 'osmtags', 'unreachable').exists())



class BlockedTest(unittest.TestCase):
    """A fresh marker: the source is skipped without a request, as osmtags.Unreachable, until RETRY_S after it."""

    def marked(self, folder, sub, age_s):
        down = Path(folder, sub, 'unreachable')
        down.parent.mkdir(parents=True, exist_ok=True)
        down.touch()
        when = time.time() - age_s
        os.utime(down, (when, when))
        return when

    def test_a_fresh_marker_raises_unreachable_without_a_request(self):
        with tempfile.TemporaryDirectory() as folder:
            self.marked(folder, 'osmtags', 60)
            fetcher = Mock()
            with self.assertRaises(osmtags.Unreachable):
                osmtags.OsmTags(folder, fetcher).version()
            fetcher.get.assert_not_called()

    def test_blocked_names_each_marked_source_and_until_when(self):
        with tempfile.TemporaryDirectory() as folder:
            when = self.marked(folder, 'pois', 60)
            self.marked(folder, 'osmtags', osmtags.RETRY_S + 60)        # (expired)
            got = osmtags.blocked(folder)
            self.assertEqual([sub for sub, _ in got], ['pois'])
            self.assertAlmostEqual(got[0][1], when + osmtags.RETRY_S, delta=1)

    def test_nothing_blocked_without_markers(self):
        with tempfile.TemporaryDirectory() as folder:
            self.assertEqual(osmtags.blocked(folder), [])


if __name__ == '__main__':
    unittest.main()
