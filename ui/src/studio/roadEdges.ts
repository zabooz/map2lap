import {areaField} from "./brush/area";
import {bareCourse, designCourse} from "./designCourse";
import {edgesOf} from "./pitWays";
import {setEdge, SHOULDER_WIDTH, type Edge, type EdgeSurface, type Side, type Sides} from "./edges";
import {dressOf, type Dress} from "./dress";
import type {FastDesign} from "./fastDesign";
import {clamp, type Vec} from "./curves";
import type {Layout} from "./layout";
import {generatedTerrain} from "./landscape";
import type {RoadGuide, Row} from "./road";
import {boundary, edgeField, joinedField, roadBoundary, type GroundPoint} from "./terrainField";
import {mouths} from "./tunnelTube";
import {atRow, edgeWorld, CURB, paves, vergePlan, type VergeRow, type VergeSite} from "./vergePlan";
export {edgeShoulder, edgeWorld} from "./vergePlan";

/** Closed outlines of the portal cuts before fitting the shoulders. The road and the cuts have separate distance fields, so both
 * ends of each cut need a cap even where the approach joins it. Pure. */
function openings(guide: Row[], points: GroundPoint[], open: boolean, clear: number[], tunnel?: boolean[]) {
  return tunnel?.some(Boolean) ? mouths(guide, points, tunnel, {open, clear, reserve: true, before: () => true, after: () => true}).edges : [];
}

/** The road and pit boundary with the structures that a design puts beside it. whole: the road with all its bridges and tunnels, where the
 * surface leaves out those that stand already. Pure. */
export function edgeSite(surface: RoadGuide, design?: FastDesign, whole = surface) {
  const road = roadBoundary(surface), full = whole === surface ? road : roadBoundary(whole), generated = generatedTerrain(design);
  // The ways of the pit lane lie beside the road like another road: whatever a design builds and every shoulder keeps clear of them.
  const lanes = (surface.pits?.ways ?? []).map(({rows, bridge, tunnel, clear}) => {
    const points = edgesOf(rows), off = bridge.map((on, i) => on || tunnel[i]);
    return {cuts: openings(rows, points, true, clear, tunnel), all: edgeField(boundary(points).edges),
      ground: edgeField(boundary(points, off).edges), above: edgeField(boundary(points, tunnel).edges)};
  });
  const near = joinedField(edgeField(road.edges), lanes.map(l => l.above));
  const course = design?.roadside ? designCourse(road.guide, road.open, near, design.world, design.hidden, !!generated, blocked(full), full.tunnel, surface) : undefined;
  // The start and the pits have their buildings without a design too. Strips, rails and land only know the course of a design.
  const facilities = course ?? (!design && surface.drawn ? bareCourse(road.guide, road.open, near, blocked(full), full.tunnel, surface) : undefined);
  const pit = course ? course.pit : surface.pits?.yard, driving = pit ? roadBoundary(surface, pit) : road;
  const {guide, open} = driving;
  const site: VergeSite = course ?? {guide, open, world: design?.world, pit, spans: [], start: 0, barriers: true};
  const {bridge, tunnel, off} = driving, ownField = edgeField(driving.edges);
  // Only the road on the ground shapes the terrain. Trees and houses also keep clear of a bridge.
  const paved = off ? edgeField(boundary(driving.points, off).edges) : ownField, groundField = joinedField(paved, lanes.map(l => l.ground));
  // An upper runoff must stop before the lower road's opening, or the two terrain outlines intersect and fill in the portal.
  // The roof beyond the opening still carries the upper road and its strips.
  const cuts = openings(guide, driving.points, open, driving.clear, tunnel).concat(...lanes.map(l => l.cuts));
  const vergeField = cuts.length && generated?.form !== "space" ? joinedField(groundField, [edgeField(cuts)]) : groundField;
  const alone = (rows?: boolean[]) => rows && edgeField(boundary(driving.points, rows.map(on => !on)).edges);
  return {course, facilities, pit, generated, driving, roadField: joinedField(ownField, lanes.map(l => l.above)), groundField, vergeField, deckField: alone(bridge), tubeField: alone(tunnel), site};
}

