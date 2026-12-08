"""Finish a multiplayer launch independently of the generator page."""
from pathlib import Path
import sys

from app.multiplayer import cleanup

if __name__ == "__main__":
    cleanup(Path(sys.argv[1]), sys.argv[2])
