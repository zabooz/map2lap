// The guard rails and road widths marked on the route (engine/usermarks.py builds them).
import {CAR_M} from "./editor/scene/carSize";
import type {LatLon} from "./types";

/** none: no guard rail there, the map data's neither. */
export type Side = "left" | "right" | "both" | "none";
/** layout: one more stage of the route, from its start to its finish. */
/** What a click on the New track map changes: the pins, a stretch's width, guard rails or stages. */
export type Editing = "route" | "widths" | "rails" | "walks" | "stages";

export type MarkTool = {kind: "rail"; side: Side} | {kind: "walk"; side: Side} | {kind: "layout"};
type Ends = {start: LatLon; end: LatLon};
/** found: proposed by Find guard rails (from the map data, or a fall beside the road) and not changed since. */
/** of (side none): which side has none; neither said: both. */
export type RailMark = {kind: "rail"; side: Side; found?: "map" | "drop"; of?: Side} & Ends;
export type StageMark = {kind: "layout"; name: string} & Ends;
/** manual: set by hand, a new measurement keeps it. confidence: of a measured one (not stored with the track). */
export type WidthMark = Ends & {kind: "width"; metres: number; manual?: boolean; confidence?: number};
/** Where the route has a sidewalk. Once it has one of these, it has sidewalks only where one gives a side. */
export type WalkMark = {kind: "walk"; side: Side} & Ends;
export type RoadMark = RailMark | WidthMark | StageMark | WalkMark;
export const WIDTH_M = [3, 20] as const;       // (usermarks.WIDTH_M)
export const MAX_MARKS = 200;

/** The point of the route nearest at: its segment, the share along it and the place. Pure. */
function project(route: LatLon[], at: LatLon) {
  const scale = Math.cos(route[0][0] * Math.PI / 180);
  let best = {i: 0, t: 0, point: route[0], d: Infinity};
  for (let i = 0; i + 1 < route.length; i++) {
    const [a, b] = [route[i], route[i + 1]], dLat = b[0] - a[0], dLon = (b[1] - a[1]) * scale;
    const t = Math.max(0, Math.min(1, ((at[0] - a[0]) * dLat + (at[1] - a[1]) * scale * dLon) / (dLat * dLat + dLon * dLon || 1)));
    const point: LatLon = [a[0] + t * dLat, a[1] + t * (b[1] - a[1])];
    const d = Math.hypot(at[0] - point[0], (at[1] - point[1]) * scale);
    if (d < best.d) best = {i, t, point, d};
  }
  return best;
}

/** The marks with a new search's guard rails in place of the last one's; what the user set or changed stays. Pure. */
export const withFound = (marks: RoadMark[], found: RailMark[]): RoadMark[] =>
  [...marks.filter(m => m.kind !== "rail" || !m.found), ...found].slice(0, MAX_MARKS);

/** The marks without the one at index. A rail of the map data is built whether marked or not, so it becomes "none". Pure. */
export const without = (marks: RoadMark[], index: number): RoadMark[] =>
  marks.flatMap((m, i) => i !== index ? [m] : m.kind === "rail" && m.found === "map" ? [{kind: "rail", start: m.start, end: m.end, side: "none", of: m.side}] : []);

/** The marks with the rail at index changed. A rail of the map data is built whether marked or not, so changing it also
    says there is none where it was (built first; the marked one after). Pure. */
export function changedRail(marks: RoadMark[], index: number, patch: Partial<Pick<RailMark, "start" | "end" | "side">>): RoadMark[] {
  const changed = marks.flatMap((m, i): RoadMark[] => {
    if (i !== index || m.kind !== "rail") return [m];
    const next: RailMark = {kind: "rail", start: m.start, end: m.end, side: m.side, ...patch};
    if (next.side === "none") next.of = m.side === "none" ? m.of : m.side;
    return m.found === "map" && next.side !== "none" ? [next, {kind: "rail", start: m.start, end: m.end, side: "none", of: m.side}] : [next];
  });
  return changed.length > MAX_MARKS ? marks : changed;       // (no room to say the map's one is gone: unchanged)
}

