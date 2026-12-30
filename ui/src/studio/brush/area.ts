import type {Vec} from "../curves";
import type {Side} from "../edges";
import type {Ribbon} from "../road";
import {boundary, edgeField, link, roadBoundary} from "../terrainField";
import type {LayerId} from "./layers";
import {pathOf, stretchOf, type Stretch, type Stroke} from "./strokes";

/** Ground of one kind. The loops run round it with the ground on their right as seen from above, holes the other way. */
export interface Area {layer: LayerId; fill: string; drape?: true; loops: Vec[][]}
/** One stroke as a shape in the world. */
export interface Shape {
  layer: LayerId; fill: string | null; // an eraser has none
  drape?: true;
  covers: (x: number, y: number) => boolean;
  spine: Vec[]; reach: number;         // everything it covers lies this close to the spine
  corners: Vec[];                      // sharp corners that a grid would cut off
  free: boolean;
}
type Guide = Pick<Ribbon, "parts" | "plan" | "road">;

const TUCK = 1.5;  // metres that an area reaches under the road, so no gap shows along its edge
const FILLET = 10; // metres on both sides of an inner corner that are filled to an arc
const BLOCK = 8;   // cells

/** Whether a line from the road's edge crosses another road, and the distance to the nearest one. */
function roads(guide: Guide) {
  const {points, off} = roadBoundary(guide as Ribbon), {edges} = boundary(points, off);
  return edges.length ? edgeField(edges) : () => ({d: Infinity, h: 0});
}

/** Width of the shoulder by section while drawing, by row once it has been fitted to the land. */
export interface EdgeGuide {parts: Ribbon["parts"]; lap: number; shoulder: (section: number, row: number) => number}

/** The side of the road from which a stroke counts its width, with the distance along the road at every point and the direction outward. */
export function edgeLine({parts, lap, shoulder}: EdgeGuide, side: Side, low: number, high: number) {
  const line: (Vec & {s: number; u: number; v: number})[] = [], built: [number, number][] = [];
  let base = 0;
  for (const turn of lap ? [-lap, 0, lap] : [0]) parts.forEach(({rows, gap, bridge, tunnel}, i) => {
    if (!i) base = 0;
    const start = base;
    base += rows.length-1;
    const first = rows[0].s+turn, last = rows.at(-1)!.s+turn;
    if (last < low || first > high) return;
    if (gap || bridge || tunnel) built.push([first, last]);
    rows.forEach((r, j) => {
      const s = r.s+turn, near = Math.max(0, j-1), after = Math.min(rows.length-1, j+1);
      if (rows[after].s+turn < low || rows[near].s+turn > high || line.length && s <= line.at(-1)!.s+1e-6) return;
      const p = r[side], half = Math.hypot(p.x-r.x, p.y-r.y), u = (p.x-r.x)/half, v = (p.y-r.y)/half;
      const by = shoulder(i, start+j);
      line.push({x: p.x+u*by, y: p.y+v*by, u, v, s});
    });
  });
  return {line, built};
}

/** The place on an edge line at a distance along the road, moved outward. Pure. */
export function outward(line: ReturnType<typeof edgeLine>["line"], s: number, by: number): Vec {
  let i = 1;
  while (i < line.length-1 && line[i].s < s) i++;
  const a = line[i-1], b = line[i], t = Math.max(0, Math.min(1, (s-a.s)/(b.s-a.s || 1))), mix = (k: "x" | "y" | "u" | "v") => a[k]+(b[k]-a[k])*t;
  const length = Math.hypot(mix("u"), mix("v")) || 1;
  return {x: mix("x")+mix("u")/length*by, y: mix("y")+mix("v")/length*by};
}

/** Everything beside a stretch of road up to a width, however tight it bends. Every place belongs to its nearest point of the road, so
 * the ends are square and the inside of a bend fills up. It stops at another road. Pure. */
