# Editor

The Editor reads installed KN5 tracks and retains edits separately until Save. It does not rebuild from map data.
Start here for data ownership and synchronization, then read only the relevant topic:

| Task | Reference |
|---|---|
| Selection, movement, copies, road tools, kerbs, trees and walls | [editor-tools.md](editor-tools.md) |
| Moving or redrawing the racing line and marking AI hint zones | [AI line](editor-tools.md#ai-line) |
| Library, model/material import, portable models and Groups | [editor-library.md](editor-library.md) |
| Ground selection, paint layers, UVs, caches and native export | [editor-ground.md](editor-ground.md) |
| Clock, seasons, weather, wind and temperatures | [editor-weather.md](editor-weather.md) |
| UI conventions and required checks | [ui/AGENTS.md](../ui/AGENTS.md) |
| KN5 shaders, collision and coordinates | [ac-rules.md](ac-rules.md) |

## Source map

`server.py` serves the committed `src/web` bundle and `/api/`. React/TypeScript source lives in `ui/`; three.js loads when
the Editor first opens. Camera and mesh state stay outside React. Paths below are relative to `ui/src/editor/`.

| Owner | Responsibility |
|---|---|
| `EditorScene.tsx`, `EditTools.tsx`, `types.ts` | Scene lifetime; tool controllers, Library and dialog wiring; shared contracts |
| `tools/toolDefs.ts`, `tools/toolHost.ts`, `tools/useSelection.ts` | Tool definitions and keys; input routing and tool switching; the shared selection ([framework](editor-tools.md#tool-framework)) |
| `tools/useBank.tsx`, `tools/bank.ts`, `tools/editRanges.ts` (server `app/roadbank.py`) | Bank road: marks, banking, its replaceable height operation; a tool's pickable edit ranges |
| `scene/view.ts` | Scene coordination |
| `scene/trackTextures.ts`, `scene/trackObjects.ts` | Texture/material lifetime and paints; object ownership and visibility |
| `scene/selection.ts`, `scene/pointing.ts` | Pinned selection/highlights; live picking/hover |
| `scene/brush.ts`, `scene/ghost.ts`, `scene/mover.ts` | Strokes; pending copies/inserts; transform preview |
| `scene/navigation.ts`, `scene/roadMarkers.ts`, `scene/geometryPreview.ts` | Camera; road pins; temporary deformation |
| `tools/`, `library/`, `inspector/`, `state/` | Tool controls; assets/imports; properties; history/draft synchronization/Save |

Unit tests and component CSS stay beside their owners. `view-*.test.ts` covers integration without WebGL; browser workflows
and rendered-image checks live in `ui/e2e/`. Experimental texture-array code in `ui/tools/ground/` is outside production.

## Loading and lifetime

My tracks lists the installed builds and their versions before checking Editor records. Only the selected track gets a
background check for the repair notice. Rebuild checks that track's current draft before asking whether to discard edits.

The official Multiplayer map opens in 2D. Its 3D view reuses the Editor renderer and camera controls.
The read-only track endpoint (`app/raceview.py`) reads the installed KN5, TreeFX placements and CSP parking bank used by AC.
Cars sharing a parked variant use one model with the placement matrices from the track's Lua data block.
Saved ground regions use their embedded RGBA mask and each colour slot's own texture scale.
The preview reads every supplied mip level, including the half-float weights used where a region needs extra precision.
During grid countdown or a late join, the 3D view fetches the race's slot/model/skin list once from the race server via
the site. The same response supplies the loaded race weather and the AC join packet's sun angle.
The spectator uses the Editor's weather and daylight rendering. Next race and Current race each show the track-local
time of day for that grid. Before the grid freezes the preview uses the scheduled time and conditions;
older servers use a fixed 48° sun angle (16:00 local track time). The generator reads exterior LOD B and the assigned diffuse skin from local AC content. It bakes the KN5
node transforms, batches solid parts by material and shares geometry and texture URLs across slots. A player with an
empty skin uses AC's first installed skin. A missing model keeps its compact marker. The position stream is independent
of these local assets. Changing races releases the scene's GPU resources.
The preview uses each wheel's sharp rim, hub and tyre radius from the model. The wheels roll by signed distance
travelled. The front wheels and their brake uprights steer from the change in heading over that distance and the
model's wheelbase. Steering holds at rest. Both animations use the existing position stream.
Both views use the same live stream. In 3D the reported AC height selects the road level at a bridge or tunnel.
On resurfaced roads the wheel samples include the visible finish and the unpainted remainder of the deck.
The samples set the displayed height, pitch and bank so the tyres meet the road while retaining the reported
horizontal position and compass heading. Three wheel contacts suffice at an edge. With fewer contacts the model stays
level at its reported height. The camera can follow the leader or a driver by race slot. Follow keeps an exterior
view. Each rendered frame interpolates position and compass heading at the same buffered time, taking the shorter
turn across north. Ego looks forward at seated eye height and follows the car's pitch and bank. The exterior model and label of
the camera car are hidden in Ego. Free camera keeps its position as cars pass.
An installed course can open before live positions arrive. After the finish, the 3D view keeps the completed course
until the upcoming course is installed.

The File panel's track picker searches the titles and folder names of installed Built and Edited tracks. The current
track stays open while typing. A click on a result or Enter confirms the selection.
The Inspector's Details tab shows the options recorded for that track's build. A dash marks an option missing from an older track.

`app/trackview.py` scans offsets/materials/start points without loading the whole KN5. Mesh/image requests carry its
revision; changed or partially written files return HTTP 409. Six geometry requests run concurrently, nearest first.
After the first mesh arrives, the Editor and Multiplayer 3D both group up to 16 parts and 2 MiB per request. Larger individual meshes, generated
copies and draft models retain their separate loading paths. Up to twelve textures load concurrently.
Nearby source meshes get the first request slots while Library models and TreeFX load concurrently.
TreeFX placements share each species' geometry. Their Editor bindings retain transforms and share local bounds;
selection and movement use those transforms without cloning a Three.js scene tree per plant.
Up to four browser workers prepare ray-search trees and material-face regions with the portable Rust/WASM kernel.
Preparation preserves triangle numbering/ownership, and a mesh counts as loaded only after attachment.
The index, mesh and texture requests share one parsed copy of the track's `data/map2lap.json`.
Saving or replacing that file makes the next request read its new contents.

Track changes cancel queues, terminate old workers and release resources. Meshes remain loaded until that change;
camera movement does not evict distant geometry or resume loading around the new position. The configured memory limit
estimates RAM/GPU use, excluding some browser overhead, and prevents additional meshes/textures from loading.
`tools/editor_memory.py` explains track costs. Loaded ground, decks and water remain visible beyond their KN5 draw
distance to avoid overview holes. In Multiplayer this includes the painted ground regions and finished decks of an
installed KN5. They also supply the surface under the camera and the pivot when orbiting. Other objects keep their distances.

Loading progress counts completed mesh/texture/selection-preparation tasks, not remaining time. The Inspector reuses its tree and parked-car counts across progress updates. Changes to the object index, TreeFX stock or visibility edits refresh the counts. The initial scan and Save
use indeterminate bars. A first opening prepares reusable ground-selection data. Toasts report loading, failures and
recovery actions; build errors stay in the status/log, dialog errors inside their dialog.

Transfers allow 30 seconds without headers or a nonempty body chunk; progress resets the timer. GET connection failures
retry at most twice; HTTP refusals and cancelled work never retry. The read-only texture POST times out without repetition.
`map2lapLoading()` in the browser console reports active transfers, not synchronous geometry stalls. During loading,
resource arrivals share at most ten redraws per second; camera/tool changes draw immediately and completion flushes.

## Draft, source and Save

| Data | Meaning |
|---|---|
| `data/map2lap_objects.json` | Object triangle ownership/parents and the separate TreeFX section |
| `out/edits/<track>.json` | Whole draft bound to one served source revision (`app/trackedits.py`) |
| `out/edits/<track>.history.json` | Its Undo/Redo steps, bound to that draft revision and source (`app/trackhistory.py`) |
| `out/sources/<name>_<state>` | Retained pre-Save KN5/object list (`app/tracksource.py`), shared by saved copies |
| `data/map2lap.json`, `edits` | Recipe identifying source, applied operations and written KN5 |
| `data/map2lap_editor`, `data/map2lap_paints`, `data/map2lap_models` | Portable build facts and applied asset inputs |

Changes autosave the draft; writes are refused if another tab/build changed its base. Preview deletion shrinks triangles
without renumbering others. Undo/Redo (100 steps, at most 10 MB, the oldest go first) is kept beside the draft: each save
sends the steps' order and only steps and objects the server lacks, written just before the draft, so a cut between the
two files leaves the steps unread, never the draft wrong. On opening, the Editor receives the current draft or the valid saved recipe. Equal saved and current model or
placement lists travel once. A separate request loads Undo and Redo for that source and draft revision after the first
scene part appears. The Editor applies the draft to the view immediately and enables changes once its history is ready.
Save status reuses the comparison while the recipe and edit lists stay the same. Successfully replacing the installed KN5 on rebuild clears its draft and Undo/Redo history.
Deleting the track also clears both. Save as new track hands the draft and history to the copy. Build facts, source
data and asset snapshots are distinct from disposable caches.

`app/trackcopy.py` stages a complete track in a hidden folder, applies the draft to the retained source, writes/validates
the replacement KN5, object list and recipe, then swaps it into place. Placement precedes height changes. Repeated Saves
never add a deformation twice. Save refuses while AC holds the KN5; unchanged data is reused where possible.
The first Save or Play with changes of a track never saved asks: Overwrite or Save as new track (Play then drives the one
written). A fresh build's model/paint recipe (`trackmodels.cold_recipe`, saved at 0) does not count as saved.
An in-place Save adds `_edit` once to the title shown in Map2Lap and Assetto Corsa. The track ID stays the same and
continues to identify its draft and Undo/Redo history.

The first in-place Save on one disk retains the old file as a hardlink, undone on failure; Save as a new track needs a true
source copy because the original remains installed. `trackview.served` uses this source while the recipe matches, allowing
deletions to be restored after Save. Without it, the installed KN5 is shown; restoration of baked source deletions is limited.
Portable model/paint inputs have their own recovery rules in the linked topics. Missing required inputs must refuse Save.

Save, build and track deletion exclude each other under `trackcopy`/server locks. Updates also wait for Save; a restart
cannot interrupt it. An Edited track cannot be rebuilt in place: server, `generator.build` and `finish_obj` enforce this.
A published Map2Lap track ([GLOSSARY](../GLOSSARY.md)) is not opened at all: it stays as published and ships without the
Editor's files, so `trackview.kn5_path` treats it as not ours and the Editor's list leaves it out.
**Save as new track** applies the whole draft to a copy in the Editor. **Build as copy** in My tracks → Built runs the
generator on the map inputs. The rebuild API carries saved AI moves, redraws and hint zones in the new build's
recipe and resolves their anchors against its road. Other Editor changes require Save. OBJ-only analysis remains
available. Unreferenced sources are cleaned only for their own available AC folder. Delete track asks confirmation.

Current tools use installed tracks and retained editing data, not kept generator output. Build files (including logs) are
kept by default and managed in Settings > Editor > Build files. Old tracks lacking selection/object metadata need one
rebuild to gain it. UI appearance is dark until Light is chosen with the rail button; it does not change 3D lighting.
