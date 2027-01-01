import {distance, dot, minus, mix, right, unit, type Vec} from "../curves";
import {WIDTH,type Structure} from "../layout";
import {STRIDE} from "./kn5Read";
import type {RoadMesh} from "./measuredRoad";
import type {MappedStretch,projectRoute,Stretch} from "./roads";
import type {BuiltWorks} from "./sideWorks";

type Project=ReturnType<typeof projectRoute>;
interface Owner {id:string; kind?:Structure}
interface Corner extends Vec {h:number; owner?:Owner; across:Set<Corner>; adjacent:Set<Corner>}
export interface DeckRow extends Vec {s:number; h:number; width:number; slope:number; direction:Vec; owner?:Owner}
export interface Slab {from:number; to:number; corners:Set<string>; owners?:Set<string>}
export const cornerKey=(x:number,h:number,z:number)=>x+","+h+","+z;
const FLOATS=STRIDE/4;

/** Read the generator's run lengths while walking the mesh in triangle order. */
export function faceOwner(owners?:[string|null,number][]) {
  let first=0,run=0;
  return (face:number)=>{
    if (!owners) return;
    while (run<owners.length && first+owners[run][1]<=face) first+=owners[run++][1];
    return owners[run]?.[0] ?? undefined;
  };
}
interface Survey {meshes:readonly RoadMesh[];materials:readonly {name:string}[];works?:BuiltWorks}

/** stitchmaterial.surfaces uses the tile for a ground stitch and asphalt for
 * the continuation of a deck. Its cut remainders retain the same material.
 * Omitting the last few metres can send the entire span down to the riverbed. Pure. */
export function deckSurface(name:string,material?:string) {
  return /^\d*ROAD_deck_/.test(name) && !name.includes("_deck_junction_") ||
    material==="asphalt" && /^\d*ROAD_stitch(?:cut)?_/.test(name);
}

/** The slab is split longitudinally into two strips whose centre vertices can have different UVs.
 * A transverse edge has constant V in the deck material. Join by position across strips and tile seams. Pure. */
function corners({meshes,materials,works}:Survey) {
  const all=new Map<string,Corner>();
  for (const {source,indices:t,vertices:v} of meshes) {
    // The wider junction pad belongs to several possible exits.
    if (!deckSurface(source.name,materials[source.material]?.name)) continue;
    const tile=works?.tiles.get(source.name),points:Corner[]=[],owner=faceOwner(tile?.owners);
    const kinds=new Map<string,Owner>();
    for (const {fid:id,deck,tunnel} of tile?.chunks ?? []) if (id && deck) {
      const kind=tunnel ? "tunnel" : "bridge";
      // One road can go straight from a bridge into a tunnel in the same tile.
      if (!kinds.has(id)) kinds.set(id,{id,kind});
      else if (kinds.get(id)!.kind!==kind) kinds.set(id,{id});
    }
    function point(i:number) {
      if (points[i]) return points[i];
      const x=v[i],h=v[i+1],y=v[i+2],key=cornerKey(x,h,y);
      let p=all.get(key);
      if (!p) all.set(key,p={x,y,h,across:new Set(),adjacent:new Set()});
      return points[i]=p;
    }
    for (let k=0;k<t.length;k+=3) for (let i=0;i<3;i++) {
      const a=t[k+i]*FLOATS, b=t[k+(i+1)%3]*FLOATS;
      const p=point(a),q=point(b);
      const id=owner(k/3);
      if (id) p.owner ??= kinds.get(id) ?? {id};
      if (p===q) continue;
      p.adjacent.add(q); q.adjacent.add(p);
      if (v[a+7]===v[b+7] && v[a+6]!==v[b+6]) { p.across.add(q); q.across.add(p); }
    }
  }
  return all.values();
}

function connected(start:Corner,seen:Set<Corner>,axis:"adjacent"|"across") {
  const group=[start];
  seen.add(start);
  for (const p of group) for (const next of p[axis]) if (!seen.has(next)) { seen.add(next); group.push(next); }
  return group;
}

/** A row across the deck, facing the direction in which the track drives. Pure. */
function rowOf(row:Corner[],project:Project):DeckRow|undefined {
  const edge=row.filter(p=>p.across.size===1);
  if (edge.length!==2) return;
  let [left,rim]=edge;
  const {x,y}=mix(left,rim,.5), hit=project(x,y), width=distance(left,rim);
  if (!hit || hit.outside || width<WIDTH[0] || width>WIDTH[1]) return;
  // At a crossing the transverse edge can run along our road instead of across it.
  const forward={x:hit.dx,y:hit.dy}, side=dot(minus(rim,left),right(forward));
  if (Math.abs(side)<width*Math.SQRT1_2) return;
  if (side<0) [left,rim]=[rim,left];
  const direction=unit(right(minus(left,rim)));
  // A row at the crown measures the centre directly. Where the deck is one strip, interpolate the cross section.
  const centre=row.find(p=>Math.hypot(p.x-x,p.y-y)<.001);
  return {x,y,s:hit.s,h:centre?.h ?? (left.h+rim.h)/2,width,slope:(left.h-rim.h)/width,direction,owner:left.owner ?? rim.owner};
}

/** Contiguous slabs that lie along this route. Pure. */
export function deckEdges(survey:Survey,project:Project,groups?:Map<DeckRow[],Set<string>>) {
  const seen=new Set<Corner>(), across=new Set<Corner>(), strips:DeckRow[][]=[];
  for (const first of corners(survey)) {
    if (seen.has(first)) continue;
    const rows:DeckRow[]=[],points=connected(first,seen,"adjacent");
    for (const p of points) {
      if (across.has(p)) continue;
      const row=rowOf(connected(p,across,"across"),project);
      if (row) rows.push(row);
    }
    rows.sort((a,b)=>a.s-b.s);
    if (rows.length>1) {
      strips.push(rows);
      groups?.set(rows,new Set(points.map(p=>cornerKey(p.x,p.h,p.y))));
    }
  }
  return strips;
}

