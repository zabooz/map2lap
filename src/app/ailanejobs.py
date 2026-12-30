"""One calculation per installed track. Only the server publishes worker output."""
from concurrent.futures import Future
from contextlib import contextmanager
from weakref import WeakValueDictionary
import json
import shutil
from pathlib import Path
import subprocess
import sys
import tempfile
import threading

import numpy as np

from app import mytracks, named
from app.paths import SRC
from track import aihints, ailinestate, fastlane, objectlist, route_race


class Track:
    def __init__(self):
        self.condition = threading.Condition()
        self.revision = 0
        self.writing = False
        self.work = None
        self.phase = None


_tracks = WeakValueDictionary()
_registry_lock = threading.Lock()


def track(model):
    """Share a coordinator while any reader, writer or worker holds this installed track."""
    key = Path(model).parent.resolve()
    with _registry_lock:
        slot = _tracks.get(key)
        if slot is None:
            _tracks[key] = slot = Track()
        return slot


def busy():
    """Whether an AI line is being calculated or a track changed."""
    with _registry_lock:
        slots = list(_tracks.values())
    return any(slot.writing or slot.work is not None for slot in slots)


@contextmanager
def changing(model, *, drain=False):
    """Invalidate work before a Save or Rebuild replaces the installed model."""
    slot = track(model)
    with slot.condition:
        slot.condition.wait_for(lambda: not slot.writing)
        slot.writing = True
        slot.revision += 1
        if drain:
            slot.condition.wait_for(lambda: slot.work is None)
    try:
        yield
    finally:
        with slot.condition:
            slot.writing = False
            slot.condition.notify_all()


def compute(model, circuit, target):
    """Run the numerical calculation outside the server interpreter."""
    command = [named.exe("worker"), "-m", "app.ailanejobs", str(model), str(int(circuit)), str(target)]
    # The worker takes its inputs from files. Inheriting a pipe being read by the server
    # can block Python's startup on Windows before the calculation even begins.
    result = subprocess.run(command, cwd=SRC, stdin=subprocess.DEVNULL, env={**named.child_env(), "PYTHONIOENCODING": "utf-8"},
                            capture_output=True, text=True, encoding="utf-8")
    if result.returncode:
        raise ValueError(f"AI line worker exited with code {result.returncode}")
    return json.loads(result.stdout)


def _worker(model, circuit, target):
    key = None
    try:
        inputs = fastlane.lane_inputs(model, circuit, lambda line: None)
        key = ailinestate.fingerprint(inputs, circuit)
        skipped, metres = fastlane.calculate(model, inputs, circuit, target, lambda line: None)
        return {"inputs": key, "skipped": skipped, "metres": metres.tolist(),
                "coverage": ailinestate.obstacle_coverage(inputs, circuit)}
    except ailinestate.ERRORS as error:
        return {"inputs": key, "message": ailinestate.reason(error)}


def _failed(message):
    return {"status": "failed", "message": message}


def _calculate(model, circuit, slot, revision, original, key):
    # Same filesystem as the installed track for os.replace; outside the folder a Save may swap.
    with tempfile.TemporaryDirectory(dir=model.parent.parent, prefix=".map2lap_lane_") as temporary:
        target = Path(temporary) / "fast_lane.ai"
        recording = original.get("recorded")
        if recording:
            from app import lanerecording
            prepared, fields = lanerecording.publication(model, key, model)
            shutil.copyfile(prepared, target)
        else:
            answer = compute(model, circuit, target)
        with slot.condition:
            if revision[0] != slot.revision or revision[1] != objectlist.state_of(model):
                return None
            slot.phase = "Installing AI line …"
            current = ailinestate.input_key(model, circuit)
            if current != key:
                return None
            state = ailinestate.status(model.parent, key)
            if state != original:
                return state if state["status"] == "manual" else None
            if recording:
                margins, rejected = ailinestate._saved_margins(model.parent)
                native = lanerecording.editing(model,key)[1][5], np.asarray(fields["drivenMetres"])
                metres = None if fields["metres"] is None else np.asarray(fields["metres"])
                hints, _ = ailinestate._render(model.parent, target, circuit, margins, rejected, metres,
                                              "recorded", fields["gaps"], native=native)
                lanerecording.bundle_floors(model, model, key)
                ailinestate.publish_files(model.parent, key, target, fields, hints.data)
                return ailinestate.status(model.parent, key)
            if answer["inputs"] != key:
                return _failed(answer.get("message", "The worker read different track inputs. Please retry."))
            if route_race.ac_running():
                raise ailinestate.Deferred("Close Assetto Corsa before replacing the AI line.")
            if message := answer.get("message"):
                if original["status"] not in ("ready", "manual"):
                    ailinestate.mark_outdated(model.parent, key, message)
                return _failed(message)
            ailinestate.publish(model.parent, key, target, answer.get("skipped"),
                                circuit=circuit, metres=answer.get("metres"), coverage=answer.get("coverage"))
            return ailinestate.status(model.parent, key)


