# Self-hosted races: a lobby to find each other, races between the players

## Intent

The Multiplayer tab has two parts (`ui/src/components/Multiplayer.tsx`, `KINDS`): **Official** (scheduled races on
our race server, with AI) and **Self-hosted**, empty today. Self-hosted lets players race each other on **their own
Map2Lap tracks** without our race server: one player hosts with Kunos' acServer from their own AC install, the others
find that race in a lobby list on our site and join it directly.

Our site only helps people find each other. **No race data goes through our servers**: no relay, no hosting for
players. The site may knock on the host's acServer HTTP port to check it is reachable and what it runs (decided).

Why: players want to race friends (and strangers) on tracks they built themselves, routes, circuits and areas, which
the official rotation will never carry.

## Goals

- A host picks one of their **freshly built** Map2Lap tracks, sets the drive (as in Play) and opens a lobby. The app
  writes the acServer config, starts Kunos' acServer from the host's AC install, makes the ports reachable and
  registers the lobby on the site.
- Everyone with the Self-hosted tab open sees the open lobbies: track, host, car, session, conditions, players/slots,
  password or not.
- A joiner picks a lobby; Map2Lap **builds the track from the host's track code** on the joiner's machine, checks
  that the result matches the host's (driving geometry checksum), then starts AC connected to the host.
- Players **wait together in the lobby** in the app: each builds the track with a button, everyone sees who is
  building and who is ready (a tick), and the **host presses Play** to start everyone's AC at once (decided).
- Routes (A→B) and circuits get a race; areas get free driving (they are freeroam only). After a race everyone is
  back in the lobby (decided).
- The host's drive conditions (weather, season, fog, temperatures, time of day) reach every joiner the way official
  races set them locally today (`app/multiplayer.py` `prepare()`, `weather.apply_session`).

## Non-goals (for now)

- **AI** in self-hosted races: acServer has no AI cars; our race server (rustyAC) must never be distributed.
- **Kunos tracks** and other mods' tracks (left out by the user for now).
- Downloading the track from the host when the build differs (decided: refuse with a hint instead).
- Tracks edited in the Editor (their edits are not in the code; they cannot be rebuilt elsewhere).
- Relay or NAT traversal through our server; hosting behind CGNAT/DS-Lite.
- Our own race flow (dice grid, registration timer, records) in self-hosted races.

## Anti-goals

- Race traffic through our infrastructure, even as a fallback.
- A lobby that lets someone send players to a third party's address (the site takes the address from the request).
- A joiner who joins a different track than the host's and finds invisible walls or holes: no join without a matching
  checksum.
- Free text from players in the list (nothing to moderate).
- Announcing the host's server in Kunos' public list (`REGISTER_TO_LOBBY=0`).

## Facts found (2026-12-09)

- **Builds are reproducible on one machine.** `guillaumes_daluis`, built cold three times (`BNE_COLD`, map data from
  the cache, OSRM asked again; 31 workers, 31, 4 workers with reversed tile order): every kn5 and track file
  byte-identical. Only timestamps differ: `data/map2lap.json` `"built"`, the kn5 mtime key in
  `data/map2lap_editor/manifest.json` and `data/map2lap_objects.json`, zip entry times.
- **The CPU changes textures, not geometry.** The same build with numpy limited to AVX2
  (`NPY_DISABLE_CPU_FEATURES="X86_V4 AVX512_ICL"`) against AVX-512: all 1,528 meshes identical (vertices, normals,
  indices), all empties identical; 101 of 235 `ground_*.dds` differ in 0.008 % of their bytes (mean brightness
  shift ±0.002/255); `ai/fast_lane.ai` differs in 3 float32 last bits. So whole-file hashes refuse valid joins
  between different CPUs.
- **Windows vs Linux: not tested.** The Rust module is built per OS (`.pyd`/`.so`) and calls each OS's math library;
  Python writes text files with `\r\n` on Windows (`make_track_folder.py` writes `surfaces.ini`, `map.ini`,
  `ext_config.ini`, `ui_track.json` in text mode).
