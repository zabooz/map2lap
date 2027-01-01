import type {Paint,Part} from "../model";
import {CLEAR} from "../road";
import {validSpan,type Rim,type SideSpan,type SideWorks} from "../measured/sideWorks";
import {cornerKey,deckSurface,faceOwner} from "./deckEdges";
import {STRIDE} from "./kn5Read";
import {detailWriter} from "./roadDetails";
import {localPart,type SceneMesh} from "./sceneModels";
import type {DeckCuts} from "./surveyRoad";

type Point=[number,number,number];
interface Chunk {
  fid?:string; n:Point[]; w?:number; deck?:boolean; tunnel?:boolean; tunnel_h?:number;
  no_tube?:boolean; tube_only?:boolean; outer_rows?:[Point,Point][];
  ground_ends?:[boolean,boolean]; portal?:[boolean,boolean];
}
type Owners=[string|null,number][];
interface Build {editor?:{chunks?:Chunk[]};source_ownership?:Record<string,Owners>}
interface Tile {chunks:Chunk[];owners?:Owners}
export interface BuiltWorks {tiles:Map<string,Tile>; shared:Chunk[]; cuts:DeckCuts}
export const builtWorks=():BuiltWorks=>({tiles:new Map(),shared:[],cuts:new WeakMap()});

/** Keep just the structure plans and their per-triangle road IDs while the tile is open. */
export function readWorks(works:BuiltWorks,tile:string,build?:Build) {
  const chunks=build?.editor?.chunks?.filter(c=>(c.deck || c.tube_only) && c.n?.length>=2) ?? [];
  if (chunks.length) works.tiles.set(tile,{chunks});
  for (const [name,owners] of Object.entries(build?.source_ownership ?? {})) {
    if (name.startsWith("1ROAD_deck_") && Array.isArray(owners)) works.tiles.set(name,{chunks,owners});
  }
  for (const c of chunks) if (c.tube_only) works.shared.push(c);
}

const FLOATS=STRIDE/4;
interface End {point:Point; next:Set<End>}
type Lines=Map<string,End>;

/** roadmesh.trim_overlaps can move just one rim inwards past the centre line.
 * The tube and terrain cut still follow the untrimmed width in the tile. Pure. */
function trimmedRim(rim:Rim,chunk:Chunk,x:number,z:number):Rim {
  if (!chunk.tunnel || !chunk.w || chunk.tube_only) return rim;
  const [a,,b,c,,d]=rim,dx=c-a,dz=d-b,width=Math.hypot(dx,dz),missing=chunk.w-width;
  if (!width || missing<=0) return rim;
  const along=((x-a)*dx+(z-b)*dz)/width;
  const left=Math.max(0,Math.min(missing,chunk.w/2-along));
  return [a,rim[1],b,c,rim[4],d,left,missing-left];
}

/** Each half of a generator strip has its own UVs. Rejoin it along the crown
 * by 3D position, even on a bank or above a second road with the same outline. */
function transverse(lines:Lines,v:Float32Array,a:number,b:number) {
  if (v[a+7]!==v[b+7] || v[a+6]===v[b+6]) return;
  const end=(i:number)=>{
    const x=v[i],h=v[i+1],z=v[i+2],key=cornerKey(x,h,z);
    if (!lines.has(key)) lines.set(key,{point:[x,h,z],next:new Set()});
    return lines.get(key)!;
  };
  const p=end(a),q=end(b);
  p.next.add(q); q.next.add(p);
}

/** Match a surveyed cross section to a generator span. Several spans of one
 * owner can be a tunnel, then a bridge, then another tunnel in the same tile.
 * Chunk coordinates are east, north, up. The KN5 is east, up, south. Pure. */
function station(chunks:Chunk[],a:Point,b:Point) {
  const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,h=(a[1]+b[1])/2;
  let best=Infinity,hit;
  for (const chunk of chunks) for (let i=1;i<chunk.n.length;i++) {
    const [u,v,w]=chunk.n[i-1],[p,q,r]=chunk.n[i],dx=p-u,dz=v-q,dh=r-w;
    const run=dx*dx+dz*dz;
    if (!run) continue;
    const t=Math.max(0,Math.min(1,((x-u)*dx+(z+v)*dz)/run));
    const d=(x-u-t*dx)**2+(z+v-t*dz)**2+(h-w-t*dh)**2;
    if (d>=best) continue;
    const reverse=dx*(b[2]-a[2])<dz*(b[0]-a[0]);
    const rim:Rim=reverse ? [...b,...a] : [...a,...b];
    best=d; hit={chunk,s:i-1+t,rim:trimmedRim(rim,chunk,u+t*dx,t*dz-v)};
  }
  return hit;
}

type Rows=Map<Chunk,Map<number,Rim>>;

/** A bridge and a bore of the same road can share an end row. The midpoint
 * of the two KN5 rims is accurate to one float32 step at either rim. Pure. */
function atEnd([x,y,h]:Point,[a,,b,c,,d]:Rim) {
  const near=(p:number,q:number,v:number)=>Math.abs((p+q)/2-v)<=Math.max(1,Math.abs(p),Math.abs(q))*2**-23;
  return near(a,c,x) && near(b,d,-y) ? cornerKey(Math.fround(x),Math.fround(h),Math.fround(y)) : undefined;
}

