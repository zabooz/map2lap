import type {Vec} from "./curves";
import {turnAt} from "./bandTurns";
import {validRoad,type RoadPiece} from "./measured/road";
import {cutRoad,flatRoad,offsetRoad,reindexRoad,reverseRoad} from "./measured/roadEdit";

/** Plan x and y, height, and the distance along the opened track that this row had there. Null on road that is new. An opened road
 * also has a width of its own in metres and a cross slope, positive where the left edge is the higher one.
 * The last angle, in radians, turns an oblique cross section away from the normal to the road. */
export type BandRow = readonly [x: number, y: number, h: number, origin: number | null, width?: number, slope?: number, skew?:number];
/** A stretch of road that stores its own line and heights, about every two metres. The rows lie in the world.
 * Where the points at its ends move, the road beside them follows. A cut keeps the original directions
 * at the ends and, where needed, at the measurements beside them. */
export interface Band {
  kind: "band"; rows: readonly BandRow[]; ends?: [Vec, Vec]; beside?: [Vec|null, Vec|null]; bend?: Arms;
  bankAcross?: boolean; // preserve an existing bank transition when photo widths change an otherwise uniform band
  surface?: RoadPiece[];
  trimmed?: {start?:Trim; end?:Trim};
}
/** The contact row followed by the measurements under a wider corner, nearest first. */
interface Trim {rows:readonly BandRow[]; direction:Vec; beside?:Vec; hidden?:{last:number; surface:RoadPiece[]}}
interface Arms {out: Vec; in: Vec}
/** A band as it lies between its two points: per row its place, height, distance, direction and signed turn per metre. */
export interface BandLine {rows: readonly BandRow[]; s: Float64Array; dx: Float64Array; dy: Float64Array; turn: Float64Array; length: number; uniform: boolean; bankAcross?: boolean;
  bend?: Arms; before?: Float64Array; trimmed?: Band["trimmed"]; surface?:RoadPiece[]; skew?:Float64Array}

/** At least this much road, in metres, follows a pulled place to either side. */
const REACH = 60;
/** Metres that follow for every metre pulled. The road turns away from its old course by 7 degrees at most. */
const SPREAD = 12;
export const reach = (metres: number) => Math.max(REACH, SPREAD*metres);
/** Falls from one to zero without a kink at either end. */
export const fade = (u: number) => u >= 1 ? 0 : 1-u*u*(3-2*u);

function distances(rows: readonly BandRow[]) {
  const s = new Float64Array(rows.length);
  for (let i=1; i<rows.length; i++) s[i] = s[i-1]+Math.hypot(rows[i][0]-rows[i-1][0], rows[i][1]-rows[i-1][1]);
  return s;
}

/** Unchanged tangents of the measured path. A cubic goes at three times the length of its arm at that end. Pure. */
function arms([a,b]:[Vec,Vec], length:number):Arms {
  const scale=length/3;
  return {out:{x:a.x*scale,y:a.y*scale},in:{x:-b.x*scale,y:-b.y*scale}};
}

/** Apply only the change in the two cubic controls to each measured station. Keep the samples and their origin intact. Pure. */
function bentRows(rows:readonly BandRow[], s:Float64Array, ends:[Vec,Vec]|undefined, bend:Arms) {
  const n=rows.length-1, length=s[n] || 1;
  const tangent=(k:number)=>{
    const x=rows[k+1][0]-rows[k][0], y=rows[k+1][1]-rows[k][1], d=Math.hypot(x,y) || 1;
    return {x:x/d,y:y/d};
  };
  const base=arms(ends ?? [tangent(0),tangent(n-1)],length);
  const x=bend.out.x-base.out.x, y=bend.out.y-base.out.y, u=bend.in.x-base.in.x, v=bend.in.y-base.in.y;
  if (!x && !y && !u && !v) return rows;
  return rows.map(([a,b,h,...rest],i):BandRow=>{
    const t=s[i]/length, left=3*(1-t)*(1-t)*t, right=3*(1-t)*t*t;
    return [a+left*x+right*u,b+left*y+right*v,h,...rest];
  });
}