- **A build records its data versions** in `data/map2lap.json`: `"version"`, `"track_version"`, `"code"`,
  `"data": {"overture": "2026-11-18.0", "osm": "<ETag>"}`, and the route thinned (`"line"`).
- **Map data that changes:** OSRM routes on today's map; the OSM tags file (`engine/osmtags.py`) is rewritten in
  place about weekly, and an installation pins its ETag for up to 7 days (`VERSION_TTL_S`), so two machines can use
  different versions on the same day; Overture releases are immutable. A build also needs the same Map2Lap version
  (the engine builds differently from version to version).
- **Kunos' acServer** (v1.15, protocol 202) is in every AC install: `server/acServer(.exe)`. Its HTTP port answers
  `GET /INFO` without auth, e.g. `{"name","clients","maxclients","track","cars","pass","session","sessiontypes",
  "durations","timeleft","tport","port","cport",...}`; `GET /JSON|-1` lists the slots (model, skin, driver name,
  connected). Tested locally. It reads per track `server/content/tracks/<track>/data/surfaces.ini`,
  `drs_zones.ini`, `models.ini`, per car `server/content/cars/<car>/data.acd`. It checks only `surfaces.ini` and the
  car's `data.acd` on join, not the track's kn5 (`map2lap-server/docs/protocol.md`).
- **acServer on Linux, tested 2026-12-09** (a copy of `server/` with the Map2Lap test track): a Map2Lap track
  needs only `content/tracks/<track>/data/surfaces.ini` (no `drs_zones.ini`: a warning; no `models.ini`).
  `MAX_CLIENTS` above the track's start places is accepted (acServer does not know them: the app limits it).
  `WAIT_TIME` is at least 20 s and counts from the session's start, not from players arriving; an empty race
  restarts after it ("0 laps, will not save json", NextSession). `SUN_ANGLE=-120` is accepted without a warning
  (whether AC shows night: untested). A practice with `TIME=0` crashes acServer (nil pointer in NextSession);
  `TIME=1440` runs 24 h. The server computes its own road temperature (ambient 20 → road 46 with `3_clear`).
- **UPnP**: no `miniupnpc` wheel for CPython 3.14 on Windows (PyPI, 2026-12-09): our own small client with the
  standard library (SSDP discovery, SOAP `AddPortMapping`/`DeletePortMapping` on the gateway's WANIPConnection).
- **Joining is already written** for official races: `multiplayer.prepare()` writes `race.ini` with `[REMOTE]`
  (host, port, password, car), the session and the conditions, and restores the offline file afterwards.

## Approaches

1. **Host runs Kunos' acServer, site keeps the lobby list, joiners build from the code** (chosen).
2. Relay through our VPS so nobody opens ports: race data through us; refused.
3. Private races on our race server: race data through us, VPS cost per race; refused.
4. Ship our own race server without rustyAC: the network part would have to be rewritten; by far the most work.

## Design

### Track freshness (decided)

The Self-hosted tab offers **only fresh tracks** for hosting. Fresh: built (not Editor-saved, not official) with the
running Map2Lap `version`, the Overture release the app uses now, and the OSM tags ETag the app sees now, at most
**one day** ago (my call; the checksum is the real test, the age only spares useless builds). A track that fails
shows why ("built 3 days ago", "map data changed") and a **Rebuild** right there.

If OSRM's daily map changes make routes differ between host and joiner, the lobby can carry the host's route:
`generator.build(line=...)` already builds from an earlier build's route instead of asking OSRM (later, only if the
tests show the need).

Areas have start places too (checked 2026-12-09: a 1 km² area in Heiligenblut got 20 `AC_START_n`/`AC_PIT_n` and
`pitboxes` 20, `run` free).

A joiner's app checks the lobby's `version`, Overture release and OSM ETag against its own **before** building:
another Map2Lap version → "Update Map2Lap" / "the host must update"; other map data → "the host must rebuild".

