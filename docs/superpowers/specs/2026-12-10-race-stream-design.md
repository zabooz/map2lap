# One stream to the site: Multiplayer without polling, no network at Join and Drive

## Intent

Before the shared stream, the Multiplayer tab reached the site through the local server. Each grid poll (3.5 s),
lobby detail poll (3.5 s), lobby overview poll (2–10 s) and hosting check (2–10 s) opened its own HTTPS connection.
Join and Drive also opened a connection just before launching AC.

Found on 2026-12-10:

- A new connection now and then hangs (on the user's PC and laptop, ~3 per hour, 12 s; the site never saw the
  request). The page then shows "Race service unavailable. Reconnecting…" and blocks its buttons; a Join click hangs
  12 s and fails, and a second click is needed.
- Where it hangs (measured on the user's PC, a DS-Lite line): DNS always answered in ~1 ms; the **TCP connect**
  failed in 18 of 1200 tries (12 s timeout) and took 7–11 s in others. A capture on the VPS at the same time showed
  the SYN and its retries **held back on the way and arriving together ~11 s late**; the VPS answered every SYN that
  reached it at once (314 of 314). Connections arrived from small NAT port blocks (16000–16200, 61200–61400), the
  sign of the provider's carrier-grade NAT (DS-Lite AFTR) or the router. Open connections (the browser's, a running
  race) were not affected. So the app has to live with a line where **new** connections sometimes stall: fewer new
  connections, short connect timeouts and a fresh connection on retry (a new NAT entry) are what helps.
- The site is planned for ~1000 players; polling costs it a TLS handshake and a full view per poll.

The app holds one authenticated connection per installation. The standard subscription carries the grid, lobby
list and private lobby views. Visible official race maps request positions through that same stream with
`GET /api/stream?live=1`. The site samples positions once per 250 ms while it has map subscribers. The API contract
is in `map2lap-site/docs/api.md`.

## Goals

- The app holds **one** stream to the site while it needs any of it; pages and the hosting thread read the newest
  views locally, never waiting on the network.
- A hung or dead stream is noticed within 6 s and replaced; a short loss shows **no** notice and blocks nothing.
- **Join and Drive start AC from the ticket the stream delivered**, without asking the site, whenever the stream is
  fresh; otherwise one fallback GET with a second try.
- An open stream keeps lobby hosts and members present. Two visible maps on one installation share the same
  upstream position frames. Closing the last map releases its subscription while other multiplayer activity continues.

## Non-goals

- Changing what the pages show; only where their data comes from and when the notice appears.
- The track code (`info`) in the stream: a member fetches it once when it builds.

## Anti-goals

- Old data shown as current for long: past 10 s without a fresh stream the notice shows.
- A request with an effect sent twice: roll, leave, lobby open/join/leave/start/close are never retried
  automatically. Only GETs and the idempotent build-state reports are.
- A second stream per installation for a second page, the live map or the hosting thread: one stream feeds all.

## Approaches considered

