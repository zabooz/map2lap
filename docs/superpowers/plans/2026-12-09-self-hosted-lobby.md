# Self-hosted lobby (app) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Multiplayer → Self-hosted a player hosts a lobby with Kunos' acServer on a freshly built Map2Lap track;
others join it, build the track from its code, get a tick when their build matches, and all drive when the host
presses Play.

**Architecture:** Pure helpers first (`app/lobbydigest.py` driving checksum, `app/lobbyfresh.py` freshness and
pre-checks), then the host's machinery (`app/upnp.py`, `app/acserver.py`), the site client and host state
(`app/lobby.py`), the local routes in `src/server.py`, and last the page (`ui/src/components/SelfHosted*.tsx`).
Joining reuses `multiplayer.prepare()` and `system.start_ac()`.

**Tech Stack:** Python 3.14 (stdlib only for new modules), unittest in `engine/tests`, React + Bun in `ui/`.

**Spec:** `docs/superpowers/specs/2026-12-09-self-hosted-lobby-design.md`; the site's API:
map2lap-site `docs/superpowers/plans/2026-12-09-self-hosted-lobby.md` (Tasks 2–3 Interfaces).

## Global Constraints

- AGENTS.md rules: TDD, short functions, docstrings naming inputs and saying "Pure." when pure, comments say how it
  is now. Run only the change's own test file (`.venv/bin/python tools/check.py test_<name>`), then build and commit.
- No race data through our servers; the site sees only lobby fields, member states and the start.
- Never log the installation key, acServer passwords or addresses. The page never sees the server password.
- Local routes only from Map2Lap's own page: `LOCAL_HOSTS` and `_own_page()` as `_multiplayer` does.
- Map2Lap writes generated server configs under its own folder (`out/lobby/`), never into `<AC>/server/cfg`;
  `REGISTER_TO_LOBBY=0` always.
- acServer facts (tested on Linux 2026-12-09): track needs only `server/content/tracks/<t>/data/surfaces.ini`;
  `WAIT_TIME` ≥ 20 s, counted from session start; practice `TIME=0` crashes it, use `TIME=1440`; it does not check
  `MAX_CLIENTS` against start places.
- Values: freshness 1 day (86,400 s); race `WAIT_TIME=120`; slots ≤ `pitboxes` of `ui/ui_track.json` and ≤
  `obj_to_kn5.SLOTS` (20); default ports TCP/UDP 9600, HTTP 8081; site calls under `/api/lobbies`.
- No Windows-vs-Linux build comparison in this plan (deferred by the user).
- UI controls: ask the user before building them (layout decided: host left, list middle, lobby right).

## Review Focus

- **Map2Lap closes or crashes while hosting**: acServer must not outlive it and the UPnP mappings must go;
  `server.py`'s shutdown path calls `lobby.close()`. Test in Task 5 (close stops the child and deletes mappings).
- **A joiner already has another track under the host's folder name**: never replaced. Test in Task 6.
- **The host rebuilds or deletes the hosted track while the lobby is open**: the lobby closes with a message
  (checksum no longer the registered one). Test in Task 5.
- **AC already running, a build running, or CSP installing when the start arrives**: the member is not started and
  sees `_play_blocker()`'s reason. Test in Task 6.
- **OSM tags pinned a week apart on host and joiner**: both refresh their pin before hosting/joining, so "fresh"
  means the server's current ETag. Test in Task 2.

---

### Task 1: Driving checksum

**Files:** Create `src/app/lobbydigest.py`; Test `engine/tests/test_lobbydigest.py`

**Interfaces:** Produces `driving_checksum(track_dir: Path) -> str` (64 hex).

SHA-256 over, in sorted file order: for each `*.kn5` in the track folder (not subfolders), every node in `kn5.walk`
order: name, for meshes `vertices["pos"]`, `["normal"]`, `["uv"]` bytes and `indices` bytes, for empties the matrix
bytes; textures and materials not included. Then `data/surfaces.ini` with `\r\n` → `\n`.

