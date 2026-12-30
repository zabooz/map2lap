# Song tracks in Track Studio: the road as one band

Status: waiting for approval. Nothing is built.

## Intent

An installed song track opens in Track Studio and can be edited there with the tools that exist. It is about the road.
The song itself plays no part.

## Decided with the user

- No music in the edited track.
- The road arrives as one band, not as hundreds of points. The author sets points with **Cut** where they are wanted.
- The road keeps the shape of the song track exactly. There is no tolerance to choose.
- A route starts with two points, a circuit with one.

## Goals

- Every installed song track opens, including those built before the fine road mesh and those whose song left the library.
- A stretch that was not edited keeps its course, heights, widths and banking.
- The tools feel as they do on a drawn road.

## Not part of this

- Music, beat timing, lane count and traffic of the song track.
- The original objects (see Scenery).
- Importing Map2Lap builds or Kunos tracks. The band is made so that they could use it later.
- Changing the installed song track. Studio installs a new track, as today.

## Approaches

1. **Convert to ordinary sections.** The tools need no change. A trial needed 189 to 740 points per track at 25 cm deviation and up
   to 1,847 at 5 cm. Rejected by the user: too many points, and the road is not the original.
2. **A band (picked).** A new kind of section that stores the line itself. Each tool has to learn it. The road stays exact and
   only the author's own points show.
3. **Keep the finished mesh and lay new road over it.** Exact, but the old road could not be bent. Works against the intent.

## The band

A new curve kind beside line, arc and the others: `{kind: "band", rows: [x, y, height, width, bank][]}`, in metres and degrees.
It begins and ends at the two points of its section, which are the same point on a circuit made of one band.

- **Rows** are the ones the song generator computed, about every 2 m. Finer data does not exist: the 25/10 cm rows of the road
  mesh are interpolated from them. Studio's pavement does the same on export, so the road does not get coarser.
- **Between rows** the band uses the interpolation of `track/songdeck.py` (`_tangents`, `_points`): a cubic through the rows with
  the same slopes. A test compares the exported road with the road mesh of the song track.
- **Sampling.** `trace` allows 1,024 samples per section. A band keeps all its rows, up to 12,705 in the longest installed track.
- **Laps.** `isLap` accepts one or two points when a band is among the sections. Drawn laps still need three. Every place that
  counts points or compares neighbours has to be checked, `validate` included, which refuses two points in one place.
- **File.** The band is part of the version 1 recipe, in the draft, Save and undo. The longest track adds an estimated 0.5 MB. `validate`
  checks the number of rows and each value. An older Map2Lap refuses such a file with its usual message.

## Tools on a band

| Tool | Effect |
|---|---|
| Cut | Two bands. The new point lies on the road and nothing moves. |
| Delete | The piece goes and leaves a gap, as today. |
| Merge | Two bands become one. A band and an ordinary section become one band. A gap gets new road, as today. |
| Drag the road, Move a point | The band bends towards the pointer and keeps its own bends. The shift fades out softly to both ends, which stay in place. The limit for tight bends applies. |
| Straight, Arc, Bézier, Spiral, Auto | Replaces the piece by that shape. Its height, width and banking at both ends stay. |
| Width, Banking | Sets the piece to the value. The transition lies inside the piece, so the neighbours stay as they are. |
| Height mark | Lifts or lowers the road around it and keeps the band's own hills. The number shown is the real height. |
| Max grade | Shows steep places and holds back marks, as today. **Flatten** is switched off on a band. |
| Road edges, Bridge, Tunnel, Runoff | As today. They are tied to the section and the place along it. |
| Reverse, Set start | As today. |

Height marks add to the band's own heights. A band without marks therefore has the original heights, and a cut changes nothing.

Dragging a long band moves a long stretch, because the shift fades towards its ends. Two cuts limit it to the piece between them.

## Opening

- **My tracks → Songs** gets the button **Edit in Studio** beside Play. It switches to New Track → Track Studio and opens the road.
- It replaces the current Studio drawing, like Open layout does, and Undo brings that back.
- `GET /api/studio/song/<track>` answers with a layout. A new module `app/songlayout.py` builds it from the installed files:
  the centre line from `data/map2lap_route.txt`, height, width and banking from the `1ROAD_deck_music` meshes at the same places.
  The mesh has 17 columns, in tracks before the fine road mesh 9. The reader must not depend on the number.
- The name is the title of the track. Its design becomes the Fast Design, with generated terrain.
- If a file is missing or the road cannot be read completely, nothing opens and a notice says why.

Checked on 2026-12-22 with a throwaway script: all 31 installed song tracks yield every row with height, width and banking,
in at most 2.4 seconds each.

## Scenery

Studio places everything anew with its own rules for the same design. Objects fit the edited road, but they do not stand where the
song track had them. Differences to expect:

- Trees, houses, gates and tunnels stand in other places. The landscape has another shape.
- Norway has no fjords and lakes in the shape of the song world.
- Up to six start and pit places, 20 in the song track.
- Road wear and lane markings are those of Studio.

Taking over the original objects was considered. They are finished meshes fitted to the old road, so they would stand on the road
or in the air as soon as it is moved.

## Runoff, kerbs and barriers

They come from the design, as on every Studio road, and are not read from the song track. Studio uses the measurements of the song
tracks (1.8 m of shoulder, up to 12 m of runoff, narrower beside another stretch or inside a bend), but works them out with its own
code. The strips are therefore similar, not identical. They follow the road when it is edited. **Road edges** sets surface, width,
kerb and barrier for a piece between two cuts, and the **Runoff** brush paints further ground.

## Steps

Each step is usable alone and gets its tests first.

1. **Open and export.** Reader, endpoint, button, band in all views, laps with one and two points.
2. **Change the course.** Cut, Delete, Merge, dragging, moving points, replacing by a shape, Reverse, Set start.
3. **Change the cross section and height.** Width, banking, height marks, grade.

Until its step is built, a control is greyed out on a band.

## To find out while building

- How fast dragging is. Ordinary sections on a 17 km road take under 20 ms per change. The band is not measured.
- Whether the browser's draft storage takes the longest tracks along with other data. If not, the existing notice asks to save a file.
- Whether every design fits a 25 km road into the memory setting. Export already refuses a road that is too long.

## Documentation

`docs/track-studio.md` gets a section on the band and `GLOSSARY.md` an entry. The name **Band** is already taken there by the
Editor's road-height solver, so the code and the glossary call this one **Road band**.
