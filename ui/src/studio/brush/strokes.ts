import {curveAt, distance, dot, minus, mul, nearest, plus, point, project, right, sectionAt, station, type Route, type Vec} from "../curves";
import {SIDES, type Side} from "../edges";
import {count, next, trace, type Layout, type TrackShape} from "../layout";
import {LAYERS, layerOf, widthLimits, type LayerId} from "./layers";

/** A place on the road that stays with its section, as height marks do. */
export interface Anchor {node: number; t: number}
/** A place beside the road, in metres along and to the right of the road at its anchor. */
export interface Spot extends Anchor {along: number; off: number}
/** Ground is made level with the road unless it is draped, which leaves the land as it is. */
interface Look {layer: LayerId; fill: string; width: number; drape?: true}
/** Follows one side of the road from one place to another in driving direction, on a lap also over the start. The width counts from the
 * edge of the road or its shoulder. Its ends are square unless they are eased, which narrows them at 45 degrees. */
export interface AlongStroke extends Look {kind: "along"; side: Side; from: Anchor; to: Anchor; ease?: true}
/** Follows the mouse. An eraser takes away what lies below it. */
export interface FreeStroke extends Look {kind: "free"; spots: Spot[]; erase?: true}
/** Strokes lie in the order they were painted, each over the ones before. */
export type Stroke = AlongStroke | FreeStroke;
/** Where a stroke along the road lies, in metres from the start. On a lap `to` can be past its length. */
export interface Stretch {side: Side; from: number; to: number}

export const MAX_STROKES = 512;
const MAX_SPOTS = 2000;
/** The shortest stretch worth keeping, in metres. */
export const SHORT = 2;
/** A stroke that leaves the road by more than this moves as a whole, so a bend cannot pull it apart. */
const FAR = 45;
/** Without a road this close, a stroke whose own road is gone goes with it. */
const LOST = 120;

const indexOf = (plan: TrackShape, {node}: Anchor) => plan.nodes.findIndex(p => p.id === node);
/** Pure. */
export const anchorAt = (plan: TrackShape, road: Route, s: number): Anchor => {
  const {i, t} = sectionAt(road, Math.max(0, Math.min(s, road.length)));
  return {node: plan.nodes[i].id, t};
};
/** Distance of an anchor from the start of the road, or null where its road is gone. Pure. */
export function stationOf(plan: TrackShape, road: Route, anchor: Anchor) {
  const part = road.sections[indexOf(plan, anchor)];
  return part ? station(part, anchor.t) : null;
}

/** Where a stroke along the road lies, or null where its road is gone. Pure. */
export function stretchOf(plan: TrackShape, road: Route, {side, from, to}: AlongStroke): Stretch | null {
  const a = stationOf(plan, road, from), b = stationOf(plan, road, to);
  if (a === null || b === null || !plan.closed && b <= a) return null;
  return {side, from: a, to: b > a ? b : b+road.length};
}

/** The line of a free stroke. Places whose road is gone are left out. Pure. */
export function pathOf(plan: TrackShape, road: Route, {spots}: FreeStroke): Vec[] {
  return spots.flatMap(spot => {
    const part = road.sections[indexOf(plan, spot)];
    if (!part) return [];
    const {direction} = curveAt(part, spot.t);
    return [plus(point(part, spot.t), plus(mul(direction, spot.along), mul(right(direction), spot.off)))];
  });
}

/** The nearest place on the road. `near` keeps to the road around a distance that is already known. Pure. */
export function besideRoad(road: Route, p: Vec, closed: boolean, near?: number): {i: number; t: number; s: number; side: Side; off: number} | null {
  let best: {i: number; t: number; s: number; side: Side; off: number} | null = null;
  road.sections.forEach((part, i) => {
    // The ways from any place of a section to its two ends are together no longer than the section, so a far one is known without a search.
    if (best && (distance(p, part.samples[0])+distance(p, part.samples.at(-1)!)-part.length)/2 > best.off+.01) return;
    const t = nearest(part, p), s = station(part, t), apart = near === undefined ? 0 : Math.abs(s-near);
    if (near !== undefined && Math.min(apart, closed ? road.length-apart : Infinity) > 90) return;
    const at = point(part, t), off = distance(p, at);
    if (!best || off < best.off) best = {i, t, s, off, side: dot(minus(p, at), right(curveAt(part, t).direction)) > 0 ? "right" : "left"};
  });
  return best;
}

/** Drop points that change the line by less than this. Pure. */
function thinned(path: Vec[], slack: number): Vec[] {
  if (path.length < 3) return path;
  let worst = 0, at = 0;
  for (let i = 1; i < path.length-1; i++) {
    const off = project(path[i], path[0], path.at(-1)!).distance;
    if (off > worst) { worst = off; at = i; }
  }
  return worst <= slack ? [path[0], path.at(-1)!] : [...thinned(path.slice(0, at+1), slack).slice(0, -1), ...thinned(path.slice(at), slack)];
}

