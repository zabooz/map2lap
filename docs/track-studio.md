# Track Studio blueprints

Track Studio is a workspace of its own in the left navigation, below the Editor. It keeps one working draft in the Map2Lap folder. The map pins of New track are independent of it.
Layout, Design and Fast Design share one editable project, the **Blueprint** (`.m2l.json`). Layout is the road workspace.
The [Editor](editor.md) works on installed tracks. Studio builds the road, terrain, scenery and export files locally from the blueprint.

## Project and undo

`ui/src/studio/useStudio.ts` owns the session. `project.ts` validates the version 1 recipe on file open, draft restore and
commit. Pointer moves preview a change against the layout at gesture start. Release makes one undo step and queues
an automatic draft save. Cancel restores the last commit. Undo and redo end any active drag before
moving through history. Opening another file or starting a new blueprint supersedes a pending track open and can also
be undone in the current session. Only the current draft survives a page reload.

`files/draftStore.ts` restores the current blueprint alongside the Studio assets. `files/draft.ts` sends the first drawing
and then only changed fields, rows, strokes or tiles to `/api/studio/draft`. Editing continues during a write. When the
server acknowledges it, the newest pending edit follows. `src/app/studiodraft.py` stores the pieces, revision and
binding to the saved blueprint together in one transaction in `library/studio-draft.sqlite3`. Replaying an acknowledged
revision is harmless. An older window cannot replace a newer draft. Reading streams a regular `.m2l.json`.

A browser draft from `map2lap.studio.layout.v1` moves to disk on first open when there is no disk draft. Small
drawings also have a browser recovery copy for offline edits and immediate reloads. A pending copy can supersede
only the revision it was editing or the preceding write in flight. Studio requests its save lock before changing
browser storage. Another window can see a drawing before its receipt arrives, so it checks the lock even for a
copy without a receipt. It displays the writer's copy without uploading it again. If the writer finishes during
that check and the copy changes, Studio reads the latest draft again. A new edit still checks the displayed revision.
Large drawings go directly to disk. When they have an unconfirmed write, Studio asks before the page closes.
If writing fails, the warning offers a retry.

A failed download never marks a draft as damaged. When the complete draft cannot be decoded, Studio retains
its revision. Before installing the first new edit it saves the previous contents as
`library/studio-draft-backup-*.m2l.json`. If SQLite itself is unreadable, a digest identifies the original file
and the backup keeps its exact `.sqlite3` bytes. A replacement needs a complete upload, a successful backup and
the expected revision. Studio shows the backup path in a toast.

After a conflict with another window, identical drawings with the same save binding can share the latest
revision. For different drawings Studio pauses automatic writes. **Keep both** saves the other window's draft
in the library folder and makes the latest local edit the working draft. A further change in the other window
requires a new choice. Transient failures still offer **Retry**.

**Save blueprint** keeps the file and a card with name, length and outline in the user's `library/layouts/` (`src/app/layoutlibrary.py`).
`files/kept.ts` knows which saved blueprint each step of the history belongs to and whether it
holds that drawing. So a second Save replaces the first, also after Undo went back past New. `guard` in `files/useFiles.ts` asks
before New, Open, My tracks or the generator replaces unsaved work. Whatever replaces the drawing passes through it. A file, an installed track or
the example can be had again and counts as unsaved only after an edit. **Open blueprint** lists saved blueprints and installed
routes or circuits without a saved blueprint under Studio, Map2Lap and Songs (`shelve`).

**Download blueprint** writes the same `.m2l.json` format. A project with its own files travels as one
`.m2l.zip` containing the drawing, its resource packs and any user-supplied library models. Built-in models
stay references. **Include ground pictures** shows the size before ZIP compression. Turning it off changes
only the download. The local drawing keeps all its files.

`files/read.ts` runs the normal Blueprint decoder in an embedded worker for large files, including disk drafts and
the JSON member of an archive. An installed track has its own reader. Both pass the checked survey extent and
the decoded road buffers alongside the drawing in one message (`measured/checked.ts`). The page can reuse them
for those same immutable parts. The checks never enter a file. Opening another drawing stops the pending reader.

On opening, a missing ground picture pack falls back to Studio ground with a warning. Fast Design's
**Remove** can restore only pictures present in the project. Missing road or scenery packs, damaged files
and library errors remain errors. Opening a draft with unavailable pictures leaves its disk copy untouched
until the first edit.

**Export & install** gives a drawing its place in Assetto Corsa. The next export of the same drawing replaces that track unless the author adds a
new one, which then gets a saved blueprint of its own. `studioinstall.replaceable` keeps tracks that Studio did not make, and those with
Editor changes or recorded lines. A new Blueprint cannot replace its source. Installing saves the drawing
as well. So **My tracks** can open the saved drawing of a track, which is as new as the installed one or newer.

A track whose name is taken gets a number, "Ridge (2)" (`studioinstall._called`). The drawing takes that name in all steps of its history
(`Kept.retitle`), so the name field, the list and the game agree. An installed drawing opens under the name of its track for the same reason.

`project.MAX_FILE` and `studioinstall.MAX_PROJECT` allow 256 MiB for one blueprint, including shaped land and painted paths.
Import checks the UTF-8 byte count before storing the resources. AC export checks it before building the scenery.
The same limit applies to the complete draft after each edit. A band can have measurements at any spacing.
The count of measurements sets no distance limit. The layout still supports 2,048 section points and
4,096 elevation marks. Each kilometre of a surveyed road needs at least one section.
`roadBuffers.ts` checks the preview grid before expanding sparse coordinates. Export counts the actual
rows, driving faces and paint buffers as it allocates them. Up to one third of the Editor memory setting
is available for these buffers, leaving room for overlapping copies during drawing or AC mesh packing.

## Generated layouts

`generateLayout.ts` builds an editable road locally from a variation number, a length in plan, a width and a choice of bends.
The variation chooses a bend count within the style's range unless the author fixes the count. It starts with a few long
legs and inserts new bends along them, reserving the grid straight and any crossing diagonals. Each turn becomes a circular
arc tangent to the adjoining straights. The sum of straight and arc lengths determines the final scale. The 3D distance also
includes the climb.

A crossing reserves two straight, level passes. `reachOver` sizes the span and `bridgeOver` cuts the bridge or tunnel into
the road as ordinary editable sections. A ramp with level ends needs 1.5 times the run of a constant slope at the same
maximum grade. Ramps take at most 8 %, however steep the hills are, because a short steep one has a crest that throws
the car off. The remaining road takes the other hills. With insufficient run or a zero grade, the generator makes a
route without a crossing. The generator also skips crossings for Ocean because the glass tube would intersect itself.

A generated track has the grid and the pits of a start area that was drawn: 20 places, 20 boxes beside the line, and the lane connected
to the road. `startRoom` says how much level, straight road that needs. The pits stand on the right, or on the left where another part of the
road comes too close, and a variation without room on either side is drawn again. All of it is stored in the layout and stays editable.

**Elevation profile** offers the profiles of the song routes, with the same grades (`elevationOf`). There the song decides where the road climbs, here
the variation does. A profile sets the grade, the hill count for the length and the trend. Moving one of these controls makes it Custom and
keeps the others. Every hill comes near the maximum grade. Mountain and Downhill follow their trend with a short counter grade in every
kilometre (`counter`), while Uphill and Downhill of the custom controls never go the other way. A lap has no trend.

Hill positions and heights use a separate random sequence. Changing the grade can change the layout when the ramps
no longer fit. The grade lock for subsequent edits is independent.
`TrackGenerator.tsx` previews that drawing without touching the draft. Accepting it calls `replace` once, including any chosen
Fast Design. The saved file contains the resulting points, curves, height marks and design, so it remains editable across versions.

## Views

The orange marker in the 3D view follows the pointer over the elevation graph. Leaving the graph clears the marker.
The plan adjusts its initial fit when the elevation panel takes up space. A manual pan or zoom keeps the chosen view.

The 3D view has the camera control of the Editor. `studioCamera.ts` runs the Editor's own `navigation.ts`: the held wheel turns around
the place under the pointer, a right drag carries the ground along, the wheel zooms to the pointer and WASD flies. Change a control
there, for both. In the plan `useCameraKeys.ts` pans with WASD along its axes. Camera movement leaves history unchanged.

On the first Studio visit after a page load, `offline.ts` loads the models, textures and ground picture index
from the local Map2Lap app. The release includes the files referenced by the built page for all three.
The browser joins parts of at most 64 MiB in manifest order, keeps the index and shares the model and texture
blobs with both workers for the lifetime of the page.
Drawing, switching designs, previewing and exporting GLB or
AC ZIP then work with the connection closed. A page reload needs the local app again. Direct installation
sends the finished ZIP to the local app so it can write to the game's tracks directory.

### Road references

`ui/src/studio/references/useReferences.ts` keeps the aids outside the blueprint and undo history. The 4.5 × 1.8 m car
follows a lane in the plan and in 3D, including grade and bank. Centring the 3D camera on it follows it until a camera
move or Fit. Street View uses the same distance along the road. The plan's **Aerial** layer and Street View need the geographic origin from
`import/metadata.ts`. Studio coordinates run east and south. `references/geo.ts` aligns the Web Mercator tiles with
the route's local WGS84 frame.

