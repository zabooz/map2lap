import type {RoadLook, SectionLook} from "./roadLook";
import {continuedBands} from "./bandTurns";
import {INSIDE, makeRoom} from "./autoCurve";
import {bandControls, bandLine, controlAt, cutBand, dressBand, dressRow, fade, ownSection, reach, reverseBand, shiftBand, type BandLine} from "./band";
import {angle, biarc, clamp, curveAt, distance, handlePair, manual, minus, mix, mul, norm, plus, point, sample, spiral, sweepOf, sweepThrough, unit,
  type Biarc, type Curve, type Geometry, type Route, type Section, type Vec} from "./curves";
import {mirrored, type Edges} from "./edges";
import type {TerrainSettings} from "./landscape";
import type {FastDesign} from "./fastDesign";
import type {Looks} from "./looks";
import type {Clearing, Objects} from "./objects/objects";
import type {Anchor, Stroke} from "./brush/strokes";
import type {GroundStroke} from "./ground/strokes";
import type {Relief} from "./sculpt/relief";
import type {Resources} from "./files/resources";
import type {HeightMap} from "./measured/map";
import type {Access, Grid, PitLane} from "./startPit";

/** What the author has set of a bridge or a tunnel of the pit lane: the free height below or inside it in metres, its climb in driving
 * direction and the steepest grade of its ramps, both in percent. */
export interface Deck {clear?: number; slope?: number; ramps?: number}
/** What carries a section that does not lie on the ground. */
export const STRUCTURES = ["bridge", "tunnel"] as const;
export type Structure = typeof STRUCTURES[number];
export interface Span {width?: number; bank?: number}
/** Metres: the narrowest and widest road. */
export const WIDTH = [3, 40] as const;
/** Largest bank an author can set at a point, in degrees. */
export const BANK = 35;
/** How many lanes a road can have, and has unless the author says so. */
export const LANES = [1, 6] as const, USUAL_LANES = 2;
// Cutting closer than this many metres to the next point would leave a stub of road.
export const STUB = 1;
/** A fitted tangent can be a fraction of a micrometre short of a full metre.
 * A pre-existing shorter piece may stay or grow. Pure. */
export const leavesSection=(length:number,previous=STUB)=>length>=Math.min(STUB,previous)-1e-6;
/** The lanes on the left of the line between the directions, and all of them. Inside a stretch where lanes open these are no whole numbers. */
export type LaneSplit = readonly [left: number, all: number];
export interface Knot extends Vec {
  id: number;
  curve: Curve; // outgoing segment
  drawnEnd?: true; // a free end on the drawing plane until its author gives it a height
  width?: number;
  bank?: number;
  lanes?: number | LaneSplit; // in place of those of the track. A cut where lanes open leaves both numbers
  taper?: [number, number]; // interval on the original smooth width and bank transition after a cut
  span?: Span; // of the whole outgoing segment where that is a band, in place of the road's own
  paving?: SectionLook; // surface and markings on the outgoing segment
  edges?: Edges; // beside the outgoing segment
  structure?: Structure; // under the outgoing segment, which lies on the ground without one
  deck?: Deck;   // only on the ways of the pit lane, which find their heights by themselves
  clear?: number; // free height inside a tunnel in metres, where it is not the usual one
  gap?: true;    // the outgoing segment is missing. Its curve shows where Merge would lay the road
}
/** Anchor to the section's stable start ID, so editing earlier corners never moves this mark to a different bend. */
export interface Level {node: number; t: number; h: number; datum?:true} // the original height reference when its section boundary slid away
/** A level inside a section stays there when its new fraction rounds to 1, which belongs to the next point. Pure. */
export const levelFraction = (t: number) => Math.min(1-Number.EPSILON/2, t);

export interface TrackShape {
  closed: boolean;
  width: number;
  paving?: {lanes?: number};
  nodes: Knot[];
  levels: Level[];
  strokes?: Stroke[]; // painted ground and guard rails, in the order they were drawn
  datum?: number; // original default height landmark when the lap start moves
}
export interface Layout extends TrackShape {
  version: 1;
  name: string;
  geo?: [latitude: number, longitude: number]; // the local origin in degrees
  roadWidthEdited?: true; // a whole-track width or lane change replaced the imported measurements
  city?: string;
  country?: string;
  credits?: {map?: string; licenses?: string[]};
  nextId: number;
  maxGrade?: number; // percent, while the grade is locked
  grid?: Grid; // starting places, chosen by the length of the road without it
  pit?: PitLane | "none"; // without it a design adds pits of its own where they fit
  ground?: GroundStroke[]; // textures painted on the land, in the order they were painted
  terrain?: TerrainSettings;
  season?: "autumn" | "winter"; // of the land and its plants, summer without it
  paving?: RoadLook; // the surface and lines of the road
  sculpt?: Relief; // the land shaped by hand
  resources?: Resources; // immutable model and picture packs in the library
  heightMap?: HeightMap; // surveyed ground before any hand shaping
  fastDesign?: FastDesign;
  looks?: Looks;
  objects?: Objects; // placed by hand
  cleared?: Clearing[]; // erased places and individually deleted generated objects
  initialCleared?: Clearing[]; // the original clearings while a Fast Design is active
}
export const blank = (): Layout => ({version: 1, name: "Untitled track", closed: false, width: 10, nextId: 1, nodes: [], levels: []});
/** A band has a shape of its own, so one or two points are enough for a lap with one. */
export const isLap = (plan: Pick<TrackShape,"nodes"|"closed">) => plan.closed && (plan.nodes.length >= 3 || plan.nodes.some(p => p.curve.kind === "band"));
export const next = (plan: TrackShape, i: number) => (i+1) % plan.nodes.length;
export const count = (plan: Pick<TrackShape,"nodes"|"closed">) => Math.max(0, plan.nodes.length - (isLap(plan) ? 0 : 1));

