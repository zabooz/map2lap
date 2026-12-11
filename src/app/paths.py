"""The project's folders, absolute (build_tiles and make_obj change into engine/)."""
import os
import sys

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))     # (src/: server.py, generator.py, the packages)
ROOT = os.path.dirname(SRC)        # (the project folder: cache/, out/, assets/, engine/, settings.json)
ENGINE = os.path.join(ROOT, "engine")       # (roads, grading, buildings: based on BeamNG.Earth's server)
FONTS = os.path.join(ROOT, "assets", "fonts")     # (free fonts for lettering where Windows' own are missing: Linux)


def include_engine():
    """Make engine modules importable when editor or library code runs directly from src/."""
    if ENGINE not in sys.path:
        sys.path.insert(0, ENGINE)
