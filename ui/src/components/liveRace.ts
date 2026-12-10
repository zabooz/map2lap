// The race that runs now, as spectators see it (the stream of GET /api/multiplayer/live: the race server's view via the site).
import {fmtLap, fmtTime} from "../format";
import type {LatLon} from "../types";

export interface LiveCar {
  slot: number; place: number; name: string; kind: "player" | "ai";
  /** Where the car is on the map; null while it is not on the road. */
  at: LatLon | null;
  heading_deg: number | null; progress_m: number | null;
  /** How long ago the car ahead / the leader was where this car is, ms; null for the leader or not known yet. */
  gap_ahead_ms: number | null; gap_leader_ms: number | null;
  total_ms: number | null;
  /** Out of the race: AC's AI gave up on the car (it stood still); it has no gaps. */
  retired?: boolean;
}
export interface LiveRace {
  state?: string; race_id?: string | null; track?: string; start_at_ms?: number | null; server_time_ms?: number;
  cars: LiveCar[];
}

/** Elapsed whole seconds since the start, using the race server's clock. Pure. */
export function raceTimeLabel(race: LiveRace) {
  if (race.state === "waiting") return "On the grid";
  if (race.start_at_ms == null || race.server_time_ms == null) return "Race time —";
  const elapsed = race.server_time_ms - race.start_at_ms;
  return elapsed < 0 ? "On the grid" : `Race time ${fmtTime(Math.floor(elapsed / 1000))}`;
}

/** A gap as "+1.8 s", past a minute "+1:02.3"; "—" when not known. Pure. */
export function fmtGap(ms: number | null) {
  if (ms == null) return "—";
  const tenths = Math.round(ms / 100);
  if (tenths < 600) return `+${(tenths / 10).toFixed(1)} s`;
  return `+${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, "0")}.${tenths % 10}`;
}

/** What a row shows on the right: "DNF" for a retired car, the leader's race time once finished, "Leader", else
 * the gap to the car ahead. Pure. */
export function gapLabel(car: LiveCar) {
  if (car.retired) return "DNF";
  if (car.place === 1) return car.total_ms != null ? fmtLap(car.total_ms) : "Leader";
  return fmtGap(car.gap_ahead_ms);
}

/** One place of a finished race as the race server reported it to the site (`current.results` of the next grid view):
 * DNF with `total_ms` null, finishers before every DNF. */
export interface RaceResult {position: number; name: string; kind: "player" | "ai"; car: string; total_ms: number | null}

/** What a result row shows on the right: the winner's race time, a finisher's gap to the winner (`winnerMs`), "DNF".
 * Pure. */
export function resultLabel(row: RaceResult, winnerMs: number | null) {
  if (row.total_ms == null) return "DNF";
  if (row.position === 1 || winnerMs == null) return fmtLap(row.total_ms);
  return fmtGap(row.total_ms - winnerMs);
}

/** How far behind the newest view the map shows the cars, ms: the site sends a view every 250 ms, plus 100 ms for
 * views delayed on the way, so the next view is almost always there when a car glides on to it. */
export const GLIDE_DELAY_MS = 350;

/** No car drives faster, m/s (1440 km/h): a car that moved further between two views was put somewhere (AC parks a
 * retired car in its pit box, a player joins again), and it jumps there instead of gliding across the map. */
const SNAP_MPS = 400;

/** Metres between two map points (flat earth: a few hundred metres at most). Pure. */
function metres(a: LatLon, b: LatLon) {
  const north = (b[0] - a[0]) * 111_320;
  const east = (b[1] - a[1]) * 111_320 * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(north, east);
}

/** Where each car (by slot) is on the map at server time `t`: between the two `frames` (views by server time) around
 * `t`, in a straight line; before the first or after the last, there. A car without a place in the later view is not
 * shown. Pure. */
export function glide(frames: LiveRace[], t: number) {
  const out = new Map<number, LatLon>();
  if (!frames.length) return out;
  const next = frames.findIndex(f => (f.server_time_ms ?? 0) > t);
  if (next <= 0) {
    for (const car of frames[next === 0 ? 0 : frames.length - 1].cars) if (car.at) out.set(car.slot, car.at);
    return out;
  }
  const a = frames[next - 1], b = frames[next];
  const span = (b.server_time_ms ?? 0) - (a.server_time_ms ?? 0);
  const k = (t - (a.server_time_ms ?? 0)) / span;
  for (const car of b.cars) {
    if (!car.at) continue;
    const from = a.cars.find(c => c.slot === car.slot)?.at;
    if (!from) out.set(car.slot, car.at);
    else if (metres(from, car.at) > (SNAP_MPS * span) / 1000) out.set(car.slot, from);
    else out.set(car.slot, [from[0] + (car.at[0] - from[0]) * k, from[1] + (car.at[1] - from[1]) * k]);
  }
  return out;
}

/** The newest views of the running race, to glide the cars between (`at`). Not React state: it changes with every
 * view and is read on every animation frame. */
export class LiveTrail {
  private frames: LiveRace[] = [];
  /** The server's clock minus the browser's, from the view that arrived soonest after it was made. */
  private offset = -Infinity;

  /** A view that arrived at `arrivedMs` (the browser's clock). */
  push(race: LiveRace, arrivedMs: number) {
    if (race.server_time_ms == null) return;
    this.offset = Math.max(this.offset, race.server_time_ms - arrivedMs);
    this.frames = [...this.frames, race].slice(-3);
  }

  clear() {
    this.frames = [];
    this.offset = -Infinity;
  }

  /** Where each car is shown at `nowMs` (the browser's clock): GLIDE_DELAY_MS behind on the server's clock. */
  at(nowMs: number) {
    return this.frames.length ? glide(this.frames, nowMs + this.offset - GLIDE_DELAY_MS) : new Map<number, LatLon>();
  }
}

/** Whether a live view has a race on the road to show. Pure. */
export function isOn(live: LiveRace | null): live is LiveRace {
  return !!live && (live.state === "racing" || live.state === "waiting") && live.cars.length > 0;
}