/** Append clicks and simplified strokes with the same stable anchors. Pure. */
export function add(plan: Layout, points: Vec[]): Layout {
  let nextId = plan.nextId;
  const nodes = [...plan.nodes];
  for (const {x, y} of points) {
    nodes.push({x, y, id: nextId++, curve: {kind: "auto"}});
  }
  if (points.length || plan.closed) {
    // The free end moves with the pen. An explicit elevation mark stays put.
    const last = plan.nodes.length-1;
    if (nodes[last]?.drawnEnd) nodes[last] = without(nodes[last], "drawnEnd");
    if (!plan.closed && nodes.length>1) nodes.at(-1)!.drawnEnd = true;
  }
  return {...plan, nextId, nodes};
}

const straight = (a: Vec, b: Vec): Geometry => ({a, b, c: mix(a, b, 1/3), d: mix(a, b, 2/3)});
/** Heading change of a corner between its two ends, in degrees. Pure. */
export const cornerTurn = (a: Vec, at: Vec, b: Vec) => angle(minus(at, a), minus(b, at));

/** Explicit arcs, straights and user handles take precedence over automatic tangents. Pure. */
export function explicit(shape: Curve, a: Vec, b: Vec): Geometry | null {
  switch (shape.kind) {
    case "corner": {
      // Both ends lie at the same distance from the apex, so one circle meets both legs.
      const turn = cornerTurn(a, shape.at, b);
      return Math.abs(turn) < .01 ? straight(a, b) : spiral(a, b, turn, 1);
    }
    case "arc": return shape.fit?.ends ? biarc(a, b, ...shape.fit.ends, shape.fit.ratio) : spiral(a, b, shape.sweep, 1);
    case "spiral": return spiral(a, b, shape.sweep, shape.ratio);
    case "bezier": return {a, b, c: plus(a, shape.out), d: plus(b, shape.in)};
    case "line": return straight(a, b);
    case "band": return {a: {x: a.x, y: a.y}, b: {x: b.x, y: b.y}, line: bandLine(shape, a, b)};
    case "auto": return null;
  }
}

/** Smooth automatic spans share their bisector even when the point spacing is uneven. Pure. */
export function trace(plan: TrackShape): Route {
  const {nodes} = plan, closed = isLap(plan);
  const fixed = nodes.slice(0, count(plan)).map((a, i) => explicit(a.curve, a, nodes[next(plan, i)]));
  const tangents = nodes.map((p, i) => {
    const prev = i ? i-1 : closed ? nodes.length-1 : -1;
    const before = fixed[prev], after = fixed[i];
    if (before) return curveAt(before, 1).direction;
    if (after) return curveAt(after, 0).direction;
    const last = nodes[prev], following = nodes[i+1] ?? (closed ? nodes[0] : undefined);
    const incoming = unit(minus(p, last ?? p)), outgoing = unit(minus(following ?? p, p));
    const sum = plus(incoming, outgoing);
    return norm(sum) > 1e-8 ? unit(sum) : outgoing;
  });
  const auto = fixed.flatMap((shape, i) => {
    const j = next(plan, i), width = Math.max(nodes[i].width ?? plan.width, nodes[j].width ?? plan.width);
    return shape || nodes[i].gap ? [] : [{i, j, need: width/2+INSIDE}];
  });
  const roomy = makeRoom(nodes, tangents, auto, i => !fixed[i] && !fixed[i ? i-1 : closed ? nodes.length-1 : -1]);
  // Bound the SVG and WebGL working set even for imports with thousands of very long sections.
  const limit = Math.min(1024,Math.floor(131072/(fixed.length||1)));
  const sections: Section[] = [];
  const measured=continuedBands(fixed.map((shape,k)=>shape && "line" in shape && !nodes[k].gap ? shape.line : undefined),closed);
  let length = 0;
  for (let i=0; i<fixed.length; i++) {
    const j = next(plan, i), a = nodes[i], b = nodes[j];
    const arm = distance(a, b)/3, [out, into] = roomy.get(i) ?? [arm, arm];
    const section = sample(fixed[i] ?? {a, b, c: plus(a, mul(tangents[i], out)), d: minus(b, mul(tangents[j], into))}, length, limit);
    const line=measured[i];
    if ("line" in section && line) section.line=line;
    sections.push(section);
    length += section.length;
  }
  return {sections, length};
}

