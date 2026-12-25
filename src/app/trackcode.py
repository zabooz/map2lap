"""Track codes: a track's inputs in one line to share (M2L1 defaults, M2L2 scenery/grid options, M2L3 HD ground,
M2L4 Auto-Stitch, M2L5 deferred AI line, M2L6 mapped sidewalks only).

A build is a function of its inputs (the pins and corridor width, or the area), the Map2Lap version and the map data
(nothing in it is random: positions are hashed), so the code holds the inputs and the track version they were built
with: {"v": track version, "t": title, "p": [[lat, lon], ...], "w": corridor m} or {"v", "t", "a": [S, W, N, E]},
compact JSON, deflated, base64url; optional g/c/s/q/j/i hold terrain spacing, parked cars, minimum tree spacing, ground quality,
Auto-Stitch (structure joins) and build-time AI line generation.
On a points code, "k": "circuit" closes the lap back to pin 1. A points code without k is a Route.
The route itself is not in it: OSRM routes the pins again (on today's map).
"""
import base64
import json
import zlib

from app import buildoptions
from app.paths import include_engine

include_engine()
import usermarks  # noqa: E402

PREFIX = "M2L1-"
GRID_PREFIX = "M2L2-"       # older apps must refuse new build choices rather than silently ignoring them
HD_PREFIX = "M2L3-"          # source ground textures require HD-aware apps
STITCH_PREFIX = "M2L4-"      # Auto-Stitch requires apps that build it (all of them HD-aware)
AI_PREFIX = "M2L5-"          # older apps would generate the AI line during the build
SIDEWALK_PREFIX = "M2L6-"
MARKS_PREFIX = "M2L7-"         # older apps would drop marked guard rails or another asphalt
DIGITS = 6                  # decimals of a coordinate (11 cm)
MAX_CHARS = 20000           # a pasted code longer than this is no code
MAX_BYTES = 1 << 20         # ... or one that inflates to more (200 points and 200 marks are some tens of kB)
MAX_POINTS = 200
MIN_WIDTH, MAX_WIDTH = 30, 400      # m: the page's corridor slider (useNewTrack WIDTH_RANGE)


class BadCode(ValueError):
    pass


def encode(info):
    """The code of a track's settings (mytracks: points, width, area, kind, title, track_version). Pure."""
    d = {"v": info.get("track_version") or info.get("version"), "t": info.get("title") or ""}
    options = buildoptions.checked(info)
    grid = options["terrain_cell_m"]
    if not options["infer_sidewalks"]:
        d["f"] = False
    if grid != 2:              # the encoding of ordinary 2 m tracks stays compatible with old codes
        d["g"] = grid
    if not options["parked_cars"]:
        d["c"] = False
    if options["tree_spacing_m"]:
        d["s"] = options["tree_spacing_m"]
    if options["asphalt"] != "standard":
        d["r"] = options["asphalt"]
    if options["ground_quality"] == "hd":
        d["q"] = "hd"
    if options["auto_stitch"]:
        d["j"] = True
    if not options["generate_ai_line"]:
        d["i"] = False
    if info.get("area"):
        d["a"] = [round(float(v), DIGITS) for v in info["area"]]
    else:
        d["p"] = [[round(float(a), DIGITS), round(float(b), DIGITS)] for a, b in info["points"]]
        d["w"] = round(float(info.get("width") or 0), 1)
        if info.get("kind") == "circuit":
            d["k"] = "circuit"
        if info.get("marks"):
            d["m"] = info["marks"]
    raw = json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    prefix = (MARKS_PREFIX if "m" in d or "r" in d else SIDEWALK_PREFIX if not options["infer_sidewalks"] else
              AI_PREFIX if not options["generate_ai_line"] else STITCH_PREFIX if options["auto_stitch"] else HD_PREFIX if options["ground_quality"] == "hd"
              else GRID_PREFIX if options != buildoptions.DEFAULTS else PREFIX)
    return prefix + base64.urlsafe_b64encode(zlib.compress(raw, 9)).decode("ascii").rstrip("=")


def decode(code):
    """The track version, title and build settings of a code, with kind for points codes. BadCode if invalid. Pure."""
    code = "".join(str(code or "").split())        # (pasted with line breaks or spaces)
    prefix = next((p for p in (PREFIX, GRID_PREFIX, HD_PREFIX, STITCH_PREFIX, AI_PREFIX, SIDEWALK_PREFIX, MARKS_PREFIX) if code.startswith(p)), None)
    if prefix is None or len(code) > MAX_CHARS:
        raise BadCode("not a Map2Lap track code")
    body = code[len(prefix):]
    try:
        inflate = zlib.decompressobj()
        raw = inflate.decompress(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)), MAX_BYTES)
        if not inflate.eof:
            raise ValueError("size")
        d = json.loads(raw.decode("utf-8"))
        if not isinstance(d, dict):
            raise ValueError("object")
        if "k" in d and (d["k"] != "circuit" or "a" in d):
            raise ValueError("kind")
        out = {"track_version": d.get("v"), "title": str(d.get("t") or ""),
               **buildoptions.checked({"infer_sidewalks": d.get("f", True), "terrain_cell_m": d.get("g", 2), "parked_cars": d.get("c", True),
                                       "tree_spacing_m": d.get("s", 0), "ground_quality": d.get("q", "sd"), "asphalt": d.get("r", "standard"),
                                       "auto_stitch": d.get("j", False), "generate_ai_line": d.get("i", True),
                                       "area": d.get("a")})}
        if "a" in d:
            s, w, n, e = (float(v) for v in d["a"])
            if not (-90 <= s < n <= 90 and -180 <= w < e <= 180):
                raise ValueError("area")
            out["area"] = [s, w, n, e]
        else:
            pts = [[float(a), float(b)] for a, b in d["p"]]
            if not 2 <= len(pts) <= MAX_POINTS or not all(-90 <= a <= 90 and -180 <= b <= 180 for a, b in pts):
                raise ValueError("points")
            width = float(d["w"])
            if not MIN_WIDTH <= width <= MAX_WIDTH:     # (NaN fails it too)
                raise ValueError("width")
            out["points"], out["width"] = pts, width
            out["kind"] = d.get("k", "route")
            if d.get("m"):
                out["marks"] = usermarks.checked(d["m"])
        return out
    except (ValueError, TypeError, KeyError, OverflowError, RecursionError, zlib.error) as e:
        raise BadCode("the track code is damaged") from e
