# One stream to the site (app) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app holds one stream to the site (`GET /api/stream`) while it needs it; the Multiplayer pages, the
hosting thread, Join and Drive read the newest views locally, and only actions and fallbacks go over the network.

**Architecture:** A new `app/sitefeed.py` (`SiteFeed`) keeps the stream in a daemon thread, with liveness (6 s),
jittered reconnects and the views it carries. `src/server.py` answers `/api/multiplayer*` and `/api/lobby*` from it;
`multiplayer.site_get` is the one-shot GET with one retry for actions when the feed is not fresh. The pages poll the
local server every second and show the notice only after 10 s without a fresh feed.

**Tech Stack:** Python 3.14 stdlib (`urllib`, `threading`), `unittest` in `engine/tests`; React/TypeScript in `ui/`
(Bun), built into `src/web`.

**Spec:** `docs/superpowers/specs/2026-12-10-race-stream-design.md` (the site's side: map2lap-site
`docs/superpowers/specs/2026-12-10-race-stream-design.md` and its plan; the site plan comes first).

## Global Constraints

- Site stream: `GET <MAP2LAP_RACES_URL or feedback.BASE_URL>/api/stream`, `Authorization: Bearer <installation key>`
  (unredirected), `User-Agent: version.USER_AGENT`. Events `grid`, `live`, `lobbies`, `lobby`, `replaced`;
  comments (`: ping`, `: unavailable`).
- `SILENT_S = 6` (socket timeout and fresh limit), `WANT_S = 30`, first reconnect wait random **0.5–3 s**, then
  doubling up to `MAX_WAIT_S = 15`, each ±50 %, reset after `RESET_AFTER_S = 30` open; `REPLACED_WAIT_S = 60`;
  `UNAUTHORIZED_WAIT_S = 60`.
- Fresh = state `"open"` and `now - heard_at < 6`.
- `site_get(path)`: timeout **5 s**, one more try on a new connection after a network failure only.
- POSTs with an effect (roll, leave, lobby open/join/leave/start/close): one try, timeout **10 s**, never retried.
  Build-state reports (`lobbies/<id>/state`) may be retried once.
- Build progress to the site at most every **3 s**.
- Page: local polls every **1 s** (`/api/multiplayer`, `/api/lobby/<id>`), overview every **2 s**; notice only when
  `feed.state != "open"` and `feed.silent_s >= 10`, or two local polls in a row failed.
- `multiplayer.live_stream` and the per-page relay of a site stream are removed (no compatibility path).
- Installation key, `join` password and lobby `ticket` never reach the page (as today).
- Personal data stays out of the repo; tests use `203.0.113.x` addresses and fake keys.
- Work on the current branch; leave the user's uncommitted `src/app/system.py` change alone (never `git add -A`).

## Review Focus

- The page opened before the first `grid` arrives: `/api/multiplayer` must answer 200 with `grid: null` and the page
  must show "Reading the next grid…", not the notice. → Task 3 test `before the first grid the page gets grid null`.
- A launch pending while the Multiplayer tab is left: the feed must keep running (the race may need cleanup and the
  site would drop lobby presence). → Task 1 test `keeps running while busy says so`.
- A site that answers the stream with an HTTP error (e.g. 502 during a deploy): reconnect with backoff, not a tight
  loop, and not the 60 s pause meant for 401. → Task 1 test `a 502 reconnects with backoff`.
- Join while the feed is fresh but the grid holds no ticket for this race (the grid closed a second ago): refused as
  today ("The join window for this race has closed."), no fallback request. → Task 3 test.
- The host's feed goes stale (line down) while hosting: `Hosting.tick` must not close the lobby on missing data, only
  on a fresh feed whose `lobby` went null. → Task 4 test.

---

### Task 1: `SiteFeed`: parse, connect, stay alive

**Files:**
- Create: `src/app/sitefeed.py`
- Test: `engine/tests/test_sitefeed.py`