/** Move anchored height marks, paint and pit connections together when a boundary slides. Pure. */
export function moveAnchors(plan:Layout,shift:<A extends Anchor>(anchor:A)=>A,marks=plan.levels) {
  const levels=marks.map(shift), strokes=plan.strokes?.map(p=>p.kind==="along" ?
    {...p,from:shift(p.from),to:shift(p.to)} : {...p,spots:p.spots.map(shift)});
  const {pit}=plan, access=(a:Access)=>a.on ? {...a,on:shift(a.on)} : a;
  return {levels,...strokes && {strokes},...pit && pit!=="none" && {pit:{
    ...pit,...pit.place && {place:shift(pit.place)},entry:access(pit.entry),exit:access(pit.exit)
  }}};
}

/** Change one knot without disturbing the other IDs. Pure. */
export function patch(plan: Layout, index: number, patch: Partial<Knot>): Layout {
  return {...plan, nodes: plan.nodes.map((node, i) => index === i ? {...node, ...patch} : node)};
}

/** First point of the corner that the point at this index belongs to, or -1. Pure. */
export function cornerOf(plan: TrackShape, i: number) {
  const n = count(plan), before = i ? i-1 : isLap(plan) ? plan.nodes.length-1 : -1;
  return [i, before].find(k => k >= 0 && k < n && plan.nodes[k].curve.kind === "corner") ?? -1;
}

/** Either end of a corner stands for the whole corner. Pure. */
export function movePoint(plan: Layout, index: number, {x, y}: Vec): Layout {
  const from = cornerOf(plan, index);
  if (from < 0) return patch(plan, index, {x, y});
  const delta = minus({x, y}, plan.nodes[index]), to = next(plan, from);
  return {...plan, nodes: plan.nodes.map((node, i) => {
    if (i !== from && i !== to) return node;
    const {curve} = node;
    return {...node, ...plus(node, delta), curve: i === from && curve.kind === "corner" ? {...curve, at: plus(curve.at, delta)} : curve};
  })};
}

/** Change the road at a point, at both ends of a corner. Pure. */
export function patchPoint(plan: Layout, i: number, change: Pick<Partial<Knot>, "width" | "bank" | "lanes">): Layout {
  const from = cornerOf(plan, i);
  return from < 0 ? patch(plan, i, change) : patch(patch(plan, from, change), next(plan, from), change);
}

/** Give a whole section one width or banking. Its neighbours taper to their own values, bands over a short stretch. An undefined
 * value takes back what was entered. Pure. */
export function patchSection(plan: Layout, i: number, change: Span): Layout {
  const j = next(plan, i), all = patchPoint(patchPoint(plan, i, change), j, change);
  if (plan.nodes[i].curve.kind !== "band") return all;
  // Where nothing is entered any more, a neighbour goes on up to the point with what was entered for it.
  const given = (k: number): Span => Object.fromEntries((Object.keys(change) as (keyof Span)[]).filter(key => change[key] === undefined)
    .map(key => [key, k >= 0 && k !== i && plan.nodes[k].curve.kind === "band" ? plan.nodes[k].span?.[key] : undefined]));
  const before = i ? i-1 : isLap(plan) ? plan.nodes.length-1 : -1, {width, bank} = {...plan.nodes[i].span, ...change};
  const span = width === undefined && bank === undefined ? undefined : {...width !== undefined && {width}, ...bank !== undefined && {bank}};
  return patch(patch(all, j, given(j < count(plan) ? j : -1)), i, {...given(before), span});
}

/** The number shown to the author, who sees a corner as one point. Pure. */
export function pointNumber(plan: TrackShape, i: number) {
  return i+1-plan.nodes.slice(0, i).filter(p => p.curve.kind === "corner").length;
}

/** Turn a corner back into the one point where its legs meet. Pure. */
export function dissolve(plan: Layout, i: number): Layout {
  const from = cornerOf(plan, i);
  if (from < 0) return plan;
  const to = next(plan, from), a = plan.nodes[from], b = plan.nodes[to];
  if (a.curve.kind !== "corner") return plan;
  const point: Knot = {...a, ...a.curve.at, curve: b.curve, span: b.span, taper: b.taper, paving: b.paving, edges: b.edges, structure: b.structure, clear: b.clear, gap: b.gap};
  // Across the timing line the merged point takes the place of the first one.
  const nodes = plan.nodes.map((node, k) => k === Math.min(from, to) ? point : node);
  nodes.splice(Math.max(from, to), 1);
  const own = plan.levels.some(k => k.node === a.id && !k.t);
  const levels = plan.levels.filter(k => !(k.node === a.id && k.t) && !(own && k.node === b.id && !k.t))
    .map(k => k.node === b.id ? {...k, node: a.id} : k);
  return {...plan, nodes, levels, datum: plan.datum === b.id ? a.id : plan.datum};
}