/** Tie each point to the nearest road or the whole line to one place if it leads far away.
 * The first fixed points are explicit handles. Simplify only the trail sampled during a drag. Pure. */
export function spotsOf(plan: TrackShape, road: Route, line: Vec[], width: number, fixed = 0): Spot[] {
  const slack = Math.min(.5, width/12);
  const path = fixed ? line.slice(0, fixed).concat(thinned(line.slice(fixed), slack)) : thinned(line, slack);
  const spots = path.map(p => besideRoad(road, p, plan.closed)!);
  const near = spots.reduce((a, b) => a.off <= b.off ? a : b), rigid = spots.some(s => s.off > FAR);
  return path.map((p, k) => {
    const {i, t} = rigid ? near : spots[k], part = road.sections[i], {direction} = curveAt(part, t), away = minus(p, point(part, t));
    return {node: plan.nodes[i].id, t, along: dot(away, direction), off: dot(away, right(direction))};
  });
}

const alike = (a: AlongStroke, b: AlongStroke) => a.layer === b.layer && a.fill === b.fill && a.width === b.width && !a.ease === !b.ease && !a.drape === !b.drape && a.side === b.side;
type AlongLook = Pick<AlongStroke, "layer" | "fill" | "width" | "ease" | "drape">;

/** Lay a stroke along the road. It grows together with one alike that it touches, unless another surface or an eraser came between. `instead` is the
 * stroke that it replaces. Returns the plan and the index of the new one, or null where it is too short. Pure. */
export function layAlong(plan: Layout, road: Route, look: AlongLook, wanted: Stretch, instead = -1): {plan: Layout; index: number} | null {
  const {length} = road, lap = plan.closed, strokes = plan.strokes ?? [];
  let {from, to} = wanted;
  if (!lap) { from = Math.max(0, from); to = Math.min(length, to); }
  if (to-from < SHORT) return null;
  if (lap) {
    to = Math.min(to, from+length-.2);
    const turn = Math.floor(from/length)*length;
    from -= turn; to -= turn;
  }
  const make = (): AlongStroke => {
    const turn = lap ? Math.floor(from/length)*length : 0, a = from-turn, b = to-turn;
    return {kind: "along", layer: look.layer, fill: look.fill, width: look.width, side: wanted.side, from: anchorAt(plan, road, a),
      to: anchorAt(plan, road, b > length ? b-length : b), ...look.ease && {ease: true}, ...look.drape && {drape: true}};
  };
  const mine = make(), gone = new Set(instead < 0 ? [] : [instead]);
  const since = instead < 0 ? strokes.reduce((last, s, i) => s.layer === look.layer && (s.fill !== look.fill || !!s.drape !== !!look.drape || s.kind === "free" && s.erase) ? i : last, -1) : strokes.length;
  strokes.forEach((old, i) => {
    if (i <= since || i === instead || old.kind !== "along" || !alike(old, mine)) return;
    const at = stretchOf(plan, road, old);
    const turn = at && (lap ? [0, length, -length] : [0]).find(d => at.from+d <= to && at.to+d >= from);
    if (!at || turn === null || turn === undefined) return;
    const a = Math.min(from, at.from+turn), b = Math.max(to, at.to+turn);
    if (lap && b-a >= length-.2) return;
    from = a; to = b;
    gone.add(i);
  });
  // A changed stroke keeps its place in the order.
  const value = make(), kept = strokes.map((s, i) => i === instead ? value : s).filter((_, i) => i === instead || !gone.has(i));
  if (instead < 0) kept.push(value);
  return {plan: {...plan, strokes: kept}, index: kept.indexOf(value)};
}

export function withoutStroke(plan: Layout, index: number): Layout {
  return withStrokes(plan, plan.strokes!.filter((_, i) => i !== index));
}
function withStrokes(plan: Layout, strokes: Stroke[]): Layout {
  const copy = {...plan, strokes};
  if (!strokes.length) delete (copy as Layout).strokes;
  return copy;
}

/** Follows anchors from one state of the road to the next. `stays` holds while both ends of a section are the same. `move` finds the
 * place on the new road that is nearest to the old one and leads along it, `back` where it runs the other way. Pure. */
export function tracker(before: Layout, after: Layout) {
  const spans = (plan: Layout) => new Map(plan.nodes.slice(0, count(plan)).map((p, i) => [p.id, plan.nodes[next(plan, i)].id]));
  const was = spans(before), is = spans(after), stays = ({node}: Anchor) => is.has(node) && was.get(node) === is.get(node);
  const old = trace(before), road = trace(after);
  const place = (anchor: Anchor) => { const part = old.sections[indexOf(before, anchor)]; return part ? point(part, anchor.t) : null; };
  const move = (anchor: Anchor) => {
    const p = place(anchor);
    if (!p) return null;
    const {direction} = curveAt(old.sections[indexOf(before, anchor)], anchor.t);
    let best: {anchor: Anchor; back: boolean; off: number; at: Vec} | null = null;
    road.sections.forEach((section, k) => {
      const t = nearest(section, p), along = dot(direction, curveAt(section, t).direction), at = point(section, t);
      // Another leg that crosses here is not the same road.
      const off = distance(p, at)+(Math.abs(along) < .5 ? 1e6 : 0);
      if (!best || off < best.off-1e-6) best = {anchor: {node: after.nodes[k].id, t}, back: along < 0, off, at};
    });
    return best as {anchor: Anchor; back: boolean; at: Vec} | null;
  };
  return {stays, move, place, old, road};
}

