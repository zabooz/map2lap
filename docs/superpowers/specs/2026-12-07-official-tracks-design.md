# Official tracks: finished tracks installed from GitHub

## Intent

The user builds and edits tracks here in the Editor (usually **Save as new track**) and wants to publish the good ones
as official Map2Lap tracks. A user sees them in My Tracks → **Official**, presses **Install**, and Map2Lap downloads
the finished track folder, checks it and puts it into Assetto Corsa. Everyone drives the same bytes the author
published. A finished track stays finished: app updates do not change or rebuild it.

Why a finished download and not a recipe rebuilt on the user's machine: the Editor's draft is bound to triangle and
object numbers of one source KN5 (`app/trackedits.py`, `app/tracksurfaces.py`), the OSM tags file is rewritten weekly
in place (`engine/osmtags.py`) and every engine change builds differently. A rebuilt track would need edits anchored to
map features instead of triangles ("way B"). That is deferred to the later feature of users sending tracks to each
other; official tracks do not need it.

## Goals

- My Tracks → **Official** (the tab exists: `ui/src/components/MyTracksPane.tsx`, `GROUPS`) lists the published tracks
  from a catalog, installed or not, with search and type filter as under Built.
- A picked official track looks and behaves like a self-built one (`StatusCard.tsx`, `PickedTrack`): title, length or
  dimensions, tiles, file size, best time, **Play**, **Delete track**.
- Not installed: **Install** instead of Play, with download/unpack progress in the same place (the page never jumps),
  the download size shown.
- A newer published version of an installed official track: **Update**, replacing the folder the same way.
- Installed official tracks appear **only** under Official, never under Built.
- Official tracks are **not editable**: no Edit, Rebuild or Build as copy, and the server refuses Editor, Save and
  rebuild requests for them (as it refuses in-place rebuilds of edited tracks today).