/** A new horizontal shape keeps the end heights and cross sections even if it replaces the last sampled road. Pure. */
export function applyCurve(plan: Layout, index: number, curve: Curve) {
  const previous = plan.nodes[index].curve;
  if (previous.kind !== "band" || curve.kind === "band") return patch(plan, index, {curve});
  let edited = patch(plan, index, {curve, span: undefined});
  const last = next(plan, index);
  for (const i of [index, last]) {
    const {id} = plan.nodes[i], own = sectionAtPoint(plan, i), now = sectionAtPoint(edited, i);
    if (own.width !== now.width) edited = patch(edited, i, {width: clamp(own.width, ...WIDTH)});
    if (own.bank !== now.bank) edited = patch(edited, i, {bank: clamp(own.bank, -BANK, BANK)});
    const beside = i === index ? i ? i-1 : isLap(plan) ? plan.nodes.length-1 : -1 : last;
    if (edited.nodes[beside]?.curve.kind === "band" || plan.levels.some(k => k.node === id && !k.t)) continue;
    const h = (i === index ? previous.rows[0] : previous.rows.at(-1)!)[2];
    if (h || edited.nodes.some(p => p.curve.kind === "band")) edited = {...edited, levels: [...edited.levels, {node: id, t: 0, h}]};
  }
  return edited;
}

/** Freeze the automatic controls at their current positions. Spiral conversion keeps the end tangents. Pure. */
export function handles(g: Geometry): Extract<Curve, {kind:"bezier"}> {
  if ("line" in g) return {kind:"bezier",...bandControls(g.line)};
  const arms = handlePair(g);
  if (arms) return {kind:"bezier", out: minus(arms[0], g.a), in: minus(arms[1], g.b)};
  const length = distance(g.a, g.b)/3;
  return {kind:"bezier", out: mul(curveAt(g, 0).direction, length), in: mul(curveAt(g, 1).direction, -length)};
}

/** Move a cubic pair without throwing away the road's own samples, cross slopes or heights. Pure. */
export function withHandles(plan:Layout,i:number,curve:Extract<Curve,{kind:"bezier"}>) {
  const shape=plan.nodes[i].curve;
  return applyCurve(plan,i,shape.kind==="band" ? {...shape,bend:{out:curve.out,in:curve.in}} : curve);
}

/** Move a whole section while keeping its original shape, even between automatic neighbours. Pure. */
export function translate(plan: Layout, i: number, delta: Vec, part?: Section) {
  const j = next(plan, i);
  if (plan.nodes[i].curve.kind === "corner") return movePoint(plan, i, plus(plan.nodes[i], delta));
  const {curve} = plan.nodes[i];
  const fixed = curve.kind==="band" ? applyCurve(plan,i,shiftBand(curve,delta)) :
    curve.kind==="auto" ? applyCurve(plan,i,handles(part ?? trace(plan).sections[i])) : plan;
  if (i === j) return movePoint(fixed, i, plus(plan.nodes[i], delta));
  return movePoint(movePoint(fixed, i, plus(plan.nodes[i], delta)), j, plus(plan.nodes[j], delta));
}

/** Pull a bend between fixed endpoints. Two cubic handles share the smallest change that reaches the cursor.
 * On a spiral the radius ratio stays fixed, so the drag controls the turn angle instead. Pure. */
export function dragCurve(plan: Layout, i: number, t: number, delta: Vec, linked = true, g = trace(plan).sections[i]): Layout {
  if (!norm(delta)) return plan;
  const shape = plan.nodes[i].curve;
  if (shape.kind === "corner") return movePoint(plan, i, plus(plan.nodes[i], delta));
  if (shape.kind === "spiral" || shape.kind === "arc") {
    const ratio = shape.kind==="arc" ? 1 : shape.ratio;
    const sweep = sweepThrough(g.a,g.b,plus(point(g,t),delta),ratio,t,shape.sweep);
    return applyCurve(plan, i, shape.kind === "arc" ? {kind: "arc", sweep, ...shape.fit && {fit: {ratio: 1}}} : {...shape, sweep});
  }
  const u = clamp("line" in g ? controlAt(g.line,t) : t, .08, .92), v = 1-u;
  const left = 3*v*v*u, end = 3*v*u*u, total = left*left + end*end;
  const {out, in: incoming} = handles(g);
  const curve = {kind:"bezier", out:plus(out,mul(delta,left/total)), in:plus(incoming,mul(delta,end/total))} as const;
  const edited = withHandles(plan,i,curve);
  if (!linked) return edited;
  return align(align(edited,i,"out",curve.out),i,"in",curve.in);
}

/** Rotate the manual handle across a joint without changing its length. Pure. */
function align(plan: Layout, i: number, side: "out" | "in", offset: Vec) {
  const other = side==="out" ? (i-1+plan.nodes.length)%plan.nodes.length : next(plan,i);
  const opposite = side==="out" ? "in" : "out";
  const shape = plan.nodes[other].curve;
  if (other===i || other>=count(plan) || !manual(shape) || norm(offset)===0) return plan;
  const arms = shape.kind==="bezier" ? shape : handles(trace(plan).sections[other]);
  return withHandles(plan,other,{...arms,[opposite]:mul(unit(offset),-norm(arms[opposite]))});
}

/** Move a control handle, aligning its paired manual handle unless the user breaks the tangent. Pure. */
export function dragHandle(plan: Layout, i: number, side: "out" | "in", to: Vec, linked: boolean, g = trace(plan).sections[i]) {
  const index = side==="out" ? i : next(plan,i), offset = minus(to,plan.nodes[index]);
  const edited = withHandles(plan,i,{...handles(g),[side]:offset});
  return linked ? align(edited,i,side,offset) : edited;
}