/** Rows on a bridge, in a tunnel or close to one, where a design has no room for a pit, a tunnel of its own or anything over the
 * road. Pure. */
function blocked({guide, off}: ReturnType<typeof roadBoundary>) {
  if (!off) return;
  const half = (r: typeof guide[number]) => Math.hypot(r.left.x-r.x, r.left.y-r.y), size = 50;
  const cells = new Map<string, typeof guide>();
  // Long straights have few rows. Fill in points about ten metres apart.
  const spots = guide.slice(0, -1).flatMap((a, i) => {
    if (!off[i]) return [];
    const b = guide[i+1], n = Math.max(1, Math.ceil(Math.hypot(b.x-a.x, b.y-a.y)/10));
    return Array.from({length: n+1}, (_, k) => ({...a, x: a.x+(b.x-a.x)*k/n, y: a.y+(b.y-a.y)*k/n}));
  });
  for (const r of spots) {
    const key = Math.floor(r.x/size)+"/"+Math.floor(r.y/size);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key)!.push(r);
  }
  return (x: number, z: number) => {
    const i = Math.floor(x/size), j = Math.floor(z/size);
    for (let u = i-1; u <= i+1; u++) for (let v = j-1; v <= j+1; v++) {
      if (cells.get(u+"/"+v)?.some(r => Math.hypot(r.x-x, r.y-z) < half(r)+12)) return true;
    }
    return false;
  };
}

/** Pure. */
export const setShoulder = (plan: Layout, i: number, sides: Sides, shoulder: number) =>
  setEdge(plan, i, sides, {shoulder: clamp(shoulder, ...SHOULDER_WIDTH)});

/** A place beside the road at the height of its strip. */
export interface EdgePoint extends Vec {h: number}
export interface EdgeStrip {
  section: number; side: Side; surface: EdgeSurface | undefined; shoulderSurface: EdgeSurface | undefined; barrier: boolean;
  inner: EdgePoint[]; shoulder: EdgePoint[]; outer: EdgePoint[]; walk?: EdgePoint[];
  kerb: EdgePoint[][]; tight: EdgePoint[][]; // stretches with a kerb, and those where the entered width does not fit
}

/** Successive points for which the test holds, as separate lines. Pure. */
function runs(rows: VergeRow[], at: (r: VergeRow) => EdgePoint, test: (r: VergeRow) => boolean) {
  const result: EdgePoint[][] = [];
  rows.forEach((r, i) => {
    if (!test(r)) return;
    if (!i || !test(rows[i-1])) result.push([]);
    result.at(-1)!.push(at(r));
  });
  return result.filter(line => line.length > 1);
}

/** The rows beside a section, with the ends of its shoulder beside the neighbours. Pure. */
function stretch(rows: VergeRow[], first: number, count: number, side: number, open: boolean, ends: boolean) {
  const n = rows.length/2, last = first+count-1, result = Array.from({length: count}, (_, k) => rows[2*(first+k)+side]);
  // A lap has its first and last row at the same place.
  const at = (k: number) => open ? rows[2*k+side] : rows[2*((k+n-1)%(n-1))+side];
  const ours = (r?: VergeRow) => r && r.source >= 2*first && r.source <= 2*last+1;
  for (const [end, step] of [[first, -1], [last, 1]]) for (let k = end+step, more = ends; more && Math.abs(k-end) < n-1; k += step) {
    const r = at(k);
    if (!r || result.includes(r)) break;
    // One row further the shoulder has run out.
    more = !!ours(r);
    if (step < 0) result.unshift(r); else result.push(r);
  }
  return result;
}

/** What a design sets for the shoulders alone. Its runoff, kerbs and barriers belong to Design. Without them a lack of room for its runoff
 * does not count as one for an entered shoulder either. Pure. */
function shoulderDress(design: FastDesign): Dress {
  const {shoulder} = dressOf(design).edge ?? {};
  return {edge: {...shoulder !== undefined && {shoulder}, width: 0}, kerbs: false, sidewalk: false, wall: false, ownWall: false, barrier: false, room: 0, deep: 0};
}