def _installed_state(folder, circuit, state, retry, place_margins):
    """Update installed hints if requested. Return None when the lane needs a worker."""
    status = state["status"]
    if place_margins and status in ("ready", "manual"):
        hints = ailinestate.hints_state(folder, circuit)
        if status == "ready" and hints["unplaced"] == "recalculate" and not state.get("recorded"):
            return None
        # A hand-recorded lane has no route correspondence for placing AI hint zones.
        if status == "ready" or hints["unplaced"] == "manual":
            if hints["state"] == "stale":
                ailinestate.sync_hints(folder, circuit, report_deferred=True)
                hints["state"] = "current"
            return {**state, "hints": hints}
    if status == "pending" or retry and status in ("manual", "failed"):
        return None
    return state


def ensure(model, circuit, *, force=False, retry=False, saved_inputs=None, place_margins=False):
    """Check the installed inputs, sharing an in-flight calculation with all waiters."""
    model = Path(model)
    slot = track(model)
    while True:
        with slot.condition:
            slot.condition.wait_for(lambda: not slot.writing)
            future = slot.work
            if future is None:
                slot.phase = "Checking AI line inputs …"
                try:
                    try:
                        key = ailinestate.input_key(model, circuit)
                    except ailinestate.ERRORS as error:
                        message = ailinestate.reason(error)
                        if model.is_file() and not route_race.ac_running():
                            ailinestate.mark_outdated(model.parent, None, message)
                        return _failed(message)
                    if saved_inputs is not None and key != saved_inputs:
                        return {"status": "superseded"}
                    original = ailinestate.status(model.parent, key)
                    if place_margins and route_race.ac_running():
                        raise ailinestate.Deferred("Close Assetto Corsa before updating the AI line.")
                    if not force or original.get("recorded"):
                        installed = _installed_state(model.parent, circuit, original, retry, place_margins)
                        if installed is not None:
                            return installed
                    if route_race.ac_running():
                        raise ailinestate.Deferred("Close Assetto Corsa before calculating the AI line.")
                    revision = slot.revision, objectlist.state_of(model)
                except ailinestate.Deferred as error:
                    return {"status": "deferred", "message": str(error)}
                except ailinestate.ERRORS as error:
                    return _failed(ailinestate.reason(error))
                finally:
                    slot.phase = None
                slot.work = Future()
                slot.phase = "Calculating AI line …"
        if future is not None:
            result = future.result()
            if saved_inputs is not None and result is not None and result.get("inputs", saved_inputs) != saved_inputs:
                continue
        else:
            result = _failed("AI line worker stopped unexpectedly.")
            try:
                result = _calculate(model, circuit, slot, revision, original, key)
            except ailinestate.Deferred as error:
                result = {"status": "deferred", "message": str(error)}
            except ailinestate.ERRORS as error:
                result = _failed(ailinestate.reason(error))
            finally:
                with slot.condition:
                    slot.work.set_result(result)
                    slot.work = slot.phase = None
                    slot.condition.notify_all()
        if result is not None:
            return result
        with slot.condition:
            slot.condition.wait_for(lambda: not slot.writing)
            info = mytracks.load(model.parent)
            if info and (info.get("area") or mytracks.is_circuit(model.parent) != circuit):
                return _failed("Track type changed. Reopen the track and try again.")


def race(model, circuit, choice, launch):
    """Prepare this exact installed revision before handing a Race to AC."""
    slot = track(model)
    force = choice.get("recalculate") is True
    while True:
        state = ensure(model, circuit, force=force)
        force = False
        if state["status"] in ("failed", "deferred"):
            return 409, {"lane": "failed", "error": state["message"]}
        if state["status"] == "manual":
            token = state["inputs"] + "." + state["lane"]
            if choice.get("useInstalled") != token:
                return 409, {"lane": "manual", "token": token, "error": "The installed AI line was replaced by hand."}
            try:
                fastlane.read_lane(model.parent / fastlane.FILE)
            except ailinestate.ERRORS as error:
                return 409, {"lane": "failed", "error": ailinestate.reason(error)}
        with slot.condition:
            if slot.writing or slot.work:
                continue
            try:
                if ailinestate.inspect(model, circuit) != state:
                    continue
                if (not (model.parent / aihints.FILE).is_file()
                        or ailinestate.hints_state(model.parent, circuit)["state"] == "stale"):
                    ailinestate.sync_hints(model.parent, circuit, report_deferred=True)
            except ailinestate.ERRORS as error:
                return 409, {"lane": "failed", "error": ailinestate.reason(error)}
            return launch()


if __name__ == "__main__":
    print(json.dumps(_worker(Path(sys.argv[1]), bool(int(sys.argv[2])), Path(sys.argv[3]))))
