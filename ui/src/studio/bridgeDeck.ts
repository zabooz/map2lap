import {BANK_RUN, DECK} from "./bridges";
import {roadAt} from "./designCourse";
import type {Shell} from "./designShells";
import type {Paint, Part} from "./model";
import type {TerrainSites} from "./terrain";
import {atRow} from "./vergePlan";

export type P = [number, number, number];
/** Usual distance of the piers of a plain concrete bridge in metres. */
const SPAN = 30;
const PIER = 1.4;       // thickness along the road
const FASCIA = .5;      // visible edge of the slab
const CLEARANCE = 1.2;  // between a pier and the outside of the road below
const concrete: Paint = {name: "Bridge concrete", texture: "city_concrete"};
// The plain panel below the warning stripes of the City scan.
const PANEL = [.76, .96] as const;

/** Flat faces with their own corners, so every edge of the concrete stays sharp. Pure outside this collector. */
export function facets(material = concrete) {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], indices: number[] = [];
  /** Corners against the clock as seen from outside. `u` runs in metres along the first edge. */
  function quad(a: P, b: P, c: P, d: P, u = 0) {
    const x = c.map((v, i) => v-a[i]), y = d.map((v, i) => v-b[i]);
    const n = [x[1]*y[2]-x[2]*y[1], x[2]*y[0]-x[0]*y[2], x[0]*y[1]-x[1]*y[0]], size = Math.hypot(...n);
    if (size < 1e-8) return;
    const first = position.length/3, length = Math.hypot(...b.map((v, i) => v-a[i]))/4;
    [a, b, c, d].forEach((p, i) => {
      position.push(...p);
      normal.push(...n.map(v => v/size));
      uv.push(u/4+(i === 1 || i === 2 ? length : 0), PANEL[i < 2 ? 1 : 0]);
    });
    indices.push(first, first+1, first+2, first, first+2, first+3);
  }
  const part = (): Part => ({position: Float32Array.from(position), normal: Float32Array.from(normal), uv: Float32Array.from(uv),
    indices: Uint32Array.from(indices), material});
  return {quad, part};
}
type Facets = ReturnType<typeof facets>;

/** An upright block between two level outlines of four corners each, clockwise from above. Tall ones repeat the scan. */
export function block({quad}: Facets, foot: P[], head: P[]) {
  const rings = Math.max(1, Math.ceil((head[0][1]-foot[0][1])/4));
  const at = (i: number, k: number) => foot[i%4].map((v, d) => v+(head[i%4][d]-v)*k/rings) as P;
  for (let i = 0; i < 4; i++) for (let k = 0; k < rings; k++) quad(at(i+1, k), at(i, k), at(i, k+1), at(i+1, k+1));
}

/** Successive rows on a bridge, or in a tunnel, as [first, last]. A lap can carry one across the timing line as two runs. Pure. */
export function bridgeRuns(bridge: boolean[] | undefined, count: number) {
  const runs: [number, number][] = [];
  for (let i = 0; i < count-1; i++) if (bridge?.[i]) {
    if (i && bridge[i-1]) runs.at(-1)![1] = i+1;
    else runs.push([i, i+1]);
  }
  return runs;
}

/** What the slab and its piers need to know about the road and the ground. */
export type BridgeSites = Pick<TerrainSites, "guide" | "verges" | "bridge" | "open" | "outside" | "contact">;

/** Slab, abutments and piers under every bridge. The road and its shoulders are the top of the slab. `positions` holds the shaped
 * ground, or nothing where a deck floats in space and has no piers. Pure. */