/** Keep every stroke at its place in the world after the road got other sections: cut, joined, deleted or reversed. While both ends of a
 * section stay, what is tied to it moves with it. Pure. */
export function reanchor(before: Layout, after: Layout): Layout {
  const {strokes} = before;
  if (!strokes?.length || after.strokes !== strokes || after.nodes === before.nodes && after.closed === before.closed) return after;
  const {stays, move, old, road} = tracker(before, after);
  const anchors = (s: Stroke) => s.kind === "along" ? [s.from, s.to] : s.spots;
  // The surviving sections of an opened lap start at a new seam. Their lengths can change with the end tangents.
  const start = before.closed && !after.closed && road.length ? before.nodes.findIndex(p => p.id === after.nodes[0].id) : -1;
  if (start < 0 && strokes.every(s => anchors(s).every(stays))) return after;
  return withStrokes(after, strokes.flatMap((stroke): Stroke[] => {
    if (start >= 0 && stroke.kind === "along") {
      // Intersect in section order, preserving both original anchors unless the cut clips one.
      const n = old.sections.length, end = road.sections.length;
      const order = (p: Anchor) => (indexOf(before, p)-start+n)%n+p.t;
      const from = order(stroke.from), to = order(stroke.to), last = to > from ? to : to+n;
      return [-n, 0].flatMap(turn => {
        if (from+turn >= end || last+turn <= 0) return [];
        const part = {...stroke, from: from+turn <= 0 ? {node: after.nodes[0].id, t: 0} : stroke.from,
          to: last+turn >= end ? {node: after.nodes[end-1].id, t: 1} : stroke.to};
        const at = stretchOf(after, road, part);
        return at && at.to-at.from >= SHORT ? [part] : [];
      });
    }
    if (anchors(stroke).every(stays)) return [stroke];
    if (stroke.kind === "free") {
      const path = pathOf(before, old, stroke);
      if (!path.length || !road.length || Math.min(...path.map(p => besideRoad(road, p, after.closed)!.off)) > LOST) return [];
      return [{...stroke, spots: spotsOf(after, road, path, stroke.width, stroke.layer === "guardrail" ? path.length : 0)}];
    }
    const a = stays(stroke.from) ? {anchor: stroke.from, back: false} : move(stroke.from), b = stays(stroke.to) ? {anchor: stroke.to, back: false} : move(stroke.to);
    if (!a || !b) return [];
    const value: Stroke = a.back && b.back ? {...stroke, side: stroke.side === "left" ? "right" : "left", from: b.anchor, to: a.anchor}
      : {...stroke, from: a.anchor, to: b.anchor};
    const at = stretchOf(after, road, value), size = stretchOf(before, old, stroke);
    // A lap turns an empty stretch into a whole round.
    return at && at.to-at.from >= SHORT && (!size || at.to-at.from < 1.5*(size.to-size.from)+50) ? [value] : [];
  }));
}

/** Pure. */
export function validStrokes(strokes: Stroke[], ids: Set<number>) {
  const number = (v: number, low: number, high: number) => Number.isFinite(v) && v >= low && v <= high;
  const anchor = (a: Anchor) => !!a && ids.has(a.node) && number(a.t, 0, 1);
  return Array.isArray(strokes) && strokes.length <= MAX_STROKES && strokes.every(s => {
    if (!s || !Object.hasOwn(LAYERS, s.layer)) return false;
    const {fills} = layerOf(s.layer);
    if (!fills.some(f => f.id === s.fill) || !number(s.width, ...widthLimits(s.layer, s.kind, s.fill)) || s.drape !== undefined && s.drape !== true) return false;
    if (s.layer === "guardrail" && (s.drape || (s.kind === "along" ? s.ease : s.erase || !Array.isArray(s.spots) || s.spots.length < 2))) return false;
    if (s.kind === "along") return SIDES.includes(s.side) && anchor(s.from) && anchor(s.to) && (s.ease === undefined || s.ease === true);
    return s.kind === "free" && (s.erase === undefined || s.erase === true) && Array.isArray(s.spots) && s.spots.length > 0 && s.spots.length <= MAX_SPOTS &&
      s.spots.every(p => anchor(p) && number(p.along, -1e5, 1e5) && number(p.off, -1e5, 1e5));
  });
}