const known = new WeakMap<Band, {a: Vec; b: Vec; line: BandLine}>();

/** The band between the places where its two points are now. Pure. */
export function bandLine(band: Band, a: Vec, b: Vec): BandLine {
  const old = known.get(band);
  if (old && old.a.x === a.x && old.a.y === a.y && old.b.x === b.x && old.b.y === b.y) return old.line;
  let {rows} = band, s = distances(rows);
  const first = rows[0], last = rows.at(-1)!, n = rows.length;
  const from = {x: a.x-first[0], y: a.y-first[1]}, to = {x: b.x-last[0], y: b.y-last[1]};
  if (from.x || from.y || to.x || to.y) {
    const length = s[n-1], before = Math.min(length, reach(Math.hypot(from.x, from.y))), after = Math.min(length, reach(Math.hypot(to.x, to.y)));
    rows = rows.map((row, i): BandRow => {
      const u = from.x || from.y ? fade(s[i]/before) : 0, v = to.x || to.y ? fade((length-s[i])/after) : 0;
      if (!u && !v) return row;
      return [row[0]+from.x*u+to.x*v, row[1]+from.y*u+to.y*v, ...row.slice(2)] as unknown as BandRow;
    });
    s = distances(rows);
  }
  const {bend}=band, before=bend && s;
  if (bend) {
    rows=bentRows(rows,s,band.ends,bend);
    s=distances(rows);
  }
  const dx = new Float64Array(n), dy = new Float64Array(n), turn = new Float64Array(n);
  for (let i=0; i<n; i++) {
    const tip = bend && (!i || i===n-1) ? i ? {x:-bend.in.x,y:-bend.in.y} : bend.out : null;
    const p = rows[Math.max(0, i-1)], q = rows[Math.min(n-1, i+1)];
    const beside=i===1 ? band.beside?.[0] : i===n-2 ? band.beside?.[1] : undefined;
    const kept=beside && p===band.rows[i-1] && q===band.rows[i+1] ? beside : undefined;
    const end = tip && (tip.x || tip.y) ? tip : i ? i === n-1 ? band.ends?.[1] : kept : band.ends?.[0];
    const x = end?.x ?? q[0]-p[0], y = end?.y ?? q[1]-p[1], d = Math.hypot(x, y) || 1;
    dx[i] = x/d; dy[i] = y/d;
  }
  const uniform = rows.every(r=>r[4]===first[4] && r[5]===first[5]);
  const skew=rows.some(r=>r[6]) ? Float64Array.from(rows,r=>r[6] ?? 0) : undefined;
  const line = {rows, s, dx, dy, turn, length: s[n-1], uniform, bankAcross:band.bankAcross, bend, before, trimmed:band.trimmed,surface:band.surface,skew};
  for (let i=0;i<n;i++) turn[i]=turnAt(line,i);
  known.set(band, {a: {x: a.x, y: a.y}, b: {x: b.x, y: b.y}, line});
  return line;
}

/** Row before a distance along the band and the share of the way to the next one. Pure. */
export function rowAt({s, length}: BandLine, metres: number): [number, number] {
  let lo = 0, hi = s.length-1;
  const at = Math.max(0, Math.min(length, metres));
  while (hi > lo+1) {
    const mid = (lo+hi) >> 1;
    if (s[mid] <= at) lo = mid; else hi = mid;
  }
  return [lo, (at-s[lo])/(s[lo+1]-s[lo] || 1)];
}

/** Fraction of the measured path before a previous movement of the two handles. Pure. */
export function controlAt(line:BandLine,t:number) {
  const {before}=line;
  if (!before) return t;
  const [i,u]=rowAt(line,line.length*t);
  return (before[i]+u*(before[i+1]-before[i]))/(before.at(-1) || 1);
}