`ReferenceDock.tsx` shows the Street View marker locally. **Small window** and the Maps link open a
[Maps URL](https://developers.google.com/maps/documentation/urls/get-started) for the chosen location and heading.
**In Studio** uses the [Maps Embed API](https://developers.google.com/maps/documentation/embed/embedding-map)
with the author's own [key restricted to Maps Embed](https://developers.google.com/maps/api-security-best-practices#websites-with-the-maps-embed-api).
Only opening the panorama sends the key, location and heading to Google. The frame follows the marker when it stops moving.
By default, closing the panorama discards the key. **Remember key in this browser** saves it on submission in
`localStorage` under `map2lap.mapsEmbedKey`, scoped to the browser profile and origin, including the port.
Other pages at the same origin can read it. **Forget key** removes that copy and closes panoramas using it in other
windows at the same origin. The key stays out of the local server, drafts and exports. The detector never reads panoramas.

`references/aerial.ts` chooses one overview for the fitted drawing. A small plan fits in up to 80 full-resolution
tiles. Larger plans add a finer strip along the route, including the 15 m to either side used by the detector.
The strip uses the finest level that fits in 512 tiles. Moving closer scales this mosaic in place. Panning or
zooming beyond it can request additional surroundings. `photoQueue.ts` retains completed images and pending
requests for the drawing through view changes. Hiding the layer stops queued work.

The local server reads regional orthophotos on demand through `src/app/studiophotos.py`. The two same-origin
requests accept a tile key or a short run of crossings. Both share the raw imagery cache and the regional source
catalogue. Gaps in coverage can leave a view blank or a stretch without readings. Width detection uses the photos
alone. `engine/widthmeasure.py` learns the colour and texture of this road from samples near the centre line and
well outside it, fitting a fresh logistic regression for each window. Paired edge markings can separate a paved
shoulder from a lane. If contrast changes along the road, a stretch without a reading gets a second
look with its neighbour and on its own. Both estimates must agree within 50 cm (one 25 cm sample per
edge). They share the same pixels, so the extra proposals always require review. Existing readings
keep their widths and scores. The model and samples are discarded after the request.

In Layout the two plan handles resize a section like **Lane width**. **Detect road width** works on measured
surface roads of at least 9 m, skipping gaps, bridges, tunnels and authored lane transitions. The selection limits
both the survey and which results can be applied. `references/widths.ts` groups crossings about 3 m apart into
roughly 21 m stretches. Uncertain readings (below 0.7) start unchecked. Coarse imagery, a large change or an
off-centre road require review. The score measures agreement among crossings, not accuracy against a survey.

**Protect manual edits** keeps widths set at points and on sections. Whole-track width edits on located roads
set `roadWidthEdited`. Older files without this flag cannot identify a previous whole-track edit. **Apply** writes
the accepted widths into the existing band rows in one undo step and adds the source credits to the blueprint.
The profile, bank, centre line and lane count stay in place. `bankAcross` preserves how far an authored bank
transition extends when changing the width changes whether a band is uniform. Editing the drawing invalidates a
pending survey. Reference objects, photos and proposals never enter the exported meshes.

## Layout tools

The left panel holds the tools, the right one everything about the selection. **Draw** has the tools Points and
Freehand, **Edit** the tools Select, Move and Split beside the actions Merge and Delete. Groups always keep their place. What does not fit the selection is switched off, never hidden.
`LayoutBar.tsx` repeats sizes, repairs and quick actions for the current selection at the bottom middle of both views.
`useShortcuts.ts` gives each control its key, which the button names. `useShapeKeys.ts` holds the number keys for the shapes, so they
work with the right panel closed too. As in the Editor, the wheel turns the values of the bar
while Shift, Ctrl or Alt is held: length or radius, width and banking. One turn is one undo step.
**Select** is the resting tool as soon as a road exists: a click on empty ground clears the selection and a drag moves the plan. Only
**Points** and **Freehand** draw, and with either a click on the start closes the circuit, as **Close circuit** does. A section's width and banking set both of its ends, so its neighbours taper to their own values.

- **Split** (**C**) adds a point at the click and selects it for editing. A second click on either half of the same
  section selects the stretch between the two new points. A click on a different section starts a new pair.
  In **Select**, double-click the road or click once and press **T** to add a single point.
  All three actions keep the road's shape and require at least 1 m of road on each side of the new point.
- **Shift** and a drag slide a point along its two adjoining sections. **Along road** sets the position in metres.
  At the timing line, **Move start by** accepts negative distances into the closing section.
  `sectionBoundary.ts` rejoins a subdivided curve or uses the existing rows where no single curve fits.
  Height marks, paint and pit entries keep their places. Point settings travel with the point. In a taper, an
  unedited cut inherits the width, banking and lanes at its new position.
- **Delete** takes the selected section out. In the middle of a route a gap stays, at an end the route gets shorter.
  A circuit keeps its start and pit lane when the section is away from them. **Merge** fills the gap directly.
  **Points** and **Freehand** continue from the approach and rejoin at **Close**. **Open circuit** deliberately makes a route.
- **Merge** joins the selected section with the next one, or the two sections at the selected point. Beside a gap it lays new road.
  The dashed line in the plan already shows its course.
- `joints.ts` lists the problems: a gap, a joint that turns by more than one degree without a curve, a bend tighter than half the
  road width, and a place where the road crosses itself without a bridge or tunnel of enough height.
  `road.ts` records each run of folded rows and its tightest place. `joints.ts` joins continuous runs across cuts
  and the timing line, so the two entries of a roundabout can have separate warnings within a single section.
  `warnings.ts` marks the affected stretch plus five metres on either side in both views. The problems button
  opens the **Problems** tab and centres the next place. The list, the view and the elevation graph use the
  same position from `drawing.ts`. After selecting a row, the button and **N** continue from that place.
  Only a gap blocks export.
- **Fix bend** rounds the selected turn. **Make corner** gives it an editable inside radius. `localBend.ts`
  places cuts where the new curve meets the approaches. It stops at another fold, an existing arc or corner,
  a tunnel portal or the end of a bridge. A full bend repair in `bends.ts` is available for a single short
  turn with little room for cuts. A finished freehand stroke can also lose or move points at a tight tip.

Layout numbers and the terrain and relief fields in Design apply after 400 ms without typing. Enter or leaving
the field applies the value immediately. Escape cancels a pending edit. `StudioFields.tsx` drops unfinished
input when the selection or blueprint changes.

`usePlanGesture.ts` runs every tool in both views. A view supplies a `Space`, which turns pixels into metres. In the plan that is the
SVG scale. In 3D `StudioPreview.tsx` moves the pointer on a level plane at the height of whatever it grabbed, finds the road by ray and
draws points, handles and the edges of the selected section over the canvas (`PlanMarks.tsx`). A tool
takes its press before the camera controls see it. The left button never moves the 3D camera, and the held wheel always turns it.

Points and Freehand place the free end of an open road at zero metres, including when extending a measured
road. The `drawnEnd` flag moves with the pen. An explicit elevation mark holds its height when that end becomes
a joint. Older Blueprints without the flag keep the end height supplied by the neighbouring measured section.

## View bar and right panel

The Studio starts in 3D. `StudioViewBar.tsx` above the view groups 3D or 2D, **Fit view** (F), the switches for heights, terrain, vegetation and height grid, and
night preview. Fit view only moves the camera. The loaded scene stays. Whatever has nothing to show in the current view is greyed out. The chosen view is a browser preference.
**Vegetation** in the view bar hides plants and their shadows from the preview and skips them when selecting or erasing.
It works across tabs and leaves the Blueprint, the Fast Design vegetation layer and exports unchanged.
The right panel belongs to the selection. In Layout `SelectionPanel.tsx` shows **Road**, **Structure**, **Shape**, **Shoulder** and **Sidewalk**
in the same places for a section, a point and no selection. Without a selection, lanes, lane width, shoulder and sidewalk apply to the whole track.
Each edit changes the chosen field and sides of all eligible sections in one undo step.
Different widths show as **Mixed**, different surfaces leave all surface buttons unselected.
In Design the left panel holds **Shape terrain**, **Ground textures**, [Objects](#objects), **Runoff**, **Kerbs** and [Barriers](#barriers).
The right panel (`DesignPanel` in `StudioInfoPanel.tsx`) sets **Terrain**, **Relief**, **Start & pit** and **Road**. The Road heading
shows whether the controls set the track defaults or the selected section.
Below the view, Layout has **Elevation** and **Problems**. Fast Design has the elevation graph.
Design has the tabs **Transform**, **Brush** and **Elevation**. Tabs and tools follow each other.
Transform and Brush take up the tool, Brush the one held last, and a tool taken up brings its tab (`DesignTabs`, `inUse`). Graph and values lie in one grid cell and share height and
folding, so the view above never changes its size with a tab. Whichever is out of sight keeps its state. **Steepest** above the elevation graph selects the steepest place.
Shape terrain, Runoff, Ground textures, Groups and Delete share the fields in `BrushSettings.tsx`. Each keeps its own values, and what a brush does not have
is off. Beside the values are the textures, their mix and the colour of Ground textures (`ground/GroundLook.tsx`), off for the other brushes. With no brush in the hand
it is the tab **Transform** and has **Turn**, **Raise** and **Size** instead. A drag of a slider there counts from the saved layout, so several objects
keep their differences and it is one undo step. The block opens by itself when a tool is taken up. Brush size is the diameter, up to 100 m. Groups and Delete keep a radius.
Smooth starts at 5 m and remembers its own size. Raise, Lower and Flatten share a size starting at 40 m. Along road sets the width of runoff from the road edge, up to 40 m.
`ObjectLibrary` holds the keys of the object tools and the window of the library.
`selectionInfo.ts` makes the rows of both. Grades carry the sign of the driving direction. A selected height mark has its field above the elevation graph.

**Max grade** above the elevation graph locks the grade. It is off at first, and the blueprint holds the limit as `maxGrade`.
`grades.ts` measures the drawn profile, since a climb between two level marks is up to one and a half times as steep in its middle as
height over distance. A mark that is dragged, typed or added stops at the limit. A place that is too steep already may get gentler
but not steeper. Shortening the road is never blocked. Steep places show red in the graph, and **Flatten** lowers peaks and raises
dips by the same amount until all of them fit. The start keeps its height.

A strip on top of the elevation graph names the sections, with bridges and tunnels in their own colour. A click there selects one, and the
stretch under the pointer lights up.
The wheel zooms along the road around the pointer. The height axis fits the visible part of the climb,
including the profile between the marks. Shift with the wheel or the bar below moves along the road.
Alt with the wheel, or the wheel over the height labels, zooms the height axis independently. Drag the labels
to pan vertically. `elevationScale.ts` fixes the scale at the start of a drag, at most 25 cm per pixel or
10 cm with Shift. The upper edge of the panel sets the height of the graph, which the browser keeps.

**Point**, **Section** and **Whole curve** below the graph choose what a drag moves. A section rises with the hills on it, a bridge or tunnel
as a whole, and the road beside it runs back to its own height (`liftSection`). The selected section takes the drag where it begins on it, otherwise
the one under the pointer. The whole track rises as one, and the first or last point of a route
gives all of it a steady climb while the other end stays. Its hills keep their shape, as the climb is added to them. A road band
gets the change in the heights of its rows (`moveHeights`), since a mark only changes the road near it. The locked grade holds here too.

## Geometry

- A sampled section (`band.ts`) stores its centreline, heights and optional widths and banking. Splitting it
  preserves the directions at the cut and on the adjoining rows. Bézier handles change the sampled curve by
  the difference between the original and new handles. `corners.ts` keeps the samples covered by a wider
  corner so reducing the radius can restore them even after saving. **Reset elevation** clears their heights too.
- `layout.ts` owns ordered knots in metres. Plan X points right and Y points down, mapping to world X and Z with Y up. Each stable
  knot ID owns its outgoing section. A circuit closes from the last knot to the first when at least three knots exist.
- `curves.ts` evaluates automatic cubics, straight lines, manual Béziers, arcs and logarithmic spirals. Manual handles
  are offsets from their endpoints. Automatic neighbours match an explicit section's end tangent. Positive turns go
  right. A spiral stores the radius multiplier per 90 degrees, inverted for a tightening bend.
- `autoCurve.ts` gives automatic curves the room that the road needs: half its width and 2 m inside. Where one is tighter, its points turn
  their direction and its control arms change length, as little as it takes. The points stay in place and other curves keep their shape.
  Points closer together than a road can turn stay folded. The search starts from the plain curve in small steps, so the road does not
  jump while a point is dragged.
- A corner is a section of its own with two points, so heights, banking and export treat it like any other. Its curve
  stores `at`, where the legs meet, and the radius of the inside road edge. `corners.ts` works out both ends.
  Short legs reduce the radius in use and
  keep the requested one for later. The plan shows one point, and either end stands for the whole corner.
- `cut.ts` divides, deletes and joins sections. A project is one chain of points, so a gap is a section with the `gap` mark. It keeps
  its place in the numbering, course and profile, and `road.ts` passes the mark on so that no view draws road there. Delete freezes
  automatic neighbours and pins the heights at both ends. `tidy` joins gaps that meet and removes those at the ends of a route.
  `Knot.taper` keeps each piece's interval of the original width and banking transition through repeated cuts and reversal.
  `grid.ts` checks whether a circuit has a chosen grid or pit lane and whether the section carries its timing line,
  starting places, pit boxes or an attached entry or exit. Removing such a section or cutting out part of a lap without
  a chosen grid or pits opens a route beginning after the deleted section. Otherwise the gap stays in lap order.
  `drawing.ts` gives the pen a temporary open chain at that gap, then restores the original first point.
  Opening a circuit keeps the parts of each painted strip that still have road underneath.
  Merge restores the curve of a section that was cut. Any other pair becomes one Bézier with the same directions at both ends.
  With terrain or a design on, the ground and scenery still follow the missing stretch until it is closed.
- `arcs.ts` fits an arc to its neighbours, which keep their shape. An automatic neighbour, a gap or the end of a route leaves the
  arc free. One fixed neighbour sets the angle of a single circle. Two of them need two circles that share their direction at the
  join (`biarc`). The split keeps the tighter radius as wide as possible until the author pulls the arc, and a pull never breaks a
  joint. An angle entered by hand drops the fit and can leave a kink. **Smooth** or **Arc** once more brings the fit back.
- `settle` in `arcs.ts` runs after every edit, whichever tool made it. It puts corners back on their legs and arcs back to their
  neighbours, so the saved curve holds the directions it needs and draws without looking at the rest of the plan.
- `sizes.ts` gives a straight its length and an arc or spiral its radius by moving the section's end point. `smoothJoint`
  first fits an adjoining arc and otherwise bends the longer section. It rejects a repair that causes a new problem.
- `profile.ts` anchors height keys to a knot ID and a fraction of its outgoing curve parameter. The graph uses horizontal
  distance. A steady measured climb or descent uses the same end heights and mark interpolation as
  a drawing, including the ramps beside a lifted section. This also applies after extending the road when
  marks anchor the joins between measured and drawn sections. A measured dip or crest still
  travels with the rows of that section. Splitting and reversing remap keys. Moving the lap start keeps the
  original zero-height datum in place.
  The profile wraps across the timing line with matching grade. Resetting elevation sets all authored heights to zero
  in one undo step, preserving the positions of the height keys, the timing line and banking.
- `road.ts` calculates both edges and the 3D centreline length. Positive banking raises the left edge in driving
  direction, and the views mark the higher edge of the selection. The plan, terrain, height grid and 3D picking share the guide rows, including height keys and grade
  extrema. Geometry, picking samples, camera state and undo history stay out of the file.
- `pavement.ts` samples 16 strips across the asphalt. The longitudinal pitch is 25 cm, reduced to 10 cm
  at crests, dips and changes of grade or cross slope of at least one percentage point in ten metres.
  This matches the target spacing of [song tracks](music.md). The interior follows the profile between
  guides and the outer vertices stay on the shoulder chords. The WebGL preview limits extra rows to
  131,072 on very long projects and preserves all guide rows. The saved project keeps the curves at full precision.
  Above two kilometres, `studioPreview.ts` shows the guide immediately and `paving.worker.ts` builds the
  detailed road and markings. `previewRoad.ts` keeps only the latest pending drawing while the worker is busy.
- `heightMap.ts` supplies the centreline height range for the plan, profile and 3D preview. The scale stays fixed
  while panning and zooming. A constant height leaves the road uncoloured. Ascent and descent include the last
  section back to the timing line on circuits.
- The 3D height grid joins the centreline to a flat reference plane. It sits at zero or at least two metres below
  the lowest banked edge, whichever is lower, rounded down to whole metres. The switches for elevation colours
  and the grid are browser preferences, independent of the blueprint and undo history.

## Start and pits

`startPit.ts` owns the starting grid and the pit lane: their place on the road, their outline for both views, and what is wrong with them.
An empty layout begins with the tool **Start line**. One click lays the start area with its line there: a straight to the right with the grid behind
the line and the pits beside it. Its end turns it, and the next points go on from there. On a road
that is there, a click puts the line at that place.

- `grid` holds the number of places (20 in a new start area), the spacing of the rows, the columns (two without a value), and on a route the point with the line. A lap has its line at its first point, and closing
  a route makes the line that point. An individual grid (`grid.places`) can have its timing line inside a section.
  When a gap before an individual timing line is redrawn, the line keeps its position on the same road section.
  Intermediate splits keep their fractions of the lap length.
  Changing the car count keeps existing places. Changing the columns or spacing reflows the cars. Both keep the timing
  lines, splits and solo start. An open route extends behind the grid when necessary.
- `pit` holds the side, and the number of boxes and their place on the road where the author changed them. Until then there is a box for each
  grid place, and they stand beside the start line and move with it. `"none"` stands for a track without pits. Without a value a design adds
  pits of its own where they fit.
- Choosing **Left** or **Right** on a track with automatic pits puts them beside the line with their ends on the road (`joinedPit`). An end that
  finds no free place there stays loose.
- The entry and the exit are each on the road or loose. A loose exit is a problem, and on a lap a loose entry too. Nobody comes back to the pits of a
  route. Each way is drawn like the road: a click on the loose end takes the pen there, clicks add points, and a click on the road connects it.
  Freehand works from a loose end too. `wayPlan` hands a way to the tools of the road as a small road of its own, so bending, adding and
  removing points are the same code. Delete takes out the selected piece (`dropPiece`), and a right-click an end or a point. Its ends always keep the direction of the road and of the boxes.
- A selected piece of a way has the fields of a section: `laneModel.ts` shows it to the right panel as a section of the small road. On a bridge or in a
  tunnel, `wayHeights` gives it the height that the road it crosses needs, with even ramps on both sides.
  The author can set the free height, the slope and the grade of the ramps there (`Access.decks`). What is not set stays automatic. Steeper ramps are
  shorter. Gentler ones than those over the whole way need a longer lane.
- `laneLines` paints a white line along each edge of a way where it lies free. Where it runs into the road or the yard it has none. The lines are
  meshes without collision in both the design and the export.
- `grid.laid` marks such a start area. Its line has no point of its own, so the road is in one piece: it lies as far from the first point as the grid
  and the boxes need. `fitStart` grows and shrinks the area with them, and the line and the road drawn on from it stay. Closing the route gives the
  line its point.
- `growStart` makes a route with a point for its line longer behind its line as soon as the grid or the boxes need more room there. The line and the road ahead stay. On a
  lap `growLap` makes the straight longer where the grid or the boxes would reach into a bend: the bend moves away in one piece, and the first road
  behind it that leads back gets longer. It does so only when the grid or the pits are changed, and never makes the straight shorter.
- The entry and the exit on the road move along it when more boxes come too close to them (`followBoxes`).
- Everything is anchored to a section, as height marks are. `reanchorPit` keeps it in place when the sections change. An end whose road
  is gone becomes loose where it was.
- Bends, crossings and a grid that is too long are reported and never corrected. A problem does not stop the export.
- `courseSurface.ts` puts the line, the grid and the paved pits on the road (`RoadGuide.line`, `grid`, `pits`). Terrain, design and export read them
  only from there. `pits` is missing for the automatic pits of a design and null for a track without any.
- The ground of the boxes (`yard`) widens the outline of the road on its side with square ends. The ways are strips of their own
  (`pitWays.ts`), cut where the road or the yard is paved already. `joinedField` joins the distances to all of them, so shoulders, rails and scenery
  make room for the lane. Only a connected way is built, and the yard only where the boxes fit.
- In a corner of the outline two edges are equally near. `edgeField` takes the side from the edge that the place lies further beside. Otherwise the ground
  beside the square ends of the yard covers the road.
- The garages stand at the boxes, on either side of the road. **Pits & stands** hides the buildings, never the asphalt that the author has laid.
- `looks.ts` owns the styles of the gates and of the pit buildings, `plan.looks`. **Start & pit** in Design chooses each on its own from the styles of all
  designs, or none. Without a choice they follow the design. `RoadGuide.looks` carries them to `designCourse.ts`, and `designStructures.ts`, `designSigns.ts` and
  the collision of the pit wall ask the course (`gate`, `kit`), never the world. The texture key of a title board names its gate.
  When a Blueprint supplies a gantry (`looks.originalGate`), it is the default without a design. A style, None or a design replaces the whole
  assembly including collision posts. The grid owns the time lines and painted stripes independently of the model. A circuit has one board
  ahead of the common start and finish line, wrapping around the end of the lap if necessary.
- **Lanes** work like the width: for the whole track (`paving.lanes`, missing for the usual two) or for a point or section (`Knot.lanes`), `lanes.ts`. A point with
  lanes of its own and no width of its own gets that many lanes of the track's width. Between two points with different numbers `splitAt` opens and closes lanes at the
  outside, as fast as the width changes, so all others stay as wide as they are. An odd lane belongs to the way ahead. A single lane is shared: the road narrows evenly to it, and the line of the middle ends (`parted`). A cut inside such a stretch keeps both numbers of the place.
- `roadMesh` gives the lanes of every row (`split`), which `lineStrips`, `traffic` and the pictures follow. The picture of a design has two lanes in it. As soon as
  one place has another number, `designRoad` takes the same asphalt without lines (`bare` in `road_kit`), and for neon roads the picture of the most lanes. Its
  outer glow is missing where a section has fewer.
- `traffic.ts` writes one path per lane to `data/traffic.json`, for the traffic mode of song tracks ([music.md](music.md)). A lane pauses at gaps and where it is
  narrower than 2.4 m. Where it closes, `songMerge` names the lane into which its cars move, and `songOpen` the one from which it opens. The Play dialog offers traffic in Practice for a track whose `data/map2lap.json` has `lanes`. Lane count and width remain editable on every Blueprint.
- **Stand** there chooses the grandstand across from the boxes, `looks.stand`. A track without a design has one only if the author chose it. The land below a chosen
  one is level with the road (`standArea` in `terrain.ts`), because hills begin right beside a road. City, Space, Alien, Mars, Lava, Ice and Ocean share the standard one, the other designs have their own. Where another leg of the road is too close there is none.
  `scenery.ts` holds its rectangle and the strip up to the road free of plants, houses and stalls (`STAND_CLEAR`).
- A design's own grandstand names the track on the part `banner` and lights its rows from every glass named `lamp`. `studio_rules.py` measures the glasses into the
  `bulbs` of `songRules.json`: x, y, z of one lamp after the other. The preview, Blender and the AC script all read them through `lampPlaces` or its copy in
  `map2lap_studio.lua`. The preview lights only the twelve lamps nearest to the camera, AC all of them.
- A drawing without a design has the gates and pit buildings of Grand Prix (`bareCourse`), the latter only on pits of the author. They are the `facilities` of the
  terrain sites. `course` stays empty there, so strips, rails and land are those of a bare road.
- The start line of the export reaches over the boxes and the lane beside it. AC only counts a lap that crosses it between its two ends.
- `export/markers.ts` puts the cars on the drawn grid places and into the drawn boxes. Where the exit is loose, or on a lap the entry, they start on
  the grid and the export dialog says so. A grid that is longer than its road gets only the places with road under them.

## Road edges

A section can hold `edges` on either side for a shoulder, runoff, kerb, barrier and sidewalk. `edges.ts` owns these values.
**On** and **Off** store a section override. **Reset** deletes it and restores the original street or the design's choice.
A missing `sidewalk` keeps the original, zero switches it off and a positive value sets the clear width in metres beyond the barrier.
The default entered width is 2 m. Gaps and tunnels are skipped when setting sidewalks for the whole track.
The optional `sidewalkStyle` chooses concrete, paving slabs, cobbles or stone. On an imported Map2Lap road
`initialPaving` in `objects/initial.ts` retains the sidewalk and kerbstone materials even when every original slab has been replaced.
Concrete uses those materials when available. `verges.ts` assigns the chosen finish to the same pavement geometry in the preview and export.
**Roadside** in Fast Design (`dress.ts`) sets **Shoulders** and **Runoff** on or off with a width, the surface of the runoff, **Kerbs**, **Barriers** with
a type, and **Sidewalk** in Favelas and Morocco. What a section has of its own comes first, then these values (`fastDesign.edges`), then the design.
**Shoulder** and **Sidewalk** in Layout and **Kerbs** and **Barriers** in Design each choose Left, Right or Both on their own. The outer line of the shoulder can be pulled
in Layout (`EdgeGrips`). Runoff has one tool, the **Runoff** brush. `width` and `surface` of a section come from older layouts. They hold until they are painted over or erased.
The layout tools carry the values with their stretch of road, and Reverse swaps the sides.

- `roadBoundary` hands the entered edges to `vergePlan.ts` per stretch between two rows. An entered shoulder belongs
  to the road: it has its width on the whole of its section and runs out at 1:3 beside the neighbours. Between two entered ones the wider
  holds. For the runoff and everything automatic the narrower strip applies at a joint, so a wider one grows at 1:3 inside its own
  section. Terrain, plan and export all use these rows.
- `roadEdges.ts` finds the road and pit outline for both the terrain and the plan. `EdgeBands.tsx` draws the shoulders and entered
  sidewalks in Layout. A red line marks a lack of room beside another leg, inside a bend or against an imported building.
  `edgeState.ts` supplies section defaults and wall clearances from the terrain worker for the current road only.
- The automatic shoulder is asphalt, 1.8 m wide in a design and none elsewhere. Choosing a surface for it lays one of 1.8 m. An entered surface starts behind the shoulder, or behind the kerb
  where that is wider. It uses the design's own ground where that suits the
  name, otherwise the Alpine scans. City and Space decks widen by the entered runoff.
- A kerb needs no strip. It leaves 12 m free around the start and the outside of a pit lane.
- From the asphalt outward the order is always shoulder, runoff, barrier, sidewalk. A part that is off takes no room, so the next one moves up: with only the road left,
  the barrier stands beside the asphalt. Its panels leave half a metre free there, because a straight panel would otherwise cut into the inside of a bend.
  A thin barrier stands on the last of the shoulder, tyre stacks on ground of their own behind it.
  Without a barrier the sidewalk begins there instead.
- With guard rails in the design, a barrier is that rail at the outside. City and Morocco have a wall of their own, Favelas only at its lookouts. A section of Favelas that asks for a
  barrier gets a rail before the sidewalk. Tracks without a design get a plain concrete wall. Off removes the barrier on that side and leaves the sidewalk.
  A type chosen in Fast Design stands on the whole track and takes the place of these walls. All its models are in `barrierModel`, which takes the steel rail of Grand Prix for Favelas and Morocco.
- A sidewalk has a 15 cm curb (`1KERB_`) and a level, driveable top (`1ROAD_`). Song tracks keep their higher curb.
- Entered edges belong to the road. They ignore the **Roadside** switches of a design, and scenery keeps off them.
- Files from before the switches were split have one named `edges`. `decode` in `project.ts` turns it into the four new ones.
- Asphalt exports as `1ROAD_`, gravel, grass and kerbs under their own AC surfaces, the shoulder included, and concrete adds to `1WALL_studio`.

## Barriers

**Design → Barriers** offers a guard rail, a concrete wall, tyre stacks and a catch fence for all three placement modes.
**Section** stores the model as `barrierType` on the chosen side. An explicit type replaces any automatic wall or rail on that side.
The support for a rigid model extends through the last post so a continuing sidewalk can taper back in the next section.
**Reset** clears the type and the switch together. An untyped On still uses the normal barrier of the design or a plain wall.

The drawing modes store the same model keys as the `fill` of a `guardrail` stroke. **Follow road** anchors both ends to the road and measures
the offset from the shoulder. Its minimum depends on the panel depth. **Freehand** takes a drag or a series of points. Enter or a double click finishes the line.
The two views share the same gestures and handles. The Runoff eraser acts only on painted ground.

- `brush/guardrails.ts` retains the full editable line, including on a lap across the start. A rail following a road
  skips gaps, bridges and tunnels. `brush/railPanels.ts` fits posts to the finished land and checks each span against the
  road and pit lane. The plan shows the resulting continuous runs. A line with no panels stays editable as a red dashed guide.
- The terrain worker and `export/scene.ts` both use those panels, including their shared joints for the AC collision walls.
  A drawn line belongs to the author. Changing the section barrier or hiding the Fast Design barrier layer leaves it alone.

## Painted ground

**Runoff** in Design paints ground beside the road with **Along road**, **Freehand** and **Erase**. Painted ground is an area: everything up to
the entered width beside the stretch, so the inside of a tight bend fills up. Pieces of one surface that touch grow together, and a later
stroke covers an earlier one.

- `brush/layers.ts` lists the stroke types with their surfaces and widths. A new kind of ground is a new layer
  there plus the code that builds something from its areas.
- `strokes.ts` keeps what the author did, in order, as `strokes` in the project. An end of a stroke along the road is a node and a
  fraction of its section. A freehand point also stores its distance from the road, so everything moves with the road. A freehand stroke that reaches further than
  45 m from the road moves as a whole. `reanchor` finds a new place at the nearest road for strokes whose section was deleted.
- `area.ts` turns the strokes into outlines. `areaField` counts lines to tell inside from outside: at a pointed corner two lines are
  equally near, so the side of the nearest one says nothing.
- `terrain.ts` lays the outlines into the triangulation, and `paintedGround.ts` takes the painted triangles out into a mesh for each surface.
  On measured ground, `measured/outlines.ts` splits only the faces crossed by an outline. A new point lies on the original plane
  and each unpainted fragment keeps its source tile, picture and tyre surface. Both sides share their vertices, so there is no gap.
  Preview and export use the same meshes. After any cliff sorting, both check triangle centres only inside the bounds
  of painted loops. The fringe reads nearby runs of unpainted faces in order, including neighbours of long edges
  that extend beyond the loop. The other indices and tyre surfaces pass through together in contiguous runs.
- **Height** belongs to each stroke. Road level brings the strip to the height of the nearest road edge, including its banking. The bank
  starts at the outer edge of the strip. On measured ground it blends back into the stored surface without changing the height map or
  erasing brush edits. Follow terrain (`drape`) leaves the underlying heights in place.
- The strips of a design end where painted ground lies beside the road, and scenery stays off it. Only the feet of a gate may stand there. Rails go around it:
  they stand behind its far side, up to 60 m away, and lead there at 45 degrees. Where the paint reaches another stretch of road they leave a gap.
- **Erase** also ends the strip that a design or an older section lays beside the road (`clearedAreas`). The strip goes in its whole width wherever the
  eraser touches it. Shoulder, kerb, walls and footways stay. Bridges have a shoulder and no painted runoff. Painted runoff ends in a ragged strip
  over the ground outside (`fringe.ts`), which has no grip of its own.
- `useBrushGesture.ts` serves both views. In 3D it paints on the land under the pointer. A press beside the land moves the camera.

## Objects

**Objects** in Design holds what the author places by hand from the library of the [Editor](editor.md): **Transform** (T or V), **Insert** (Q),
**Copy** (C), **Delete** (X) and **Delete brush**, in 3D and in 2D. One click, drag or turn of the wheel is one undo step.
Transform is in the hand whenever no other tool is (`tool === "select"`). A click selects, Ctrl adds more, and a drag moves an object. A drag beside one draws a rectangle,
so in the plan the ground moves with the middle button, WASD or Pan. Shift, Ctrl and Alt with the wheel turn, raise and size the selection, and Ctrl with Alt tilts it. A click still reaches the road and painted runoff.

- **Strength** of the delete brush is the share of the objects under it that a stroke takes, also of a Fast Design's own trees. `thinned` in `objects/stamp.ts` lets each object
  draw its lot from its number and the seed of the stroke, so what is marked is what goes. The next stroke draws anew and thins out the rest.
- `objects/objects.ts` keeps them as `objects` in the project: the library models once, and a row per object with its place on the map, turn, raise and size, and its tilt and lean where it is not upright. A layout
  holds at most 20,000. The browser drew and exported that many of 40 models without a slow picture (Radeon 8060S).
- A layout names an imported model by the hash of its package and one of our own by its name, such as `map2lap/birch` (`refOf`). So the preview and both exports show the
  current version after an update. An import is never replaced.
- **Tilt** tips an object forwards and **Lean** to its right side, over its foot (`objects/frame.ts`). Its height stays, so a rock on its side goes into the ground until Raise lifts
  it. In a group each object tips over its own foot. The foundation of a house stays level. Models, outline, clicks, the walls that cars hit and the check for the road all use the
  tilted object.
- An object stays at its place on the map when the road moves, and its height counts from the ground. A building of a design goes into the slope with the walls it has below its floor. One of City or the library stands on the high side with a foundation below.
- `objects/place.ts` puts them on the finished land for the preview and both exports alike. It hides an object that the asphalt runs through, that stands in water or
  beside the land. Hidden objects stay in the project, count in the panel and come back when their place is free. Below a bridge and above a tunnel they stay if they fit.
  A model that begins 4.5 m or more above its foot, such as the footbridges of City, may also stand over the road and counts from the asphalt.
- `objects/clearance.ts` checks the trunk of a tree, actual collision walls where available, and a rotated rectangular footprint for other models.
- The coastal rocks of Amalfi and Ha Long stand at the waterline over submerged ground. Moving one ashore seats it on the land.
  `objects/rocks.ts` cuts the inside of a tunnel out of each rock, including the space above both shoulders. Fast Design and Transform
  use the same cut. The Blueprint keeps the original model and its placement so moving it away restores the whole rock.
- `objects/glbModel.ts` turns a library model into the parts of the Studio kit, so all copies share one mesh. A model that the library no longer has shows as a box.
  The export names it and stops.
- In AC the models stream with the scenery. A model imported with collision adds its faces to `1WALL_studio` at each place, which `export/scene.ts` limits.
- `terrain.worker.ts` answers a change of objects alone without planning the scenery again. The view asks for the next one after the answer, so a drag never queues.
- `objects/footingChanges.ts` compares the old and new ground triangles and road rows, including bridge decks and pit lanes.
  A placement can keep its height and clearance only when its model and pose are unchanged and its whole foundation misses both changed areas.
  A new surface without matching terrain pieces gets a fresh survey. In the preview, `scenery.ts` indexes the
  brush's face blocks for both the forest and hand placements. A block can include cliffs kilometres apart.
  Its occupied cells narrow the search and a shared mask selects nearby triangle pairs. Each face is still tested
  in mesh order with the current heights, slopes and ground weights. The worker releases obsolete queries as
  soon as the replacement surface has taken any compatible brush bounds.
- With the terrain off, as Layout starts, they are not drawn.
- `objects/generated.ts` lets the same tools take up single objects of a Fast Design. A click finds them by a negative number. Moving, turning, raising
  or sizing one makes it the author's in the same undo step, under the key of its model. A redwood with its trunk and an oil pump with its moving parts are one object.
- `cleared` in the project lists the places of objects that were taken up or deleted. `clearOf` leaves them out after planning, together with what would stand in a
  building of the author. It holds at most 100,000 (`MAX_CLEARED`), so that a forest can be thinned out. Reserving a place before planning would shift every later roll and move the whole landscape. Another design or variation empties the list.
  Opening a file is no such change and keeps the list of the file.
- A taken-up house goes into a slope by the rule of `scenerySites.ts` and gets no slab, wherever it is moved. Only City puts its houses on one. A house of the
  library has no base of its own and keeps its foundation.
- **Groups**, a tab in the library that **Insert** opens, paints an [object group](../GLOSSARY.md). The ring shows what a click plants, a drag paints along its path, and a stroke is one undo step of at
  most 2,000 plants. They become objects of the author like any other, so nothing remembers the stroke.
- `objects/strew.ts` plants the stroke in `terrain.worker.ts`, since only the worker knows the road, the water and every other object. `scatter.ts` of the Editor does the mixing.
  A plant keeps the spacing to all visible objects and stays out of houses.
- `objects/requests.ts` has one stroke on its way at a time: a newer preview replaces a waiting one, and a finished stroke is always answered. Its plants stay in view as a
  preview until the author's objects are drawn with them. Undo before the answer takes the stroke back. `objects/useGroupBrush.ts` adds the answer to the layout as it is by then.
- The grandstand is taken up and deleted like a house. That sets `looks.noStand` instead of a place in `cleared`, because the grandstand moves with the road and
  would come back. Another choice under **Stand** brings a new one.
- Each barrier panel of Fast Design is one object, including both ends of a tapered guard rail. `objects/panel.ts` keeps its fitted axes and both
  contact ends in local coordinates on the object row. Transform and Copy apply the same change to the model and its AC collision. Panels still
  in place keep their shared posts. The collision surface stops at a removed panel.
  After street openings split a run, an isolated panel can end up perched on a cliff. Studio hides the panel and its
  collision when both feet and the ground midway stand more than a panel height above their verge and even the
  collision toe hangs in the air there. The site stays numbered for saved edits.
- Lamps, gates and pits follow the road and cannot be clicked. What floats, leans or stands over the road can only be deleted.
- A house of another design than the chosen one gets panes that shine by themselves in AC, since the rooms behind windows belong to the design.

## Ground textures

**Ground textures** in Design paints on the land: the six grounds of **Base ground**, or any texture of the Library, each in its own colour or another. They are chosen
below the view. A new colour shows on the tile of its texture. They change the look only. Grip and shape stay with Runoff and the
terrain.

- A stroke names a ground (`sand`) or the id of a Library texture, and `#rrggbb` behind it for another colour (`textureOf` in `ground/strokes.ts`). `groundPictures` in
  `offline.ts` cuts the grounds out of the pack of the designs, so they need no Library. A colour is a texture of its own in the export and shares the relief.
- Studio keeps no copies of the others. `ground/library.ts` reads a texture from the server (`/api/library/materials/<id>/colour` and `/normal`) when it is
  chosen, so imported ones work too. The project holds only the ids. A track can have 16 of them, about 11 MB each on the graphics card.
- `ground/strokes.ts` keeps the strokes in the project as `ground`, in world metres. They stay where they are when the road moves.
- With **Mix** a stroke spreads two or three textures (`mix`) in patches of about `patch` metres. `ground/patches.ts` works them out from the place in
  the world alone, so preview and export agree and strokes beside each other fit together. More than three would leave no room for the land in AC.
- Repeats do not show. AC shifts every texture from place to place by CSP's tiling fix (`tilingFix*` in `export/kn5.ts`), and the preview does the
  same with `stackedVariationShader`. CSP has a noise of its own, so the shifts lie elsewhere in AC.
- `ground/mask.ts` holds the preview's picture of the shares. While a stroke grows, only the ground beside its newest bit is laid afresh. Up to 512 m of painted land have 8 pixels per metre, more has fewer. The export does not use this picture.
- `ground/pieces.ts` cuts the land for AC only on export. Its ground shader mixes four textures per material, those of the design included.
  Only faces under the brush leave the land. They go into squares of 256 m, the size of a Map2Lap tile, which halve down to 32 m where that leaves
  out enough unpainted land. Where more than four textures meet in a square, the faces with the same ones share a piece (`grouped`). A texture
  counts on a face from 1 m², or a tenth of a small face. A face that shows more than four on its own is cut in two first, together with its
  neighbour across the longest edge, until its sides have 8 m (`refined`). So the land stays closed and keeps its shape. An edge on the rim of a
  mesh is never cut, since the mesh beside it would not know. What still does not fit is dropped, the weakest first.
- Helpers (`helper.worker.ts`, shared out by `team.ts`) draw the pictures of the pieces (`ground/bake.ts`) and pack large files (`export/squeeze.ts`).
  The export worker starts them and they end with it. As many work at once as **CPU usage** in the settings allows (`cores.ts`, as in a build). If
  none can start, the export worker does it all. Every packed part is unpacked again and compared, because fflate 0.8.3 gets some data wrong.
- Each piece has a picture of its shares with 25 cm per pixel (`PX_PER_M`). It only says which texture lies where. The scans repeat over it at
  their own size and bring the sharpness. Over the scans of a design the light is a second picture with the pixels of the land. A runoff, and land
  with colours only, need the light as finely as the paint. All pictures repeat from the corner of the land, so the scans lie in the same phase in
  every piece and around it.
- The brush paints the runoff too, that of the design and of the **Runoff** brush. It keeps its name and so its grip. Road, shoulder,
  kerbs and the strips of bridges stay as they are. In the preview `coat` adds the paint to the material of such a mesh (`paintable`). For AC
  `paintedRunoffs` cuts it like the land, and the unpainted rest takes the same shader, so no seam shows.
- Upright cliffs and the Blender export do not take painted textures yet.

## Measured terrain

The optional `heightMap.tiles` array in a Blueprint stores the initial land. `sculpt` holds the changes made with
the terrain brush. The survey is immutable, so undo, redo and a change of design can share it. The elevation
scale on screen lives in `heightMap.ts`. Survey storage lives in `measured/map.ts`.

- Each tile is a Base64 block headed by the uncompressed length and CRC32, followed by raw DEFLATE data.
  The eight little-endian 32-bit words in the decompressed header give X and Z as floats, then the sample
  spacing in metres, cell counts across and down, numbers of extra position components and indices, and version.
  Float32 heights in row order come first, followed by extra Float32 XYZ positions and Uint32 triangle indices.
  Version 2 adds one grip byte per extra triangle. Both versions end with one byte per grid cell.
- Cell bits 0–1 select halves along the NE–SW diagonal, bits 2–3 along NW–SE. Only one diagonal may be active.
  Bits 4–5 and 6–7 give the wheel surface of the first and second half respectively. Grass is 0, road 1 and
  gravel 2. Unused halves have zero grip bits. Version 1 has no extra triangle grip bytes. A missing code defaults
  to grass. The reader checks lengths and indices before accepting a tile.
- `import/survey.ts` measures every metre on a 1 m grid. On a 2 m grid the intermediate metres follow the exact
  triangle, so the file can omit those redundant values. A portal edge between metres keeps its own vertices.
  Physical surfaces come from the collision meshes, including stitched pieces with ground materials.
  `import/horizon.ts` keeps up to 2 km of coarser ground from the boundary of the detailed tiles and fits
  the new side of the join to the detailed edge. Its outer boundary can cut through a coarse triangle.
- `import/footprint.ts` separates the carriageway from the underlying ground before saving the tiles.
  The generator uses the centre of a cell and a metre of margin for tyre contact, and 20 cm for the picture.
  The separate Studio road carries its own asphalt. Beneath it the ground takes grass or gravel from the adjacent
  verge. Crossing streets keep their own surface, including those under a bridge. A mapped tunnel may use a
  separate deck or lie directly on the ground. Only a separate deck leaves the intervening ground untouched.
- `tunnelTube.ts` checks the surveyed height at each tunnel row. Where the ground would enter the tube,
  the opening follows both walls. Soil covers the cut between the portal frames and stops at any upper
  road. It uses the tile's ground material and the regular brush samples. Any intervening mountain stays
  over the roof. The cut and cover belong to the current terrain mesh, so moving the tunnel or undoing an
  edit reveals the same saved triangles. A moved bridge clears ground reaching its new slab.
- The coarse bed in the preview sits below all measured road facets, including dips between the two kerbs.
  Only the driving surface and the surrounding terrain supply tyre contact to the export.
- Optional `heightMap.paving` holds the visible outlines of paved side streets and paths. `import/paving.ts`
  removes the moving road from the asphalt, cobble and concrete masks before adding path paint. Within the
  old road footprint a path needs both paint and a mapped path at ground level. This preserves a crossing
  without extending it onto gravel or down from a footbridge. Each occupied 256 m
  tile uses the same compression and checksum as the survey. Four Int32 values give the version (1), west X,
  north Z and pixel width. Each row then gives a Uint16 edge count and pairs of Uint16 columns [start, end).
  An empty list means no paving. Without this field, older drawings use the limits of the tyre surfaces.
- The original photos already show these streets. Without photos or under **Keep terrain**, the preview samples
  a signed distance field and AC uses the normal ground paint mask, area-filtered from the saved pixel spans.
  Strokes cover that paint and erasing reveals it. **Generate terrain** replaces the whole surveyed base.
- `measured/reuse.ts` checks both the former and current road edges. Where a large survey tile overlaps an edit,
  smaller boxes can prove its nearest road is unchanged. For plain uncut faces, a changed distance alone leaves
  the triangles intact only if every point is farther from the road than the longest face span. Such an edit
  refreshes bridge and tunnel clearances. Independent pit lanes require a separate check of both signed fields.
- The grip byte travels with the triangle through clipping, cliff refinement and paint. Both halves of a split
  face inherit its value. `export/grip.ts` groups the indices into `1GRASS_studio`, `1GRAVEL_ground_studio`
  and `1ROAD_ground_studio`. Only numbered `1ROAD_studio` meshes define the width of the AI line.
- The 256 MiB Blueprint limit includes the survey. `project.ts` validates the height map once per immutable
  object. Photos and model files are separate resources.

## Shaped terrain

**Shape terrain** in Design raises, lowers, smooths and flattens the land for as long as the mouse is held. The project holds the result as a height map
(`sculpt`, see `sculpt/relief.ts`), not the strokes, so an edit costs the same after five minutes of shaping as after five hours.

- The map has a node at every metre a brush has touched, in tiles of 64 m. A node holds how much of the land is shaped there and the height that belongs
  to this share. The rest follows the landform. Shaped land stays as it is when the road or the landform changes, and runs out into the rest at its rim.
- Tiles are never changed in place, so undo steps share them. In the file a tile is compressed text, about 2 to 3 KB.
- `painter` lays a stroke straight into the map and shows it at the vertices in sight. Release puts the same map into the layout, so nothing is worked
  out again. `shapeTerrain` only reads the map, before the water, tunnels and bridges take what they need.
- Under the mouse the page first cuts the shown land finer around the brush (`finer.ts`). On its own triangles of ten metres a brush would drag the land
  beside it along, and that would jump back on release.
  The worker records the XZ bounds of blocks of vertices and triangles. The mouse looks up only the blocks that reach the current tile
  and shares their 16 m squares between ray picking and the normals of adjacent faces. During a stroke the page sends only the moved
  positions and their ring of updated normals to WebGL.
- On release and undo the worker compares the shaped surface with the one the page has. With unchanged indexing,
  XZ positions, tile boundaries and brush limits, `groundPatch.ts` returns the changed heights, normals and soil
  colours. Include every vertex touched while dragging, even if its final height stayed the same. Each normal
  takes all adjacent triangles in their original order. Only pictures sharing a moved vertex need new bounds.
- Shaping a previously untouched spot may add finer triangles. Rebuild the mesh in that case, when a cliff
  changes the order of faces, after a temporary subdivision under the mouse, or when a newer edit overtook
  the result. A new layout, terrain width or design also needs the full mesh. A large edit falls back to the
  full mesh before its neighbourhood takes more memory than the upload saves.
- `finePoints` gives the mesh more vertices where the shaped land bends, 60,000 at most. The worker returns this finer land with the trees on it.
- Raise and Lower move the land by metres per second. Smooth and Flatten bring it closer to their aim by time and by the way of the brush, so one fast
  pass leaves an even strip.
- The road and its first two metres never move. From there shaped land differs from the landform by at most 3 m per metre (`liftOf`). A road that is
  moved into a hill cuts through it. A road in a tunnel is no limit, so a hill can go over it.
- Layouts from the first brushes hold strokes. `convert.ts` lays them once on opening.
- Space has no land to shape.

## Pictures for AC

The export worker draws PNGs and sends them to `/api/studio/textures` (`export/dds.ts`, `src/app/studiotextures.py`), which returns them as BC7
DDS with all mip levels: a quarter of the graphics memory. Finished ones stay in `cache/studio-textures`, part of the build cache and its limit.
Leaves come back as BC3 of the same size, with their alpha all or nothing in each level: averaged, AC would draw far crowns as a screen door.
A picture whose sides are not multiples of four stays a PNG. If compression fails, the export keeps the original PNGs
and includes the reason in the result.

`export/kn5.ts` assigns each distinct project image one `studio_sheet_…` name across the track KN5 and
the model KN5. Only byte-identical sheets share a slot. Public kit names stay available to CSP selectors.

## Bridges and tunnels

A section lies on the ground, on a bridge or in a tunnel (`structure` on its first point). **Ground**, **Bridge** and **Tunnel** under **Structure** switch
it. **Split** lets you change just part of the section.

- `bridges.ts` finds the places where the centre line passes over itself. The upper road needs 5.7 m above the lower one: 1.2 m of
  deck and 4.5 m of headroom, plus the tilt of both roads. A tunnel of the usual height needs 6.5 m: 6 m of tube and half a metre of ground.
- `decks.ts` brings the height that is missing. **Bridge** leads the selected section over the road that it crosses, **Tunnel** below
  it. Only that road moves, by no more than it takes, and its ramps end before the other pass. A long section is cut to the stretch
  over the other road, its verges and bank. A piece already cut to about that size keeps its ends. **Make bridge** in the bar moves
  the upper road and **Make tunnel** the lower one, or the selected one where both are level.
- Ramps take 8 %, or the locked grade. They get steeper where the road between two crossings is short, and where the road climbs by itself:
  there a ramp adds up to 4 % to it. Without 15 m of room for
  them the section changes without its heights, and a notice says so.
- **Height** is the free height inside a tunnel (`Knot.clear`, 5.5 m without one). It holds for the whole tunnel, whose tube, portals, lamps and
  cover follow. Where it passes below a road it sinks by what is missing. A bridge is raised with **Section** below the elevation graph.
- **Slope** and **Ramps** change the climb from end to end and the steepest place of both
  ramps. They replace the height marks on the bridge and its ramps. All other marks stay.
- `terrainField.ts` gives two sets of edges. The whole road (`nearest`) keeps trees and houses away. The road on the ground
  (`road`, `outside`) shapes the terrain and is capped at both ends of a bridge as at the end of a route.
- `terrainClearance.ts` holds the ground 5.7 m below the deck, rising at 1:2 beside it. Next to a road on the ground it falls no faster than
  1:1.5, which forms the banks at the ends and leaves the lower road at its level.
- `vergePlan.ts` gives a bridge a one-metre shoulder, or that of the design, and a parapet. Barrier Off removes the parapet. Strips on
  a bridge are separate meshes with the prefix `bridge_`, so `terrainSampler` never takes a deck for the ground below it.
- `bridgeDeck.ts` builds the slab, the abutments and a pier about every 30 m. A pier that would stand on a road moves aside or is left
  out. Decks in Space have none. Piers and parapets collide.
- A tunnel leaves the ground alone in the same way (`off` marks the rows of both). The hill stays as it is, and where it is too low
  `terrainClearance.ts` fills it up to half a metre over the roof, falling at 1:2 to both sides.
- On measured land, these limits stop at the original landform. Shaping the ground uses the same limits
  until its vertices, the landform or a nearby structure change. Bridge and tunnel limits are independent.
  An unchanged tile can keep them even when a new cut elsewhere shifts its vertex indices.
- `tunnelTube.ts` brings the ground over the lining up to the back of each portal frame, even on a short tunnel.
  The high rim sits inside the frame. Close samples across that rim stop a triangle from reaching down to a corner
  of the road. A retaining wall above the tunnel stops at the soil over its roof. The lining and portals collide.
  Ceiling lamps glow and light the road in the preview. In AC they only glow. A tunnel in Space is a free tube.
- Before fitting shoulders and runoff, `roadEdges.ts` reserves room for the whole approach bank on the road and pit lane.
  This wider clearance keeps the upper runoff away from the lower road while the ground closes over the roof.
- The view draws the edges of a tunnel through the hill, and the plan dashes them.
- Pits, design tunnels, arches, lamps and guard rails stay off bridges and tunnels, and everything tall stays off the road below a
  bridge. A start or finish gate is left out inside a tunnel. Trees and houses may stand on top of one.
  The Ocean tube follows the road without regard to a second level, so two tubes cut into each other at a crossing.

## Terrain

Design opens the 3D landscape. Returning to Layout from Design or Fast Design shows the grid and hides the ground.
The Terrain switch brings the landscape back. The plan projects the same landscape beneath the drawing with five-metre contours.

- One preview belongs to the open Blueprint. Layout prepares the ground in the background on opening and after a completed edit.
  While the ground is hidden, intermediate pointer positions only update the road. An edit during the first terrain cut can reuse
  the tiles and pictures while skipping the old scene. Hiding terrain retains the worker, the scene and its GPU buffers in both views.
- Once a survey is ready, `terrainStart.ts` lets the same preview worker prepare its ground while the
  pictures are packed. A port carries the measured tiles. The model library stays compressed until the
  converter has stored every resource and handed over the IDs. The worker checks the tiles, edited
  edges and IDs again before drawing. Cancelling or failing to open the drawing discards the worker.
- Moving a point can stop the first hidden build as soon as the road changes. If Escape restores the saved
  drawing, the view keeps a cut that already finished or asks the worker to resume the cancelled one.
- Each time the land comes into sight, three waves spread from the road outwards (`studioReveal.ts`). A flat net needs only the road
  and the width of the land (`landNet`). The worker sends the heights of its points (`netHeights`) before it plans the scenery, and the net
  takes the shape of the hills. The finished land then covers it by `verge`, the distance of each vertex to the road, and the scenery follows cell by cell. The land can be
  worked on from the moment it arrives. **Keep terrain** and **Generate terrain** change over the same way, and so does another design: the old land opens from the road
  onto a net of its own shape. Reopening unchanged land replays the net with its saved heights. After a visible edit the worker
  can sample just the net on the finished landscape.
  For other edits and for reduced motion the last picture stays visible until the replacement ground can draw.
- `previewGround.ts` prepares the view bounds of the whole terrain and each photograph in the worker.
  A surface without soil normals gets the same indexed lighting as Three.js, including the preview bed.
  Those lighting values move directly into the view while the worker keeps its original surface for editing.
  Only the occupied ranges of terrain and brush arrays move to the view. The worker keeps its cut for later
  edits, and shared brush and mesh vertices remain shared in the view.
- `studioUploads.ts` batches new materials, scans and model atlases for the visible camera. `studioBuffers.ts`
  uploads large vertex and index arrays in pieces, preserving the original triangle order, material groups and
  CPU arrays for picking. The road guide stays visible while new pavement arrives. The net waits for the whole
  surface before opening. Later brush updates send only the changed ranges, including changes made during upload.
- **Road** in Design sets one of ten surfaces, a tint and the lines. `plan.paving` holds the track defaults and the lane count.
  `Knot.paving` on the outgoing section can override the surface with its tint, the lines, or both. Each Reset clears just that choice.
  Cutting a section copies its finish to both halves. Reversing the route keeps the finish on the same piece of road.
  `roadSections.ts` keeps appearance edits separate from the fitted road so that paint changes can reuse the land and objects.
  `sectionScans` and `roadMarkings` serve both the preview and the export. An imported section keeps its road pictures
  when only its lines change. A design uses its unmarked scan for custom lines. For neon roads
  `songcassette.road(lines=False)` supplies the same enamel panels without the light strips. The new lines replace
  those strips while the road keeps its lighting. Reset brings the design picture back.
  The author's surfaces come from `surface_kit` in
  `tools/studio_scenery.py` without lines and lie in metres from the middle of the road (`RoadTile.across`; `uv1` in the preview). `lineStrips` lays the lines
  as strips of paint two centimetres above the deck, in the preview and in the export (`road_lines`). They keep their width and have no grip of their own.
  Measured surfaces retain the grip of each triangle even when the picture changes.
- `landscape.ts` defines the optional version 1 terrain settings. They include the margin around the road, the width
  of the transition to natural ground, the landform, hill height, hill size and variation seed. Opening Design
  starts on Flat unless the author saved a different relief or asked a design to generate terrain. Opening the panel leaves
  the project untouched. `cover` (**Base ground**) and `cliff` (**Cliffs**) are the ground and
  the rock of land without a design, both in `BaseGround.tsx`: scans of the designs (`landSkin` in `terrainPalette.ts`), tinted by `dye`. Rock begins at about
  40 degrees with a ragged border (`rockEdge.ts`), whose noise is the same in the shader and in the exported mask. `carveCliffs` makes walls only of faces that are rock
  at every corner, so no single steep face stands out. The texture brush covers walls
  too: in AC the painted faces of a wall join the ground (`reached` in `ground/pieces.ts`). Neither changes the grip, and
  changing a setting participates in Undo, the draft and the saved Blueprint.
- **Season** beside them sets `plan.season`: autumn or winter, summer without it. It belongs to the land and works with a design too, except for
  the Space group (`hasSeasons` in `season.ts`). The preview follows AC: `studioSeason.ts` gives ground and runoff the colours of CSP's season and
  `snow_cover.lua`, on the strips named in `seasons.GROUND_MESHES`. Side streets, asphalt, buildings and rocks stay clear. Plants use the Editor's `bindSeason`.
  Only the trees of `treefx.DECIDUOUS` shed or colour their leaves. The designs' own trees stay green in autumn and get snow in winter.
- `terrainField.ts` samples both banked road edges, closes the ends of routes and blends the facing slopes of a
  hairpin. A smoothed reference height follows long climbs. Local peaks need embankments and dips need cuttings.
  Flat omits the added relief. Hills and ridges use repeatable noise anchored in world coordinates.
- `terrain.ts` uses Delaunator for the ground around the road and inside circuits. Width extends the convex outline
  of the road edges. Under the pavement, the bed uses the lower diagonal of each banked quad. It sits at
  least 12 cm below the guide rows, with extra clearance for short dips. This is a continuous ground surface.
  Below a bridge it continues at its own height, and over a tunnel it is closed, see
  [Bridges and tunnels](#bridges-and-tunnels).
- `terrain.worker.ts` is bundled into Studio for offline use. Changes to the road, terrain source, generated
  world, pit outline or width rebuild the triangulation. Other terrain controls reuse the sample sites.
  `ui/src/editor/scene/studioTerrain.ts`
  keeps the latest pending edit while the worker is busy and owns the WebGL geometry and materials.

## Fast Design

Fast Design can start with an empty layout. Its generator uses the selected design and keeps Fast Design open after creation.
The tab beside Design holds the song world, the terrain source, scenery densities and group switches. Design has
**Shape terrain**, **Runoff** and **Ground textures** on the left and **Terrain** and **Relief**, also those of a generated landscape, on the right. **Distance to hills**
(`blend`) is the way from the road into the landform, so it is off on Flat and leaves land shaped by hand alone. Both tabs show the same view, and only Design paints on it
(`workspace` in `useStudio.ts`).

A version 1 layout may have a `fastDesign` with a song world, scenery density in percent, a variation seed,
the roadside switch and an optional `hidden` list. Older layouts show all groups. The selection participates in
undo, draft storage, blueprints and export. The centreline, profile, banking and terrain controls stay editable.
Shuffling changes the scenery seed independently of the landscape.

Scenery groups inherit `fastDesign.density`. An entry in `layerDensity` sets an absolute percentage from 0 to 200
for that subject across designs, even if it matches the overall value. Hiding a group keeps its override.
Resetting the overall density leaves overrides intact. **Link all** removes the overrides of the current
design's groups in one edit, including hidden groups. Overrides for other subjects stay in place.
Roadside structures follow the road and have visibility switches only. When the overall density changes with an
override active, `densityBase` preserves the original placement recipe. It survives the last group reset so that
other groups stay in place until the next overall density edit. Older layouts use their saved overall density.

**Keep terrain** uses the manual `terrain` recipe, including for projects saved before terrain generation.
**Generate terrain** is available for every design. `fastDesign.generated` holds the active world's settings
and an enabled flag. `chooseWorld` carries the mode across a switch and keeps the other recipes once each in
`fastDesign.savedTerrains`. `terrainFor` selects only the matching enabled recipe. Switching back restores
the manual terrain. Removing the design also leaves that recipe intact. The browser rebuilds the landscape
from the road edges, including any pit apron, without changing the layout, elevation keys or banking.

- `placement.ts` fits the selected design to the finished ground in both terrain modes. The default
  rules give new catalogue layers street fronts and clustered houses, woodland and clearings,
  grazing groups, embedded rocks, airborne objects and roadside props. A profile lists the layers
  it shares with these rules and supplies a planner for its own arrangements. Each model belongs to one
  planner. A special arrangement such as the souk owns its stalls and fountains.
- `terrainSkin.ts` selects the soil by design even on manual hills. `scenery.ts`
  samples the finished terrain at each root and checks the space available. A design
  can grow its forest on dry ground without adding a sea or boats. Generated terrain can also
  supply a coast, bay, deck and automatic verges.
  Planning and checking the resulting placements share the brush mesh's horizontal face masks.
  Heights and road beds come from the current mesh at each query. The Alpine woodland grid
  uses the signed distance from `terrainField.ts`, including pit lanes and painted runoffs.
- `alpine.ts` adapts the Song Route mountainside and Alpine relief to the Studio mesh. A coarse height field
  interpolates the authored road levels. Meadows extend to 120 m, then ridges, erosion channels and limestone
  steps rise beyond them. The default margin is 600 m. The seeded fields use world coordinates and the grid
  coarsens for long routes. This is a browser implementation with its own sampling and random sequence.
- `worldRelief.ts` builds the Tijuca domes, High Atlas and sand waves, the Norwegian snow mountains (without the
  fjords and lakes of the Song world), the five cliff planets, the reef and
  basin in Ocean and the stepped city districts. `terrainCliffs.ts` refines steep faces before `terrainSkin.ts`
  computes the earth layers. The final triangle normals and soil weights control slope and vegetation.
  `planetColours.ts` uses the relief fields to locate salt, molten seams, ice fractures and fungal growth.
  The preview, AC diffuse map and Blender vertex colours combine those tones with the full-sized detail tiles.
  Runoff uses the original scan at full colour, even when the terrain exporter also needs a pale
  detail map from the same source for multiplication by the terrain colours.
- `spaceDeck.ts` follows both verges around the pit and end caps. A separate ring of samples keeps the
  space between parallel stretches open even across long circuits. The hull is visual only.
  `orbitScenery.ts` uses the local deck level to place the belt. Its radius and height control the asteroids.
- `vergePlan.ts` measures free space along each banked road or pit edge. It tapers the verge at tight
  inside bends and neighbouring return legs, including across the lap seam. `verges.ts` fills that strip
  with shoulders, bevelled kerbs, runoff, drains, pavement, walls or the two glowing Space rims.
  The ground triangulation begins at the outside of the strip. Whatever is switched off there leaves its
  room to the ground, except beside entered edges. Lamps and barriers stand by the same rows, so they follow.
- `streetPaving.ts` assigns granite and repair patches to complete rows of the existing Favelas asphalt.
  `harbour.ts` finds a clear side of a Morocco road for a bay, checks both road edges and the pit,
  then shapes its beach before cliff refinement. A short road, narrow terrain or a tight loop may
  leave no safe site. The preview clips open water to the terrain outline.
- `coast.ts` retains the nearest road row on the relief grid for coastal designs. In Ha Long the seaward
  side changes between coves. Amalfi keeps one seaward bank, on the outside of a lap or the bow
  of an open road. The sea stays below the lowest banked road and pit edge. Boat footprints
  need enough water under the entire hull. Dry plots, vegetation and livestock use the carved ground.
  At zero relief the sea and its boats disappear. The village surfaces (Ha Long concrete or Amalfi
  basalt) and asphalt repairs use the same pavement rows as the rest of the route. The planting
  rules include separate heights and proportions for the open shore and the inland forest.
- `redwoodScenery.ts` uses the Song tree dimensions, species, stop layouts and shoulder width.
  Glades drive both the moss layer and spacing of the trees. A close tree and its detailed lower
  trunk share the original foot, angle and size. The drive-through trunk needs a gentle section
  outside the pits with space for both roots. Norway and Redwood switch asphalt on whole repeats
  and keep the original road mesh. Norway's sky reads the bounds of the edited layout and the
  height of its fjord. The Studio water material draws the sea separately. The AC export uses Redwood's mist and sunbeams at the script's
  neutral energy when there is no music.
- `grandprix.ts` uses the Song car's acceleration and grip to place braking boards ahead of tight bends.
  `streetEquipment.ts` fits concrete opposite the pit and tyre stacks behind deep gravel chosen by the author.
  The Studio pit takes up to three two-car teams from the Song pit. The gantry beam follows road width while
  the board and both lenses of each signal stay aligned with the lamp housings.
- `tougeScenery.ts` fits the Song shop, lookout and shrine groups to the existing ground before
  planting the forest. The pass shares Alpine's five tree models and shoulder texture. The gutter
  follows the bank down to its ten-centimetre channel. `streetEquipment.ts` checks the hillside
  behind the rail for a long enough run to bury a wall or a framed cut. The AC night sky uses the
  Song valley lights. The ordinary Studio instance loader supplies the local buildings and cars.
- `alpineScenery.ts` fits farm walls to meadows, livestock to gentle grass and conifers to forest floor.
  `townScenery.ts` fits street fronts to chords of the banked edges. City uses a shared district field for
  the mix of shops and flats and the skyline behind them. Each grid lot is considered once, including
  between return legs. The two overpass wings reserve space for their full width along every tunnel.
  Upper Morro homes face downhill in groups of up to three, each with its own foundation.
  `medinaScenery.ts` fits paired stalls to their shops, a second street row behind them and date groves
  on the approach. Hill villages grow out from high kasbahs. House plots are tested against the terrain
  along each wall and against neighbouring rotated footprints in `scenerySites.ts` and `scenery.ts`.
  `jungleScenery.ts` fills forest clearings and shaded slopes. `norwayScenery.ts` sets short rows of houses
  along the road and spruce groves up to the tree line.
  `planetScenery.ts` and `oceanScenery.ts` check distance bands against the nearest part of the layout.
  A fish school shares a heading and clears the highest terrain or road under it as a group.
  `streetCrossings.ts` shares market entrances with the shop rows. A gate or shade follows the
  centreline and bank, spanning the wider of the two verges. Both piers need ground clear of
  other roads, structures and railings. A blind bend or missing footing leaves an open street.
- [Shared designs](music.md#shared-designs) supply both choosers, kit roles, dimensions and spacing.
  The UI build and dev server run `tools/studio_rules.py` before bundling. It reads the Song construction
  dimensions, Jungle habitat predicates and Ocean planting order, and measures lamp and sign positions
  on the source models. Keep the generated `songRules.json` with the UI sources. Changes to the shape
  of a local Song planting table require a matching update to the extractor.
  `sceneryCatalog.ts` expands the authored variants and collects the dependencies for both offline workers.
  `designLayers.ts` groups objects by subject, independently of how they are placed. A cactus on a rocky
  slope still belongs to vegetation. Hidden scenery keeps its reserved space and placement order, so showing a layer
  again restores the same positions and their foundations.
- `designCourse.ts` checks the banked road and surrounding space for a pit apron and covered sections.
  `designStructures.ts` places garages, stands, gates and assemblies using those same road frames.
  `designShells.ts` bends the original sections around the road. `designSigns.ts` fits title boards and
  six start lamps. Infrastructure follows edits to the layout. Switching off a pit also closes its terrain cut.
  `streetEquipment.ts` fits light poles, shared panel runs and tapered pit barriers to the same edge
  stations. `export/guardWalls.ts` joins the panel ends into smooth two-sided collision surfaces,
  leaving gaps at tunnel portals and discontinuities in the layout.
- `scenery.ts` samples the terrain triangles and excludes pavement beds, including at crossings. Rail modules
  follow both banked edges. Buildings need a supported footprint, with deeper foundations for hillside houses
  and a concrete base for City. No other design gets a slab: stalls, signs and parked cars dig in by up to 35 cm (`settle` in `scenerySites.ts`)
  and look for a flatter spot where that is not enough. The Editor's 3D memory setting is shared with Studio.
  The placement budget reserves room for the pavement, terrain and each distinct full-size surface scan.
  Groups use the original placements up to the base density. Higher settings draw from a second sequence
  that shares the first set of reservations. Each anchor has a repeatable threshold, shared by all parts of an
  assembly. Reducing one group leaves the other positions and quotas intact. The available ground and memory
  bound the number of additions. The terrain worker caches the current plots for repeated slider edits.
  AC and Blender regenerate the same selection from the saved recipe.
- `objects/canopy.ts` checks the final Fast Design vegetation against the driving space of each
  road and pit lane. It clips nearby plant triangles between the banked asphalt and the truck clearance
  or tunnel ceiling. One shared `cutouts-*.bin` pack holds a bit per texel at the exported alpha threshold.
  Transparent corners leave room for traffic. A low branch can reach a bridge from below, while a forest
  on the hill above a tunnel stays visible. The final check hides the whole plant at its reserved site
  so that other placements and saved clearing numbers stay put. Survey and hand placements keep their own poses.
- The UI build runs `tools/studio_scenery.py --export` once and keeps the result in `cache/studio-scenery` with a hash of every file that
  it read. It exports again only after one of them changed, on as many cores as the free memory allows (`bake`). The parts are put
  together in a fixed order, so the number of processes does not change the result. The preview and export workers share a compressed
  model catalogue and a separate collection of original-size WebP sheets. Both use the Library's asset and paint
  lookup, indexed triangles, authored normals and UVs, and the highest authored tree detail. Rio and Atlas
  plants come from the Song TreeFX sources at their original trunk pivots. The two broadleaf scans share
  the Alpine meshes. `workerKit.ts` slices packed images on demand.
- **Plants are TreeFX trees in AC.** `export/trees.ts` writes each `tree/` model into `extension/trees/trees.txt`, and
  `src/app/studiotrees.py` gives the page the `.bin` that the songs use. CSP blends them into its own far image, while
  `map2lap_studio.lua` shows a whole cell at once. A file holds 1,000 trees at most, more take copies of it. A plant that leans or is
  squeezed on one side stays a model, since TreeFX only turns and scales, and so do all of them when Map2Lap cannot be
  reached.
- `sceneryBatches.ts` groups transforms by layer, model and 256 m cell. The preview keeps contact shadows for
  each layer. Toggling vegetation or buildings changes batch visibility and recombines shadows locally. Edits to
  the road, terrain or fitted structures go through the terrain worker.
- `studioScenery.ts` culls offscreen cells and draws the real models as long as there is time for them. Above that,
  dense groups become pictures, starting with those with the most texels per screen pixel (`pictureSize`).
  Each view is 128 × 128, or 64 × 256 for narrow upright models such as redwoods. The same texture budget
  allows these to reach 85 px instead of 43 px while keeping three texels per screen pixel. The horizontal
  radius must fit at every yaw, including diagonal views. Up close the original geometry always takes over.
  `studioPace.ts` times the pictures: it begins with pictures only, goes up to 50 million triangles while they are quick, and back when they are slow. `studioAtlas.ts`
  takes 32 views of the full model with the same materials and lighting. Leaves share a texture with the bark, so `leafPass` in
  `studioMaterials.ts` reads inside each leaf and limits the mip level. Without it distant forests turn grey-brown.
  Small loose props below one pixel can be skipped. Changing worlds releases the previous
  world's WebGL buffers and textures. Terrain shading uses the same ground and cliff scans as export.
- **Night** changes the 3D view only. `studioLighting.ts` shades house windows and the Morocco surf.
  `glints.ts` collects visible lamp, tunnel and sign positions for both the preview and AC. The browser
  samples this table in `studioRoadLights.ts`. Layer visibility affects the table in both formats.

## Export

The production UI bundles both workers into the lazy Studio module. Once loaded, GLB and ZIP downloads work
offline. Only direct installation sends the completed ZIP to Map2Lap. The switch is a browser preference and
starts enabled when the configured AC folder is available.

- `export.worker.ts` takes a snapshot of the draft. `export/scene.ts` rebuilds it in metres with the full
  pavement grid and the terrain surface up to its two edges. The underside used in the preview stays out of
  collision geometry. Default terrain applies when the layout has no explicit terrain settings. The camera,
  selection, elevation colours and Layout view switches have no effect on the file. Fast Design groups affect
  both formats. The worker uses the same placement rules, dimensions, seeds and memory allowance as the preview,
  then decodes only the visible models, independently of camera distance.
- `export/glb.ts` writes self-contained glTF 2.0. Road and terrain have separate meshes. Each placement is a
  node with its own transform and a reference to the shared model mesh. Blender imports these as independent
  objects with linked mesh data. Editing one object's vertices affects every user of that mesh until the
  object gets its own copy. Animated sockets retain their motion and light sources. Illuminated windows
  use static emissive materials. The CSP time cycle and game shaders run only in AC.
- `export/assetto.ts` packages one `content/tracks/m2l_studio_…` folder, including `data/studio.m2l.json`.
  [AC rules](ac-rules.md) apply. The static KN5 contains collision geometry, paint and markers. Lap timing
  starts at the chosen seam. A route reserves space on its own pavement for the grid before the start and
  four metres after the finish. There are up to six start and pit positions. Where the route has clearance,
  pits use a separate `1PIT_studio` apron on the right with tapered entry and exit. Other layouts keep their
  pit markers on the road. Disabling the start arches preserves the AC timing markers.
  `M2_GRID_` guides follow the saved centreline so later AI calculations can ignore the stagger of the cars.
- A drawn road has no map data, so the AI line measures its width on the asphalt itself (`DRAWN` in `src/track/aicorridor.py`), without the paved
  shoulders. Without that width AC's AI takes the road for 2 m wide, and cars more than about 3 m beside the middle do not leave the grid.
  The scenery library has one copy of each placed model. The region index in `map2lap_studio.json` covers
  the draw distances of the 256 m cells in each 1024 m square. `src/track/map2lap_studio.lua` reads only
  nearby regions, instantiates the nearest cells first and releases distant objects and their transforms.
  Rail and tunnel collisions stay in the main KN5 even as scenery streams. `designEffects.ts` evaluates
  the catalogue's animation and light parameters. `app/studiodesign.py` supplies the trusted scripts and assets for each world.
  The export worker derives positions for local effects from the edited layout and retained objects.
  House cells carry the authored pivot and room template for `map2lap_rooms.lua`. The shape of the
  window lattice and the share of lit rooms come from the same settings in the pack and in CSP.
  Wet roads share the
  Song reflection shader through `map2lap_studiowet.lua`, which selects only the Studio driving surface.
  Morocco uses the water pass from the original surf script. Only the Studio cells load the buildings,
  boats and window templates.
  `studiodesign.surfaces` shares the selected Song contact settings with the browser and installer.
  Studio uses Morocco's sand sound and CSP sand particles on Desert runoff and generated dunes.
  The manual ground keeps its grass contact. Desert dust plumes follow the placed scree.
- A track in autumn or winter carries its season in the folder, so Content Manager shows it without Play. `export/season.ts` asks
  `POST /api/studio/season` for the files that Play would write (`app/studioseason.py`, through `seasons.install`) and adds them with the
  include in the track's configuration and `season` in `data/map2lap.json`. The installer makes the same files again and compares them. This part of the
  export needs the running server, and a track in summer does not. The Play dialog starts in the track's season.
- `POST /api/studio/install` shares the launch and save locks. `app/studioinstall.py` checks the single-folder
  archive, bundled scripts and settings, meshes, markers and map files before publishing a new directory.
  The ZIP and unpacked track share a temporary folder on the AC volume. At startup `studioinstall.tidy` removes
  interrupted `.studio-map2lap-<pid>-…` installs whose owning process has exited.
  The folder, KN5 and display title receive matching suffixes on a name collision. `app/mytracks.py` treats
  a Studio project as an independent track without a geographic route to rebuild.

- `export/kn5Pack.ts` writes every KN5 as a row of pieces. `export/archive.ts` packs them
  into the ZIP and hands finished parts to the browser's blob store. An ordinary ZIP ends at 4 GB. A private browser window keeps
  blobs in memory and gives up at about 2 GB.

### An opened track

`export/scene.ts` builds the road, terrain and objects for AC and Blender from the same Studio project.
AC gets ordinary Studio names, track files and an embedded `data/studio.m2l.json`. The latter refers to the same
local resources as a saved Blueprint. To edit on another computer, transfer the Blueprint ZIP as well.
The game itself reads only the installed files. The first Studio installation leaves the source track intact.

## Import boundary

**Track Studio** in My tracks sends the installed name to `import.worker.ts`. `import/files.ts` reads a
consistent revision. `drawingOf` reopens a Studio track's own Blueprint unless the Editor changed the track.
A Map2Lap road goes through `import/blueprint.ts` once. The worker sends a preliminary Layout as soon as the
route is available. Only the complete validated Blueprint enters the draft, history and editing tools.

`takeMeshes` owns the temporary KN5 geometry buffer from `readKn5`. It can move unaligned bytes into
the preceding, already parsed array count. The file stays untouched. Picture projection and side-street
detail finish reading those views before the first image load. Once the object reader finishes too,
the converter releases the backing buffer while it assembles the image packs.

Earlier files can refer to an installation in `land`. On opening, `import/reference.ts` checks the saved build
mark against the KN5 size and the route text before surveying. Saved nodes, IDs, heights and other edits take
precedence over the measured defaults. The converted Blueprint contains the survey and local resources.
Later edits and exports never read the installation. A missing or changed original leaves the current drawing
untouched. An unresolved draft is kept for recovery when a new one takes its place.

### Road and measurements

- `import/roads.ts` reads the built carriageway widths and levels from the map tiles. `import/measuredRoad.ts`
  follows the route on the original driving triangles. `deckEdges.ts` follows a plate through stitched
  asphalt at the abutments and uses the tile's triangle ownership to distinguish overlapping decks.
  Where one mapped span contains two separate bores, the intervening road stays in the open.
  A shared asphalt seam never transfers the opposite carriageway to the editable road.
  The road retains surveyed defects too. The importer does no grade correction.
- Each band holds rows of position, height, width and cross slope. Spans end at bridges, tunnels and
  at most a kilometre from the previous cut. Bridges and tunnels use Studio structures. A piece in
  `band.surface` locates each original triangle by fractional row, share across the road and offset from the
  banked plane. The grip, UVs and markings follow edits. `measured/roadRim.ts` also keeps the intermediate
  contacts of steep edges so the ground joins the pavement at the right height.
  A painted stripe can round a bend outside its road chord. Its visual layer may extend by half a
  road width either side to retain the original corners. The driving surface always stays between the rims.
- `bandTurns.ts` measures changes of heading between the middles of the measured chords on both sides
  of a section boundary. A cut through a straight chord contributes no new curvature measurement.
- The [measured terrain](#measured-terrain) and `sculpt` store the land and later brush changes separately.
  Layout initially shows the road. Enabling Terrain or switching to Design starts the same net, ground
  and scenery sequence as for any other Blueprint.

### Project resources

`files/resources.ts` puts immutable binary packs in `library/resources` by SHA-256. A Blueprint stores their
IDs under `resources`. Workers read these packs from the project. Moving a point, saving, reopening and exporting
all work independently of the installed source.

- `scenery` contains an indexed model catalogue and the first distribution of placements.
  `objects/sceneryResource.ts` writes one model index and eight Float32 values per placement for position,
  rotation, scale and relative width. Library references identify shared assets. `shapeBank.ts` stores the
  reusable shapes of local models alongside their own material sheets and collision parts. Version 3 saves
  the two XYZ road edges at each row to distinguish new intersections from existing ones. Versions 1 and 2
  have no road reference.
- `import/sceneWalks.ts` separates the sidewalks that a source tile batches by material. Slabs, kerbs and
  wheel surfaces join along shared 3D edges, even across texture seams. A corner contact or a crossing
  at a different height keeps two pieces independent. If a collision surface has no identifiable owner,
  the tile keeps its group. Saved scenery packs retain their original placements and clearing indices.
- `objects/roadside.ts` matches Map2Lap's `walk` and `guardrail` objects to the road by direction, distance, side and height.
  A wider shoulder moves the original surfaces and their collision faces together. The shift fades into side streets.
  A section override replaces or removes only the matching part of an original strip. `objects/room.ts` uses the saved
  building collision walls to limit the available space. The building geometry and the saved scenery pack stay unchanged.
- `objects/initial.ts` keeps the stable site numbers of this distribution for selection, clearings and Undo.
  Changes of height preserve the original planting depth. A narrower terrain or a moved road can hide an
  object without deleting it. A design supplies a new distribution. Objects the author has adopted or added
  stay in `plan.objects` across design changes.
- `road` holds the road palette and pavement details. `import/roadDetails.ts` cuts the main carriageway out
  of the secondary markings. The inward edge of a gravel decal identifies its street. At a bend where
  this edge misses the mapped road, the next sample follows the same texture coordinate into the lane.
  At a junction the direction across the strip distinguishes two intersecting kerbs.
  Earlier packs can identify residual gravel by the original road edges stored in `scenery`.
- `import/surveyRoad.ts` records the deck faces used by the editable road, including the remainder of
  each split face. A clip touching only a corner leaves the neighbouring triangle intact.
  `import/sideWorks.ts` skips collapsed rows with coincident vertices, which can otherwise create a
  second bridge across an empty span. It keeps the remaining pavement in `road`, with its original grip,
  height, UVs and markings. A bore underneath the route has its own faces even at identical map coordinates.
  Tile plans identify the spans, shared bores, abutments and portals. Without a plan only the pavement is known.
  `measured/sideWorks.ts` builds Studio structures at those rims in preview and export. The outside of a
  tunnel reaches the original cut even where the generator trimmed its asphalt beside another carriageway.
  Tile seams have no portal or abutment. These structures belong to the measured landscape.
- The `ground` pack holds optional original terrain sheets with their UV projections.
  `import/groundPictures.ts` records replacements for the compressed image blocks under the editable road.
  At each mip level a block touching the old road can sample a whole block beyond the tyre margin.
  The source must clear other roads and painted paths. Where a path crosses a block the importer filters
  the path mask across block boundaries and sends only the mixed blocks to the local `/api/studio/verge`
  encoder. Each block keeps its DDS format. The unmodified sheet remains available to the road.
  A download without the terrain sheets retains the blocks needed for the road.
  In a version 2 ground pack each patch entry is `[material, stripBytes]`. The patch starts with that many
  bytes of Uint32 triples (destination, source, length). A source beyond the original sheet addresses
  the compressed edge blocks appended to the triples, starting at the sheet's byte length. Preview and
  export use these saved bytes without the encoder. Version 1 entries contain only a material ID and
  store triples alone. A fresh import regenerates the edges of an older drawing.
- The preview and both exports use the same heights. `scenery.ts` uses each triangle's physical surface
  to reserve paved ground for traffic when a design plans buildings, plants, lamps and guard panels.
  The terrain brush and manual placement can still sample the whole surface.
- `import/sceneOpenings.ts` matches the active window, door and shopfront placements to the
  opening matrices stored on their owners, at the twelve significant digits of the placement
  table. The openings share the house's transform and have separate paints for frames, accents
  and lit panes. Free-standing library windows retain their library ID when their pose fits.
- A Studio paint may have a `flow` with a water or foam display and a second, transparent
  image. `studioWater.ts` moves the two images on the original UVs. Only visible 3D surfaces
  keep the preview animating. `export/water.ts` transforms each placement into the main KN5
  as it is written, so CSP can attach the displays when the track loads. Their scripts and
  configuration come from `track/wateranimation.py`. Installation verifies the local PNGs
  and checks that every display matches its meshes. No source script enters the Blueprint.

**A song track** opens as a drawing of its own (`import/song.ts`), whatever version built it. `acrossRoad` measures the deck across the saved
route: place, height, width and cross slope. Points stand where lanes open or close. Fast Design builds the song's world around the road, so
neither the song's scenery nor its music is in the drawing, and its export is a track beside the song. The rest of a song's KN5 hangs below moved
nodes and is passed over.

Kunos tracks need an importer of their own. A KN5 alone cannot reliably recover original control points, height keys or procedural settings.

Keep game conventions in the individual exporters. The shared scene uses metres and stable model references.
Changing an exported mesh in another tool does not update the Studio recipe.
