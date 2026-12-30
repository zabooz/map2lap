import {angle, biarc, curveAt, distance, dot, minus, mul, norm, point, sectionAt, spiral, station, sweepOf, type Curve, type Route, type Section, type Vec} from "./curves";
import {keepsStart} from "./grid";
import {settle} from "./arcs";
import {bandLine, joinBands, type BandRow} from "./band";
import {cornerOf, count, crossSection, dressed, handles, isLap, leavesSection, levelFraction, next, remove, split, tidy, trace, without, type Knot, type Layout} from "./layout";
import {profile, setLevel} from "./profile";

// Two arcs count as one circle if the point between them lies this close to it, in metres.
const SAME = .05;

const before = (plan: Layout, i: number) => i ? i-1 : isLap(plan) ? plan.nodes.length-1 : -1;

/** Sections that are missing from the road, in driving order. Pure. */
export const gaps = (plan: Pick<Layout, "nodes" | "closed">) =>
  plan.nodes.slice(0, count(plan as Layout)).flatMap((p, i) => p.gap ? [i] : []);

/** Divide a section at a place without changing the road. Null beside a point and in a gap. Pure. */
export function cut(plan: Layout, i: number, t: number, road: Route = trace(plan)): Layout | null {
  const part = road.sections[i], s = part && station(part, t)-part.s;
  return !part || plan.nodes[i].gap || !leavesSection(s) || !leavesSection(part.length-s) ? null : split(plan, i, t);
}

/** Take a section out of the road. A surviving start area keeps its lap order and
 * the ordinary gap marks where to redraw. Otherwise a lap becomes a route. Pure. */
export function drop(plan: Layout, i: number): Layout {
  const road = trace(plan), heights = profile(plan, road), part = road.sections[i], j = next(plan, i);
  const {id} = plan.nodes[i], end = plan.nodes[j].id;
  const beside = [before(plan, i), j];
  let nodes = plan.nodes.map((node, k): Knot => {
    if (k === i) return {...without(node,"edges","paving","structure","clear","span"), curve: {kind: "auto"}, taper: undefined, gap: true};
    // An automatic neighbour would bend towards its new neighbour.
    return beside.includes(k) && node.curve.kind === "auto" && road.sections[k] ? {...node, curve: handles(road.sections[k])} : node;
  });
  const closed = isLap(plan) && keepsStart(plan, road, i);
  if (isLap(plan) && !closed) nodes = [...nodes.slice(j), ...nodes.slice(0, j)];
  let result: Layout = {...plan, closed, nodes, levels: plan.levels.filter(k => !(k.node === id && k.t))};
  // An open end without a height falls to zero. Pin the height the road had there.
  if (plan.levels.length || "line" in part) for (const [node, s] of [[id, part.s], [end, part.s+part.length]] as const) {
    result = setLevel(result, result.nodes.findIndex(p => p.id === node), 0, heights.at(s).height);
  }
  return settle(tidy(result));
}

/** The arc of two radii that two smoothly joined arcs came from. One of them may hold the join already. Null for a single circle
 * and for more than two. Pure. */
function rejoined(a: Section, b: Section): {curve: Curve; t: number} | null {
  const from = curveAt(a, 0), leave = curveAt(a, 1), arrive = curveAt(b, 0), to = curveAt(b, 1);
  // An arc between two fixed neighbours can still be one circle. Its join means nothing then.
  const joinOf = (g: Section) => "join" in g && Math.abs(curveAt(g, 0).radius/curveAt(g, 1).radius-1) > 1e-4 ? g.join : null;
  const inside = joinOf(a) ?? joinOf(b);
  if (!inside && Math.abs(leave.radius/arrive.radius-1) < 1e-4 || dot(leave.direction, arrive.direction) < .9999) return null;
  const join = inside ?? a.b;
  // Both tangents of a circle have the same length. It follows from the chord and the angle beside it.
  const tangent = (chord: Vec, direction: Vec) => dot(chord, chord)/2/dot(chord, direction);
  const ratio = tangent(minus(join, a.a), from.direction)/tangent(minus(b.b, join), to.direction);
  if (!(ratio > 1e-6) || !(ratio < 1e6)) return null;
  const ends: [Vec, Vec] = [from.direction, to.direction], whole = biarc(a.a, b.b, ...ends, ratio);
  const t = a.length/(a.length+b.length);
  // Three different radii do not fit into two.
  const checks = [[point(whole, t), a.b], [point(whole, t/2), point(a, .5)], [point(whole, (1+t)/2), point(b, .5)]];
  if (checks.some(([p, q]) => distance(p, q) > SAME)) return null;
  const sweep = sweepOf(whole);
  return {curve: {kind: "arc", sweep: (sweep < 0 ? -1 : 1)*Math.min(330, Math.max(1, Math.abs(sweep))), fit: {ratio, ends, pulled: true}}, t};
}

/** One curve for two that follow each other, and where on it they met. A section that was cut gets its old curve back. Any other
 * pair keeps the direction at both ends. Pure. */
