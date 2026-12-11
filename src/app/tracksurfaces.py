"""Track pieces the Editor leaves out by their triangles, not as objects: verges, railways, sidewalks and guardrails.
The verge is only a decal. Railway, sidewalk and guardrail selections include their visible and collision faces.

A draft surface has a mesh name and [first triangle, count] ranges. A retained material colours a verge range. The numbers
are of the kn5 the draft is of (trackview.served, its "base"), as an object's id is: a build makes them mean other triangles.
"""
import re

import numpy as np

DELETABLE = re.compile(r"(?:nocol_road_edge_dirt_|nocol_rail_|1(?:GRAVEL|WALL)_railcol_|nocol_walk_|1KERB_walkcol_|nocol_guardrail_|1WALL_guardrailcol_|1WALL_deck_con_)")
ROAD_TOP = re.compile(r"(?:1ROAD_deck_|nocol_road_asphalt_|1ROAD_stitch_)")
GROUND_PART = re.compile(r"1(?:ROAD|GRASS|GRAVEL)_ground_-?\d+_-?\d+(?:_\d+)?$")
PAINTABLE = re.compile(r"nocol_road_edge_dirt_|" + ROAD_TOP.pattern + "|" + GROUND_PART.pattern)
MAX_RANGES = 200000                                    # (all verges of a long track, cut by clicks: far more than that is no draft)


def is_strip(scan, mesh):
    """Only the approach strip in a terrain batch carries the separate asphalt material. Pure."""
    return bool(GROUND_PART.fullmatch(mesh["name"]) and scan.get("materials") and
                scan["materials"][mesh["material"]].name == "asphalt")


def _count(value):
    """Whether value is a whole number for a draft, not a float or a bool. Pure."""
    return type(value) is int


def problems(surfaces):
    """Why surfaces can't be a draft's, None if it can. Pure: only its form, no file read."""
    if not isinstance(surfaces, list):
        return "Invalid surfaces"
    ranges = 0
    for s in surfaces:
        if not (isinstance(s, dict) and set(s) in ({"mesh", "faces"}, {"mesh", "faces", "material"}) and isinstance(s["mesh"], str) and isinstance(s["faces"], list)):
            return "Invalid surfaces"
        if "material" in s and (not PAINTABLE.match(s["mesh"]) or
                                not isinstance(s["material"], str) or not re.fullmatch(r"[a-f0-9]{64}", s["material"])):
            return "Invalid road surface material"
        for r in s["faces"]:
            if not (isinstance(r, list) and len(r) == 2 and all(_count(v) for v in r) and r[0] >= 0 and r[1] >= 1):
                return f"Invalid triangles of {s['mesh'][:80]}"
        ranges += len(s["faces"])
    return "Too many surfaces" if ranges > MAX_RANGES else None


def _joined(ranges):
    """[[first, count], ...] sorted, overlapping and touching ones as one. Pure."""
    out = []
    for a, n in sorted(ranges):
        if out and a <= out[-1][0] + out[-1][1]:
            out[-1][1] = max(out[-1][1], a + n - out[-1][0])
        else:
            out.append([a, n])
    return out


def checked(surfaces, scan):
    """Surface face cuts for deletable verge, railway or sidewalk meshes, unique and within the source KN5. Raises ValueError. Pure."""
    wrong = problems(surfaces)
    if wrong:
        raise ValueError(wrong)
    numbers = _numbers(scan)
    cuts, layers, ids = {}, {}, {}
    for entry in surfaces:
        name = entry["mesh"]
        if "material" not in entry and not DELETABLE.match(name):
            raise ValueError(f"{name[:80]} can't be deleted by its triangles")
        if name not in numbers:
            raise ValueError(f"No mesh {name[:80]}")
        if numbers[name] is None:
            raise ValueError(f"Two meshes are called {name[:80]}: their triangles can't be told apart")
        if GROUND_PART.fullmatch(name) and not is_strip(scan, scan["meshes"][numbers[name]]):
            raise ValueError("Select the asphalt strip at a bridge or tunnel")
        count = scan["meshes"][numbers[name]]["indices"] // 3
        if not entry["faces"] or any(a + n > count for a, n in entry["faces"]):
            raise ValueError(f"{name[:80]} has fewer triangles or no faces were selected")
        if "material" in entry:
            if name not in layers:
                layers[name] = np.zeros(count, np.int32)
            slot = ids.setdefault(entry["material"], len(ids) + 1)
            for a, n in entry["faces"]:
                layers[name][a:a + n] = slot
        else:
            cuts.setdefault(name, []).extend(entry["faces"])
    result = [{"mesh": name, "faces": _joined(faces)} for name, faces in sorted(cuts.items())]
    by_slot = {slot: material for material, slot in ids.items()}
    for name, layer in sorted(layers.items()):
        bounds = np.r_[0, np.flatnonzero(np.diff(layer)) + 1, len(layer)]
        ranges = {}
        for a, b in zip(bounds, bounds[1:]):
            if slot := layer[a]:
                ranges.setdefault(by_slot[slot], []).append([int(a), int(b - a)])
        result.extend({"mesh": name, "faces": faces, "material": mat} for mat, faces in sorted(ranges.items()))
    return result


def _numbers(scan):
    """{a deletable mesh's name: its number in scan, None if two share it}. Pure."""
    out = {}
    for i, m in enumerate(scan["meshes"]):
        if (DELETABLE.match(m["name"]) or PAINTABLE.match(m["name"])) and not (m.get("verge_source") or m.get("stitch_id")):
            out[m["name"]] = None if m["name"] in out else i
    return out


def going(scan, surfaces):
    """{mesh number: bool per triangle, True what goes} for checked surfaces (trackcopy.faces_left_out's form). Pure."""
    numbers, out = _numbers(scan), {}
    for s in surfaces:
        if "material" in s:
            continue
        i = numbers[s["mesh"]]
        mask = out.setdefault(i, np.zeros(scan["meshes"][i]["indices"] // 3, bool))
        for a, n in s["faces"]:
            mask[a:a + n] = True
    return out