export function alongShape(guide: Guide, look: {layer: LayerId; fill: string; width: number; ease?: true; drape?: true}, {side, from, to}: Stretch,
                           near: ReturnType<typeof roads>): Shape | null {
  const {width, ease} = look, {plan, road, parts} = guide;
  const {line, built} = edgeLine({parts, lap: plan.closed ? road.length : 0, shoulder: i => plan.nodes[i].edges?.[side]?.shoulder ?? 0},
    side, from-2*width-10, to+2*width+10);
  if (line.length < 2) return null;
  const points = line.map(p => ({x: p.x, z: p.y, h: p.s}));
  const field = edgeField(points.slice(1).map((b, i) => side === "left" ? link(points[i], b) : link(b, points[i])));
  const [first, last] = [points[0], points.at(-1)!], [second, before] = [points[1], points.at(-2)!];
  const covers = (x: number, y: number) => {
    const {d, h: s} = field(x, y);
    if (d < -TUCK || d > width || s < from-1e-6 || s > to+1e-6 || built.some(([a, b]) => s > a && s < b)) return false;
    if (ease && d > Math.min(s-from, to-s)) return false;
    // Past the end of a route there is no road to lie beside.
    if (s <= first.h+1e-6 && (x-first.x)*(second.x-first.x)+(y-first.z)*(second.z-first.z) < -1e-3) return false;
    if (s >= last.h-1e-6 && (x-last.x)*(last.x-before.x)+(y-last.z)*(last.z-before.z) > 1e-3) return false;
    if (d <= TUCK || near(x, y).d > d-1) return true;
    const foot = outward(line, s, 0), steps = Math.ceil(d/2);
    for (let k = 1; k <= steps; k++) {
      const t = k/steps;
      if (t*d > d-TUCK) break;
      if (near(foot.x+(x-foot.x)*t, foot.y+(y-foot.y)*t).d < -.2) return false;
    }
    return true;
  };
  const ramp = ease ? Math.min(width, (to-from)/2) : 0;
  return {layer: look.layer, fill: look.fill, drape: look.drape, covers, free: false, reach: width+TUCK+1, spine: line.filter(p => p.s >= from-4 && p.s <= to+4)
    .concat([from, to].map(s => ({...outward(line, s, 0), s, u: 0, v: 0}))).sort((a, b) => a.s-b.s), corners: [outward(line, from+ramp, ease ? ramp : width), outward(line, to-ramp, ease ? ramp : width)]};
}

/** Everything within half a width of a line, with round ends. Pure. */
export function freeShape(look: {layer: LayerId; fill: string; width: number; erase?: true; drape?: true}, path: Vec[]): Shape {
  const r = look.width/2, dots = path.length < 2 ? [path[0], {x: path[0].x+.01, y: path[0].y}] : path;
  const field = edgeField(dots.slice(1).map((b, i) => link({x: dots[i].x, z: dots[i].y, h: 0}, {x: b.x, z: b.y, h: 0})).filter(e => e.length2));
  return {layer: look.layer, fill: look.erase ? null : look.fill, drape: look.drape, covers: (x, y) => Math.abs(field(x, y).d) <= r, spine: dots, reach: r+1, corners: [], free: true};
}

/** The shapes of the strokes of a layout, in the order they were painted. Those whose road is gone are left out. Pure. */
export function shapesOf(guide: Guide, strokes: Stroke[]): (Shape | null)[] {
  const near = roads(guide);
  return strokes.map(stroke => {
    if (stroke.layer === "guardrail") return null;
    if (stroke.kind === "free") {
      const path = pathOf(guide.plan, guide.road, stroke);
      return path.length ? freeShape(stroke, path) : null;
    }
    const at = stretchOf(guide.plan, guide.road, stroke);
    return at && alongShape(guide, stroke, at, near);
  });
}

/** One stretch that is only being painted. Pure. */
export const stretchShape = (guide: Guide, look: Parameters<typeof alongShape>[1], at: Stretch) => alongShape(guide, look, at, roads(guide));

