import type {Vec} from "../curves";
import type {Barrier} from "../edges";
import type {Ribbon, RoadGuide} from "../road";
import {edgeShoulder, type VergePlan} from "../vergePlan";
import {edgeLine, outward, type EdgeGuide} from "./area";
import {pathOf, stretchOf, type Stretch} from "./strokes";

type Guide = Pick<Ribbon, "parts" | "plan" | "road">;
/** World coordinates of one drawn rail. Only a road-following rail has a fixed traffic side. */
export interface RailLine {index: number; type: Barrier; path: Vec[]; follow?: Stretch & {offset: number}; ground?: Vec[][]}
/** The parts which really have panels, after checking the land and all road crossings. */
export interface RailFit {runs: Vec[][]; length: number; panels: number; gaps: boolean; ends?: [Vec, Vec]}

/** Follow the sampled road or shoulder between the two exact handles, including across a lap seam. Pure. */
function followEdge(guide: EdgeGuide, {side, from, to}: Stretch, offset: number): Pick<RailLine, "path" | "ground"> {
  const {line, built} = edgeLine(guide, side, from, to);
  if (line.length < 2) return {path: []};
  const between = line.filter(p => p.s > from && p.s < to);
  const path = [outward(line, from, offset), ...between.map(p => ({x: p.x+p.u*offset, y: p.y+p.v*offset})), outward(line, to, offset)];
  // Keep the handles on the original endpoints even where a deck, tunnel or missing road interrupts the ground.
  if (!built.length) return {path};
  const stations = [from, ...between.map(p => p.s), to], ground: Vec[][] = [];
  let start = 0;
  for (const [a, b] of built) {
    if (b <= from || a >= to) continue;
    let end = start;
    while (end < stations.length && stations[end] <= a) end++;
    if (end > start+1) ground.push(path.slice(start, end));
    start = end;
    while (start < stations.length && stations[start] < b) start++;
  }
  if (!start) return {path};
  if (start+1 < path.length) ground.push(path.slice(start));
  return {path, ground};
}

/** Immediate feedback during a drag, before the worker fits the shoulder. Pure. */
export function railAlong({parts, plan, road}: Guide, at: Stretch, offset: number) {
  let last = -1, width = 0;
  const shoulder = (i: number) => {
    if (i !== last) { last = i; width = edgeShoulder(plan, i, at.side); }
    return width;
  };
  return followEdge({parts, lap: plan.closed ? road.length : 0, shoulder}, at, offset);
}

/** Count the offset from the same narrowed or tapering shoulder that the terrain and AC use. Pure. */
export function fittedLines({parts, rails}: RoadGuide, open: boolean, verges?: VergePlan) {
  if (!verges || !rails?.length) return rails;
  const lap = open ? 0 : parts.at(-1)!.rows.at(-1)!.s;
  return rails.map(rail => {
    const at = rail.follow;
    if (!at) return rail;
    const side = at.side === "left" ? 0 : 1;
    const shoulder = (_: number, row: number) => verges.rows[2*row+side].shoulder;
    return {...rail, ...followEdge({parts, lap, shoulder}, at, at.offset)};
  });
}

/** The lines to show in both views and to fit panels to on export. Pure. */
export function railLines(guide: Guide): RailLine[] {
  const {plan, road} = guide;
  return (plan.strokes ?? []).flatMap((stroke, index): RailLine[] => {
    if (stroke.layer !== "guardrail") return [];
    const type = stroke.fill as Barrier;
    if (stroke.kind === "free") {
      const path = pathOf(plan, road, stroke);
      return path.length > 1 ? [{index, type, path}] : [];
    }
    const at = stretchOf(plan, road, stroke);
    if (!at) return [];
    const line = railAlong(guide, at, stroke.width);
    return line.path.length > 1 ? [{index, type, ...line, follow: {...at, offset: stroke.width}}] : [];
  });
}