// A bridge end may differ by one deck row where the approach reaches a tile edge.
const ABUTMENT=2;

/** One mapped interval can contain two distinct built bores and open road between them.
 * Split only when the road ID, kind and both outside ends agree. Pure. */
function separate(span:MappedStretch,strips:DeckRow[][]):MappedStretch[] {
  const [from,to,kind,owners]=span;
  const parts=strips.filter(strip=>strip[0].s>=from-ABUTMENT && strip.at(-1)!.s<=to+ABUTMENT &&
    strip.some(({owner})=>owner?.kind===kind && owners.has(owner.id))).sort((a,b)=>a[0].s-b[0].s);
  if (parts.length<2 || Math.abs(parts[0][0].s-from)>ABUTMENT || Math.abs(parts.at(-1)!.at(-1)!.s-to)>ABUTMENT ||
      parts.some((p,i)=>i>0 && p[0].s<=parts[i-1].at(-1)!.s)) return [span];
  return parts.map(p=>[p[0].s,p.at(-1)!.s,kind,owners]);
}

/** Match a slab to its mapped structure, leaving a separate crossing and any unmapped junction alone. Pure. */
function match(strips:DeckRow[][],[from,to,kind,owners]:MappedStretch) {
  // The builder can extend a bore past an overhead crossing (roads.levels.PORTAL_EXTEND_MAX_M).
  const margin=kind==="tunnel" ? 25 : ABUTMENT;
  let best=Infinity, result:DeckRow[]|undefined,owned=false;
  for (const strip of strips) {
    const a=strip[0].s, b=strip.at(-1)!.s;
    if (b<=from || a>=to) continue;
    // At a stacked crossing the two sets of endpoints can be identical. Prefer the
    // road marked in the source tile. Older tracks have only the slab geometry.
    const own=strip.find(({owner})=>owner && owners.has(owner.id))?.owner;
    if (own?.kind && own.kind!==kind) continue;
    // Fractional map distances can drift together on a long road. Both centres
    // must still lie on the other span and the measured lengths must agree.
    const shifted=own?.kind===kind && Math.abs((a+b)-(from+to))<=Math.min(b-a,to-from) &&
      Math.abs((b-a)-(to-from))<=ABUTMENT;
    if (!shifted && (Math.abs(a-from)>margin || Math.abs(b-to)>margin)) continue;
    const d=Math.abs(a-from)+Math.abs(b-to);
    if (own && !owned || !!own===owned && d<best) { best=d; result=strip; owned=!!own; }
  }
  return result;
}

/** Replace the route between surveyed abutments by the actual slab. The resulting section distances
 * are measured on this new polyline, so slight differences in centre lines never accumulate. Pure. */
export function withDecks(path:Vec[],s:number[],spans:MappedStretch[],strips:DeckRow[][],groups?:Map<DeckRow[],Set<string>>) {
  const line:Vec[]=[], deck=new Map<Vec,DeckRow>(), sections:Stretch[]=[],plates:Slab[]=[];
  if (!spans.length) return {line:path,deck,sections,plates};
  spans=spans.flatMap(span=>separate(span,strips));
  const slabs=spans.map(span=>match(strips,span));
  const bounds=spans.map(([a,b],i)=>[slabs[i]?.[0].s ?? a,slabs[i]?.at(-1)?.s ?? b]);
  // One joint may be both the end of a bridge and the portal of the following tunnel.
  for (let i=1;i<bounds.length;i++) if (bounds[i][0]-bounds[i-1][1]<1) {
    if (slabs[i-1]) bounds[i][0]=bounds[i-1][1];
    else bounds[i-1][1]=bounds[i][0];
  }
  let k=0, length=0;
  function add(p:Vec,known?:DeckRow) {
    const last=line.at(-1);
    if (last) length+=distance(last,p);
    line.push(p);
    if (known) deck.set(p,known);
  }
  function boundary(at:number,known?:DeckRow) {
    if (k && s[k]>at) k--;
    while (k+1<path.length && s[k+1]<=at) k++;
    const p=known ?? (k+1<path.length ? mix(path[k],path[k+1],(at-s[k])/(s[k+1]-s[k])) : path[k]);
    add({x:p.x,y:p.y},known);
  }
  // The cut itself replaces an identical station, even at the last bit of the cumulative distance.
  const apart=1e-6;
  for (const [i,[from,to]] of bounds.entries()) {
    const slab=slabs[i];
    while (k<path.length && s[k]<from-apart) add(path[k++]);
    if (bounds[i-1]?.[1]!==from) boundary(from,slab?.[0]);
    const start=length;
    if (slab) {
      let last=from;
      for (const p of slab) if (p.s>=last+apart && p.s<=to-apart) { add({x:p.x,y:p.y},p); last=p.s; }
    } else {
      while (k<path.length && s[k]<to-apart) {
        if (s[k]>=from+apart) add(path[k]);
        k++;
      }
    }
    boundary(to,slab?.at(-1) ?? (bounds[i+1]?.[0]===to ? slabs[i+1]?.[0] : undefined));
    sections.push([start,length,spans[i][2]]);
    if (slab && groups) {
      const ids=spans[i][3],known=slab.some(({owner})=>owner && ids.has(owner.id));
      plates.push({from:start,to:length,corners:groups.get(slab)!,owners:known ? ids : undefined});
    }
    while (k<path.length && s[k]<to+apart) k++;
  }
  while (k<path.length) add(path[k++]);
  return {line,deck,sections,plates};
}