**Interfaces:**
- Produces:
  - `parse(lines: Iterable[bytes]) -> Iterator[tuple[str | None, object | None]]`: `(event, data)` per event (`event`
    defaults to `"message"`; data JSON-decoded), `(None, None)` per comment. Pure.
  - `class SiteFeed(open_stream: Callable[[float], IO[bytes]], busy: Callable[[], bool], *, clock=time.monotonic,
    wait: Callable[[float], bool] = <Event.wait>, rand=random.random)`.
    `open_stream(timeout)` returns a readable response or raises `multiplayer.Refused` (with `.status`) /
    `OSError`.
  - Methods: `want() -> None` (records the time, starts the thread if off), `fresh() -> bool`,
    `snapshot() -> dict` (`{"grid", "lobbies", "lobby", "live", "state", "silent_s"}`, copies),
    `listen(q: queue.SimpleQueue) -> None` / `unlisten(q)` (live views are put on each queue),
    `run_once() -> float` (one connect-and-read cycle; returns the wait before the next, for tests and the loop),
    `stop() -> None`.
  - `default_open(timeout) -> IO[bytes]` building the request per Global Constraints.
- Live events are stored and queued as `multiplayer.live_view(data)`.

- [ ] **Step 1: Write the failing tests** (fake `open_stream` returning `io.BytesIO` streams or raising; fake clock):
  - `test_parse_reads_events_comments_and_multiline_data`.
  - `test_events_fill_the_snapshot` (`grid`, `lobbies`, `lobby` set; `live` through `live_view`).
  - `test_fresh_only_while_open_and_heard_within_6_s`.
  - `test_a_silent_stream_counts_as_dead` (`open_stream` gets `timeout == 6`; a `socket.timeout` from read ends the
    cycle, state `"connecting"`).
  - `test_first_wait_is_between_0_5_and_3_s_then_doubles_to_15` (rand 0 and 1 at the bounds, ±50 %).
  - `test_wait_resets_after_30_s_open`.
  - `test_replaced_waits_60_s`, `test_401_waits_60_s`, `test_a_502_reconnects_with_backoff`.
  - `test_stops_30_s_after_the_last_want`, `test_keeps_running_while_busy_says_so`.
  - `test_live_views_reach_every_listener`.
- [ ] **Step 2: Run** `.venv/bin/python tools/check.py test_sitefeed` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `sitefeed.py`; reuse the event parsing in place of `multiplayer.live_events` (which goes
  in Task 3 with `live_stream`).
- [ ] **Step 4: Run** `.venv/bin/python tools/check.py test_sitefeed` — Expected: PASS.
- [ ] **Step 5: Commit** `git add src/app/sitefeed.py engine/tests/test_sitefeed.py && git commit -m "Keep one stream to the site with liveness and jittered reconnects"`

### Task 2: `site_get` and the request timeouts

**Files:**
- Modify: `src/app/multiplayer.py` (`_site`, `_open`, `request` ~29–66), `src/app/lobby.py` (`request` ~30)
- Test: `engine/tests/test_multiplayer.py`, `engine/tests/test_lobby.py`

**Interfaces:**
- Produces: `multiplayer.site_get(path: str, opener=None) -> dict` (`path` below `/api/`, e.g. `"races/next"`,
  `f"lobbies/{id}"`); `multiplayer.request` and `lobby.request` use timeout 10 for POST/DELETE and keep one try.
- Produces: `lobby.report(lobby_id: str, fields: dict) -> dict`: `POST lobbies/<id>/state`, one more try on a new
  connection after a network failure (the report is idempotent); `server._member_state` and the progress reports
  use it (Task 4).
- `lobby.request(path)` for GETs is no longer called by `server.py` after Task 4; keep it for POST/DELETE.

- [ ] **Step 1: Write the failing tests:**
  - `test_site_get_tries_again_on_a_new_connection_after_a_network_failure` (fake opener: first raises
    `TimeoutError`, second returns JSON → result, 2 opens, both `timeout == 5`).
  - `test_site_get_does_not_retry_an_http_error` (first raises `HTTPError 404` → `Refused` status 404, 1 open).
  - `test_site_get_refuses_after_two_network_failures` (status 503).
  - `test_posts_are_sent_once_with_10_s` (`request("roll", {...})` with a failing opener → 1 open, timeout 10).
  - `test_a_state_report_is_tried_again_after_a_network_failure` (`lobby.report` → 2 opens) and
    `test_a_lobby_join_is_sent_once` (`lobby.request(f"{id}/join", {...})` → 1 open).