- [ ] **Step 1: Failing tests** (small kn5 written with `kn5.write` into a temp track folder): `same tracks give the
  same checksum`; `a texture byte does not change it`; `CRLF in surfaces.ini does not change it`; `a vertex moved
  1 mm changes it`; `an AC_PIT_1 empty moved changes it`; `map2lap.json does not change it`.
- [ ] **Step 2:** `.venv/bin/python tools/check.py test_lobbydigest` → FAIL.
- [ ] **Step 3:** Implement. **Step 4:** run → PASS.
- [ ] **Step 5:** On the scratch builds of 2026-12-09 (AVX-512 vs AVX2 numpy, if still in the scratchpad) the two
  checksums are equal; note it in the commit message. Commit `Checksum the driving geometry of a track for lobbies`.

### Task 2: Freshness and pre-checks

**Files:** Create `src/app/lobbyfresh.py`; Modify `engine/osmtags.py` (refresh of the pin); Test
`engine/tests/test_lobbyfresh.py`

**Interfaces:**
- Produces: `hostable(info: dict, ui: dict, now: float, current: dict) -> str | None` (None = fresh, else the English
  reason shown), `start_places(ui: dict) -> int`, `join_check(lobby: dict, current: dict) -> "version" | "data" | None`,
  `current_data(refresh: bool) -> dict` (`{"version", "overture", "osm"}`).

`hostable` refuses: Editor-saved (`edited`), official, no kn5, `info["version"] != current["version"]` ("Built with
another Map2Lap version"), other `data` ("Map data changed since this build"), `now - info["built"] > 86400` ("Built
over a day ago"), `start_places(ui) < 2` ("Too few start places"). `start_places` reads `pitboxes` (int or decimal
string), capped at 20, for routes, circuits and areas alike. `current_data(refresh=True)` asks the OSM tags server for
its current ETag and re-pins when it changed (new `osmtags` function, e.g. `refresh_pin(raw_dir, fetcher)`, through
netfetch), then returns `generator.data_versions()` plus `version.VERSION`.

- [ ] **Step 1: Failing tests** for each refusal and the fresh case of `hostable`; `start_places` with 20, "10",
  missing, 30 → 20; `join_check` for equal, other version, other overture, other osm; `refresh re-pins a changed
  ETag` (fake fetcher).
- [ ] **Step 2–4:** FAIL → implement → PASS (`tools/check.py test_lobbyfresh`).
- [ ] **Step 5:** Commit `Tell which tracks are fresh enough to host and whether a lobby can be joined`.

### Task 3: UPnP port mapping

**Files:** Create `src/app/upnp.py`; Test `engine/tests/test_upnp.py`

**Interfaces:** Produces `open_ports(ports: list[tuple[int, str]], description: str, timeout: float = 3) ->
Mapping | None` and `Mapping.close() -> None`; pure helpers `ssdp_location(reply: bytes) -> str | None`,
`control_url(xml: bytes, base: str) -> tuple[str, str] | None` (URL, service type: `WANIPConnection:1/2` or
`WANPPPConnection:1`), `soap(action: str, service: str, args: dict) -> bytes`.

SSDP `M-SEARCH` to 239.255.255.250:1900 for `urn:schemas-upnp-org:device:InternetGatewayDevice:1`; local address by
a UDP `connect` to the gateway; `AddPortMapping` (lease 0, the description "Map2Lap lobby") per port/protocol;
`close` sends `DeletePortMapping`. Any failure → None (the page then shows the port-forwarding guide).

- [ ] **Step 1: Failing tests**: the three pure helpers on recorded samples; `open_ports maps and close unmaps` against
  a fake gateway (`http.server` on 127.0.0.1 answering the description and SOAP, SSDP bypassed by passing its
  location); `no gateway → None`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `Open the lobby's ports by UPnP`.

