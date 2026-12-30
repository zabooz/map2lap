# Releases and Linux

## Making a release

A release is code and assets apart: the archives hold the code and Python, `assets-<n>.pack` the assets that are new, and the
committed list `src/assets.json` says which asset lies where. Check for running Build/Worker processes first and stop the
generator server before replacing earthfast. Toolchains: [rust.md](rust.md); browser checks: [ui/AGENTS.md](../ui/AGENTS.md).

```powershell
.venv\Scripts\python.exe tools\build_native.py --linux
.venv\Scripts\python.exe tools\build_modelconvert.py --linux
.venv\Scripts\python.exe tools\build_weather_worker.py
.venv\Scripts\python.exe tools\build_music_worker.py
.venv\Scripts\python.exe tools\build_acplugin.py           # needs clang, lld-link, llvm-dlltool on PATH
.venv\Scripts\python.exe tools\build_editor_geometry.py    # BEFORE the UI build: ui/build.ts copies it
.venv\Scripts\python.exe tools\check.py <test files>         # those of the release's changes; all of them only when the user asks (a small computer: --limit 5400)
Push-Location ui; bun install --frozen-lockfile; bun run check; bun run build; Pop-Location
# then the browser tests that cover the release's changes
.venv\Scripts\python.exe tools\make_assets.py --write      # on the machine with all assets; then commit src/assets.json
.venv\Scripts\python.exe tools\make_release.py [--win | --linux]
.venv\Scripts\python.exe tools\test_update.py [--from v<version>]     # on Windows and on Linux
```

- Order: **Editor WASM → `VERSION` → UI build → `make_assets.py --write` → commit → packaging**. Packaging compiles nothing and
  refuses a stale helper or plugin (hash receipts in `src/bin/*.json`), a page built before the version changed, and a list that is
  not committed or does not fit the folder.
- `make_assets.py` compares with the list of the latest release and prints what is new: **read it before publishing, a pack stays
  online for good**. Without new assets it writes no pack, only the list.
- `make_release.py` packs `dist\Map2Lap-<version>-win64.zip` and `dist\Map2Lap-<version>-linux-x64.tar.gz`, each with the
  Python that runs it (3.14.10 now). It needs neither textures nor library nor Track Studio's files, so a fresh clone can pack.
  `tools/` and the tests stay out.
- A GitHub release `v<version>` carries both archives under exactly these names (the page's update check looks for them), the new pack
  and `src/assets.json` as `assets.json` (the update loads its assets before the archive).
- `test_update.py` runs the finished archives with their own start scripts against a copy of GitHub: an update from the latest
  release, a new user, an update to a next release.
- Release notes go into the GitHub release; drafts stay under ignored `out/`.
- `VERSION` and `TRACK_VERSION` in `src/app/version.py` change only at a release (rules in its docstring).

## Rules and traps

- **Never ship the user's `library/`, and never `assets/`**: the start scripts replace the folders an update contains, and 0.8.2
  would lose its assets. The updater refuses archives with either.
- **Never change or delete a published pack or its release**: later versions load from it.
- A path that no longer ships stays in `removed` of the list, so that every older version deletes it.
- Only the Jupiter recording and its analysis under `assets/music/songs/Jupiter/` ship with the scenery models.
  Check both archives for those two files. Local recordings and Blender projects stay out of Git and the archives.
- Shipped data that builds read offline: `assets/osm-tyre-barriers.jsonl`, `assets/cableways`, `engine/sidewalk_tags.npz`
  (refresh tools in the [tool catalogue](../tools/README.md)). `engine/buildings/styles.json` changes the revisit cache
  key.
- Update copying: `Start Map2Lap.bat` / `start.sh` keep `update/ready` for retry on a copy error. The installed
  version's starter applies an update, so new checks protect only updates started by a version that has them.
- Both start scripts hold `out/update.lock` while they install, so a second double-click waits.
- The last window and the updater share `server._shutdown_blocker`. An update reserves the restart under the server lock
  before looking up the archive. Other POST and PUT requests register before checking the reservation and reading their
  bodies. During an update they receive 503 and the connection closes. Studio uses 409 for actual draft conflicts.
- Studio holds a shared Web Lock from the first edit until the last acknowledgement, including unsent changes and retries.
  Settings requests the exclusive lock without queuing a restart. Another window's edits during an update wait for
  the download to fail or the new server to become ready. The server also protects requests across browser profiles.

## Start and restart

- `app/startpage.py` holds `out/map2lap.lock` for the process lifetime. Each installation has one server. It binds a loopback
  port from 8800 through 8819 and publishes it in `out/map2lap.port`. The start page and generator share this listener.
  A second launch opens the same address. After an update, `--no-browser` tries the published port first so the open page reconnects.
- Windows app mode uses a separate browser profile under `%LOCALAPPDATA%\Map2Lap\window`. The default browser is the fallback.
  On Linux, `app/window.py` looks for Chrome, Chromium, Brave and Edge on `PATH`, preferring the desktop default when supported.
  Each uses its own profile in `$XDG_CONFIG_HOME/map2lap/window/<browser>` (normally `~/.config/map2lap/window/<browser>`).
  Pages opened with `/#app` keep `/api/alive` open. After the last disconnect, `app/window.py` allows six seconds for a reload.
  The server waits for active work such as saves, builds, installations and lobby hosting. A manual start with `--no-browser`
  and no app connection stays up until stopped explicitly.

## Assets at the user's

| What | Where |
|---|---|
| The list, comparing, loading out of packs, putting into place | `src/app/assetsync.py` |
| The page and its small server until the files for the start are there | `src/app/startpage.py` |
| Song designs, library and Track Studio behind the running server | `src/app/assetloader.py` |
| The update: assets first, then the archive | `src/app/updater.py` |

- Map2Lap starts as soon as the files for tracks from the map are there (65 MB). Everything else is in a group of the list (`later`:
  songs, library, studio) and follows while Map2Lap is in use. `make_assets.group` sorts by path; what no rule names counts as needed.
- Whatever reads files of a group calls `assetsync.need(group)` first: it moves the group to the front and raises the message
  that the page shows ("Song designs are still loading (45 %). Try again in a moment.").
- `src/assets.installed` holds the hash of the list that `assets/` fits and the groups that are complete. The archive brings it empty,
  so every update compares all files once.
- A pack in the Map2Lap folder is used before GitHub: for users without a stable connection.
- A Git checkout never loads anything (`updater.possible`).

## Linux

| What | Where |
|---|---|
| Steam, Proton prefix, Play, processes, folder picker, free memory | `src/app/system.py` |
| Detecting and installing CSP | `src/app/csp.py` |
| Start | `start.sh`, `Map2Lap.desktop` (counterpart of `Start Map2Lap.bat`) |

- Play starts `acs.exe` the way Steam does: the Steam Linux Runtime's `_v2-entry-point`, then
  `proton waitforexitandrun`, or `proton run` while AC or Content Manager already runs (their open Wine prefix would
  hold the race back otherwise).
- With CSP enabled, Play adds `dwrite=n,b` to `WINEDLLOVERRIDES` for that process only; Steam-launched sessions need
  their own launch option (Settings shows it).
- Live music sessions on hosts with many CPUs get a `WINE_CPU_TOPOLOGY` limit: a workaround for CSP crashes when
  committing streamed collision. An explicit value wins.
- CSP is not bundled; the page warns when it is missing or differs from the tested version.
- Develop on Linux: `python3.14 -m venv .venv`, `.venv/bin/python -m pip install -r requirements.txt`, `./start.sh`.