function collectRows(lines:Lines,chunks:Chunk[],rows:Rows) {
  const seen=new Set<End>();
  const add=(c:Chunk,s:number,rim:Rim)=>{
    if (c.no_tube) return;
    if (!rows.has(c)) rows.set(c,new Map());
    rows.get(c)!.set(s,rim);
  };
  for (const start of lines.values()) {
    if (seen.has(start) || start.next.size!==1) continue;
    let end=start;
    while (!seen.has(end)) {
      seen.add(end);
      const next=[...end.next].find(p=>!seen.has(p));
      if (!next) break;
      end=next;
    }
    if (end===start || end.next.size!==1) continue;
    const hit=station(chunks,start.point,end.point);
    if (!hit) continue;
    add(hit.chunk,hit.s,hit.rim);
    if (chunks.length===1) continue;
    const n=hit.chunk.n,join=atEnd(n[0],hit.rim) ?? atEnd(n.at(-1)!,hit.rim);
    if (!join) continue;
    for (const c of chunks) {
      if (c===hit.chunk || c.no_tube) continue;
      if (atEnd(c.n[0],hit.rim)!==join && atEnd(c.n.at(-1)!,hit.rim)!==join) continue;
      const joint=station([c],start.point,end.point);
      if (joint) add(c,joint.s,joint.rim);
    }
  }
}

/** A common bore for parallel carriageways has one outer outline and several
 * independent floors. Never put a second lining down the centre. Pure. */
function sideSpans(rows:Rows,shared:Chunk[]) {
  const spans:SideSpan[]=[];
  function add(c:Chunk,rims:Rim[]) {
    const ends=(c.tunnel ? c.portal : c.ground_ends) ?? [true,true];
    const span={rims,ends,clear:c.tunnel ? c.tunnel_h ?? CLEAR : 0};
    if (validSpan(span)) spans.push(span);
  }
  for (const [c,list] of rows) add(c,[...list].sort(([a],[b])=>a-b).map(([,rim])=>rim));
  for (const c of shared) if (c.outer_rows) {
    const rims:Rim[]=[];
    for (const [[x,y,h],[a,b,d]] of c.outer_rows) {
      const row=station([c],[x,h,-y],[a,d,-b]);
      if (row) rims.push(row.rim);
    }
    add(c,rims);
  }
  return spans;
}

/** Preserve only the pavement left after the editable road took its triangles.
 * Ignore the old concrete and tunnel meshes. Studio supplies those around the measured rims. Pure. */
export function sideWorks(meshes:readonly SceneMesh[],materials:readonly {name:string}[],works:BuiltWorks,
  paint:(id:number)=>Paint):SideWorks|undefined {
  const floors:Part[]=[],rows:Rows=new Map();
  for (const mesh of meshes) {
    const {source,indices:t,vertices:v}=mesh,{name,material}=source;
    if (!mesh.shown || !source.active || !source.visible ||
        !deckSurface(name,materials[material]?.name) && !name.startsWith("1ROAD_deck_junction_")) continue;
    const tile=works.tiles.get(name) ?? works.tiles.get(/_(-?\d+_-?\d+)(?:_\d+)?$/.exec(name)?.[1] ?? "");
    const cuts=works.cuts.get(v),pieces:SceneMesh[]=[],out=detailWriter(mesh,pieces);
    const groups=new Map<string|undefined,Lines>(),owner=faceOwner(tile?.owners);
    const point=(i:number)=>({x:v[i],h:v[i+1],z:v[i+2]});
    // Two UV rows can collapse to the same KN5 positions with distinct indices.
    // Their isolated cross sections must not start a second bridge on the route.
    const same=(i:number,j:number)=>v[i]===v[j] && v[i+1]===v[j+1] && v[i+2]===v[j+2];
    for (let k=0;k<t.length;k+=3) {
      const a=t[k]*FLOATS,b=t[k+1]*FLOATS,c=t[k+2]*FLOATS,rest=cuts?.get(k/3);
      if (same(a,b) || same(b,c) || same(a,c)) continue;
      if (rest) {
        for (const face of rest) out.face(a,b,c,[point(a),point(b),point(c)],face);
        continue;
      }
      out.face(a,b,c);
      if (!tile || name.includes("_junction_")) continue;
      const id=owner(k/3);
      if (!groups.has(id)) groups.set(id,new Map());
      const lines=groups.get(id)!;
      transverse(lines,v,a,b); transverse(lines,v,b,c); transverse(lines,v,c,a);
    }
    out.flush();
    for (const piece of pieces) {
      const part=localPart([piece],[[0,0,piece.indices.length/3]],paint(material),[0,0,0],0);
      if (part) floors.push(part);
    }
    if (tile) for (const [id,lines] of groups) {
      const candidates=tile.chunks.filter(c=>c.deck && (!id || id===c.fid));
      collectRows(lines,candidates,rows);
    }
  }
  if (floors.length) return {floors,spans:sideSpans(rows,works.shared)};
}
