import {block, bridgeRuns, facets, type P} from "./bridgeDeck";
import {BANK_RUN, COVER, ROOF} from "./bridges";
import {roadAt} from "./designCourse";
import type {Shell} from "./designShells";
import type {Row} from "./road";
import {faceEdges, splitFace, type Face} from "./surfaceClip";
import type {TerrainSites} from "./terrain";
import {boundary, edgeField, link, type GroundPoint} from "./terrainField";
import {atRow} from "./vergePlan";

const WALL = .5;     // thickness of the lining in metres
const HAUNCH = 1.2;  // slanted corner between wall and ceiling
const FOOT = 1;      // depth of the walls below the road
const LAMPS = 14;    // distance of the ceiling lamps in metres
const LIP = .1;      // the approach bank reaches the side of the tube just below its roof
/** The portal frame stands out beside, above and in front of the tube. */
const FRAME = {side: 1, top: .6, front: .4, back: .6};

interface Ends {
  open: boolean;
  reserve?: boolean; // the wider approach kept free of runoff before the verges are built
  before: (i: number) => boolean; // no road on the ground reaches this row, or none leaves it
  after: (i: number) => boolean;
  clear: number[]; // free height inside per row
  ground?: (x:number,z:number)=>number|null; // unchanged ground before cutting the road
}

/** Whether a tunnel carries on over the timing line of a lap at its first and last row. */
function carriesOn(tunnel: boolean[], [from, to]: [number, number], count: number, open: boolean) {
  return {first: !open && from === 0 && tunnel[count-2], last: !open && to === count-1 && tunnel[0]};
}

/** The openings at the ends of each tunnel. The ground starts inside the portal frame.
 * A survey keeps its hills and needs fill only over the cut-out part. Pure. */
export function mouths(guide: Row[], points: GroundPoint[], tunnel: boolean[], {open, before, after, clear, ground, reserve}: Ends) {
  const edges: ReturnType<typeof link>[] = [], corners: GroundPoint[] = [], covers: Face[] = [], openings: GroundPoint[][] = [], rows: number[] = [], last = guide.length-1;
  for (const run of bridgeRuns(tunnel, guide.length)) {
    const [from, to] = run, a = guide[from].s, b = guide[to].s, on = carriesOn(tunnel, run, guide.length, open);
    // Stop halfway through the back of the frame to avoid a coplanar edge.
    // On very short tunnels leave at least the middle third under soil.
    const lip = Math.min((b-a)/3, FRAME.back/2), roof = clear[from]+ROOF;
    const mouth = reserve || ground ? BANK_RUN*(roof-LIP) : lip;
    // A survey can contain the driving floor itself under a freestanding tube.
    // Join these rows to the portal openings, retaining any real hill over the roof.
    const exposed = ground && guide.slice(from,to+1).map(r => (ground(r.x, r.y) ?? -Infinity) <= r.h+roof);
    let index = from;
    /** Both sides of the opening at one station. The ends of the tunnel share the corners of the road. */
    const pair = (s: number): GroundPoint[] => {
      if (s === a && !on.first) return [points[2*from], points[2*from+1]];
      if (s === b && !on.last) return [points[2*to], points[2*to+1]];
      while (guide[index+1].s < s) index++;
      const i = index, t = (s-guide[i].s)/(guide[i+1].s-guide[i].s);
      const up = reserve ? 0 : roof+COVER;
      const sides = [0, 1].map(side => {
        const p = points[2*i+side], q = points[2*i+2+side];
        return {x: p.x+(q.x-p.x)*t, z: p.z+(q.z-p.z)*t, h: p.h+(q.h-p.h)*t+up};
      });
      if (reserve) return sides;
      // Meet the side of the frame beyond the outer face of the lining.
      const [l, r] = sides, w = Math.hypot(l.x-r.x, l.z-r.z) || 1;
      return sides.map((p, j) => {
        const reach = (j ? 1 : -1)*(FRAME.side+WALL)/2/w;
        return {x: p.x+(r.x-l.x)*reach, z: p.z+(r.z-l.z)*reach, h: p.h+(r.h-l.h)*reach};
      });
    };
    const cut = (s0: number, s1: number) => {
      const start = s0 === a && !on.first, end = s1 === b && !on.last;
      const lo = start && ground ? a+lip : s0, hi = end && ground ? b-lip : s1;
      const stations = [lo, ...guide.slice(from, to+1).map(r => r.s).filter(s => s > lo && s < hi), hi];
      if (lo > s0) stations.unshift(s0);
      if (hi < s1) stations.push(s1);
      const pairs = stations.map(pair);
      if (ground) {
        for (let i = start ? 2 : 1; i < pairs.length-(end ? 1 : 0); i++) {
          const [l, r] = pairs[i-1], [m, n] = pairs[i];
          covers.push([l, r, m], [m, r, n]);
        }
      }
      corners.push(...pairs.flat());
      openings.push(pairs.flat());
      // Walk both sides like the road, with the opening to the right.
      for (let i = 1; i < pairs.length; i++) edges.push(link(pairs[i-1][0], pairs[i][0]), link(pairs[i][1], pairs[i-1][1]));
      const [l, r] = pairs[0], [m, n] = pairs.at(-1)!;
      // Across a high lip the terrain samples must be closer than the road
      // end, or a low corner enters the triangulation on top of the roof.
      const pitch = !ground && !reserve ? FRAME.back/2 : undefined;
      if (s0 !== a || before(from)) edges.push({...link(r, l), pitch});
      if (s1 !== b || after(to)) edges.push({...link(m, n), pitch});
    };
    if (!on.first && !before(from)) rows.push(from);
    if (!on.last && !after(to)) rows.push(!open && to === last ? 0 : to);
    if ((reserve || ground) && !on.first && !on.last && b-a < 2*mouth+1) cut(a, b);
    else {
      const spans: [number, number][] = [];
      const include = (left: number, right: number) => {
        // The last portal may reach back over several short gaps.
        while (spans.length && spans.at(-1)![1] >= left) {
          const [lo, hi] = spans.pop()!;
          left = Math.min(left, lo);
          right = Math.max(right, hi);
        }
        spans.push([left, right]);
      };
      if (!on.first) include(a, Math.min(b, a+mouth));
      if (exposed) for (let i = from; i < to; i++) {
        if (exposed[i-from] || exposed[i+1-from]) include(guide[i].s, guide[i+1].s);
      }
      if (!on.last) include(Math.max(a, b-mouth), b);
      for (const [left, right] of spans) cut(left, right);
    }
  }
  return {edges: edges.filter(e => e.length2 > 0), corners, rows, openings, covers};
}