As in the site spec: retry-only and keep-alive polling were rejected for the site's load at 1000 players; one stream
was chosen, with lobbies in it (user's choice, 2026-12-10). For the app alone, retry-only would have fixed Join and
Drive, but every poll would still be a network request on a line where new connections stall.

## `SiteFeed` (`src/app/sitefeed.py`)

One instance in `src/server.py`: a daemon thread holding the site stream.

A snapshot contains the latest grid, public lobbies, primary private lobby and any secondary membership
(`member_lobby` when the player hosts one lobby and joins another). The live view contains car positions converted
for the map. The snapshot also carries the connection state, time since a healthy event, grid age, error and the
set of topics received on this connection.

A topic is fresh after the connection has delivered all three standard views, the topic has arrived on this
connection and the last healthy event or ping was less than six seconds ago. Reconnects and the site's `stale`
event invalidate tickets until fresh views arrive. The retained grid can still be displayed and its clock advances
from the monotonic receipt time.

Lifecycle:

- Wanted while any of these holds; the thread stops (closes the stream, state `off`, views kept) when none has for
  **30 s**:
  - a local `/api/multiplayer*` or `/api/lobby*` request came (`want()`, called by each);
  - a local live connection is open (the page's `useLiveRace`);
  - this installation hosts a lobby (`hosting.state()` not closed) or is a member of one (`lobby_member["id"]`):
    without the stream the site would drop it after 60 s;
  - a multiplayer launch is pending (`multiplayer.pending`).
- Connect: `GET /api/stream` (add `?live=1` for map subscribers) with the Bearer key, socket timeout **6 s** (covers connect, TLS and each read). Any read
  waiting 6 s without a byte (the site pings every 2 s) counts as dead.
- On any failure or end: state `connecting`, wait, connect again. Waits: first a random 0.5–3 s (a site deploy ends
  1000 streams at once), then doubling up to 15 s, each ±50 % random; reset after a stream stayed open 30 s.
- `replaced` (the site gave the key's stream to another connection, e.g. a second app process on the same install):
  wait 60 s before connecting again, so two processes do not take the stream from each other every few seconds.
- `401` (bad key): no reconnect for 60 s; shown as today's error text.
- The first local map subscriber asks for live positions. The last one's departure restores the standard
  subscription. The reader switches modes at the next upstream event or ping. Each visible map receives the
  newest frame through a one-slot queue so a slow map can skip superseded positions.

`site_get(path)`: the one-shot fallback GET for actions: timeout 5 s; on a network failure (not an HTTP error answer)
once more on a new connection; `Refused` as today when both fail.

## Local endpoints: Official races

- `GET /api/multiplayer`: `want()`, then answer from `SiteFeed.grid` through `multiplayer.player_view` as today, plus
  `feed: {"state": ..., "silent_s": ..., "error": ...}`. **No site request.** Before the first grid:
  `{"feed": ..., "grid": null}`, status 200 (the page shows "Reading the next grid…").
- `GET /api/multiplayer/live` registers one local map listener, relays its latest frames and sends a comment
  after two quiet seconds. Closing the browser connection releases the listener.
- `POST /api/multiplayer/roll|leave`: one site request each, timeout 10 s, **no retry**; the answer as today. The
  changed grid also arrives over the stream (the site sends at once).
- `POST /api/multiplayer/install`: the race's track and version from the feed's grid when fresh, else
  `site_get("races/next")`.
- `POST /api/multiplayer/join`: `join_multiplayer` takes the ticket from the feed's grid when fresh, else
  `site_get("races/next")`; the rest (`_remote_ready`, `still_open`, `_launch_remote`) stays. `still_open` compares
  with the used grid's `server_time_ms` plus the time since it arrived.

## Local endpoints and hosting: Self-hosted

- `GET /api/lobby` (`lobby_overview`): `want()`; the lobbies from `SiteFeed.lobbies` in today's list shape (`members`
  as the count, no members list); `error` "Lobby service unavailable. Reconnecting…" when the feed has
  not been fresh for 10 s, else null. The installation's tracks as today. **No site request.**
- `GET /api/lobby/<id>` (`lobby_view`): `want()`; when the primary or secondary private view is this lobby, that view (members, `starts`,
  `you`; `can_drive` from its `ticket`, the ticket itself removed), listed or not; else the lobby's item from
  `SiteFeed.lobbies` (with its members list and `starts`, `you` null); `404` when the fresh feed has it in neither. A worker reports build progress at most every 3 s and checks the checksum when the build ends.
  Progress and completion reports share a lock with member actions to preserve their order.
- `lobby_build`: the code and checksum with `site_get(f"lobbies/{id}")` (the stream leaves the code out).
- `lobby_drive`: the ticket from the fresh primary or secondary private view for this lobby, else `site_get(f"lobbies/{id}")`;
  the host keeps driving on `127.0.0.1` as today.
- Open, join, leave, start, close: one site request each, no retry, as today.
- `Hosting.tick` (every 10 s, `TICK_S`): the local checks as today (track unchanged, acServer and tunnel alive, back to
  waiting after a race). Members, `starts` and `reachable` (listed) come from the feed: `reachable` when the fresh
  feed lists the lobby. "The site closed the lobby" when the fresh feed's `lobby` is null or another lobby after it
  had been this one. No site GETs; `START_TICK_S` goes (a listing arrives on the stream at once).

## Pages

- `OfficialRaces`: polls the local `/api/multiplayer` every **1 s** (local, no network; today 3.5 s). `offline` (the
  notice and blocked buttons) only when `feed.state != "open"` and `feed.silent_s >= 10`, or the local server itself
  does not answer twice in a row. A short loss keeps the last grid and the buttons. The Join button stays enabled
  while the shown ticket is open, also while the feed reconnects: the fallback handles it.
- `SelfHosted`: the picked lobby every **1 s**, the overview every **2 s** (it also lists the installation's tracks: a
  folder scan; if that shows in a profile, its tracks part gets cached). `listDelay` and the 2 s start polling go:
  the toast "Starting lobby…" → "Lobby started" follows `reachable` as today.
- `useLiveRace` opens its EventSource only for the Official races map in a visible browser document, when the
  map intersects the viewport and Settings and Feedback are closed. Leaving for Self-hosted or another tab,
  scrolling the map away, opening either overlay or hiding the document releases it.

## Failure semantics

| Situation | What the player sees | What happens |
| --- | --- | --- |
| One connect hangs | nothing | 6 s timeout, reconnect after 0.5–3 s; last views stay |
| Site restart | nothing for < 10 s | all apps reconnect spread over 0.5–3 s; lobby presence holds (60 s) |
| Line down > 10 s | the notices ("Race service unavailable…", "Lobby service unavailable…"), buttons blocked except an open Join/Drive | reconnect with backoff up to 15 s |
| Line down > 60 s while in a lobby | the lobby gone after reconnect, as today | the site dropped the member or closed the hosted lobby |
| Join / Drive while fresh | AC starts | ticket from the stream, no network |
| Join / Drive while not fresh | AC starts, or an error is shown | `site_get` allows one retry with a 5 s socket timeout per attempt |
| Roll / lobby action times out | error as today | no retry; the stream shows whether it arrived |
| Multiplayer tab left, not in a lobby | nothing | stream closes after 30 s, reopens on return (first views within ~1 s) |

## Tests

- `SiteFeed` with a fake stream source: parses named events, comments and `replaced`; reconnects after 6 s
  silence; backoff bounds and jitter; `replaced` waits 60 s; stops 30 s after the last reason to run, and not while
  hosting, a member or a launch is pending; one stream for several local readers.
- `site_get`: retries once after a network failure; not after an HTTP error answer.
- No site request in: `GET /api/multiplayer`, `GET /api/lobby`, `GET /api/lobby/<id>`, `Hosting.tick`, and Join/Drive
  with a fresh feed.
- Build progress: at most one report per 3 s while the page asks every second.
- `Hosting.tick`: closes when the fresh feed's `lobby` goes null; does not close on a stale feed.
- Page: `offline` only after 10 s silence (a small pure function with a unit test).
- Integration: two visible maps on one installation receive the same upstream sampling cadence. After both close,
  upstream sampling stops and the official grid stays fresh.
- By hand: the user's PC with `tc qdisc add dev eno1 root netem loss 5%` for some minutes: no notice, Join and Drive
  on the first click, a hosted lobby stays listed.