/** Width and bank of a band at a share of its length, before its points change them: entered for the whole of it, else its own, else the track's. */
function ownAt(plan: TrackShape, i: number, line: BandLine, t: number) {
  const own = ownSection(line, t), {span} = plan.nodes[i];
  return {width: span?.width ?? own?.width ?? plan.width, bank: span?.bank ?? own?.bank ?? 0};
}

/** The lanes of the whole track, without those that a point or section has of its own. Pure. */
export const lanesOf = (plan: Pick<TrackShape, "paving">) => plan.paving?.lanes ?? USUAL_LANES;
/** Whether a file may hold this for the lanes of a point. Pure. */
export function validLanes(value: number | LaneSplit) {
  const within = (n: unknown, low: number) => typeof n === "number" && n >= low && n <= LANES[1];
  return Array.isArray(value) ? value.length === 2 && within(value[1], LANES[0]) && within(value[0], 0) && value[0] < value[1] : Number.isInteger(value) && within(value, LANES[0]);
}
/** An odd lane belongs to the way ahead, as on song tracks. Both directions share a single one, so the middle of the road stays where it is. Pure. */
const leftOf = (lanes: number) => lanes === 1 ? .5 : Math.floor(lanes/2);
/** Pure. */
function pointSplit(plan: TrackShape, i: number): LaneSplit {
  const lanes = plan.nodes[i].lanes ?? lanesOf(plan);
  return typeof lanes === "number" ? [leftOf(lanes), lanes] : lanes;
}
/** The lanes at a place in a section. Between two points with different numbers they open or close at the outside, as fast as the width changes, so that
 * the other lanes stay as wide as they are. Pure. */
export function splitAt(plan: TrackShape, i: number, t: number): LaneSplit {
  const a = pointSplit(plan, i), b = pointSplit(plan, next(plan, i)), u = transition(t, plan.nodes[i].taper);
  return a[0] === b[0] && a[1] === b[1] ? a : [a[0]*(1-u)+b[0]*u, a[1]*(1-u)+b[1]*u];
}
/** Whether there is a line between the directions. It ends where the road goes down to the one lane that they share. Pure. */
export const parted = ([left, all]: LaneSplit) => Math.min(left, all-left) > .95;
/** The most lanes left of the middle and in all. plain: the road has two everywhere, which the picture of a design shows by itself. */
export interface MostLanes {left: number; wide: number; plain: boolean}
export const PLAIN_LANES: MostLanes = {left: 1, wide: USUAL_LANES, plain: true};
/** Pure. */
export function mostLanes(plan: Pick<TrackShape, "nodes" | "paving">): MostLanes {
  const all = plan.nodes.map(p => p.lanes ?? lanesOf(plan)), wide = Math.ceil(Math.max(...all.map(n => typeof n === "number" ? n : n[1]), LANES[0]));
  return all.every(n => n === USUAL_LANES) ? PLAIN_LANES : {left: leftOf(wide), wide, plain: false};
}

/** Width and bank of the road at a point: what the author entered, else those of the opened road that starts or ends there, so that new
 * road joins it without a step, else the track's own. Pure. */
export function sectionAtPoint(plan: TrackShape, i: number) {
  const {nodes} = plan, {width, bank, curve, lanes} = nodes[i], before = i ? i-1 : isLap(plan) ? nodes.length-1 : -1, last = nodes[before]?.curve;
  const own = i < count(plan) && curve.kind === "band" ? ownAt(plan, i, bandLine(curve, nodes[i], nodes[next(plan, i)]), 0)
    : last?.kind === "band" ? ownAt(plan, before, bandLine(last, nodes[before], nodes[i]), 1) : {width: plan.width, bank: 0};
  // Other lanes are as wide as those of the track.
  const usual = lanes === undefined ? own.width : clamp(plan.width/lanesOf(plan)*pointSplit(plan, i)[1], ...WIDTH);
  return {width: width ?? usual, bank: bank ?? own.bank};
}

/** The width of the whole track. An opened road takes it in place of its own widths, a width entered at a point stays. Pure. */
export function setRoadWidth(plan: Layout, width: number): Layout {
  return {...plan, width, ...plan.geo && {roadWidthEdited:true}, nodes: plan.nodes.map(p => p.curve.kind !== "band" || p.curve.rows[0][4] === undefined ? p :
    {...p, curve: {...p.curve, rows: p.curve.rows.map(r => dressRow(r,width))}})};
}

/** Part of a smoothstep between two cuts. Restarting at zero slope at each cut would move both edges of the road. Pure. */
function transition(t: number, taper?: Knot["taper"]) {
  if (!taper) return t*t*(3-2*t);
  const [a,b] = taper;
  // Factor the difference to keep short intervals near the end accurate.
  const rise = (x: number) => x*(6*a*(1-a)+x*(3-6*a-2*x));
  return rise(t*(b-a))/rise(b-a);
}

/** Smooth change of road width and bank between authored cross sections. An opened road has its own along the way. What was entered at
 * either end runs out beside it, over a stretch that grows with the change of the edge, since its sections can be kilometres long. Pure. */
