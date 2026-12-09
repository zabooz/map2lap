"""Several processes for the tile work: how many depends on the machine's cores and free RAM.

BeamNG.Earth's state (blockworker._s) is global, hence processes rather than threads; each builds it once in its
initializer. The cache copes with that (writes go through a temporary file + os.replace, pid in the name).
"""
import multiprocessing
import multiprocessing.connection
import os
import random
import threading
import time
from concurrent.futures import ProcessPoolExecutor

from app import named, system

GB_PER_WORKER = 2.0        # (measured on a 307 km track of 2433 tiles, 31 workers: at most 55 GB together, 1.78 GB each; ~0.9 GB on a short one)
SHARE = 1.0                # share of the logical cores (generator page: Settings, generator.py --cores)
ORDER_ENV = "BNGE_TILE_ORDER"       # the order a build hands out its tiles, to test that it doesn't matter (tile_order)


HEADROOM = 1.1             # a measured peak times this is the need of each further job (the next tile may be bigger)


def workers(jobs=None, gb_per_worker=GB_PER_WORKER):
    """Processes: all logical cores but one (the machine stays usable) or the share SHARE of them, at most as many as
    free RAM allows at gb_per_worker each, and no more than there are jobs."""
    cpu = os.cpu_count() or 2
    n = min(61 if system.WIN else cpu, max(1, cpu - 1), max(1, round(cpu * SHARE)))   # (61: the pool's Windows limit)
    ram = system.free_ram_gb()
    if ram is not None:
        n = min(n, max(1, int(ram / gb_per_worker)))
    if jobs is not None:
        n = min(n, max(1, jobs))
    return n


def concurrency(budget_gb, need_gb, n):
    """Jobs at once: as many as budget_gb (the free RAM; None: unknown) holds at need_gb each, at least 1, at most
    n (the pool's processes). Pure."""
    if budget_gb is None:
        return n
    return max(1, min(n, int(budget_gb / need_gb)))


def peak_gb():
    """This process's peak memory so far in GB (system.peak_ram_gb), else None."""
    return system.peak_ram_gb()


def budgeted(jobs, n, budget_gb, need_gb, start, submit, peak_of, log=print):
    """Run jobs on a pool, yielding (job, result) as each ends, with no more at once than budget_gb holds.

    n: the pool's processes; budget_gb: free RAM when it started (None: unknown); need_gb: the memory one job's process
    is thought to need until one reports more; start(n): a new pool (ProcessPoolExecutor) of n; submit(pool, job): its
    future; peak_of(result): the peak GB its process reported, or None. Each reported peak times HEADROOM raises the
    need, so fewer run at once (a short HD track's scenery workers reach 3.5 GB, a long one's more).
    Memory short anyway (other programs took it, a bigger tile): a job raising MemoryError runs again with half as
    many at once; a pool broken by a killed worker (BrokenProcessPool: Linux' OOM killer) is replaced by one of half
    the size, its unfinished jobs run again. A job whose result came is never run again. Either fault with one at
    once, and any other exception, ends the run once the jobs already running have ended (the pool's shutdown)."""
    from collections import deque
    from concurrent.futures import FIRST_COMPLETED, wait
    from concurrent.futures.process import BrokenProcessPool
    todo, limit = deque(jobs), n
    while todo:
        broken = False
        with start(limit) as pool:
            running = {}
            while todo or running:
                k = min(limit, concurrency(budget_gb, need_gb, limit))
                while todo and len(running) < k:
                    job = todo.popleft()
                    running[submit(pool, job)] = job
                done, _ = wait(running, return_when=FIRST_COMPLETED)
                for fut in done:
                    job = running.pop(fut)
                    try:
                        res = fut.result()
                    except MemoryError:
                        if k <= 1:
                            raise
                        limit = max(1, k // 2)
                        todo.appendleft(job)
                        log(f"Low memory: {job} again, {limit} at once")
                        continue
                    except BrokenProcessPool:
                        if k <= 1:
                            raise
                        limit = max(1, k // 2)
                        todo.extendleft([job, *running.values()])
                        running.clear()
                        log(f"Low memory: a process ended, the unfinished jobs again on {limit} processes")
                        broken = True
                        break
                    peak = peak_of(res)
                    if peak is not None:
                        need_gb = max(need_gb, peak * HEADROOM)
                    yield job, res
                if broken:
                    break
        if not broken:
            return


def tile_order(tiles, how):
    """tiles [(tx, ty)] in the order how: None or forward as they are, reverse, shuffle:<seed>, first:<tx>,<ty>, last:<tx>,<ty>.
    A track must come out the same in any of them (tools/stability.py). Pure."""
    tiles = list(tiles)
    kind, _, arg = (how or "forward").partition(":")
    if kind == "forward":
        return tiles
    if kind == "reverse":
        return tiles[::-1]
    if kind == "shuffle":
        random.Random(int(arg)).shuffle(tiles)
        return tiles
    if kind in ("first", "last"):
        one = tuple(int(v) for v in arg.split(","))
        if one not in tiles:
            raise ValueError(f"tile {arg} is not in this track")
        rest = [t for t in tiles if t != one]
        return [one] + rest if kind == "first" else rest + [one]
    raise ValueError(f"no such tile order: {how}")


LOCK_WAITS = (0.05, 0.2, 0.5, 1.0, 2.0)      # s between the attempts of retry_locked (~3.8 s in all)


def retry_locked(fn):
    """fn(), and again on PermissionError: on Windows a cache file is locked for a moment while another process
    replaces it (os.replace) or the virus scanner checks it. BeamNG.Earth only retries writing
    (staging.replace_cached), not reading; with 31 processes it hit a tree cell (cache/vegetation/*.npz)."""
    for wait in LOCK_WAITS + (None,):
        try:
            return fn()
        except PermissionError:
            if wait is None:
                raise
            time.sleep(wait)


def _end_with_parent():
    """In a pool worker: exit as soon as the process that started it is gone. The pool doesn't notice by itself:
    its workers wait on a task queue whose pipe they hold open themselves, so after a server killed without
    shutdown they slept on for days, holding about 70 MB each. The spawn sentinel is the parent's pipe (POSIX)
    or process handle (Windows); it becomes ready when the parent ends."""
    parent = multiprocessing.parent_process()
    if parent is None:
        return

    def watch():
        multiprocessing.connection.wait([parent.sentinel])
        os._exit(1)   # (not sys.exit: the main thread may sit in a task or a blocking read)

    threading.Thread(target=watch, name="end-with-parent", daemon=True).start()


def _start_worker(initializer, initargs):
    """A worker's first step: watch the parent, then the caller's own initializer."""
    _end_with_parent()
    if initializer is not None:
        initializer(*initargs)


def pool(n, initializer=None, initargs=()):
    # (Not max_tasks_per_child: with it the pool hung under Python 3.12/Windows, tested; 3.14 untried. BeamNG.Earth
    # keeps map and elevation data in memory per process: on 300 km each process grows from 0.9 to about 1.8 GB (GB_PER_WORKER), which is
    # fine.)
    # (spawn on Linux too, as on Windows: each worker starts clean and builds BeamNG.Earth's state in its initializer;
    # Linux' default fork would copy the parent's state and threads into it, and builds could differ between systems)
    ctx = multiprocessing.get_context("spawn")
    named.use_for_workers(ctx)
    return ProcessPoolExecutor(max_workers=n, initializer=_start_worker, initargs=(initializer, initargs), mp_context=ctx)