/** What lies on the ground once all shapes are laid over each other, as outlines. Pure. */
export function areasOf(shapes: Shape[], near?: ReturnType<typeof roads>): Area[] {
  return [...new Set(shapes.map(s => s.layer))].flatMap(layer => trace(shapes.filter(s => s.layer === layer), near)
    .map(({fill, drape, loops}): Area => ({layer, fill, ...drape && {drape}, loops})));
}
/** The painted ground of a layout. Pure. */
export function paintedAreas(guide: Guide, strokes: Stroke[]) {
  return areasOf(shapesOf(guide, strokes).filter(s => s !== null), roads(guide));
}

/** Where an eraser lies on top, as outlines. A strip along the road, of a design or entered for its section, ends there. Pure. */
export const clearedAreas = (guide: Guide, strokes: Stroke[]) => strokes.some(s => s.kind === "free" && s.erase) ?
  areasOf(shapesOf(guide, strokes).flatMap(s => s ? [{...s, fill: s.fill === null ? "bare" : null, drape: undefined, corners: []}] : []), roads(guide)) : [];

const same = (a: Shape, b: Shape) => a.fill === b.fill && !a.drape === !b.drape;

/** March over a grid around the shapes and find where the topmost shape changes. */
function trace(shapes: Shape[], near?: ReturnType<typeof roads>) {
  const boxes = shapes.map(({spine, reach}) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of spine) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    return {x0: x0-reach, y0: y0-reach, x1: x1+reach, y1: y1+reach};
  });
  // Level and draped ground of one colour are two areas, since the land is shaped for one of them only.
  const fills = shapes.filter((s, i) => s.fill !== null && shapes.findIndex(o => same(o, s)) === i);
  const kinds = shapes.map(s => fills.findIndex(o => same(o, s)));
  /** Which fill lies on top, or -1. */
  const at = (x: number, y: number) => {
    for (let i = shapes.length-1; i >= 0; i--) {
      const b = boxes[i];
      if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1 || !shapes[i].covers(x, y)) continue;
      return kinds[i];
    }
    return -1;
  };
  // Two metres show a brush of six. Coarser on very much painted ground, so it stays quick.
  const run = ({spine}: Shape) => spine.slice(1).reduce((sum, p, i) => sum+Math.hypot(p.x-spine[i].x, p.y-spine[i].y), 0);
  const ground = shapes.reduce((sum, s) => sum+(run(s)+2*s.reach)*2*s.reach, 0);
  const cell = Math.max(Math.min(2, ...shapes.map(s => s.reach/4)), Math.sqrt(ground/80000)), size = cell*BLOCK;
  const blocks = new Map<string, [number, number]>();
  for (const {spine, reach} of shapes) spine.forEach((p, i) => {
    const q = spine[i+1] ?? p, n = Math.max(1, Math.ceil(Math.hypot(q.x-p.x, q.y-p.y)/size));
    for (let k = 0; k < n; k++) {
      const x = p.x+(q.x-p.x)*k/n, y = p.y+(q.y-p.y)*k/n, r = reach+cell;
      for (let u = Math.floor((x-r)/size); u <= Math.floor((x+r)/size); u++) for (let v = Math.floor((y-r)/size); v <= Math.floor((y+r)/size); v++) blocks.set(u+"/"+v, [u, v]);
    }
  });
  const SPAN = 1e6, key = (i: number, j: number) => (i+SPAN/2)*SPAN*2+(j+SPAN/2)*2, seen = new Map<number, number>();
  const value = (i: number, j: number) => {
    const k = key(i, j);
    let v = seen.get(k);
    if (v === undefined) seen.set(k, v = at(i*cell, j*cell));
    return v;
  };
  return fills.map((kind, f) => {
    const spots = new Map<number, Vec>(), follow = new Map<number, number>();
    /** The place between two neighbouring grid points where this fill begins. The key names the grid line between them. */
    const cross = (i: number, j: number, m: number, n: number) => {
      const k = key(Math.min(i, m), Math.min(j, n))+(j === n ? 0 : 1);
      if (!spots.has(k)) {
        let a = {x: i*cell, y: j*cell}, b = {x: m*cell, y: n*cell};
        const inside = value(i, j) === f;
        for (let step = 0; step < 9; step++) {
          const c = {x: (a.x+b.x)/2, y: (a.y+b.y)/2};
          if ((at(c.x, c.y) === f) === inside) a = c; else b = c;
        }
        spots.set(k, {x: (a.x+b.x)/2, y: (a.y+b.y)/2});
      }
      return k;
    };
    for (const [u, v] of blocks.values()) for (let i = u*BLOCK; i < (u+1)*BLOCK; i++) for (let j = v*BLOCK; j < (v+1)*BLOCK; j++) {
      const ring = [[i, j], [i+1, j], [i+1, j+1], [i, j+1]] as const, on = ring.map(([a, b]) => value(a, b) === f);
      if (on[0] === on[1] && on[1] === on[2] && on[2] === on[3]) continue;
      const turns = ring.flatMap((p, k) => on[k] === on[(k+1)%4] ? [] : [{out: on[k], at: cross(...p, ...ring[(k+1)%4])}]);
      // Two opposite corners are joined or apart, as the middle says.
      const step = turns.length === 4 && at((i+.5)*cell, (j+.5)*cell) !== f ? turns.length-1 : 1;
      turns.forEach((turn, k) => { if (turn.out) follow.set(turn.at, turns[(k+step)%turns.length].at); });
    }
    const loops: Vec[][] = [];
    for (const start of [...follow.keys()]) {
      if (!follow.has(start)) continue;
      const loop: Vec[] = [];
      for (let k = start; follow.has(k);) {
        const p = spots.get(k)!, n = follow.get(k)!, q = loop.at(-1);
        if (!q || Math.hypot(p.x-q.x, p.y-q.y) > cell/8) loop.push(p);
        follow.delete(k);
        k = n;
      }
      if (loop.length > 2 && Math.abs(size2(loop)) > 2) loops.push(loop);
    }
    const kept = shapes.filter(s => same(s, kind)).flatMap(s => s.corners).filter(c => edgeOf(at, f, c));
    return {fill: kind.fill!, drape: kind.drape, loops: loops.map(loop => rounded(sharpened(loop, kept, cell), kept, shapes, near))};
  }).filter(a => a.loops.length);
}

