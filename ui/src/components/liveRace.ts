// The race that runs now, as spectators see it (GET /api/multiplayer/live: the race server's view via the site).
import type {LatLon} from "../types";

export interface LiveCar {
  slot: number; place: number; name: string; kind: "player" | "ai";
  /** Where the car is on the map; null while it is not on the road. */
  at: LatLon | null;
  heading_deg: number | null; progress_m: number | null;
  /** How long ago the car ahead / the leader was where this car is, ms; null for the leader or not known yet. */
  gap_ahead_ms: number | null; gap_leader_ms: number | null;
  total_ms: number | null;
}
export interface LiveRace {
  state?: string; race_id?: string | null; track?: string; start_at_ms?: number | null; server_time_ms?: number;
  cars: LiveCar[];
}

/** A gap as "+1.8 s", past a minute "+1:02.3"; "—" when not known. Pure. */
export function fmtGap(ms: number | null) {
  if (ms == null) return "—";
  const tenths = Math.round(ms / 100);
  if (tenths < 600) return `+${(tenths / 10).toFixed(1)} s`;
  return `+${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, "0")}.${tenths % 10}`;
}

/** How often to ask: twice a second while a race is on (the site reads the race server that often), else every 3 s
 * to notice the next one. Pure. */
export function livePollMs(state: string | undefined) {
  return state === "racing" || state === "waiting" ? 500 : 3000;
}

/** Whether a live view has a race on the road to show. Pure. */
export function isOn(live: LiveRace | null): live is LiveRace {
  return !!live && (live.state === "racing" || live.state === "waiting") && live.cars.length > 0;
}