### Driving checksum (my call, from the CPU test)

One SHA-256 over what decides the shared drive, independent of CPU and OS text conventions:
- every kn5 of the track folder: node names, mesh vertices (position, normal, uv) and indices, empties' matrices
  (read with `track/kn5.py`); **not** the embedded textures;
- `data/surfaces.ini` with line endings normalised.

Not in it: textures, `ai/` (no AI online), Map2Lap metadata, editor files. The host's app computes it at opening;
the joiner's after building. Mismatch → no join, "Your build differs from the host's: the host should rebuild now".

### Hosting (left sidebar)

Options as in Play, shown in the panel (no dialog, decided), without AI and without a session choice (the track's
kind decides, below): laps (circuits), car (one for all), time of day, weather, intensity, season, fog, plus
**slots** (at most the track's start places, host included: `ui/ui_track.json` `pitboxes`, up to
`obj_to_kn5.SLOTS` = 20, fewer where `startgrid.py` finds no room, e.g. 20, 10, 6 on installed tracks; a full lobby
takes nobody else; read like `server._opponent_limit` reads it for Play, but for areas too, which have start
places from `startgrid.area_grid`; the chosen number becomes acServer's `MAX_CLIENTS` and the `entry_list.ini`
entries, and the site takes the lobby's size from `/INFO` `maxclients`; joiners have the same places because the
checksum covers the `AC_PIT_n`/`AC_START_n` empties) and an optional **lobby password** (to join the lobby, for races
among friends). Temperatures, wind and grip ("Air and road") left out of the panel for now. Then **Open lobby**:

1. Copy the track's `data/surfaces.ini` into `<AC>/server/content/tracks/<track>/data/` (all acServer needs, tested);
   Kunos cars' `data.acd` are already in `server/content/cars`.