/** Twice the area of a loop, negative for a hole. Pure. */
export const size2 = (loop: Vec[]) => loop.reduce((sum, p, i) => { const q = loop[(i+1)%loop.length]; return sum+p.x*q.y-q.x*p.y; }, 0);

/** Whether a corner of a stroke still shows, and is not covered by another one. */
function edgeOf(at: (x: number, y: number) => number, f: number, {x, y}: Vec) {
  const around = Array.from({length: 8}, (_, k) => at(x+.3*Math.cos(k*Math.PI/4+.2), y+.3*Math.sin(k*Math.PI/4+.2)) === f);
  return around.includes(true) && around.includes(false);
}

/** Put the true corners back that the grid has cut off. */
function sharpened(loop: Vec[], corners: Vec[], cell: number) {
  const result = [...loop];
  for (const c of corners) {
    let best = 1.2*cell, at = -1;
    result.forEach((p, i) => {
      const q = result[(i+1)%result.length], dx = q.x-p.x, dy = q.y-p.y, t = Math.max(0, Math.min(1, ((c.x-p.x)*dx+(c.y-p.y)*dy)/(dx*dx+dy*dy || 1)));
      const d = Math.hypot(p.x+t*dx-c.x, p.y+t*dy-c.y);
      if (d < best) { best = d; at = i; }
    });
    if (at >= 0) result.splice(at+1, 0, c);
  }
  return result;
}