/** The line moved metres to its left (negative: right), as you go along it: a guard rail drawn on its side. Pure. */
export function beside(line: LatLon[], metres: number): LatLon[] {
  const scale = Math.cos(line[0][0] * Math.PI / 180);
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const north = b[0] - a[0], east = (b[1] - a[1]) * scale, length = Math.hypot(north, east) || 1;
    return [p[0] + east / length * metres / 111320, p[1] - north / length * metres / 111320 / scale];
  });
}

/** The marks with the route from a to b saying: no sidewalks on it but where others add one. Pure. */
export const noSidewalks = (marks: RoadMark[], a: LatLon, b: LatLon): RoadMark[] =>
  [{kind: "walk", start: a, end: b, side: "none"}, ...marks.filter(m => m.kind !== "walk" || m.side !== "none")];

/** The marks with an end of the one at index dragged to at. A width dragged counts as set by hand and goes in front: the
    build gives a place two stretches cover to the first. Pure. */
export function movedMark(marks: RoadMark[], index: number, end: "start" | "end", at: LatLon): RoadMark[] {
  const mark = marks[index];
  if (mark?.kind === "rail") return changedRail(marks, index, {[end]: at});
  if (mark?.kind === "width") return [{...mark, [end]: at, manual: true, confidence: undefined}, ...marks.filter((_, i) => i !== index)];
  return marks.map((m, i) => i === index ? {...m, [end]: at} : m);
}

export const onRoute = (route: LatLon[], at: LatLon): LatLon => project(route, at).point;

const NEAR_DEG = 30 / 111320;       // 30 m
/** Whether a mark still lies on the route: a changed route leaves marks behind. Pure. */
export const stillOn = (route: LatLon[], mark: RoadMark) =>
  project(route, mark.start).d < NEAR_DEG && project(route, mark.end).d < NEAR_DEG;

/** The route between the points nearest start and end, in its direction; closed: over the start line when end lies before
    start. As usermarks.stretch. Pure. */
export function cutRoute(route: LatLon[], start: LatLon, end: LatLon, closed: boolean): LatLon[] {
  let [a, b] = [project(route, start), project(route, end)];
  const before = a.i < b.i || a.i === b.i && a.t <= b.t;
  if (!before && !closed) [a, b] = [b, a];
  const inner = before || !closed ? route.slice(a.i + 1, b.i + 1) : [...route.slice(a.i + 1), ...route.slice(1, b.i + 1)];
  return [a.point, ...inner, b.point].filter((p, k, all) => !k || p[0] !== all[k - 1][0] || p[1] !== all[k - 1][1]);
}

/** The compass heading of the route where it passes nearest at. Pure. */
export function headingAt(route: LatLon[], at: LatLon) {
  const {i} = project(route, at), [a, b] = [route[i], route[i + 1]];
  const east = (b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180);
  return (Math.round(Math.atan2(east, b[0] - a[0]) * 180 / Math.PI) + 360) % 360;
}

/** The corners of a car of real size standing at, along the heading. Pure. */
export function carOutline([lat, lon]: LatLon, heading: number): LatLon[] {
  const rad = heading * Math.PI / 180, perLat = 111320, perLon = perLat * Math.cos(lat * Math.PI / 180);
  return [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([ahead, right]) => {
    const a = ahead * CAR_M.length / 2, r = right * CAR_M.width / 2;
    return [lat + (a * Math.cos(rad) - r * Math.sin(rad)) / perLat, lon + (a * Math.sin(rad) + r * Math.cos(rad)) / perLon];
  });
}

/** The middle of the route between two ends on it, by length: where a stretch is split. Pure. */
export function halfway(route: LatLon[], start: LatLon, end: LatLon, closed: boolean): LatLon {
  const line = cutRoute(route, start, end, closed), scale = Math.cos(route[0][0] * Math.PI / 180);
  const lengths = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], (p[1] - line[i][1]) * scale));
  let left = lengths.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] && lengths[i]) {
      const t = left / lengths[i];
      return [line[i][0] + t * (line[i + 1][0] - line[i][0]), line[i][1] + t * (line[i + 1][1] - line[i][1])];
    }
    left -= lengths[i];
  }
  return start;
}