/** The road edges as flat bands for the plan: the entered ones, and the shoulders that a design lays along all other sections. Uses the same
 * rows as the terrain and the export. Pure. */
export function edgeStrips(surface: RoadGuide, design?: FastDesign, room?: Float32Array): EdgeStrip[] {
  const world = edgeWorld(design);
  // A design can be chosen before the road is drawn.
  if (!surface.parts.some(part => part.rows.length > 1 && (world || part.edges))) return [];
  // The tunnels do not move the edges and take the longest to place.
  const {driving, site, vergeField, deckField, tubeField} = edgeSite(surface, design && {...design, hidden: [...design.hidden ?? [], "tunnels"]});
  const paint = surface.paint?.length ? areaField(surface.paint) : undefined;
  const gone = surface.cleared?.length ? areaField(surface.cleared) : undefined;
  const {rows} = vergePlan(site, driving.points, vergeField, [], {beside: driving.beside, bridge: driving.bridge, tunnel: driving.tunnel, deck: deckField, tube: tubeField,
    room: room && (k => room[k] ?? Infinity),
    painted: paint && ((x, z) => paint(x, z).d < 0), cleared: gone && ((x, z) => gone(x, z).d < 0), ...world && {auto: true, dress: shoulderDress(design!)}});
  const point = (d: (r: VergeRow) => number, lift = 0) => (r: VergeRow): EdgePoint => {
    const {x, z, h} = atRow(r, d(r), lift*r.lift);
    return {x, y: z, h};
  };
  const outer = point(r => r.rim), drawn = new Set<VergeRow>(), strips: EdgeStrip[] = [], automatic: (() => void)[] = [];
  const lay = (section: number, side: Side, mine: VergeRow[], edge?: Edge, tunnel = false) =>
    strips.push({section, side, surface: edge?.surface, shoulderSurface: edge?.shoulderSurface, barrier: !!edge?.barrier && !edge.barrierType && !tunnel, inner: mine.map(point(() => 0)),
      walk: edge?.sidewalk && !tunnel ? mine.map(point(r => r.paved ? r.outer : r.rim, CURB)) : undefined,
      shoulder: mine.map(point(r => r.shoulder)), outer: mine.map(outer), kerb: edge?.kerb ? runs(mine, point(() => .4), r => r.kerb) : [],
      // Nobody asked for the width of an automatic one. Beside the pit lane it simply narrows.
      tight: edge ? runs(mine, outer, r => r.tight) : []});
  let first = 0;
  surface.parts.forEach(({rows: own, edges, tunnel}, section) => {
    for (const side of ["left", "right"] as const) {
      const edge = edges?.[side], from = first, at = side === "right" ? 1 : 0;
      if (edge) {
        const mine = stretch(rows, from, own.length, at, driving.open, paves(edge));
        mine.forEach(r => drawn.add(r));
        lay(section, side, mine, edge, tunnel);
      } else if (world) automatic.push(() => {
        const mine = stretch(rows, from, own.length, at, driving.open, false);
        // The end of an entered shoulder beside this section is drawn already, and where there is no shoulder there is nothing to pull.
        const spare = (a: VergeRow, b: VergeRow) => drawn.has(a) && drawn.has(b) || a.shoulder < .001 && b.shoulder < .001;
        while (mine.length > 1 && spare(mine[0], mine[1])) mine.shift();
        while (mine.length > 1 && spare(mine.at(-1)!, mine.at(-2)!)) mine.pop();
        if (mine.length > 1) lay(section, side, mine);
      });
    }
    first += own.length-1;
  });
  // A lap has its first and last row at the same place.
  if (!driving.open) for (const [a, b] of [[0, rows.length-2], [1, rows.length-1]]) if (drawn.has(rows[a]) || drawn.has(rows[b])) drawn.add(rows[a]).add(rows[b]);
  automatic.forEach(add => add());
  return strips;
}
