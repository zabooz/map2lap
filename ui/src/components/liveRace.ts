// The race that runs now, as spectators see it (the stream of GET /api/multiplayer/live: the race server's view via the site).
import {fmtLap, fmtTime} from "../format";
import type {LatLon} from "../types";

export type WorldPosition = [number, number, number];
interface WorldPose {position: WorldPosition; heading_deg: number | null}

export type FollowTarget = "leader" | "free" | number;  // A number is the driver's slot within this race.
export type RaceCamera = "follow" | "ego";

export interface LiveCar {
  slot: number; place: number; name: string; kind: "player" | "ai";
  /** Where the car is on the map; null while it is not on the road. */
  at: LatLon | null;
  position?: WorldPosition | null;
  heading_deg: number | null; progress_m: number | null;
  /** How long ago the car ahead / the leader was where this car is, ms; null for the leader or not known yet. */
  gap_ahead_ms: number | null; gap_leader_ms: number | null;
  total_ms: number | null;
  /** Out of the race: AC's AI gave up on the car (it stood still); it has no gaps. */
  retired?: boolean;
}
export interface LiveRace {
  state?: string; race_id?: string | null; track?: string; track_version?: number | null; start_at_ms?: number | null; server_time_ms?: number;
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

/** Show cars one 18 Hz sample interval behind, plus 100 ms for network jitter. */
export const GLIDE_DELAY_MS = Math.round(1000 / 18) + 100;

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
  return sampleCars(frames, t, car => car.at, metres,
    (a, b, k): LatLon => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
}

function sampleCars<P>(frames: LiveRace[], t: number, position: (c: LiveCar) => P | null | undefined,
                       distance: (a: P, b: P) => number, between: (a: P, b: P, k: number) => P) {
  const out = new Map<number, P>();
  if (!frames.length) return out;
  const next = frames.findIndex(f => (f.server_time_ms ?? 0) > t);
  const b = frames[next < 0 ? frames.length - 1 : next];
  const a = next > 0 ? frames[next - 1] : undefined;
  const span = (b.server_time_ms ?? 0) - (a?.server_time_ms ?? 0);
  for (const car of b.cars) {
    const end = position(car);
    if (end == null) continue;
    const previous = a?.cars.find(c => c.slot === car.slot);
    const start = previous && position(previous);
    if (start == null) out.set(car.slot, end);
    else if (distance(start, end) > SNAP_MPS * span / 1000) out.set(car.slot, start);
    else out.set(car.slot, between(start, end, (t - a!.server_time_ms!) / span));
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
    const last = this.frames.at(-1);
    if (last && (last.race_id !== race.race_id || last.track !== race.track || last.track_version !== race.track_version
      || race.server_time_ms < last.server_time_ms!)) this.clear();
    this.offset = Math.max(this.offset, race.server_time_ms - arrivedMs);
    if (this.frames.at(-1)?.server_time_ms === race.server_time_ms) this.frames.pop();
    this.frames.push(race);
    // Keep the sample immediately before the displayed time as the start of the interpolation.
    const cutoff = race.server_time_ms - GLIDE_DELAY_MS;
    while (this.frames.length > 1 && this.frames[1].server_time_ms! <= cutoff) this.frames.shift();
  }

  /** Position and compass heading at the same buffered instant, including when a car turns through north. */
  posesAt(nowMs: number) {
    return sampleCars<WorldPose>(this.frames, nowMs + this.offset - GLIDE_DELAY_MS,
      car => car.position && {position: car.position, heading_deg: car.heading_deg},
      ({position: a}, {position: b}) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      (from, to, k) => {
        const a = from.position, b = to.position;
        const start = from.heading_deg, end = to.heading_deg;
        const heading = start == null || end == null ? start ?? end : start + ((end - start + 540) % 360 - 180) * k;
        return {position: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], heading_deg: heading};
      });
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
