# One stream to the site (app) implementation plan

The local server holds one authenticated site stream while the installation needs multiplayer. A visible
Official races map opts the stream into position updates. Several maps share the same upstream samples.
The protocol and failure handling are in the [design](../specs/2026-12-10-race-stream-design.md).
The matching website plan is in `map2lap-site/docs/superpowers/plans/2026-12-10-race-stream.md`.

## 1. Share the connection and track map demand

- [x] Add `app/sitefeed.py` with a single reader, current views, monotonic grid age and connection status.
  Invalidate ticket freshness on reconnect or a site `stale` event until a new snapshot arrives.
- [x] Use the standard `GET /api/stream` for races and lobbies. Switch to `?live=1` when the first local live map
  subscribes and back after the last listener leaves. Keep only the newest frame per local listener.
- [x] Enforce six-second socket timeouts, jittered reconnects and a 60-second pause for a replaced stream or
  rejected key. Close after the 30-second demand window when no map, lobby or launch needs the stream.
- [x] Verify subscriber sharing, the credential header, slow-reader handling, presence and freshness in
  `engine/tests/test_sitefeed.py`.

## 2. Make race and lobby actions resilient

- [x] Add `multiplayer.api_request`, `site_json` and `site_get` in `src/app/multiplayer.py`.
  Allow one retry after a broken connection for reads and idempotent lobby build reports.
  Send roll, leave, open, join, start and close once per user action.
- [x] Exercise the request behavior in the multiplayer tests.

## 3. Serve official races from the feed

- [x] Serve local grid polls from a single snapshot. Before the first grid, return HTTP 200 with `grid: null`.
  Advance `server_time_ms` from the receipt time for the countdown and Join's final deadline check.
- [x] Take Join's ticket and Install's track selection from a fresh grid. Use the one-shot read when a reconnect
  has invalidated the grid. Keep the installation key, address and passwords in the local server.
- [x] Relay local `/api/multiplayer/live` through `feed.listen()` and `feed.unlisten(listener)`.
  Cover local grid, install, join and disconnect behavior in `engine/tests/test_server_multiplayer.py`.

## 4. Serve self-hosted lobbies from the feed

- [x] Use public list entries for browsing and matching private views for members, including an installation which
  hosts one lobby and joins another. Compute `can_drive` locally and preserve the host's loopback address.
- [x] Keep lobby presence through the stream. Read reachability, members and starts from its snapshots.
  Retain the host's ten-second local checks for track changes, acServer and relay failures.
- [x] Fetch the track code and checksum once for Build. Report progress in a worker at most every three seconds
  and check the completed track. Serialize those reports with local member actions.
- [x] Verify the local routes, fresh and stale tickets, dual membership, progress and host cleanup in
  `engine/tests/test_server_lobby.py` and `engine/tests/test_lobby.py`.

## 5. Show stream state and subscribe only visible maps

- [x] Poll the local grid and selected lobby every second and the overview every two seconds.
  Keep the last grid during a short reconnect. Show a notice after ten seconds without a healthy feed,
  after two failed local requests or when the site rejects the key.
- [x] Open the map's EventSource only when Official races is selected, the document and map are visible and
  Settings and Feedback are closed. Cover visibility transitions in `ui/e2e/multiplayer.e2e.ts`.
- [x] Build the shipped `src/web` from `ui/`.

## 6. Verify the app against the site

- [x] Run the focused Python suites with `tools/check.py`.
- [x] Run the Bun website and Python HTTP handlers together on loopback. Check the upstream position-read count
  before any map opens, with two maps, after one closes and after the last closes. The grid must stay current.
- [ ] On the affected connection, host a lobby and drive an official and a self-hosted race through a brief
  network interruption. Verify Join and Drive on the first click and confirm that the hosted lobby stays listed.
- [ ] Coordinate the app rollout with the site's stream deployment and verify production availability.
