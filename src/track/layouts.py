"""More stages of one route, as Akina has them: the same road from another start to another finish, or the other way.

Each is made from the track's own tile parts (the same road, rails and trees) with its own route, gates and grid, then
moved into the track's folder as an AC layout (models_stage<n>.ini, stage<n>/, ui/stage<n>/) with its own kn5, AI line and timing. The track itself
stays where it is. The Editor changes the track, not its stages.
"""
import json
import re
import shutil
from pathlib import Path

import numpy as np

LEAST_M = 200.0             # m from a stage's start to its finish: less holds no grid and no timing
AROUND_M = 200.0            # m of road kept before the start (the grid's approach) and after the finish (the run-off)
MANIFEST = "data/map2lap_layouts.json"      # the files the stages added, for the next build to remove


def cut(line, start_m, finish_m):
    """A stage of line (n, 2) ENU m from start_m to finish_m along it (finish before start: the other way):
    {"xy": its road and run-off, "end": the finish's index, "finish_m": its length, "approach": the road before the
    start, towards it}. Pure; ValueError for a stage shorter than LEAST_M."""
    line = np.asarray(line, float)
    arc = np.r_[0.0, np.linalg.norm(np.diff(line, axis=0), axis=1).cumsum()]
    if finish_m < start_m:
        line, arc = line[::-1], arc[-1] - arc[::-1]
        start_m, finish_m = arc[-1] - start_m, arc[-1] - finish_m
    if finish_m - start_m < LEAST_M:
        raise ValueError(f"A stage must be at least {LEAST_M:.0f} m long")

    def at(metres):
        return np.array([np.interp(metres, arc, line[:, k]) for k in (0, 1)])

    def between(a, b):
        return line[(arc > a + 0.5) & (arc < b - 0.5)]
    end_m, back_m = min(finish_m + AROUND_M, arc[-1]), max(start_m - AROUND_M, 0.0)
    road = np.vstack([at(start_m), *between(start_m, finish_m), at(finish_m)])
    after = np.vstack([*between(finish_m, end_m), at(end_m)]) if end_m > finish_m + 0.5 else np.empty((0, 2))
    before = np.vstack([at(back_m), *between(back_m, start_m)]) if start_m > back_m + 0.5 else np.empty((0, 2))
    return {"xy": np.vstack([road, after]), "end": len(road) - 1, "finish_m": float(finish_m - start_m), "approach": before}


def remove(main):
    """The stages an earlier build added to the track folder main."""
    main = Path(main)
    try:
        files = json.loads((main / MANIFEST).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return
    folders = set()
    for name in files:
        path = main / name
        if path.resolve().is_relative_to(main.resolve()) and path.is_file():
            path.unlink()
            folders.update(p for p in path.parents if p != main and p.is_relative_to(main))
    for folder in sorted(folders, key=lambda p: -len(p.parts)):
        if folder.is_dir() and not any(folder.iterdir()):
            folder.rmdir()
    (main / MANIFEST).unlink()
    if (main / "data").is_dir() and not any((main / "data").iterdir()):
        (main / "data").rmdir()


def add(main, stage, number, title, label):
    """The built track folder stage moved into the track folder main as its layout number; stage is removed."""
    main, stage = Path(main), Path(stage)
    layout = f"stage{number}"
    manifest = main / MANIFEST
    manifest.parent.mkdir(exist_ok=True)
    added = json.loads(manifest.read_text(encoding="utf-8")) if manifest.is_file() else []

    def note(target):       # (before the file is there: whatever fails later, the next build removes it)
        added.append(Path(target).as_posix())
        manifest.write_text(json.dumps(added), encoding="utf-8")

    def move(source, target):
        (main / target).parent.mkdir(parents=True, exist_ok=True)
        note(target)
        shutil.move(source, main / target)
    models = [stage / f"{stage.name}.kn5"]
    listing = stage / "models.ini"
    if listing.is_file():
        models = [stage / name for name in re.findall(r"^FILE=(.+?)\s*$", listing.read_text(encoding="utf-8-sig"), re.M)]
    names = []
    for model in models:
        base = main.name if model.stem == stage.name else model.stem
        names.append(f"{base}_{layout}.kn5")
        move(model, names[-1])
    note(f"models_{layout}.ini")
    (main / f"models_{layout}.ini").write_text("\n".join(
        f"[MODEL_{i}]\nFILE={name}\nPOSITION=0,0,0\nROTATION=0,0,0\n" for i, name in enumerate(names)), encoding="utf-8")
    for folder, target in (("data", f"{layout}/data"), ("ai", f"{layout}/ai"), ("ui", f"ui/{layout}")):
        for source in sorted((stage / folder).rglob("*")):
            relative = source.relative_to(stage / folder)
            if source.is_file() and "map2lap_editor" not in relative.parts:
                move(source, Path(target, relative))
    if (stage / "map.png").is_file():
        move(stage / "map.png", f"{layout}/map.png")
    info = main / "ui" / layout / "ui_track.json"
    if info.is_file():
        record = json.loads(info.read_text(encoding="utf-8-sig"))
        record["name"] = f"{title} - {label}"
        info.write_text(json.dumps(record), encoding="utf-8")
    shutil.rmtree(stage)