- [ ] **Step 2: Run** `.venv/bin/python tools/check.py test_multiplayer test_lobby` — Expected: FAIL.
- [ ] **Step 3: Implement** `site_get` on top of `_open`; network failure = `Refused` from `_open` with status 503
  caused by `OSError`/`ValueError` (not `HTTPError`).
- [ ] **Step 4: Run** the same — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Retry a site GET once on a new connection; send actions once"`

### Task 3: Official races from the feed

**Files:**
- Modify: `src/server.py` (`join_multiplayer` ~629, `_multiplayer` ~1360, `_live_stream` ~1415, the feed instance and
  its `busy` next to `hosting` ~700, shutdown), `src/app/multiplayer.py` (remove `live_stream`, `live_events`,
  `LIVE_SILENT_S`)
- Test: `engine/tests/test_server_multiplayer.py` (new), `engine/tests/test_multiplayer.py` (drop the relay test)

**Interfaces:**
- Consumes: `SiteFeed` (Task 1), `site_get` (Task 2).
- Produces: `server.feed: SiteFeed` with `busy = lambda: hosting.state()["phase"] != "closed" or
  lobby_member["id"] is not None or multiplayer.pending(Path(race_ini())) or <a local live connection is open>`;
  `server.fresh_grid() -> tuple[dict, float]` (the grid and its `server_time_ms` estimate now: from the feed when
  fresh, else `site_get("races/next")`).

