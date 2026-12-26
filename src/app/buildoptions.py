"""Validated per-track generation choices; worker environments do not change the generator page's process."""
import math
import os

DEFAULTS = {"terrain_cell_m": 2, "parked_cars": True, "tree_spacing_m": 0.0, "ground_quality": "sd", "auto_stitch": False,
            "generate_ai_line": True, "infer_sidewalks": True, "asphalt": "standard"}
ASPHALT = ("new", "standard", "worn", "broken")       # the look of the asphalt (roadtex.make_surfaces); grip stays


def terrain_cell(value=2):
    """The supported terrain spacing from a build input; old inputs use 2 m. Pure."""
    if type(value) not in (int, float) or value not in (1, 2):
        raise ValueError("Terrain grid must be 1 or 2 m")
    return int(value)


def checked(values):
    """The build choices from saved settings or an API request, with legacy defaults. Pure."""
    grid = terrain_cell(values.get("terrain_cell_m", 2))
    infer = values.get("infer_sidewalks", True)
    if type(infer) is not bool:
        raise ValueError("Infer missing sidewalks must be on or off")
    cars = values.get("parked_cars", True)
    spacing = values.get("tree_spacing_m", 0.0)
    if type(cars) is not bool:
        raise ValueError("Parked cars must be on or off")
    if type(spacing) not in (int, float) or not math.isfinite(spacing) or not 0 <= spacing <= 100:
        raise ValueError("Tree spacing must be 0–100 m")
    quality = values.get("ground_quality", "sd")
    if quality not in ("sd", "hd"):
        raise ValueError("Ground textures must be SD or HD")
    asphalt = values.get("asphalt", "standard")
    if asphalt not in ASPHALT:
        raise ValueError("Asphalt must be new, standard, worn or broken")
    stitch = values.get("auto_stitch", False)
    if type(stitch) is not bool:
        raise ValueError("Auto-Stitch must be on or off")
    generate_ai_line = values.get("generate_ai_line", True)
    if type(generate_ai_line) is not bool:
        raise ValueError("AI line must be on or off")
    return {"asphalt": asphalt, "infer_sidewalks": infer, "ground_quality": quality, "terrain_cell_m": grid, "parked_cars": cars, "tree_spacing_m": float(spacing),
            "auto_stitch": stitch, "generate_ai_line": generate_ai_line or bool(values.get("area"))}


def environment(values):
    """The worker's environment entries for validated build choices. Pure."""
    options = checked(values)
    return {"BNE_INFER_SIDEWALKS": "1" if options["infer_sidewalks"] else "0",
            "BNE_AC_GRID_M": str(options["terrain_cell_m"]), "BNE_PARKED_CARS": "1" if options["parked_cars"] else "0",
            "BNE_TREE_SPACING_M": str(options["tree_spacing_m"]), "BNE_GROUND_QUALITY": options["ground_quality"],
            "BNE_ASPHALT": options["asphalt"],
            "BNE_AUTO_STITCH": "1" if options["auto_stitch"] else "0",
            "M2L_GENERATE_AI_LINE": "1" if options["generate_ai_line"] else "0"}


def from_environment():
    """Build choices inherited by this build and its workers."""
    cars, stitch = os.environ.get("BNE_PARKED_CARS", "1"), os.environ.get("BNE_AUTO_STITCH", "0")
    infer = os.environ.get("BNE_INFER_SIDEWALKS", "1")
    if infer not in ("0", "1"):
        raise ValueError("BNE_INFER_SIDEWALKS must be 0 or 1")
    line = os.environ.get("M2L_GENERATE_AI_LINE", "1")
    if line not in ("0", "1"):
        raise ValueError("M2L_GENERATE_AI_LINE must be 0 or 1")
    if cars not in ("0", "1"):
        raise ValueError("BNE_PARKED_CARS must be 0 or 1")
    if stitch not in ("0", "1"):
        raise ValueError("BNE_AUTO_STITCH must be 0 or 1")
    return checked({"asphalt": os.environ.get("BNE_ASPHALT", "standard"), "infer_sidewalks": infer == "1", "terrain_cell_m": float(os.environ.get("BNE_AC_GRID_M", "2")), "parked_cars": cars == "1",
                    "tree_spacing_m": float(os.environ.get("BNE_TREE_SPACING_M", "0")),
                    "ground_quality": os.environ.get("BNE_GROUND_QUALITY", "sd"), "auto_stitch": stitch == "1",
                    "generate_ai_line": line == "1"})
