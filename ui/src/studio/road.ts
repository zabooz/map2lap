import {rowAt} from "./band";
import type {Looks} from "./looks";
import {curveAt, dot, minus, mul, plus, right, sectionAt, unit, type Sample, type Route, type Vec} from "./curves";
import {crossSections, isLap, type TrackShape} from "./layout";
import type {Elevation} from "./profile";
import {clearedAreas, paintedAreas, type Area} from "./brush/area";
import {stretchOf} from "./brush/strokes";
import {railLines, type RailLine} from "./brush/guardrails";
import type {PitGround} from "./pitWays";
import type {GroundPoint} from "./terrainField";
import type {PlacedGrid} from "./grid";
import {joinInside} from "./insideEdges";
import {measuredRim} from "./measured/roadRim";

export interface Row extends Vec {
  s: number;
  left: Vec;
  right: Vec;
  h: number;
  rise: number;
  grade: number;
  crossSlope: number;
  /** A bridge moved away from its measured centreline may intersect a bank. */
  movedDeck?: true;
  /** Absolute edge heights and the lowest point on any facet crossing the preceding span.
   * Cuts exclude the ends and run from the previous row to this row on both sides,
   * or left to right across this row. */
  rim?: {left:number; right:number; low?:number; leftCuts?:GroundPoint[]; rightCuts?:GroundPoint[]; across?:GroundPoint[]};
}

/** A continuous run where the inside edge doubles back. Distances are along the road, t is the
 * section parameter of the row with the least room inside. */
export interface Fold {from:number; to:number; t:number; joined?:true}

/** Free height inside a tunnel in metres where none is entered, with room for lamps over a truck. */
export const CLEAR = 5.5;

/** One shared strip for both views. Positive banking raises the left edge in driving direction.
 * stations: more places that need a row, such as the corners of the pits.
 * Join different explicit curves on their bisector so neighbouring sections share the same end row. Pure. */
