# Road marks and measured widths

What the user marks along the route on New track, built into the track.

- A mark is `{kind: "rail", start, end, side}` or `{kind: "width", start, end, metres, manual}` (`engine/usermarks.py`
  admits them). They travel in the build request, `anchor.json`, the saved track, its track code and a rebuild.
- **Guard rails** become Forest rows beside the mapped road in each road tile (`blockworker._user_rails`). Side `none`
  takes the map data's rails away there too (`usermarks.cleared`).
  A mark `found: "map"` only shows a rail of the map data: it is built by the map's own rows (`usermarks.built`).
- **Finding rails** (`engine/raildetect.py`, `POST /api/rails`) proposes marks where the map data has a guard rail or the
  terrain falls more than 2 m beside the road. A fall behind a wall or a fence reads the same.
- **Sidewalks** (`kind: "walk"`, side left/right/both/none): once the route has one, the roads along it have sidewalks
  only where a mark gives a side, over the map's tags and the inferred ones (`usermarks.sidewalks`, in `build_tile`).
  One `none` over the whole route is a road without any. Separately mapped footways and other streets stay.
- **Widths** move geometry, not map data (`engine/widthwarp.py`): every mesh near the route and its plants are pushed
  sideways in `make_obj` so both edges reach the width, changing over 20 m. The centreline and heights stay. Where two
  marked stretches lie over each other the first wins, so a width set by hand goes ahead of the measured ones.
- The built width it is measured against comes from the road tiles (`roadw_<tile>.json`).
- **Measuring** (`engine/widthmeasure.py`, `POST /api/widths`) reads national orthophotos (`imagery_regional`, XYZ
  sources); map tiles draw roads at symbolic widths. A logistic regression learns each route's road from the pixels on
  the map line. A division is cut where the road opens up (a bend). Trees, shadows and built-up ends give low
  confidence; those take their neighbours' width. Without a photo that can be read, the widths come from the map's roads
  (`estimate`), marked unsure.

- **What reads the roads follows.** The tile facts carry the new widths along each road (`widths` beside `spec`), which
  `obj_to_kn5.mapped_road_features` gives the AI line as one piece per width; the Editor's objects are listed where the
  warp put their meshes.
- **Room.** A move ends before the place as near to another part of the route (a hairpin's other leg, the middle of a
  tight turn), and a widening is as much smaller as that room asks for.

- **Stages** (`kind: "layout"` with a name, a start and a finish) are finished after the track from its own tile parts (same road,
  rails and trees) with their own route, gates and AI line, and moved in as AC layouts (`track/layouts.py`: `models_stage<n>.ini`, `stage<n>/`, `ui/stage<n>/`).
  A finish before the start runs the road the other way. A stage that fails is left out,
  with its reason in the log. The Editor changes the track, not its stages.
- **The Editor's Guard rail tool** places one railing model along clicked points (`editorrailings.drawn`).

Limits: the stages and the warp are not tried in AC; parked cars stay where they were; guard rails skip bridges and tunnels.