- No "Old version" hint after app updates for official tracks (`mytracks.listing`'s `outdated`).
- A developer tool publishes a track; publishing refuses anything that may not be distributed.

## Non-goals

- Rebuilding on the user's machine, edits anchored to map features (way B), tracks growing with app updates.
- Users sharing tracks with each other.
- Editing official tracks, or saving an own version of one.
- Publishing from the generator page: publishing is a developer task and stays in `tools/` (AGENTS.md).

## Anti-goals

- A track that installs half, or with bytes other than published: every file is checked before the folder appears.
- Breaking app updates: track releases never live in the app repo (`app/version.py` reads `releases/latest` there).
- Overwriting or deleting a user's own track that happens to have the same folder name.
- Personal data in a published track (AGENTS.md: build paths in binaries included).
- Imported (user) models or materials in an official track.

## Constraints and facts found

- **Size.** `heiligenblut_test` (a short test track): KN5 773 MB, of it 547 MB ground textures; `extension/trees` 11 MB;
  `data/map2lap_editor` 19 MB and `data/map2lap_objects.json` 5.5 MB are Editor-only. Long tracks are GBs.
- **GitHub releases** (GitHub docs, partly years old: check again before relying on them): each asset < 2 GiB, up to
  1000 assets per release, no stated total-size or bandwidth limit; the Acceptable Use Policy allows throttling for
  "significantly excessive" use. Git LFS (10 GiB/month on Free) is not used.
- **Textures are our own.** Ground is painted in code (comic look, `scenery/groundcover.py`, `scenery/ground.py`); the
  far view uses a palette (`scenery/farview.py`). Imagery only feeds a coarse dryness value (`scenery/dryness.py`), so
  no photo pixels are redistributed. Attribution is still due: OpenStreetMap (ODbL), Overture Maps, ESA WorldCover
  (CC BY 4.0), ProbablyNotG's parked cars (CC BY 4.0), the Map2Lap and BeamNG.Earth MIT notices.
- **Map2Lap trees and cars are drawn by CSP**, not KN5 triangles: `extension/trees/` (TreeFX, `app/modeltrees.py`) and
  `extension/map2lap_cars/` (`app/parkedmodels.py`). Only Map2Lap's own assets carry `native_tree` / `native_car`
  (`app/builtinobjects.py`); imported models become KN5 meshes.
- **Outside the track folder** Map2Lap installs a weather controller (`weather.install_controller`) and an AC plugin
  (`acplugin.install`); both happen at Play (`server.py`), so official tracks get them the same way.
- **Play rewrites some files** in the track folder: `weather.install_track` (weather Lua/INI, seasons) on every Play,
  `dnfparking.install` (`models.ini`, `map2lap_dnf.kn5`, `data/surfaces.ini`, `ext_config.ini`) before an AI race.
  The main KN5 is not touched. The published bytes therefore stay identical for the KN5 and geometry, not for these
  files.
- The updater already downloads, checks size + SHA-256 and unpacks GitHub assets (`app/updater.py`); Editor Save
  stages a whole track in a hidden `.map2lap_new_` folder and swaps it in (`app/trackcopy.py`). Reuse both patterns.

## Approaches

1. **Finished track folder on GitHub** (chosen). The author's installed folder, minus Editor-only parts, zipped and
   attached to a release. No rebuild, no version coupling, edits included; costs a large download and a re-publish
   for any change.
2. **Recipe + map-data snapshot, rebuilt by the user, edits anchored to map features (way B).** A few MB per track and
   tracks that grow with the engine, but a large refactor of how the Editor stores every kind of edit (triangle ranges
   of verges/rails/sidewalks/guardrails and wall geometry are the hardest), a rebuild of minutes on the user's machine
   and a forced app update. Deferred to user-to-user sharing.
3. **Recipe rebuilt by the user with edits bound to triangles (way A).** Needs the exact engine version and a build
   identical triangle by triangle; every app update breaks all published packages. Rejected.
4. **Geometry without ground textures, textures repainted on install.** No rebuild, but still ~100–200 MB per track
   (estimate, compression untested) and a new texture-repaint path. Rejected for now.

The user chose 1, frozen ("wenn eine Strecke fertig ist, bleibt sie fertig"), in a **separate public repo** (not the
app repo, because of the updater).

## Design

### Catalog and hosting

- Public repo `zabooz/map2lap-tracks`. One release per published version of a track, tag `<id>-v<version>`. Its
  assets: the zip, split into parts below 2 GiB when larger.
- Each release has a `track.json` asset beside the zip: `schema`, `id`, `folder`, `version`, `title`, `kind`,
  `length_m`, `tiles`, `kn5_bytes`, `description`. GitHub's asset `digest` gives each part's SHA-256.
- The catalog is served by the Map2Lap site (`map2lap-site`, `GET https://map2lap.couchcoding.at/api/tracks`, its
  `docs/api.md`). Its admin page reads the repo's releases when opened (or with Refresh); a new track starts inactive,
  activating it makes its newest version live, and a newer version waits until the admin releases it. One entry per
  active track in its live version: `id`, `folder`, `version`, `title`, `kind`, `length_m`, `tiles`, `kn5_bytes`,
  `download_bytes`, `description`, `published`, `parts`: `[{url, size, sha256}]` in order. A `schema` number at the
  top; an unknown schema shows the list as unavailable rather than guessing. Map2Lap keeps the last catalog read in
  `out/official-catalog.json` for offline.

### Track identity

- Folder name `m2l_<id>` (`id` from `generator.slug`'s alphabet), the same for every user, so AC multiplayer finds it.
- `data/map2lap.json` of an official track carries `"official": {"id", "version"}` and no `edits` recipe. That marker
  is what `mytracks.listing` groups by and what the Editor/Save/rebuild refusal checks.
- Install refuses when `m2l_<id>` exists and is not that official track (no marker or another id): it never touches a
  user's own folder.

### Install / Update / Delete (server)

1. Refuse while AC is running (`route_race.ac_running`), while a build runs and while another install runs. An Editor
   Save is not waited for: it writes only its own track folder and install only `m2l_<id>`, which the Editor never
   opens. **Not built yet:** refusing when the disk lacks room for download + unpacked folder.
2. Download the parts into `out/official-download/<id>/`, with progress (bytes done/total, `/api/official/progress`)
   and the updater's timeout; verify each part's size and SHA-256 against the catalog while it arrives. **Not built
   yet:** cancelling a running download.
3. Unpack into `content/tracks/.map2lap_new_m2l_<id>`: relative paths only, no `..`, no links, bounded entry count and
   unpacked size, everything inside one top folder.
4. Swap into place like `trackcopy._replace` (an Update keeps the old folder until the new one is whole); remove the
   staged download.
5. Delete track works as for built tracks.

### Publishing (`tools/publish_track.py <installed track> --id <id> [--title T --version N --description D] [--upload]`)

Built (Heiligenblut Short v1 was still packed by hand along the same steps: zip 68 % of the folder). It refuses, saying
why, when:
- the Editor has unsaved changes for the track (`trackedits.changes`) — publish only what was saved;
- its model or paint snapshots hold anything that is neither built in nor a shipped `assets/library` package;
- any file contains a user folder's path (`C:\Users\…`, `/home/…`, `/Users/…`) or this machine's home, checkout or AC
  folder, in UTF-8 or UTF-16;
- AC is running, or the track is an official one already.

Then: copy the folder into `out/official/<id>-v<version>/stage/`, drop `data/map2lap_objects.json`, `data/map2lap_editor/`,
`data/map2lap_paints/`, `data/map2lap_models/` and what Play added (`models.ini`, `map2lap_dnf.kn5`, `*.backup`), rename the
kn5 to `m2l_<id>.kn5`, rewrite `data/map2lap.json` (add `official`, drop `edits`, the title) and `ui/ui_track.json`'s name,
add `ATTRIBUTION.txt`, zip (split into `.zip.001`, … when above 2,000,000,000 bytes) and write `track.json`. Only with
`--upload` does it **ask before uploading** (the repo is public) and run `gh release create` on `zabooz/map2lap-tracks`; then
activate or release it on the site's admin page.

### Page

- Official tab: catalog entries merged with installed official folders; offline or catalog unreachable: installed ones
  stay listed and playable, a fixed status line says the list could not be loaded.
- StatusCard for official: as `PickedTrack`, with Install / progress / Update / Play / Delete track as above; no Edit,
  Rebuild, Build as copy.

## Open

- Whether `extension/`'s Play-time rewrites or `dnfparking`'s `surfaces.ini` change matter for AC server checksums in
  multiplayer; untested. If so, report it, do not invent a fix.
- The disk-space refusal and download cancellation (Install, above).
- A track not installed has no line on the map: `track.json` carries no points.
- Untested on a real install: the 544 MB Heiligenblut Short download into AC on Windows, and driving it afterwards.

How it is built: [architecture.md](../../architecture.md#official-tracks). Tests: `engine/tests/test_official.py`,
`engine/tests/test_server_official.py`, `ui/e2e/official.e2e.ts`, `engine/tests/test_publish_track.py`.
