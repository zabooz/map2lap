"""The tile pool's workers end with the process that started them, also after a hard end without cleanup."""
import os
import subprocess
import sys
import tempfile
import textwrap
import time
import unittest
from pathlib import Path

SRC = Path(__file__).resolve().parents[2] / "src"

PARENT = textwrap.dedent(f"""
    import os, sys, time
    sys.path.insert(0, {str(SRC)!r})
    from track import parallel

    def pid():
        time.sleep(.5)
        return os.getpid()

    if __name__ == "__main__":
        ex = parallel.pool(2)
        pids = sorted({{f.result() for f in [ex.submit(pid) for _ in range(2)]}})
        with open(sys.argv[1], "w") as out:
            out.write(" ".join(map(str, pids)))
        os._exit(0)   # like a killed server: no executor shutdown, no atexit
""")


def alive(pid):
    """Whether process pid still runs."""
    if sys.platform == "win32":
        import ctypes
        handle = ctypes.windll.kernel32.OpenProcess(0x1000, False, pid)   # PROCESS_QUERY_LIMITED_INFORMATION
        if not handle:
            return False
        code = ctypes.c_ulong()
        ctypes.windll.kernel32.GetExitCodeProcess(handle, ctypes.byref(code))
        ctypes.windll.kernel32.CloseHandle(handle)
        return code.value == 259   # STILL_ACTIVE
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    return True


_given = None


def _remember(value):
    global _given
    _given = value


def _read():
    return _given


class OrphanedWorkersTest(unittest.TestCase):
    def test_the_callers_initializer_still_runs_in_each_worker(self):
        sys.path.insert(0, str(SRC))
        from track import parallel
        with parallel.pool(1, _remember, ("tiles",)) as ex:
            self.assertEqual(ex.submit(_read).result(timeout=60), "tiles")

    def test_workers_end_after_their_parent_dies_without_shutdown(self):
        with tempfile.TemporaryDirectory() as tmp:
            script = Path(tmp) / "parent.py"
            script.write_text(PARENT)
            found = Path(tmp) / "pids"
            # (No captured output: surviving workers would keep its pipe open and the run would never end.)
            subprocess.run([sys.executable, str(script), str(found)], stdout=subprocess.DEVNULL, timeout=60, check=True)
            pids = [int(p) for p in found.read_text().split()]
        self.assertTrue(pids)
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline and any(map(alive, pids)):
            time.sleep(.1)
        left = [p for p in pids if alive(p)]
        for p in left:   # don't leave this test's own orphans behind
            os.kill(p, 9)
        self.assertEqual(left, [], "pool workers outlived their parent")


class ConcurrencyTest(unittest.TestCase):
    """How many jobs run at once: as many as the free RAM holds at the learned need each, at least 1, at most the pool."""

    def setUp(self):
        sys.path.insert(0, str(SRC))
        from track import parallel
        self.parallel = parallel

    def test_hd_scenery_on_issue_4s_machine(self):
        # (GitHub #4: ~21 GB free, 11 cores usable, HD scenery workers measured at up to 3.55 GB)
        self.assertEqual(self.parallel.concurrency(21.0, 3.6, 11), 5)

    def test_at_least_one(self):
        self.assertEqual(self.parallel.concurrency(1.0, 3.6, 11), 1)

    def test_at_most_the_pool(self):
        self.assertEqual(self.parallel.concurrency(100.0, 2.0, 11), 11)

    def test_unknown_free_ram_keeps_the_pool(self):
        self.assertEqual(self.parallel.concurrency(None, 3.6, 11), 11)

    def test_this_process_peak_is_known_on_linux_and_windows(self):
        if sys.platform not in ("linux", "win32"):
            self.skipTest("peak memory is read on Linux and Windows only")
        peak = self.parallel.peak_gb()
        self.assertIsNotNone(peak)
        self.assertGreater(peak, 0.0)


class BudgetedTest(unittest.TestCase):
    """parallel.budgeted on thread pools: the same scheduling as on processes, without their start-up."""

    def setUp(self):
        sys.path.insert(0, str(SRC))
        from concurrent.futures import ThreadPoolExecutor
        from track import parallel
        self.parallel = parallel
        self.pools = []
        self.lines = []

        def start(n):
            self.pools.append(n)
            return ThreadPoolExecutor(n)
        self.start = start

    def run_jobs(self, fn, jobs, n, budget, need):
        done = list(self.parallel.budgeted(jobs, n, budget, need, self.start, lambda ex, job: ex.submit(fn, job),
                                           lambda res: res[1], self.lines.append))
        return done

    def test_every_job_once(self):
        done = self.run_jobs(lambda job: (job * 10, None), range(8), 4, 100.0, 2.0)
        self.assertEqual(sorted(job for job, _ in done), list(range(8)))
        self.assertEqual(sorted(res[0] for _, res in done), [j * 10 for j in range(8)])

    def test_a_reported_peak_lowers_the_jobs_at_once(self):
        import threading
        lock, running, seen, first = threading.Lock(), [0], {}, threading.Barrier(4)

        def job_fn(job):
            with lock:
                running[0] += 1
                seen[job] = running[0]
            if job < 4:
                first.wait(timeout=10)      # (the first wave of 4 all started before any ends)
            with lock:
                running[0] -= 1
            return job, 10.0                # 10 GB each: 20 GB free hold one at a time with headroom
        done = self.run_jobs(job_fn, range(8), 4, 20.0, 2.0)
        self.assertEqual(len(done), 8)
        self.assertEqual([seen[j] for j in range(4, 8)], [1, 1, 1, 1])

    def test_a_memory_error_runs_the_job_again_with_half_at_once(self):
        failed = set()

        def job_fn(job):
            if job == 3 and job not in failed:
                failed.add(job)
                raise MemoryError("Unable to allocate 122. MiB")
            return job, None
        done = self.run_jobs(job_fn, range(8), 4, 100.0, 2.0)
        self.assertEqual(sorted(job for job, _ in done), list(range(8)))
        self.assertTrue(any("memory" in line.lower() and "2 at once" in line for line in self.lines), self.lines)

    def test_a_broken_pool_runs_the_unfinished_jobs_on_a_new_smaller_one(self):
        from concurrent.futures.process import BrokenProcessPool
        failed = set()

        def job_fn(job):
            if job == 2 and job not in failed:
                failed.add(job)
                raise BrokenProcessPool("a worker was killed")
            return job, None
        done = self.run_jobs(job_fn, range(8), 4, 100.0, 2.0)
        self.assertEqual(sorted(job for job, _ in done), list(range(8)))
        self.assertEqual(self.pools, [4, 2])

    def test_a_memory_error_with_one_at_once_ends_the_run(self):
        def job_fn(job):
            raise MemoryError("Unable to allocate 122. MiB")
        with self.assertRaises(MemoryError):
            self.run_jobs(job_fn, range(3), 1, 100.0, 2.0)

    def test_another_error_ends_the_run_at_once(self):
        calls = []

        def job_fn(job):
            calls.append(job)
            raise ValueError("a real fault")
        with self.assertRaises(ValueError):
            self.run_jobs(job_fn, range(3), 1, 100.0, 2.0)
        self.assertEqual(calls, [0])


if __name__ == "__main__":
    unittest.main()