export function bridgeShells(sites: BridgeSites, land?: {positions: Float32Array; distances: Float32Array}, endsAt?: [boolean,boolean]): Shell[] {
  const {guide, verges, bridge, open} = sites;
  if (!bridge || !verges) return [];
  const slab = facets(), ends = facets(), piers = facets();
  const outer = (i: number) => [0, 1].map(side => { const r = verges.rows[2*i+side], p = atRow(r, r.outer); return [p.x, p.h, p.z] as P; });
  /** Left to right: the two top corners, and between them the underside with its girder. */
  const section = (i: number) => {
    const [a, b] = outer(i), at = (f: number, drop: number) => a.map((v, d) => v+(b[d]-v)*f-(d === 1 ? drop : 0)) as P;
    return [at(0, 0), at(0, FASCIA), at(.22, DECK), at(.78, DECK), at(1, FASCIA), at(1, 0)];
  };
  const runs = bridgeRuns(bridge, guide.length);
  for (const [from, to] of runs) {
    let prev = section(from);
    for (let i = from+1; i <= to; i++) {
      const next = section(i);
      for (let k = 1; k < prev.length; k++) slab.quad(prev[k-1], next[k-1], next[k], prev[k], guide[i-1].s);
      prev = next;
    }
    for (const [i, way] of [[from, 1], [to, -1]] as const) {
      // The slab continues across a tile seam or the timing line of a lap.
      if (endsAt && !endsAt[way>0 ? 0 : 1]) continue;
      if (!open && (i === 0 && bridge[guide.length-2] || i === guide.length-1 && bridge[0])) continue;
      const s = section(i);
      if (way > 0) { slab.quad(s[0], s[1], s[4], s[5]); slab.quad(s[1], s[2], s[3], s[4]); }
      else { slab.quad(s[5], s[4], s[1], s[0]); slab.quad(s[4], s[3], s[2], s[1]); }
      // A short abutment closes the view between the bank and the slab.
      const {forward} = roadAt(guide, guide[i].s), size = way*Math.min(2, Math.abs(guide[to].s-guide[from].s)/2);
      const [a, b] = outer(i), corner = (p: P, t: number, drop: number): P => [p[0]+forward[0]*t, p[1]-drop, p[2]+forward[2]*t];
      const ring = (drop: number) => { const c = [corner(a, size, drop), corner(b, size, drop), corner(b, 0, drop), corner(a, 0, drop)]; return way > 0 ? c : [c[3], c[2], c[1], c[0]]; };
      block(ends, ring(DECK+Math.abs(size)/BANK_RUN+1), ring(FASCIA));
    }
  }
  if (land) for (const run of runs) stand(sites, run, land, piers);
  return [{name: "bridge_deck", parts: [slab.part(), ends.part()].filter(part => part.indices.length), collision: false},
    {name: "bridge_piers", parts: [piers.part()], collision: true}].filter(shell => shell.parts[0]?.indices.length);
}

/** Piers at even distances. One that would stand on a road moves aside, or is left out. */
function stand(sites: BridgeSites, [from, to]: [number, number], {positions, distances}: {positions: Float32Array; distances: Float32Array}, out: Facets) {
  const {guide, verges, outside, contact, bridge} = sites, start = guide[from].s, length = guide[to].s-start;
  const n = Math.ceil(length/SPAN), pitch = length/n, bed = distances.indexOf(-1);
  /** Another bridge below this one also needs its road free. */
  const stacked = (x: number, z: number, h: number, s: number) => guide.some((row, j) => bridge![j] && Math.abs(row.s-s) > 20 && row.h < h-DECK &&
    Math.hypot(row.x-x, row.y-z) < Math.hypot(row.left.x-row.x, row.left.y-row.y)+PIER+CLEARANCE);
  for (let k = 1; k < n; k++) for (let shift = 0; shift < pitch*.45; shift = shift > 0 ? -shift : 2-shift) {
    if (Math.abs(shift) >= pitch*.45) break;
    const f = roadAt(guide, start+k*pitch+shift), a = verges!.rows[2*f.row], b = verges!.rows[2*f.row+1];
    const half = Math.max(1.5, (2*f.half+a.outer+b.outer)*.25), along: P = [f.right[2], 0, -f.right[0]];
    const at = (out: number, t: number): P => [f.x+f.right[0]*out+along[0]*t, f.h+f.right[1]*out-DECK*.8, f.z+f.right[2]*out+along[2]*t];
    const spots = [-half, 0, half].map(d => at(d, 0));
    if (spots.some(([x, h, z]) => outside(x, z).d < CLEARANCE+PIER/2 || stacked(x, z, h, f.s))) continue;
    // Stand on the lowest ground around the foot, one metre deep.
    let foot = Infinity, best = Infinity, nearest = 0;
    for (let i = contact; i < bed; i++) {
      const d = Math.hypot(positions[3*i]-f.x, positions[3*i+2]-f.z), h = positions[3*i+1];
      if (d < half+2) foot = Math.min(foot, h);
      if (d < best) { best = d; nearest = h; }
    }
    const ground = Math.min(foot, nearest)-1, head = [at(-half, PIER/2), at(half, PIER/2), at(half, -PIER/2), at(-half, -PIER/2)];
    if (Math.min(...head.map(p => p[1])) > ground+1.2) block(out, head.map(([x, , z]) => [x, ground, z]), head);
    break;
  }
}