interface Tube {
  points: GroundPoint[];
  off?: boolean[];
  mouth?: ReturnType<typeof mouths>;
}

/** Stop new soil over a measured cut at the asphalt or runoff of an upper road. Pure. */
export function tunnelCovers(lines: Tube[]) {
  const covers = lines.flatMap(l => l.mouth?.covers ?? []);
  if (!covers.length) return covers;
  const edges = lines.flatMap(l => boundary(l.points, l.off).edges);
  if (!edges.length) return covers;
  const near = faceEdges(edges), field = edgeField(edges);
  return covers.flatMap(face => {
    const parts = splitFace(face, near(face));
    if (parts) return parts.outside;
    const [a, b, c] = face;
    return field((a.x+b.x+c.x)/3, (a.z+b.z+c.z)/3).d < 0 ? [] : [face];
  });
}

interface TunnelFit {ends:[boolean,boolean]; walls:[number,number][]}

/** Lining, portals and lamps of every tunnel. The road and its shoulders are the floor. Pure. */
export function tunnelShells({guide, verges, tunnel, clear, open}: Pick<TerrainSites, "guide" | "verges" | "tunnel" | "clear" | "open">, fit?: TunnelFit): Shell[] {
  if (!tunnel || !verges) return [];
  const lining = facets(), portals = facets(), lamps = facets({name: "Tunnel lamp", colour: [1, .96, .86, 1], emissive: [1.7, 1.6, 1.35]});
  const lights: number[][] = [];
  /** A place in the cross section: metres from the left wall (or from the right one), above the road and ahead. */
  const frame = (s: number) => {
    const {row, t, forward} = roadAt(guide, s);
    const [a, b] = [0, 1].map(side => {
      const p = atRow(verges.rows[2*row+side], verges.rows[2*row+side].outer), q = atRow(verges.rows[2*row+2+side], verges.rows[2*row+2+side].outer);
      return [p.x+(q.x-p.x)*t, p.h+(q.h-p.h)*t, p.z+(q.z-p.z)*t] as P;
    });
    const width = Math.hypot(b[0]-a[0], b[2]-a[2]) || 1;
    const at = (out: number, up: number, ahead = 0) => a.map((v, d) => v+(b[d]-v)*out/width+(d === 1 ? up : forward[d]*ahead)) as P;
    return {at, width, row};
  };
  for (const run of bridgeRuns(tunnel, guide.length)) {
    const [from, to] = run, start = guide[from].s, end = guide[to].s, on = carriesOn(tunnel, run, guide.length, open);
    const free = clear[from], roof = free+ROOF;
    // The last row belongs to the stretch before it.
    const station = (s: number) => frame(fit ? s : Math.min(s, end-1e-3));
    const inside = (s: number) => {
      const {at, width: w} = station(s), h = Math.min(HAUNCH, w/4);
      return [at(0, -.15), at(0, free-HAUNCH), at(h, free), at(w-h, free), at(w, free-HAUNCH), at(w, -.15)];
    };
    const outside = (s: number) => {
      const {at, width: w, row} = station(s);
      const i = s === end ? to : row;
      const side = (k: 0 | 1) => fit ? Math.max(WALL, fit.walls[i][k]-verges.rows[2*i+k].outer) : WALL;
      // The generator cuts the land for a quarter metre of overlap between
      // adjoining tiles (roadmesh.TUNNEL_OVERLAP). Only the concrete reaches over.
      const ahead = fit && s === start && !fit.ends[0] ? -.25 : fit && s === end && !fit.ends[1] ? .25 : 0;
      const l = -side(0), r = w+side(1);
      return [at(l, -FOOT, ahead), at(l, roof, ahead), at(r, roof, ahead), at(r, -FOOT, ahead), at(l, -FOOT, ahead)];
    };
    for (let i = from+1; i <= to; i++) {
      const s0 = guide[i-1].s, s1 = guide[i].s, a = inside(s0), b = inside(s1), c = outside(s0), d = outside(s1);
      for (let k = 1; k < a.length; k++) lining.quad(a[k-1], b[k-1], b[k], a[k], s0);
      for (let k = 1; k < c.length; k++) lining.quad(c[k], d[k], d[k-1], c[k-1], s0);
    }
    for (const [s, way, joined] of [[start, 1, on.first], [end, -1, on.last]] as const) {
      if (joined || fit && !fit.ends[way>0 ? 0 : 1]) continue;
      const {at, width: w} = station(s), h = Math.min(HAUNCH, w/4), [t0, t1] = way > 0 ? [-FRAME.front, FRAME.back] : [-FRAME.back, FRAME.front];
      const box = (x0: number, x1: number, y0: number, y1: number) => {
        const ring = (y: number): [P, P, P, P] => [at(x0, y, t1), at(x1, y, t1), at(x1, y, t0), at(x0, y, t0)];
        const foot = ring(y0), head = ring(y1);
        block(portals, foot, head);
        portals.quad(head[3], head[2], head[1], head[0]);
        portals.quad(...foot);
      };
      // Two centimetres behind the lining, so both faces never share a plane.
      box(-FRAME.side, -.02, -FOOT, free+.02);
      box(w+.02, w+FRAME.side, -FOOT, free+.02);
      box(-FRAME.side, w+FRAME.side, free+.02, roof+FRAME.top);
      // Close the hollow corner above each haunch.
      const face = (a: P, b: P, c: P, d: P) => way > 0 ? portals.quad(a, b, c, d) : portals.quad(d, c, b, a);
      face(at(0, free), at(0, free-HAUNCH), at(h/2, free-HAUNCH/2), at(h, free));
      face(at(w, free), at(w-h, free), at(w-h/2, free-HAUNCH/2), at(w, free-HAUNCH));
    }
    const count = Math.max(1, Math.round((end-start)/LAMPS));
    for (let i = 0; i < count; i++) {
      const s = start+(i+.5)*(end-start)/count, {at, width: w} = frame(s);
      // Two rows light a road of three lanes or more.
      for (const x of w > 14 ? [w*.3, w*.7] : [w/2]) {
        lamps.quad(at(x-.2, free-.06, 1.2), at(x+.2, free-.06, 1.2), at(x+.2, free-.06, -1.2), at(x-.2, free-.06, -1.2));
        lights.push([...at(x, free-.2), 1, .92, .76]);
      }
    }
  }
  return [{name: "tunnel_lining", parts: [lining.part()], collision: true}, {name: "tunnel_portals", parts: [portals.part()], collision: true},
    {name: "tunnel_lamps", parts: [lamps.part()], collision: false, reflections: lights}].filter(shell => shell.parts[0].indices.length);
}