function between(a: BandRow, b: BandRow, u: number): BandRow {
  const mix = (v: number, w: number) => v+(w-v)*u;
  const place = [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2]), a[3] === null || b[3] === null ? null : mix(a[3], b[3])] as const;
  return a[4] === undefined || b[4] === undefined ? place :
    dressRow(place,mix(a[4],b[4]),mix(a[5] ?? 0,b[5] ?? 0),mix(a[6] ?? 0,b[6] ?? 0));
}

/** Change the width and bank while keeping the direction of the cross section. Pure. */
export function dressRow(r:BandRow,width:number,slope=r[5] ?? 0,skew=r[6]):BandRow {
  const row=[r[0],r[1],r[2],r[3],width,slope] as const;
  return skew ? [...row,skew] : row;
}

function heading(line:BandLine,i:number,u:number) {
  const mix = (v: Float64Array) => v[i]+(v[i+1]-v[i])*u;
  const dx = mix(line.dx), dy = mix(line.dy), d = Math.hypot(dx, dy) || 1;
  return {direction: {x: dx/d, y: dy/d}, turn: mix(line.turn),skew:line.skew && mix(line.skew)};
}

/** Direction and signed turn per metre when the road row already gives the position. Pure. */
export function bandHeading(line: BandLine, t: number) {
  const [i,u]=rowAt(line,t*line.length);
  return heading(line,i,u);
}

/** Place, direction and signed turn per metre at a share of the length. Pure. */
export function onBand(line: BandLine, t: number) {
  const [i,u]=rowAt(line,t*line.length), [x,y,h]=between(line.rows[i], line.rows[i+1], u);
  return {x,y,h,...heading(line,i,u)};
}

/** Width and cross slope of the road itself at a share of the length. Undefined where the band has none. Pure. */
export function ownSection(line: BandLine, t: number) {
  // Asked for every quarter metre of road, and mostly for its ends.
  const {rows} = line, [i, u] = t <= 0 ? [0, 0] : t >= 1 ? [rows.length-2, 1] : rowAt(line, t*line.length), a = rows[i], b = rows[i+1];
  if (a[4] === undefined || b[4] === undefined) return undefined;
  const from = a[5] ?? 0, slope = from+((b[5] ?? 0)-from)*u;
  return {width: a[4]+(b[4]-a[4])*u, bank: Math.atan(slope)*180/Math.PI};
}

/** The band with other widths and cross slopes. at: both at a share of its length, the slope as an angle in degrees. Pure. */
export function dressBand(line: BandLine, at: (t: number) => {width: number; bank: number}): BandLine {
  return {...line, rows: line.rows.map((row, i) => {
    const {width, bank} = at(line.s[i]/(line.length || 1));
    return dressRow(row,width,Math.tan(bank*Math.PI/180));
  })};
}

const directions = ({dx, dy, s}: BandLine): [Vec, Vec] => [{x: dx[0], y: dy[0]}, {x: dx[s.length-1], y: dy[s.length-1]}];
export const bandControls = (line:BandLine) => line.bend ?? arms(directions(line),line.length);

/** The distance between the neighbours of a row weights its tangent. A cut
 * just beyond that row can shorten one side to centimetres, turning its cross
 * section into the next one. Keep the direction if the chord changes. Pure. */
function adjacent(line:BandLine,rows:readonly BandRow[],k:number,offset=0) {
  if (rows.length<3) return null;
  const a=rows[k-1], b=rows[k+1], dx=b[0]-a[0], dy=b[1]-a[1], d=Math.hypot(dx,dy) || 1;
  const x=line.dx[offset+k], y=line.dy[offset+k];
  return (x || y) && Math.hypot(x-dx/d,y-dy/d)>1e-9 ? {x,y} : null;
}

/** A measured section with the original directions at and beside its ends. Pure. */
function piece(line:BandLine,rows:readonly BandRow[],ends:[Vec,Vec],offset:number,length:number):Band {
  const from=adjacent(line,rows,1,offset), to=adjacent(line,rows,rows.length-2,offset);
  return {kind:"band",rows,ends,...(from || to) && {beside:[from,to]},...line.bend && {bend:arms(ends,length)}};
}