- [ ] **Step 1: Write the failing tests** (feed replaced by a stub with `snapshot()`/`fresh()`; `multiplayer.request`
  and `site_get` patched to fail if called unless the test allows it):
  - `test_the_grid_comes_from_the_feed_without_a_site_request` (answer = `player_view(grid)` + `feed`).
  - `test_before_the_first_grid_the_page_gets_grid_null` (200, `{"grid": None, "feed": {...}}`).
  - `test_join_with_a_fresh_feed_makes_no_site_request` (`_launch_remote` patched; called with the feed's ticket).
  - `test_join_with_a_stale_feed_asks_the_site` (`site_get("races/next")` called once).
  - `test_join_when_the_fresh_grid_has_no_ticket_is_refused_without_a_request`.
  - `test_still_open_counts_from_the_grids_server_time_plus_its_age`.
  - `test_install_takes_the_track_from_the_fresh_grid`.
  - `test_live_connection_writes_the_feeds_live_views` (local `/api/multiplayer/live` gets two queued views as `data:`
    lines, a comment after 2 s without one).
- [ ] **Step 2: Run** `.venv/bin/python tools/check.py test_server_multiplayer` — Expected: FAIL.
- [ ] **Step 3: Implement** in `server.py`; `want()` at the top of `_multiplayer` and `_live_stream`; remove the
  site relay in `_live_stream` and the removed helpers in `multiplayer.py`; stop the feed on server shutdown.
- [ ] **Step 4: Run** `.venv/bin/python tools/check.py test_server_multiplayer test_multiplayer` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Answer the Official races part from the site stream; join without a request"`

### Task 4: Self-hosted lobbies and hosting from the feed

**Files:**
- Modify: `src/server.py` (`lobby_overview`, `lobby_view`, `lobby_build`, `lobby_drive`, `_member_state` ~720–840,
  `_lobby` route ~1328), `src/app/lobby.py` (`Hosting.tick`, `wait_s`, `START_TICK_S`, constructor gets `feed`)
- Test: `engine/tests/test_server_lobby.py`, `engine/tests/test_lobby.py`

**Interfaces:**
- Consumes: `server.feed` (Task 3), `site_get` (Task 2).
- Produces: `lobby.Hosting(*, site=request, feed=None, ...)`; `tick()` reads `feed.fresh()` and
  `feed.snapshot()["lobbies"|"lobby"]`.

- [ ] **Step 1: Write the failing tests:**
  - `test_overview_lists_the_feeds_lobbies_without_a_site_request` (shape: `members` as a count).
  - `test_overview_says_the_service_is_unavailable_after_10_s_without_a_fresh_feed`.
  - `test_view_of_the_own_lobby_comes_from_the_lobby_event_even_unlisted` (`can_drive` from its ticket; ticket not in
    the answer).
  - `test_view_of_another_lobby_comes_from_the_list` and `test_view_of_an_unknown_lobby_is_404`.
  - `test_build_progress_goes_to_the_site_at_most_every_3_s` (page polls 1 s for 7 s → 3 reports).
  - `test_build_fetches_the_code_with_site_get`.
  - `test_drive_with_a_fresh_feed_makes_no_site_request` / `test_drive_with_a_stale_feed_asks_the_site`.
  - In `test_lobby.py`: `test_tick_takes_members_starts_and_reachable_from_the_feed` (no `site` call);
    `test_tick_closes_when_the_fresh_feeds_lobby_goes_null`; `test_tick_keeps_the_lobby_on_a_stale_feed`;
    `test_wait_is_always_tick_s`.
- [ ] **Step 2: Run** `.venv/bin/python tools/check.py test_server_lobby test_lobby` — Expected: FAIL.
- [ ] **Step 3: Implement**; `want()` at the top of the lobby routes; progress throttle as a module-level
  monotonic timestamp next to `lobby_member`.
- [ ] **Step 4: Run** the same — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Read lobbies and the hosted lobby from the site stream"`

### Task 5: Pages: local polling every second, notice after 10 s

**Files:**
- Create: `ui/src/components/feedState.ts`, `ui/src/components/feedState.test.ts`
- Modify: `ui/src/components/Multiplayer.tsx` (`OfficialRaces` ~90–125), `ui/src/components/SelfHosted.tsx` (~36–90),
  `ui/src/components/lobbyStart.ts` (+ its test), `src/web` (build)

**Interfaces:**
- Produces: `export type Feed = {state: "off" | "connecting" | "open"; silent_s: number | null}`;
  `export function feedOffline(feed: Feed | undefined, localFailures: number): boolean` (true when
  `localFailures >= 2`, or `feed.state !== "open" && (feed.silent_s ?? Infinity) >= 10`). Pure.

- [ ] **Step 1: Write the failing test** `feedState.test.ts`: open → false; connecting with `silent_s` 9 → false,
  10 → true; `null` silent while connecting → true; one local failure → false, two → true.
- [ ] **Step 2: Run** `cd ui && bun test src/components/feedState.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `feedOffline`; `OfficialRaces`: poll 1000 ms, count local failures, `offline =
  feedOffline(next.feed, failures)`, keep the last grid when not offline, `grid: null` → "Reading the next grid…";
  the Join button no longer disabled by `offline`. `SelfHosted`: picked lobby 1000 ms, overview 2000 ms; remove
  `listDelay`, `START_MS`, `LIST_MS` (the toast logic in `lobbyStart.ts` stays) and update `lobbyStart.test.ts`.
- [ ] **Step 4: Run** `cd ui && bun run check` — Expected: PASS; then `bun run build`.
- [ ] **Step 5: Commit** `git add ui src/web && git commit -m "Poll the local server every second; show the service notice after 10 s"`

### Task 6: Check on a stalling line (by hand, with the site plan deployed locally or on the VPS)

- [ ] **Step 1:** Run the app against the site with the stream (local `bun run dev` in map2lap-site and
  `MAP2LAP_RACES_URL=http://localhost:3000`, or the deployed site after the user's OK).
- [ ] **Step 2:** The user runs `sudo tc qdisc add dev eno1 root netem loss 5%`; leave the Multiplayer tab open
  10 minutes, host a lobby, enter a race, Join when the grid closes. Expected: no notice, Join and Drive on the first
  click, the hosted lobby stays listed. Then `sudo tc qdisc del dev eno1 root`.
- [ ] **Step 3:** `.venv/bin/python tools/check.py test_sitefeed test_multiplayer test_server_multiplayer
  test_server_lobby test_lobby` — Expected: all PASS. Report the result to the user; no further commit.
