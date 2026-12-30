"""The season of a Track Studio drawing in its exported track, so that it is white or golden in AC without a Play from Map2Lap.

The page asks for the files here and packs them into its ZIP, and an install only takes the same bytes. Play writes its own season over them."""
import json
from pathlib import Path
import tempfile

from app import seasons, studiotrees, weather
from track import songdesign

# In the block of weather.install_track, which Play replaces.
CONFIG = "\n".join((weather.BEGIN.decode(), "[INCLUDE: map2lap_seasons.ini]", weather.END.decode(), ""))
CHOICES = ("autumn", "winter")


def of(project):
    """The season of a blueprint, None in summer and on the planets, which have none (hasSeasons in ui/src/studio/season.ts). Pure."""
    season, design = project.get("season"), project.get("fastDesign")
    if season is None or design and songdesign.WORLDS[design["world"]]["group"] != "Earth":
        return None
    return season


def files(season, world, trees):
    """The files of a season by their path in the track. world: the design, None without one. trees: Studio's plant list, "" without one.
    ValueError for a season, a design or a plant that Studio does not have."""
    if season not in CHOICES or world is not None and world not in songdesign.WORLDS:
        raise ValueError("Unknown Studio season.")
    given = {"data/map2lap.json": b"{}", "data/studio.m2l.json": json.dumps({"fastDesign": {"world": world}} if world else {}).encode()}
    if trees:
        given[studiotrees.LIST] = trees.encode("utf-8")
        for path in (f"extension/trees/{name}" for name in studiotrees.models(trees)):
            if not (plant := studiotrees.FILE.fullmatch(path)):
                raise ValueError("Unknown Studio plant.")
            given[path] = studiotrees.model(plant[1])
    with tempfile.TemporaryDirectory(prefix="map2lap-season-") as folder:
        track = Path(folder)
        for path, data in given.items():
            (track / path).parent.mkdir(parents=True, exist_ok=True)
            (track / path).write_bytes(data)
        seasons.install(track, season)
        made = {path.relative_to(track).as_posix(): path for path in sorted(track.rglob("*")) if path.is_file()}
        return {name: path.read_bytes() for name, path in made.items() if name not in given}