/** Two bands that meet at a share of the length. Neither moves. Pure. */
export function cutBand(line: BandLine, t: number): [Band, Band] {
  const [i, u] = rowAt(line, t*line.length), {rows} = line, row = between(rows[i], rows[i+1], u);
  const [from, to] = directions(line), {direction} = onBand(line, t);
  // A row right at the cut is the cut.
  const near = 1e-6/(line.s[i+1]-line.s[i] || 1);
  const left=u<near && i ? i : i+1, right=1-u<near && i+2<rows.length ? i+2 : i+1;
  const a=piece(line,[...rows.slice(0,left),row],[from,direction],0,t*line.length);
  const b=piece(line,[row,...rows.slice(right)],[direction,to],right-1,(1-t)*line.length);
  if (line.bankAcross!==undefined) a.bankAcross=b.bankAcross=line.bankAcross;
  if (line.surface) {
    const [before,after]=cutRoad(line.surface,left===i ? i : right===i+2 ? i+1 : i+u);
    if (before) a.surface=before;
    if (after) b.surface=after;
  }
  if (line.trimmed?.start) a.trimmed={start:line.trimmed.start};
  if (line.trimmed?.end) b.trimmed={end:line.trimmed.end};
  return [a,b];
}

/** A short continuation along the tangent from one end of a measured band.
 * Carry its grade and cross section to the new end. Pure. */
function extendBand(line:BandLine,incoming:boolean,{x,y}:Vec):Band {
  const {rows}=line, a=incoming ? rows.at(-1)! : rows[0], b=incoming ? rows.at(-2)! : rows[1];
  const d=Math.hypot(x-a[0],y-a[1]), length=Math.hypot(a[0]-b[0],a[1]-b[1]);
  const h=a[2]+(a[2]-b[2])*d/(length || 1);
  const row:BandRow=a[4]===undefined ? [x,y,h,null] : [x,y,h,null,a[4],a[5]];
  const out=piece(line,incoming ? [...rows,row] : [row,...rows],directions(line),incoming ? 0 : -1,line.length+d);
  if (line.surface) out.surface=offsetRoad(line.surface,incoming ? 0 : 1);
  return out;
}

/** Restore the measurements under a corner only while its tangent is still the
 * one we cut. Moving the point or redressing its rows takes precedence. Pure. */
export function wholeApproach(band:Band,live:BandLine,incoming:boolean):BandLine {
  const hidden=incoming ? band.trimmed?.end : band.trimmed?.start;
  if (!hidden) return live;
  const k=incoming ? live.rows.length-1 : 0, tip=live.rows[k], guard=hidden.rows[0];
  const ends=directions(live), side=incoming ? 1 : 0, old=band.ends?.[side];
  if (!old || Math.hypot(old.x-ends[side].x,old.y-ends[side].y)>1e-6 ||
      tip.length!==guard.length || !tip.every((v,i)=>v===guard[i])) return live;
  const extra=hidden.rows.slice(1), beside:NonNullable<Band["beside"]>=[null,null];
  const rows=incoming ? [...live.rows.slice(0,-1),...extra] : [...extra.reverse(),...live.rows.slice(1)];
  ends[side]=hidden.direction;
  beside[side]=hidden.beside ?? null;
  beside[1-side]=adjacent(live,live.rows,incoming ? 1 : live.rows.length-2);
  const first=rows[0],last=rows.at(-1)!;
  const surface=restoreSurface(hidden,live,rows.length-1,incoming);
  return bandLine({kind:"band",rows,ends,beside,surface,...live.bend && {bend:arms(ends,distances(rows).at(-1)!)}},
    {x:first[0],y:first[1]},{x:last[0],y:last[1]});
}

/** Put back the uncut pieces nearest the tip, leaving the rest of the approach as edited. Pure. */
function restoreSurface(trim:Trim,live:BandLine,last:number,incoming:boolean) {
  const visible=offsetRoad(live.surface,incoming ? 0 : last-live.rows.length+1),{hidden}=trim;
  if (!hidden) return visible;
  const old=offsetRoad(hidden.surface,incoming ? last-hidden.last : 0)!;
  const rest=visible ?? [];
  return incoming ? [...rest.filter(p=>p.to<=old[0].from),...old] : [...old,...rest.filter(p=>p.from>=old.at(-1)!.to)];
}