export function joined(a: Section, b: Section, first: Curve, second: Curve): {curve: Curve; t: number} {
  if (first.kind === "line" && second.kind === "line" && Math.abs(angle(minus(a.b, a.a), minus(b.b, b.a))) < .1) {
    return {curve: first, t: a.length/(a.length+b.length)};
  }
  if (first.kind === "arc" && second.kind === "arc" && !("c" in a) && !("c" in b)) {
    const whole = rejoined(a, b);
    if (whole) return whole;
  }
  if ((first.kind === "arc" || first.kind === "spiral") && first.kind === second.kind) {
    const sweep = first.sweep+second.sweep, ratio = "ratio" in first ? first.ratio : 1, other = "ratio" in second ? second.ratio : 1;
    if (first.sweep*second.sweep > 0 && Math.abs(sweep) <= 330 && Math.abs(ratio-other) < 1e-6) {
      const t = first.sweep/sweep;
      if (distance(point(spiral(a.a, b.b, sweep, ratio), t), a.b) < SAME) return {curve: first.kind === "arc" ? {kind: "arc", sweep, ...first.fit && {fit: {ratio: 1}}} : {...first, sweep}, t};
    }
  }
  // Undo a subdivision of a cubic: the handles at the joint divide in the same ratio as the curve did.
  const out = handles(a), back = handles(b), left = norm(out.in), right = norm(back.out);
  const t = Math.min(.95, Math.max(.05, left/(left+right || 1)));
  return {curve: {kind: "bezier", out: mul(out.out, 1/t), in: mul(back.in, 1/(1-t))}, t};
}

/** A section as a band with the width and bank it has: one is a band already, any other gets rows with its heights. Pure. */
function banded(plan: Layout, i: number, part: Section, base: (s: number) => number) {
  if ("line" in part) return dressed(plan, i, part.line);
  const n = Math.max(1, Math.ceil(part.length/2));
  const rows = Array.from({length: n+1}, (_, k): BandRow => {
    const s = part.length*k/n, {t, position: {x, y}} = sectionAt({sections: [{...part, s: 0, samples: part.samples.map(p => ({...p, s: p.s-part.s}))}], length: part.length}, s);
    const {width, bank} = crossSection(plan, i, t);
    return [x, y, base(part.s+s), null, width, Math.tan(bank*Math.PI/180)];
  });
  return bandLine({kind: "band", rows, ends: [curveAt(part, 0).direction, curveAt(part, 1).direction]}, part.a, part.b);
}

/** Join the two sections that meet at a point. Pure. */
function fuse(plan: Layout, i: number): Layout {
  const road = trace(plan), k = before(plan, i), first = plan.nodes[k], point = plan.nodes[i], a = road.sections[k], b = road.sections[i];
  const {base} = profile(plan, road);
  // Two pieces of the same road stay as they are. Anything else would lose what was entered at the point or for one of them.
  const alike = "line" in a && "line" in b && JSON.stringify(first.span) === JSON.stringify(point.span) &&
    [point.width, point.bank, point.lanes].every(v => v === undefined);
  const {curve, t} = "line" in a || "line" in b ? {curve: alike ? joinBands(a.line, b.line) : joinBands(banded(plan, k, a, base), banded(plan, i, b, base)), t: a.length/(a.length+b.length)} :
    joined(a, b, first.curve, point.curve);
  const levels = plan.levels.map(key => key.node === point.id ? {...key, node: first.id, t: levelFraction(t+key.t*(1-t))} :
    key.node === first.id && key.t ? {...key, t: key.t*t} : key);
  const taper: Knot["taper"] = first.taper && point.taper && first.taper[1] === point.taper[0] ?
    [first.taper[0], point.taper[1]] : undefined;
  const nodes = plan.nodes.map((node, n) => n === k ? {...alike ? node : without(node, "span"), curve, taper} : node).filter((_, n) => n !== i);
  return settle({...plan, nodes, levels, datum: plan.datum === point.id ? undefined : plan.datum});
}

/** What Merge would join here: a gap to close, or the point between two sections. A gap comes first, then the road ahead. Null
 * at a corner, and where a lap would lose its third point. Pure. */
export function mergeable(plan: Layout, at: {section: number} | {point: number}): {gap: number} | {joint: number} | null {
  const n = count(plan), plain = (i: number) => i >= 0 && i < n && plan.nodes[i].curve.kind !== "corner";
  const own = "section" in at ? at.section : at.point, behind = before(plan, own), ahead = next(plan, own);
  const near = ("section" in at ? [own, ahead, behind] : [own, behind]).filter(i => i >= 0 && i < n);
  const gap = near.find(i => plan.nodes[i].gap);
  if (gap !== undefined) return {gap};
  const joints = "section" in at ? [ahead, own] : [own];
  const band = (i: number) => plan.nodes[i].curve.kind === "band", few = isLap(plan) && plan.nodes.length < 4;
  const joint = joints.find(i => i !== before(plan, i) && plain(i) && plain(before(plan, i)) && (!few || band(i) || band(before(plan, i))));
  return joint === undefined ? null : {joint};
}

/** Join neighbouring sections into one, or lay new road across a gap. Null where nothing can be joined. The number is the
 * resulting section. Pure. */
export function merge(plan: Layout, at: {section: number} | {point: number}): {plan: Layout; section: number} | null {
  const found = mergeable(plan, at);
  if (!found) return null;
  if ("gap" in found) {
    const nodes = plan.nodes.map((node, i) => i === found.gap ? without(node, "gap") : node);
    return {plan: settle({...plan, nodes}), section: found.gap};
  }
  const {id} = plan.nodes[before(plan, found.joint)], result = fuse(plan, found.joint);
  return {plan: result, section: result.nodes.findIndex(p => p.id === id)};
}

/** Take a point out. Beside a band the road stays as it is, elsewhere an automatic curve takes the place of both sections. Pure. */
export function erasePoint(plan: Layout, i: number): Layout {
  const k = before(plan, i), inside = k >= 0 && k !== i && i < count(plan) && !plan.nodes[k].gap && !plan.nodes[i].gap;
  return inside && cornerOf(plan, i) < 0 && [k, i].some(n => plan.nodes[n].curve.kind === "band") ? fuse(plan, i) : remove(plan, i);
}