2. Write `server_cfg.ini` / `entry_list.ini` into a Map2Lap folder (never the user's `server/cfg`), start
   `acServer -c ... -e ...` as a child process, `REGISTER_TO_LOBBY=0`, with a **random acServer password** that only
   lobby members get through the site (like official races' one-time password): knowing the address is not enough.
   It runs from opening on, so the site can probe it while players gather.
3. Open the TCP/UDP and HTTP ports by **UPnP**; if that fails, show a port-forwarding guide (CGNAT/DS-Lite: hosting
   impossible, joining works).
4. Register with the site (below). Show the lobby's state where the controls were: reachable or not, players.

**Close lobby** (and app exit) stops acServer, removes the UPnP mappings and deletes the lobby on the site.

### acServer per lobby state (my call, from the tests)

acServer's race clock runs from its own start, so the app restarts the process per phase (same ports, a second):
- **Waiting** (lobby open, between races): a practice of `TIME=1440` with a fresh random password nobody has
  yet. Only the site's `/INFO` probe talks to it.
- **Play on a route or circuit**: a single race session (`LAPS` 1 for A→B, the host's laps for a circuit,
  `WAIT_TIME=120`, my call: AC loads a big Map2Lap track in about a minute or more), password sent to the ready
  members. When acServer writes the race's results JSON into its `results/` folder, or after `RACE_OVER_TIME`, the
  app returns it to Waiting: everyone is back in the lobby.
- **Play on an area**: a practice of `TIME=1440` that stays until the host closes the lobby.

### The lobby flow (decided)

1. The host opens the lobby and waits in it in the app; AC is not running yet.
2. Players join the lobby in the app (lobby password if set) and appear there by driver name.
3. Each presses **Build track**; everyone in the lobby sees who is building (with progress) and who is ready. Ready =
   built and the driving checksum matches: a **tick**. The host's own track counts as ready.
4. The **host presses Play**: the site passes the start to every app with a tick (they poll every few seconds, like
   official races); each starts AC connected to the host, the host's own AC to `127.0.0.1` (the host drives too).
5. **After a race everyone is back in the lobby**; ticks stay (the track is built), the host can press Play again.
   Who joins meanwhile builds and drives at the next start.

By the track's kind (decided; acServer details to check while building):

| Kind | After Play | End | Who comes later |
|---|---|---|---|
| Route (A→B) | race from the grid, one session with a load wait (`WAIT_TIME`, ~60–90 s) before green | all finished or time up → back to the lobby | at the next start |
| Circuit | race of the host's laps, same | same | same |
| Area | free driving, no race (an open practice session without end, or a very long one) | the host closes the lobby | any time once ticked: Play is already pressed |

### The lobby list (middle) and the picked lobby (right)

The middle area shows the lobbies as a wide sortable list instead of the map (a first for the page: every other tab
shows `TrackMap` there): track title, country/region, host's driver name, car, session, players/slots, password.
The right details area (`.details`, as Official uses it) shows the picked lobby: track facts, conditions, the members
with their build state and ticks, and **Join lobby** / **Build track** (the host: **Play**, **Close lobby**).

Controls (decided 2026-12-09, from the sketch shown to the user):
- **Host panel (left):** the track as a **dropdown** of the user's own tracks; one that cannot be hosted stays in it,
  greyed with its reason, and a **Rebuild** button appears for it. Below: car, time of day, weather, intensity,
  season, fog, laps (circuits only), places (2 up to the track's start places, at most 8), lobby password (optional), then
  **Open lobby**. Once open, the panel shows reachable or not, ports (UPnP or the forwarding guide), the players,
  and **Start** / **Close lobby**.
- **Lobby list (middle):** columns track, kind, region, host, car, players/places, a lock for a lobby password;
  newest first (the user: "what makes sense": my call).
- **Picked lobby (right):** title, kind, length, laps, conditions, the members with their state (building with
  percent, a tick when ready, failed with its reason), **Join lobby** (with a password field when locked), **Build
  track** (with progress), **Leave**.
- **Start:** when the host presses Start, AC starts **by itself** for every member with a tick ("ja, wenn es geht");
  the button texts as sketched.

### Joining

1. Join the lobby; pre-check versions and data (above). Car missing in the joiner's AC: "Car missing".
2. **Build track** builds the track from the lobby's code under the host's track folder name (acServer names the track by its
   folder), with the build's usual progress. A folder of that name that is already this track (same checksum) is
   used as it is; another track of that name is never replaced: "You have another track named X" (my call).
3. Compute the driving checksum and compare; report building/progress/ready to the site, or failed with its reason
   (other Map2Lap version, other map data, build differs): the site's admin counts them (`/admin/lobbies`).
4. On the host's start: `multiplayer.prepare()` with the lobby's host, port, acServer password, car and conditions,
   start AC like Play, restore afterwards (the existing watch/cleanup), back in the lobby.

### Relay through the VPS (decided 2026-12-09, replaces UPnP; built 2026-12-09)

Why: the user's own connection (Magenta AT, DS-Lite) has no public IPv4, and UPnP/port forwarding cannot help there;
DS-Lite/CGNAT is common on cable. The user decided that race traffic may go through the VPS. This replaces the
"no race data through our servers" goal, the "relay refused" approach and UPnP.

```
player's AC --IPv4--> VPS relay :P (the lobby's port) <==tunnel, opened by the host== Map2Lap (host) --> acServer 127.0.0.1:P
```

- **Fact (map2lap-server `gold/race_server.log`, Kunos acServer 1.15 Linux):** two clients both from 127.0.0.1
  (TCP ports 39380, 39386) took slots 0 and 1, raced a whole race and left cleanly. acServer tells clients apart by
  port; UDP is matched by the `0x4e <slot>` association. So the host's app may connect every player from 127.0.0.1.
- **Relay service** (my proposal): a small Rust program in the map2lap-server workspace, its own container next to
  `race`, so a site deploy never cuts a race. It publishes a pool of lobby ports (9700-9719, TCP+UDP: at most
  **20 lobbies**, decided by the user) and one tunnel port for hosts.
- **Tunnel** (my proposal): the host's app opens one TCP connection to the relay (control + every player's TCP
  stream, multiplexed with a stream id and length) and sends the players' UDP datagrams over UDP to the relay (kept
  open through NAT/CGNAT by the 18 Hz traffic and a keepalive every 15 s). UDP stays UDP: a lost car update is not
  retransmitted, so a lossy line does not stall the race. The host side opens, per player, a TCP connection and a UDP
  socket to acServer on 127.0.0.1.
- **Authorisation:** the site gives the host a relay token when it opens the lobby (HMAC with a secret only site and
  relay share: lobby id, expiry); the relay accepts a tunnel only with a valid token and frees the port when the
  tunnel ends. The relay forwards only to the host's app, which only connects to its own acServer: it is no open
  proxy.
- **Limits:** at most 20 lobbies and **8 players per lobby, the host included** (decided by the user 2026-12-09;
  fewer when the track has fewer start places, and the panel offers only those); proposals: a bandwidth cap per
  lobby (2 Mbit/s each way), a lobby port closes when its tunnel is gone for 30 s.
- **What changes in the lobby:** the address in the tickets is the VPS and the lobby's port; the site's
  reachability probe becomes "tunnel up" (the relay reports it), `/INFO` through the tunnel if the site still wants
  it. UPnP and the port-forwarding guide are removed (multiplayer is not released: no compatibility). The host still
  drives to 127.0.0.1 directly.
- **Built:** map2lap-server `relay/` (`m2l-relay`, wire in its `lib.rs`), map2lap-site `src/lobbies.ts` (token,
  `GET /lobbies` of the relay each tick), app `src/app/relaytunnel.py` and `lobby.Hosting`. acServer runs on the
  host's PC on **the relay's lobby port P** (TCP and UDP, HTTP stays 8081): acServer tells clients its UDP port in
  the TCP handshake (from AssettoServer's `HandshakeResponse.UdpPort`, training data, not tested with Kunos' client),
  so a local 9600 would send players' UDP to the VPS's 9600, the official race server. Tested locally: the real
  relay binary and the Python tunnel pass TCP (400 kB in 16 KiB frames), UDP per player, the player's leaving and
  the tunnel's close (relay frees the port at once). Not tested: real AC clients through the relay.
- **Costs:** all race traffic of every lobby passes the VPS twice (in and out); estimated under 1 Mbit/s per lobby of
  8 (not measured: measure on the dev server). Players get the detour player -> VPS -> host in their ping.
- **Open (tests):** the HTTP port 8081 (does AC's join use it, or only 9600?); the VPS's traffic quota; whether the
  VPS has IPv6 (the tunnel could then bypass the host's CGNAT entirely).

### Site part

In `map2lap-site` (its own spec): lobby records, the relay token, the relay's tunnel list as reachability, and the
list API. The app calls it from its
Python server with the installation key, like the race calls.

## Open questions for tests (first steps of the plan)

1. **Windows vs Linux** (deferred by the user 2026-12-09: the work goes on with what can be done on Linux): build
   `guillaumes_daluis` on Windows at the same commit, compare the driving checksum with Linux's. If it differs: find
   the step and make it OS-independent (the Rust module's math is the suspect); separate lobbies per OS only meanwhile.
2. **acServer weather**: Kunos' server sends its own weather packet (`0x78`: graphics, temperatures, wind). Does it
   override the conditions the joiner's `race.ini` sets (and Map2Lap's weather effects)?
3. **Time of day**: acServer takes any `SUN_ANGLE` (tested); whether AC shows night from it needs a drive.
4. ~~Slots vs start places~~ answered: acServer does not check; the app limits `MAX_CLIENTS`.
5. ~~UPnP library~~ answered: our own, standard library only.
6. ~~acServer sessions~~ answered by the Linux tests (above); a drive must still show that a 120 s wait is enough
   and that the results JSON appears at the race's end.

## Left to the builder

The lobby record's exact fields, polling intervals, the acServer config defaults beyond the choices above, the
folder for generated server configs, the progress texts.