/** Trim an approach at its new corner. Save just the replaced measurements,
 * starting with a copy of the contact row, for resizing again after a reload. Pure. */
export function trimApproach(band:Band,line:BandLine,incoming:boolean,cut:number,at:Vec):Band {
  const {rows,length}=line, t=incoming ? 1-cut/length : cut/length;
  const out=cut<0 ? extendBand(line,incoming,at) : cut ? cutBand(line,t)[incoming ? 0 : 1] :
    piece(line,rows,directions(line),0,length);
  if (!cut && line.surface) out.surface=line.surface;
  const trimmed:NonNullable<Band["trimmed"]>={...band.trimmed}, side=incoming ? "end" : "start";
  if (cut>0) {
    const n=out.rows.length-1, hidden=incoming ? rows.slice(n) : rows.slice(0,rows.length-n).reverse();
    const k=incoming ? rows.length-1 : 0, beside=adjacent(line,rows,incoming ? k-1 : 1);
    const direction={x:line.dx[k],y:line.dy[k]};
    const last=rows.length-1,surface=line.surface?.filter(p=>incoming ? p.to>=n : p.from<=last-n);
    trimmed[side]={rows:[out.rows[incoming ? n : 0],...hidden],direction,...beside && {beside},
      ...surface?.length && {hidden:{last,surface}}};
  } else delete trimmed[side];
  return trimmed.start || trimmed.end ? {...out,trimmed} : out;
}

/** Reset the measured heights, including the rows a narrower corner would uncover. Pure. */
export function zeroBand(band:Band):Band {
  const zero=(rows:readonly BandRow[])=>rows.map(([x,y,,...rest]):BandRow=>[x,y,0,...rest]);
  const tip=(end?:Trim)=>end && {...end,rows:zero(end.rows),
    ...end.hidden && {hidden:{...end.hidden,surface:flatRoad(end.hidden.surface)!}}};
  const {rows,trimmed,surface}=band;
  if (!trimmed && !surface && !rows.some(r=>r[2])) return band;
  return {...band,rows:zero(rows),...surface && {surface:flatRoad(surface)},
    ...trimmed && {trimmed:{start:tip(trimmed.start),end:tip(trimmed.end)}}};
}

/** One band for two that follow each other. Pure. */
export function joinBands(a: BandLine, b: BandLine): Band {
  const ends:[Vec,Vec]=[directions(a)[0], directions(b)[1]];
  const start=a.trimmed?.start, end=b.trimmed?.end;
  const from=adjacent(a,a.rows,1), to=adjacent(b,b.rows,b.rows.length-2);
  const surface=[...a.surface ?? [],...offsetRoad(b.surface,a.rows.length-1) ?? []];
  return {kind:"band",rows:[...a.rows,...b.rows.slice(1)],ends,...(from || to) && {beside:[from,to]},
    ...surface.length && {surface},
    ...(start || end) && {trimmed:{start,end}},...(a.bend || b.bend) && {bend:arms(ends,a.length+b.length)}};
}

/** New row heights beside a cut. Where a height mark lies between two changed measurements
 * keep the old base at the mark, so its adjustment does not also move all its neighbours.
 * A new row on a bent road records the current path just as a cut does. Pure. */