function acrossSection(plan: TrackShape, i: number) {
  const j = next(plan, i), a = plan.nodes[i], b = plan.nodes[j], start = sectionAtPoint(plan, i), end = sectionAtPoint(plan, j);
  const between = (t: number) => {
    const u = transition(t, a.taper);
    return {width:start.width*(1-u)+end.width*u, bank:start.bank*(1-u)+end.bank*u};
  };
  if (a.curve.kind !== "band") return between;
  const line = bandLine(a.curve, a, b), from = ownAt(plan, i, line, 0), to = ownAt(plan, i, line, 1);
  const part = (change: number, share: number, edge = 0) => change ? change*fade(share*line.length/Math.min(line.length, reach(Math.abs(edge)))) : 0;
  const w0 = start.width-from.width, w1 = end.width-to.width;
  // User lanes open over this whole section (splitAt). A local taper would squeeze them back into the old width in the middle.
  const entered = a.lanes !== undefined || b.lanes !== undefined;
  // On a uniform road an authored transition spans the entire section. Preserve local changes of the road itself elsewhere.
  const wide = entered || line.uniform && (a.width!==undefined || b.width!==undefined);
  const tilted = (line.bankAcross ?? line.uniform) && (a.bank!==undefined || b.bank!==undefined);
  return (t: number) => {
    const own = ownAt(plan,i,line,t);
    return {width: wide ? between(t).width : own.width + part(w0, t, w0/2) + part(w1, 1-t, w1/2),
      bank: tilted ? between(t).bank : own.bank + part(start.bank-from.bank, t) + part(end.bank-to.bank, 1-t)};
  };
}

export const crossSection = (plan:TrackShape, i:number, t:number) => acrossSection(plan,i)(t);

/** Width and banking over many rows of one drawing. Each section shares its end widths, slopes and taper. Pure. */
export function crossSections(plan:TrackShape) {
  const each: ReturnType<typeof acrossSection>[] = [];
  return (i:number,t:number) => (each[i] ??= acrossSection(plan,i))(t);
}

/** A band with the width and bank that the road has on it as its own. Pure. */
export const dressed = (plan: TrackShape, i: number, line: BandLine) => dressBand(line, acrossSection(plan,i));

/** Curves of the two pieces of a two-radius arc. The piece with the join keeps two radii. Null where a remaining piece turns too
 * little for the ratio of its tangents, which is only possible in a loop of two large circles. Pure. */
function splitArc(g: Biarc, t: number, ends: [Vec, Vec]): [Curve, Curve] | null {
  const plain = (sweep: number): Curve => ({kind: "arc", sweep, fit: {ratio: 1}});
  const one = sweepOf(g.first), two = sweepOf(g.second), {direction} = curveAt(g, t);
  if (Math.abs(t-g.at) < 1e-6) return [plain(one), plain(two)];
  const tangent = (part: {arm: Vec}, sweep: number) => norm(part.arm)*Math.tan(Math.abs(sweep)*Math.PI/360);
  const early = t < g.at, u = early ? t/g.at : (t-g.at)/(1-g.at);
  const ratio = early ? tangent(g.first, one*(1-u))/tangent(g.second, two) : tangent(g.first, one)/tangent(g.second, two*u);
  if (!(ratio > 0) || !Number.isFinite(ratio)) return null;
  return early ? [plain(one*u), {kind: "arc", sweep: one*(1-u)+two, fit: {ratio, ends: [direction, ends[1]], pulled: true}}] :
    [{kind: "arc", sweep: one+two*u, fit: {ratio, ends: [ends[0], direction], pulled: true}}, plain(two*(1-u))];
}

