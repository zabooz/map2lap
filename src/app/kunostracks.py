"""Installed Kunos tracks and layouts for self-hosted AC lobbies."""
import configparser
from functools import lru_cache
import json
from pathlib import Path
import shutil

from app import lobbyfresh, mytracks

# AC also loads mods from content/tracks, including extra layouts inside original track folders.
# The stock folder and layout pair identifies the base-game or DLC content on both PCs.
LAYOUTS = {
    **dict.fromkeys(("drift", "imola", "ks_laguna_seca", "ks_silverstone1967", "ks_zandvoort",
                     "magione", "monza", "mugello", "spa", "trento-bondone"), ("",)),
    "ks_barcelona": ("layout_gp", "layout_moto"),
    "ks_black_cat_county": ("layout_int", "layout_long", "layout_short"),
    "ks_brands_hatch": ("gp", "indy"),
    "ks_drag": ("drag200", "drag400", "drag500", "drag1000", "drag2000"),
    "ks_highlands": ("layout_int", "layout_long", "layout_short", "layout_drift"),
    "ks_monza66": ("full", "junior", "road"),
    "ks_nordschleife": ("endurance", "endurance_cup", "nordschleife", "touristenfahrten"),
    "ks_nurburgring": ("layout_gp_a", "layout_gp_b", "layout_sprint_a", "layout_sprint_b"),
    "ks_red_bull_ring": ("layout_gp", "layout_national"),
    "ks_silverstone": ("gp", "international", "national"),
    "ks_vallelunga": ("classic_circuit", "club_circuit", "extended_circuit"),
}


def models_name(layout):
    """AC's model list filename for layout. Pure."""
    return f"models_{layout}.ini" if layout else "models.ini"


@lru_cache(maxsize=128)
def _models(path, mtime_ns, size):
    """Static KN5 names in the model list at path, cached until its mtime_ns or size changes."""
    ini = configparser.ConfigParser(interpolation=None, strict=False)
    ini.read_string(path.read_text(encoding="utf-8-sig"))
    return tuple(ini[section]["FILE"] for section in ini.sections() if section.startswith("MODEL_"))


def _installed_models(folder, layout):
    """Whether folder contains the static geometry of layout. Optional dynamic objects may be absent."""
    manifest = folder / models_name(layout)
    if not manifest.is_file():
        return not layout and (folder / f"{folder.name}.kn5").is_file()
    try:
        stat = manifest.stat()
        names = _models(manifest, stat.st_mtime_ns, stat.st_size)
        return bool(names) and all(Path(name).name == name and (folder / name).is_file() for name in names)
    except (OSError, KeyError, ValueError, configparser.Error):
        return False


def entry(ac, name, layout):
    """Installed Kunos layout in ac with its lobby options, or None when its content is missing."""
    if not ac or not isinstance(name, str) or layout not in LAYOUTS.get(name, ()):
        return None
    folder = Path(ac, "content/tracks", name)
    if (folder / mytracks.FILE).is_file():
        return None  # A locally built track can share a stock folder name.
    if not (folder / layout / "data/surfaces.ini").is_file() or not _installed_models(folder, layout):
        return None
    try:
        raw = (folder / "ui" / layout / "ui_track.json").read_bytes()
        try:
            content = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            content = raw.decode("cp1252")
        ui = json.loads(content, strict=False)
    except (OSError, ValueError):
        return None
    if not isinstance(ui, dict):
        return None
    tags = ui.get("tags") if isinstance(ui.get("tags"), list) else []
    kind = "route" if "A2B" in tags or "drag" in tags else "circuit"
    # Tourist has no race grid. Drag layouts use drag timing, outside acServer’s race/practice sessions.
    practice = name == "ks_drag" or layout == "touristenfahrten"
    places = lobbyfresh.lobby_places(ui)
    # Kunos writes metres, sometimes with a thousands separator (Laguna Seca: "3.602").
    pitboxes = str(ui.get("pitboxes") or "").strip()
    length = str(ui.get("length") or "").replace(".", "")
    return {"source": "kunos", "name": name, "layout": layout, "title": str(ui.get("name") or name)[:120],
            "kind": kind, "sessions": ("practice",) if practice else ("race", "practice"),
            "places": places, "reason": "Too few start places" if places < 2 else None,
            "pitboxes": int(pitboxes) if pitboxes.isdecimal() and int(pitboxes) > 0 else None,
            "length_m": int(length) if length.isdecimal() and int(length) > 0 else None,
            "region": (", ".join(str(ui[k]) for k in ("city", "country") if ui.get(k)) or "Unknown region")[:80]}


def listing(ac):
    """The installed stock layouts in ac, in the order shown by the lobby track picker."""
    tracks = (entry(ac, name, layout) for name, layouts in LAYOUTS.items() for layout in layouts)
    return sorted((t for t in tracks if t), key=lambda t: t["title"].casefold())


def map_image(ac, name, layout):
    """Read the installed layout's driving map or, when missing, its launcher outline."""
    if entry(ac, name, layout) is None:
        return None
    folder = Path(ac, "content/tracks", name)
    for path in (folder / layout / "map.png", folder / "ui" / layout / "outline.png"):
        try:
            return path.read_bytes()
        except FileNotFoundError:
            continue
    return None


def install_server_data(ac, folder, layout):
    """Stage the selected layout's server files from folder. Some DLC has an empty server track directory."""
    target = Path(ac, "server/content/tracks", folder.name)
    files = [Path(layout, "data/surfaces.ini"), Path(layout, "data/drs_zones.ini"), Path(models_name(layout))]
    for relative in files:
        source = folder / relative
        if source.is_file():
            destination = target / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            if not destination.is_file() or source.read_bytes() != destination.read_bytes():
                shutil.copyfile(source, destination)