export function ribbon(plan: TrackShape, road: Route, profile: Elevation, stations: number[] = []) {
  let length = 0, maxGrade = 0;
  const {sections} = road, across=crossSections(plan);
  const extra = new Map<number,Sample[]>();
  // Painted ground needs rows of its own at its ends, and often enough for the strips beside the road to make room for it.
  const runoff = (plan.strokes ?? []).filter(stroke=>stroke.layer==="runoff");
  const painted = runoff.flatMap(stroke=>{
    const at = stroke.kind==="along" && stretchOf(plan,road,stroke);
    return at ? [at.from,at.to,...Array.from({length:Math.floor((at.to-at.from-1)/5)},(_,i)=>at.from+5*(i+1))].map(s=>s>road.length ? s-road.length : s) : [];
  });
  for (const s of [...profile.stations,...painted,...stations]) {
    if (s<=0 || s>=road.length) continue;
    const {i,t,position} = sectionAt(road,s);
    if (t<=0 || t>=1) continue;
    if (!extra.has(i)) extra.set(i,[]);
    extra.get(i)!.push({...position,t,s});
  }
  const parts = sections.map((part, i) => {
    let radius = Infinity, tight = false, prev: Row | undefined;
    let foldsAt:Fold[]|undefined, fold:Fold|undefined, least=Infinity;
    const inserts = extra.get(i);
    const samples = inserts ? [...part.samples,...inserts].sort((a,b)=>a.s-b.s)
      .filter((p,j,all)=>!j || p.s-all[j-1].s>1e-6) : part.samples;
    const rows = samples.map((p): Row => {
      const curve = curveAt(part,p.t), {width,bank} = across(i,p.t);
      radius = Math.min(radius,curve.radius);
      const room=curve.radius-width/2;
      if (room<=0) {
        tight=true;
        if (!fold) {
          fold={from:p.s,to:p.s,t:p.t};
          (foldsAt ??= []).push(fold);
          least=room;
        }
        fold.to=p.s;
        if (room<least) { least=room; fold.t=p.t; }
      } else fold=undefined;
      let normal = right(curve.direction);
      if (p.t === 0 || p.t === 1) {
        const k = i + (p.t ? 1 : -1);
        const adjacent = sections[isLap(plan) ? (k+sections.length)%sections.length : k];
        if (adjacent) {
          const other = curveAt(adjacent,1-p.t).direction;
          const bisector = unit(plus(other,curve.direction));
          normal = right(bisector);
          // A cusp folds back on itself. Keep the edges finite and mark the join for the author.
          if (dot(other,curve.direction) < 0) tight = true;
        }
      }
      if (curve.skew) {
        const c=Math.cos(curve.skew),s=Math.sin(curve.skew);
        normal={x:c*normal.x-s*normal.y,y:s*normal.x+c*normal.y};
      }
      const offset = mul(normal,width/2), {height:h, grade} = profile.at(p.s);
      const crossSlope = Math.tan(bank*Math.PI/180);
      const row:Row = {...p, left:minus(p,offset), right:plus(p,offset), h, grade, crossSlope, rise:crossSlope*width/2};
      const node=plan.nodes[i];
      if (node.structure==="bridge" && node.curve.kind==="band" && "line" in part) {
        const [k,t]=rowAt(part.line,p.s-part.s),a=node.curve.rows[k],b=node.curve.rows[k+1];
        // Ignore sub-micrometre interpolation noise at inserted guide rows.
        // Rounding both sides to floats can put a midpoint in two different bins.
        const changed=(axis:0|1|2,value:number)=>Math.abs(a[axis]+t*(b[axis]-a[axis])-value)>1e-6;
        if (changed(0,row.x) || changed(1,row.y) || changed(2,row.h)) row.movedDeck=true;
      }
      if (prev) length += Math.hypot(p.s-prev.s, h-prev.h);
      prev = row;
      maxGrade = Math.max(maxGrade,Math.abs(grade));
      return row;
    });
    // The rows of a gap keep the course and its heights continuous. Nothing is drawn or reported there.
    if (plan.nodes[i].gap) return {rows, radius, folds:false, tooTight:false, edges:undefined, gap:true, bridge:false, tunnel:false, clear:CLEAR};
    return {rows, radius, folds:!!foldsAt, ...foldsAt && {foldsAt}, tooTight:tight, edges:plan.nodes[i].edges, gap:false, bridge:plan.nodes[i].structure==="bridge",
      tunnel:plan.nodes[i].structure==="tunnel", clear:plan.nodes[i].clear ?? CLEAR};
  });
  // A tunnel of several sections is one tube, as high as its highest.
  const n = parts.length, lap = isLap(plan);
  joinInside(parts,lap);
  for (const [i,section] of sections.entries()) if ("line" in section) measuredRim(parts[i].rows,section.line,plan,i);
  for (let k=1; k<(lap ? 2*n : n); k++) { const a = parts[(k-1)%n], b = parts[k%n]; if (a.tunnel && b.tunnel) b.clear = Math.max(a.clear,b.clear); }
  for (let k=(lap ? 2*n : n)-1; k>0; k--) { const a = parts[(k-1)%n], b = parts[k%n]; if (a.tunnel && b.tunnel) a.clear = Math.max(a.clear,b.clear); }
  const guide = {parts,plan,road};
  const paint: Area[] = runoff.length ? paintedAreas(guide,runoff) : [];
  const cleared: Area[] = runoff.length ? clearedAreas(guide,runoff) : [];
  const rails: RailLine[] = railLines(guide);
  return {parts,length,maxGrade,plan,road,paint,cleared,rails,...stations.length && {extraStations:stations}};
}

export type Ribbon = ReturnType<typeof ribbon>;
/** cleared: where the author erased the strips beside the road. pits: what the author has placed, null where there shall be none. Without a value a design finds a place for them.
 * grid: how the cars stand behind the start line, where the author has said so.
 * line: the timing lines of a grid. drawn: this course gets start and pit buildings even without a design. */
export type RoadGuide = Pick<Ribbon,"parts"|"length"> & {paint?: Area[]; cleared?: Area[]; rails?: RailLine[]; line?: {start: number; finish: number}; pits?: PitGround | null; grid?: GridGuide; looks?: Looks; drawn?: true};
/** The starting places of the author: metres from the start line to the first car and from one place to the next, and how many stand side by side. */
export interface GridGuide {slots: number; first: number; step: number; columns: number; places?:PlacedGrid}

/** The terrain worker needs the sampled edges and facilities. The route and full Blueprint stay with the caller. Pure. */
export function terrainGuide({parts,length,paint,cleared,rails,line,pits,looks,drawn}:RoadGuide):RoadGuide {
  return {parts,length,paint,cleared,rails,line,pits,looks,drawn};
}