/** Cut the selected span in place, using de Casteljau subdivision for cubic sections. Pure. */
export function split(plan: Layout, i: number, t: number): Layout {
  if (t <= 0 || t >= 1) return plan;
  const section = trace(plan).sections[i], p = point(section, t);
  const a = plan.nodes[i], b = plan.nodes[next(plan, i)];
  const shape: Curve = a.curve.kind === "corner" ? {kind: "arc", sweep: cornerTurn(a, a.curve.at, b)} : a.curve;
  let left: Curve = shape, end: Curve = shape;
  const {width, bank} = crossSection(plan,i,t), id = plan.nextId;
  const start = sectionAtPoint(plan, i), finish = sectionAtPoint(plan, next(plan, i));
  const [lo,hi] = a.taper ?? [0,1], mid = lo+t*(hi-lo);
  const lanes = splitAt(plan, i, t), opening = splitAt(plan, i, 0)[1] !== splitAt(plan, i, 1)[1];
  const wide = opening || (!("line" in section) || section.line.uniform) && start.width !== finish.width;
  const tilted = (opening || !("line" in section) || (section.line.bankAcross ?? section.line.uniform)) && start.bank !== finish.bank;
  const taper = wide || tilted;
  let across: Partial<Knot> = {width: a.width || b.width || width !== plan.width ? width : undefined, bank}, span: Span | undefined;
  if ("line" in section) {
    const own = ownAt(plan, i, section.line, t), plain = Math.abs(own.width-width) < 1e-9 && (tilted || Math.abs(own.bank-bank) < 1e-9);
    // Where a change runs out the pieces keep what the road has there as their own.
    const keep = plain || section.line.uniform;
    [left, end] = cutBand(keep ? section.line : dressed(plan, i, section.line), t);
    across = {...wide && {width}, ...tilted && {bank}};
    span = keep ? a.span : undefined;
  } else if ("join" in section && shape.kind === "arc" && shape.fit?.ends) {
    const parts = splitArc(section, t, shape.fit.ends);
    if (!parts) return split(plan, i, section.at);
    [left, end] = parts;
  } else
  if (shape.kind === "arc" || shape.kind === "spiral") {
    left = {...shape, sweep: shape.sweep*t};
    end = {...shape, sweep: shape.sweep*(1-t)};
  } else if (shape.kind !== "line" && "c" in section) {
    const ac = mix(a, section.c, t), cd = mix(section.c, section.d, t), db = mix(section.d, b, t);
    left = {kind:"bezier", out: minus(ac,a), in: minus(mix(ac,cd,t),p)};
    end = {kind:"bezier", out: minus(mix(cd,db,t),p), in: minus(db,b)};
  }
  const nodes = plan.nodes.slice(), given = span && {span};
  nodes.splice(i, 1, {...without(a, "span"), curve:left, ...given, ...taper && {taper:[lo,mid]}}, {...p, id, curve:end, ...taper && {taper:[mid,hi]}, ...across, ...opening ? {lanes} : a.lanes !== undefined && b.lanes !== undefined && {lanes: a.lanes}, ...given, paving: a.paving, edges: a.edges, ...a.structure && {structure: a.structure}, ...a.clear && {clear: a.clear}, ...a.deck && {deck: a.deck}});
  const levels = plan.levels.map(k => k.node !== a.id ? k : k.t < t ?
    {...k, t: levelFraction(k.t/t)} : {...k, node:id, t:levelFraction((k.t-t)/(1-t))});
  return {...plan, nextId:id+1, nodes, levels};
}

/** Merge the two affected sections into an automatic span and retain interior height keys. Pure. */
export function remove(plan: Layout, i: number): Layout {
  const corner = cornerOf(plan, i);
  if (corner >= 0) {
    const {id} = plan.nodes[corner], point = dissolve(plan, i);
    return remove(point, point.nodes.findIndex(p => p.id === id));
  }
  const nodes = plan.nodes.slice(), previous = i ? i-1 : isLap(plan) ? nodes.length-1 : -1;
  const {sections} = trace(plan);
  const merging = sections[previous] && sections[i] && nodes.length > 2;
  const before = sections[previous]?.length ?? 0, after = sections[i]?.length ?? 0;
  const cut = before / (before+after || 1);
  const levels: Level[] = [];
  for (const k of plan.levels) {
    if (k.node === nodes[i].id) {
      if (merging) levels.push({...k, node:nodes[previous].id, t:cut + k.t*(1-cut)});
    } else if (k.node === nodes[previous]?.id && k.t > 0) {
      if (merging) levels.push({...k, t:k.t*cut});
    } else levels.push(k);
  }
  const gap = nodes[previous]?.gap || sections[i] && nodes[i].gap;
  if (previous >= 0) nodes[previous] = {...nodes[previous], curve:{kind:"auto"}, taper:undefined, ...gap && {gap}};
  const datum = nodes[i].id===plan.datum ? undefined : plan.datum;
  nodes.splice(i, 1);
  return tidy({...plan, nodes, levels, datum});
}

/** A copy of the point without the given optional values. Pure. */
export function without(node: Knot, ...keys: ("edges" | "paving" | "gap" | "span" | "structure" | "clear" | "deck" | "drawnEnd")[]): Knot {
  const copy = {...node};
  for (const key of keys) delete copy[key];
  return copy;
}

/** Combine gaps that meet, and let a route begin and end with road. Points without any road go. Pure. */
export function tidy(plan: Layout): Layout {
  if (!plan.nodes.some(p => p.gap)) return plan;
  const lap = isLap(plan);
  let nodes = plan.nodes.filter((p, i) => {
    const before = plan.nodes[i ? i-1 : lap ? plan.nodes.length-1 : -1];
    return !(p.gap && before?.gap && (lap || i < plan.nodes.length-1));
  });
  if (!lap) {
    while (nodes.length > 1 && nodes[0].gap) nodes = nodes.slice(1);
    while (nodes.length > 1 && nodes.at(-2)!.gap) nodes = nodes.slice(0, -1);
    if (nodes.length === 1) nodes = [];
    // The last point starts no section until the route is closed. That is new road then.
    nodes = nodes.map((p, i) => p.gap && i === nodes.length-1 ? without(p, "gap") : p);
  }
  const ids = new Set(nodes.map(p => p.id));
  return {...plan, nodes, levels: plan.levels.filter(k => ids.has(k.node)), datum: ids.has(plan.datum!) ? plan.datum : undefined};
}

/** Make a circuit of a route or the other way round. The last section of a circuit leads back to its start. As a band it is finished road,
 * so the route keeps it and ends where it begins. Closed again, that is one point. Pure. */