/** Fill the inner corner that a wide stroke leaves inside a tight bend, where the ground of both legs meets, to an arc. */
function rounded(loop: Vec[], corners: Vec[], shapes: Shape[], near?: ReturnType<typeof roads>): Vec[] {
  const n = loop.length;
  /** Walk along the loop from a point. Null if a corner of a stroke or half the loop comes first. */
  const walk = (i: number, sign: number, far: number) => {
    let left = far;
    for (let k = 1; k < n/2; k++) {
      const a = loop[(i+sign*(k-1)+n*k)%n], b = loop[(i+sign*k+n*k)%n], d = Math.hypot(b.x-a.x, b.y-a.y);
      if (left <= d) return {p: {x: a.x+(b.x-a.x)*left/d, y: a.y+(b.y-a.y)*left/d}, passed: k-1};
      left -= d;
      if (corners.includes(b)) return null;
    }
    return null;
  };
  const turn = loop.map((v, i) => {
    const a = walk(i, -1, 4)?.p, b = walk(i, 1, 4)?.p;
    return a && b && !corners.includes(v) ? Math.atan2((v.x-a.x)*(b.y-v.y)-(v.y-a.y)*(b.x-v.x), (v.x-a.x)*(b.x-v.x)+(v.y-a.y)*(b.y-v.y)) : 0;
  });
  const order = turn.map((_, i) => i).filter(i => turn[i] < -.6).sort((i, j) => turn[i]-turn[j]);
  const drop = new Set<number>(), arcs = new Map<number, Vec[]>();
  for (const i of order) {
    const v = loop[i], a = walk(i, -1, FILLET), b = walk(i, 1, FILLET);
    if (!a || !b || near && near(v.x, v.y).d < 4) continue;
    // A shape that was drawn by hand stays as drawn.
    if (shapes.some(s => s.free && s.covers(v.x, v.y) !== s.covers(v.x+3, v.y) || s.free && s.covers(v.x, v.y) !== s.covers(v.x-3, v.y))) continue;
    const span = Array.from({length: a.passed+b.passed+1}, (_, k) => (i-a.passed+k+n)%n);
    if (span.some(k => drop.has(k))) continue;
    for (const k of span) drop.add(k);
    arcs.set(i, Array.from({length: 9}, (_, k) => {
      const t = k/8, u = 1-t;
      return {x: u*u*a.p.x+2*u*t*v.x+t*t*b.p.x, y: u*u*a.p.y+2*u*t*v.y+t*t*b.p.y};
    }));
  }
  return loop.flatMap((p, i) => arcs.get(i) ?? (drop.has(i) ? [] : [p]));
}

/** Whether a place lies inside loops, counted by the lines between it and the far left. At a pointed corner two lines are equally near, so
 * the side of the nearest one cannot tell. The lines are sorted into rows, since a field is asked for every point of the land. Pure. */
function insideOf(loops: Vec[][]) {
  const lines = loops.flatMap(loop => loop.map((a, i) => [a, loop[(i+1)%loop.length]] as const)).filter(([a, b]) => a.y !== b.y);
  const low = lines.reduce((y, [a]) => Math.min(y, a.y), Infinity), high = lines.reduce((y, [a]) => Math.max(y, a.y), -Infinity);
  const step = Math.max(.5, (high-low)/4096), rows: (typeof lines)[] = Array.from({length: lines.length ? Math.floor((high-low)/step)+1 : 0}, () => []);
  for (const line of lines) {
    const [{y: a}, {y: b}] = line;
    for (let k = Math.floor((Math.min(a, b)-low)/step); k <= Math.floor((Math.max(a, b)-low)/step); k++) rows[k].push(line);
  }
  return (x: number, y: number) => {
    let inside = false;
    for (const [a, b] of rows[Math.floor((y-low)/step)] ?? []) if ((a.y > y) !== (b.y > y) && a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y) < x) inside = !inside;
    return inside;
  };
}

/** Distance to the nearest painted ground, negative on it, and what is painted there. Pure. */
export function areaField(areas: (Area | Pick<Area, "loops">)[]) {
  const inside = areas.map(({loops}) => insideOf(loops)), fields = areas.map(({loops}) => edgeField(loops.flatMap(loop => loop.map((p, i) => {
    const q = loop[(i+1)%loop.length];
    return link({x: p.x, z: p.y, h: 0}, {x: q.x, z: q.y, h: 0});
  })).filter(e => e.length2 > 1e-12)));
  return (x: number, y: number) => {
    let d = Infinity, on = -1;
    fields.forEach((field, i) => {
      const own = Math.abs(field(x, y).d)*(inside[i](x, y) ? -1 : 1);
      if (own < d) { d = own; if (own < 0) on = i; }
    });
    return {d, on};
  };
}