export function withHeights(band:Band,line:BandLine,shifted:BandRow[],marks:readonly number[]):Band {
  const extra=new Map<number,BandRow[]>();
  for (const t of [...marks].sort((a,b)=>a-b)) {
    const [i,u]=rowAt(line,line.length*t), a=line.rows[i], b=line.rows[i+1];
    if (u<=0 || u>=1 || shifted[i][2]===a[2] && shifted[i+1][2]===b[2]) continue;
    // As in cutBand, a row within a micrometre already carries the mark.
    if (Math.min(u,1-u)*(line.s[i+1]-line.s[i])<1e-6) continue;
    if (!extra.has(i)) extra.set(i,[]);
    extra.get(i)!.push(between(a,b,u));
  }
  if (!extra.size) return {...band,rows:shifted};
  const ends=directions(line), rows:BandRow[]=[], old:number[]=[];
  line.rows.forEach(([x,y,,...rest],i)=>{
    rows.push([x,y,shifted[i][2],...rest]);
    old.push(i);
    for (const row of extra.get(i) ?? []) {
      rows.push(row);
      old.push(i+Math.hypot(row[0]-x,row[1]-y)/(line.s[i+1]-line.s[i]));
    }
  });
  return {kind:"band",rows,ends,...line.bend && {bend:arms(ends,line.length)},
    ...line.surface && {surface:reindexRoad(line.surface,old)}};
}

export function reverseBand({rows, ends,beside,bend,trimmed,surface,bankAcross}: Band): Band {
  const turned = ({x, y}: Vec) => ({x: -x, y: -y});
  const flip=(r:BandRow)=>r[5] ? dressRow(r,r[4]!,-r[5]) : r;
  const tip=(v:Trim)=>({rows:v.rows.map(flip),direction:turned(v.direction),...v.beside && {beside:turned(v.beside)},
    ...v.hidden && {hidden:{...v.hidden,surface:reverseRoad(v.hidden.surface,v.hidden.last)!}}});
  return {kind: "band", rows: rows.map(flip).reverse(),
    ...bankAcross!==undefined && {bankAcross},
    ...surface && {surface:reverseRoad(surface,rows.length-1)},
    ...trimmed && {trimmed:{...trimmed.end && {start:tip(trimmed.end)},...trimmed.start && {end:tip(trimmed.start)}}},
    ...ends && {ends: [turned(ends[1]), turned(ends[0])] as [Vec, Vec]},
    ...beside && {beside:[beside[1] && turned(beside[1]),beside[0] && turned(beside[0])]}, ...bend && {bend:{out:bend.in,in:bend.out}}};
}

/** The band with every row moved alike. Pure. */
export function shiftBand(band: Band, {x, y}: Vec): Band {
  return {...band,rows:band.rows.map(([a,b,h,...rest]):BandRow=>[a+x,b+y,h,...rest])};
}

export function validBand({rows, ends, beside, trimmed,surface,bankAcross}: Band) {
  if (bankAcross!==undefined && typeof bankAcross!=="boolean") return false;
  const number = (v: number, most: number) => Number.isFinite(v) && Math.abs(v) <= most;
  const direction=(p:Vec)=>!!p && Number.isFinite(p.x) && Number.isFinite(p.y) && Math.abs(Math.hypot(p.x,p.y)-1)<1e-6;
  const measured=(rows:readonly BandRow[])=>Array.isArray(rows) && rows.length>=2 &&
    rows.every((r: BandRow)=>Array.isArray(r) && (r.length===4 || (r.length===6 || r.length===7 && number(r[6]!,Math.PI))
      && number(r[4]!,100) && r[4]!>0 && number(r[5]!,1))
      && number(r[0],1e7) && number(r[1],1e7) && number(r[2],1e4) && (r[3]===null || number(r[3],1e7)));
  const tip=(end?:Trim)=>end===undefined || !!end && measured(end.rows) && direction(end.direction) && (end.beside===undefined || direction(end.beside))
    && (end.hidden===undefined || !!end.hidden && Number.isSafeInteger(end.hidden.last) && end.hidden.last>0 &&
      !!end.hidden.surface && validRoad(end.hidden.surface,end.hidden.last));
  return measured(rows) && validRoad(surface,rows.length-1) && (ends===undefined || Array.isArray(ends) && ends.length===2 && ends.every(direction))
    && (beside===undefined || Array.isArray(beside) && beside.length===2 && beside.every(p=>p===null || direction(p)))
    && (trimmed===undefined || !!trimmed && typeof trimmed==="object" && !Array.isArray(trimmed) && tip(trimmed.start) && tip(trimmed.end));
}