### Task 4: acServer config and process

**Files:** Create `src/app/acserver.py`; Test `engine/tests/test_acserver.py`

**Interfaces:** Produces `server_cfg(phase: "waiting" | "race" | "free", setup: dict, password: str, ports: dict) ->
str`, `entry_list(car: str, slots: int) -> str` (both pure), `install_track_data(ac: Path, track_dir: Path)`,
`class Server(ac: Path, work: Path)` with `start(phase, setup, password)`, `stop()`, `running() -> bool`,
`race_over(since: float) -> bool`.

`setup`: `track, car, slots, laps, sun_angle, ambient, road, graphics`. Phases: waiting/free = one `[PRACTICE]` with
`TIME=1440`, `IS_OPEN=1`; race = one `[RACE]` with `LAPS` (1 for routes, the host's for circuits), `WAIT_TIME=120`,
`IS_OPEN=1`. `[SERVER]`: `REGISTER_TO_LOBBY=0`, `MAX_CLIENTS=slots`, `PASSWORD`, `LOOP_MODE=1`, ports, `SUN_ANGLE`.
`install_track_data` copies `data/surfaces.ini` to `<ac>/server/content/tracks/<name>/data/`. `start` writes the files
under `work`, launches `<ac>/server/acServer(.exe) -c … -e …` with `cwd=<ac>/server` (Linux: the native `acServer`),
stopping a running one first. `race_over` = a `*.json` newer than `since` in `<ac>/server/results/`.

- [ ] **Step 1: Failing tests**: `server_cfg` for each phase contains the keys above and never `TIME=0`;
  `entry_list` has `slots` `[CAR_n]` sections; `install_track_data` copies only surfaces.ini; `race_over` on a temp
  results folder; an integration test `a real acServer answers /INFO with the track` that runs only when
  `MAP2LAP_ACSERVER_AC` names an AC folder (copies `server/` into a temp dir first, as on 2026-12-09).
- [ ] **Step 2–4:** FAIL → implement → PASS (also once with `MAP2LAP_ACSERVER_AC` set on this machine).
- [ ] **Step 5:** Commit `Write acServer's config for a lobby and run it`.

### Task 5: Site client and the host's lobby

**Files:** Create `src/app/lobby.py`; Test `engine/tests/test_lobby.py`

**Interfaces:**
- Consumes: Tasks 1–4; the site API of the site plan.
- Produces: `request(path: str, fields: dict | None = None, method: str | None = None) -> dict` (Bearer key as
  `multiplayer._site`, base `MAP2LAP_RACES_URL` or `feedback.BASE_URL`, `/api/lobbies/<path>`, IPv4 only, raises
  `multiplayer.Refused`); `class Hosting` with `open(ac, track_dir, options) -> dict`, `play() -> dict`, `tick()`,
  `close()`, `state() -> dict` (for the page: phase, reachable, ports mapped, lobby id, error).

`open`: `hostable` (Task 2) or Refused; checksum (Task 1); `install_track_data`; `Server.start("waiting", …)` with a
random password (`secrets.token_urlsafe(12)`); `open_ports` for TCP+UDP 9600 and TCP 8081 (None → state shows the
guide); `POST /api/lobbies`. `play`: new password; `start("race" | "free")`; `POST <id>/start` with it; the host's own
drive is a member drive (Task 6) to `127.0.0.1`. `tick` (called from the page's polling): a race whose
`race_over(started)` is true → `start("waiting")` with a new password; the hosted track's checksum changed → `close()`
with "The hosted track changed". `close`: stop server, `Mapping.close()`, `DELETE mine`.

- [ ] **Step 1: Failing tests** with a fake `request` and a fake `Server`/`open_ports`: open registers code, checksum,
  slots and data versions; play restarts with a new password and posts it; tick after the race returns to waiting;
  tick with a changed checksum closes; close stops the server, unmaps and deletes; `request` sends no IPv6.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `Host a lobby: acServer, ports and the site`.

### Task 6: Local routes, joining and driving

**Files:** Modify `src/server.py` (routes, shutdown), `src/app/lobby.py`; Test `engine/tests/test_server_lobby.py`

**Interfaces:**
- Consumes: Tasks 1–5, `start_build`, `multiplayer.prepare/watch/restore`, `system.start_ac`, `_play_blocker`.
- Produces routes (JSON, local-only): `GET /api/lobby` (hostable tracks with reasons, the site's list, hosting
  state), `GET /api/lobby/<id>` (site view without ticket), `POST /api/lobby/host` (track, laps, car, time, conditions,
  slots, lobby password), `POST /api/lobby/play`, `POST /api/lobby/close`, `POST /api/lobby/<id>/(join|leave|build|
  check|drive)`.

`build`: `join_check` with `current_data(refresh=True)` → Refused with the reason and posted as failed; decode the
code (`trackcode.decode`); the host's folder name: an existing folder with another `driving_checksum` →
Refused "You have another track named X"; same checksum → state ready without building; else `start_build(name=host's
track, …)`, state building. `check` (the page calls it when the build job ends): checksum equal → ready, else failed
`build`. `drive` (the page calls it when the view carries a ticket): as `join_multiplayer` (blockers, Steam/Proton,
`weather.install_track`, `acplugin.install`, `prepare` with the ticket, `watch`, `start_ac`), back in the lobby when
AC ends. Map2Lap's shutdown calls `Hosting.close()`.

- [ ] **Step 1: Failing tests** (server handler with fakes, as `test_server_official.py`): another track under the
  host's name is not replaced; a same-checksum folder is ready without a build; other version → failed `version`;
  check after a differing build → failed `build`; drive while AC runs → refused with the blocker; routes refuse
  foreign hosts and pages; shutdown closes hosting.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `Join a lobby: build from its code, check, drive`.

### Task 7: The Self-hosted tab

**Files:** Create `ui/src/components/SelfHosted.tsx` (+ `.module.css`), `HostPanel.tsx`, `LobbyList.tsx`,
`LobbyDetails.tsx`; Modify `ui/src/components/Multiplayer.tsx` (replace the "Coming in a later version" text),
`ui/src/App.tsx:344-349` (middle area: `LobbyList` instead of `TrackMap` when Multiplayer → Self-hosted); Test
`ui/e2e/self-hosted.e2e.ts` with stand-ins in `ui/e2e/server.py`.

- [ ] **Step 1: Ask the user** for the exact controls of the host panel, the list's columns and sorting and the
  lobby panel's buttons and texts (memory: ask before choosing controls); write the answers into the spec.
- [ ] **Step 2: Failing e2e tests**: hosting a fresh track shows the lobby as open with its reachability; an old
  track shows its reason and Rebuild; a lobby in the list shows its details on the right; join → build progress →
  tick; the host's Play starts the drive for ticked members (stand-in AC); after the race the lobby is shown again.
- [ ] **Step 3:** `cd ui; bun run build; bun --bun x playwright test e2e/self-hosted.e2e.ts --project=chrome` → FAIL.
- [ ] **Step 4:** Implement (polling `/api/lobby` every 10 s while the tab is open, the picked lobby every 3.5 s
  as official races; host `tick` with it).
- [ ] **Step 5:** `bun run check`, the e2e file → PASS; `bun run build`; commit `ui/` and `src/web`:
  `Host and join self-hosted lobbies in the Multiplayer tab`.

### Task 8: A drive with two machines (manual)

- [ ] Host on this Linux machine, join from a second AC install; check: 120 s wait is enough to load, the race's
  results JSON appears and everyone is back in the lobby, the conditions the joiner sees (acServer's `0x78` vs
  `race.ini`), `SUN_ANGLE` outside the day, an area's free driving with a late joiner. Write the answers into the
  spec's open questions.