export function setClosed(plan: Layout, closed: boolean): Layout {
  const {nodes} = plan, [first] = nodes, last = nodes.at(-1);
  if (closed === plan.closed || !last) return {...plan, closed};
  if (plan.grid?.places) plan={...plan,grid:{...plan.grid,places:undefined}};
  if (!closed) {
    if (last.curve.kind !== "band" || last.gap) return tidy({...plan, closed});
    const {x, y, width, bank} = first, id = plan.nextId, end: Knot = {id, x, y, ...width !== undefined && {width}, ...bank !== undefined && {bank}, curve: {kind: "auto"}};
    return tidy({...plan, closed, nextId: id+1, nodes: [...nodes, end], levels: [...plan.levels, ...plan.levels.filter(k => k.node === first.id && !k.t).map(k => ({...k, node: id}))]});
  }
  const met = nodes.length > 1 && distance(first, last) < .01 && nodes.at(-2)!.curve.kind === "band";
  const lap = met ? {...plan, closed, nodes: nodes.slice(0, -1), levels: plan.levels.filter(k => k.node !== last.id)} : {...plan, closed};
  // A lap starts at its start line, which a route can have further along.
  return setStart(lap, Math.max(0, lap.nodes.findIndex(p => p.id === plan.grid?.line)));
}

/** Whether the open road has enough of a course to lead back to its start. Pure. */
export const closable = (plan: Layout) => !plan.closed && isLap({...plan, closed: true});

/** Rotate the lap ordering, leaving all section IDs in place. Pure. */
export function setStart(plan: Layout, i: number) {
  if (!isLap(plan) || !i && !plan.grid?.places) return plan;
  const datum = plan.levels.length ? plan.datum ?? plan.nodes[0].id : undefined;
  return {...plan,datum,nodes:[...plan.nodes.slice(i), ...plan.nodes.slice(0, i)], ...plan.grid && {grid: {...plan.grid, line: plan.nodes[i].id, places:undefined}}};
}

/** The same curve driven the other way. Pure. */
export function reversed(curve: Curve): Curve {
  switch (curve.kind) {
    case "auto": case "line": case "corner": return curve;
    case "arc": {
      const {fit} = curve;
      return {...curve, sweep: -curve.sweep, ...fit && {fit: {...fit, ratio: 1/fit.ratio,
        ...fit.ends && {ends: [mul(fit.ends[1], -1), mul(fit.ends[0], -1)] as [Vec, Vec]}}}};
    }
    case "spiral": return {...curve, sweep: -curve.sweep, ratio: 1/curve.ratio};
    case "band": return reverseBand(curve);
    case "bezier": return {kind:"bezier", out: curve.in, in: curve.out};
  }
}

/** The ways to and from the boxes exchange ends when the direction of travel changes. Pure. */
export function reverseWay(old: Access) {
  return {...old.via && {via: [...old.via].reverse()}, ...old.curves && {curves: old.curves.map(reversed).reverse()},
    ...old.structures && {structures: [...old.structures].reverse()}, ...old.decks && {decks: old.decks.map(d => d && {...d, ...d.slope && {slope: -d.slope}}).reverse()}};
}

/** Reverse travel, keeping the circuit start, elevations and physical banking in place. Pure. */
export function reverse(plan: Layout): Layout {
  const nodes = plan.nodes.map((p, i) => {
    const before = plan.nodes[(i+plan.nodes.length-1)%plan.nodes.length];
    const span = before.span && {...before.span, ...before.span.bank !== undefined && {bank: -before.span.bank}};
    const taper: Knot["taper"] = before.taper && [1-before.taper[1],1-before.taper[0]];
    return {...p, bank: p.bank && -p.bank, span, taper, curve: reversed(before.curve), paving: before.paving, edges: mirrored(before.edges), structure: before.structure, clear: before.clear, gap: before.gap};
  }).reverse();
  if (isLap(plan)) nodes.unshift(nodes.pop()!);
  // On a lap of one or two bands even the ordered pair of point IDs stays the same.
  // Change anchors here, where the direction is known, before the usual search for a nearby road.
  const ends = new Map(plan.nodes.map((p, i) => [p.id, plan.nodes[next(plan, i)].id]));
  const turn = ({node, t}: Anchor) => ({node: ends.get(node)!, t: 1-t});
  const levels = plan.levels.map(k => k.t ? {...k, node: ends.get(k.node)!, t: levelFraction(1-k.t)} : k);
  const strokes = plan.strokes?.map((s): Stroke => s.kind === "along"
    ? {...s, side: s.side === "left" ? "right" : "left", from: turn(s.to), to: turn(s.from)}
    : {...s, spots: s.spots.map(p => ({...turn(p), along: -p.along, off: -p.off}))});
  const access = (end: Access) => ({...end, ...reverseWay(end), ...end.on && {on: turn(end.on)}});
  const {pit} = plan;
  const boxes: Layout["pit"] = pit && pit !== "none" ? {...pit, side: pit.side === "left" ? "right" : "left",
    ...pit.place && {place: turn(pit.place)}, entry: access(pit.exit), exit: access(pit.entry)} : pit;
  // The line of a route now lies at the other end.
  return {...plan, nodes, levels, ...strokes && {strokes}, ...boxes && {pit: boxes}, ...plan.grid && (!isLap(plan) || plan.grid.places) && {grid: {...plan.grid, line: undefined, laid: undefined, places:undefined}}};
}
