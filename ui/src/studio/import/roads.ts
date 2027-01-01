import {unzipSync} from "fflate";
import {clamp, distance, mix, type Vec} from "../curves";
import {distances, routeOf} from "./line";
import {bandLine,cutBand,type Band} from "../band";
import type {Knot,Layout,Structure} from "../layout";
import {STUB,WIDTH} from "../layout";
import type {TrackFile} from "./files";
import {gatherPaving,type PavingInput} from "./paving";
import {readWorks,type BuiltWorks} from "./sideWorks";

/** Bridges closer together than this, in metres, are one, and a shorter one than SHORT_M is a culvert under the road. */
const JOINED_M=3, SHORT_M=3;

/** Widths are local to the tile that painted the asphalt. Levels are shares of the mapped line's length. */
export interface MappedRoad {id?:string; line:Vec[]; width:number; widths?:Record<string,number>; levels:[number,number,string][]}

/** Map2Lap tiles run north in 256 m steps. AC and the Studio run south. Pure. */
const TILE=256;
const widthAt=(road:MappedRoad,x:number,y:number)=>road.widths?.[Math.floor(x/TILE)+"_"+Math.floor(-y/TILE)] ?? road.width;

// A feature entirely on a structure has no ground paint spec (roads.levels._structure_width).
// Use the road classes of roads.style.STYLE until the actual width is measured on the slab.
const CLASS_WIDTH=new Map(Object.entries({
  motorway:11,trunk:9,primary:8,secondary:7.5,tertiary:6.5,residential:6,living_street:5,
  unclassified:5.5,service:4,track:3.5,unknown:5,raceway:12,
}));

// scenery.ground.PATHS. Only the painted layer can confirm a paved path. The default
// width (e.g. two people abreast for a footway) limits the part it may keep under a road.
const PATH_WIDTH=new Map(Object.entries({cycleway:2.5,footway:1.8,path:1.5,bridleway:2,pedestrian:5}));
const SOFT=new Set(["gravel","fine_gravel","compacted","pebblestone","wbm","laterite","unpaved","ground","dirt","earth","mud",
  "grass","grass_paver","sand","soil","rock","rocky","bedrock","clay","shells","woodchips"]);

/** Match on-ground path widths in the editor facts. Pure. Explicit level ranges
 * split a way more precisely than the single bridge or tunnel tag of an older tile. */
function pathWidth(tags:Record<string,string>,ranges:boolean) {
  const fallback=PATH_WIDTH.get(tags.class);
  if (!fallback || tags.subtype && tags.subtype!=="road" || ["construction","proposed"].includes(tags.highway)) return;
  if (!ranges && [tags.bridge,tags.tunnel].some(v=>v && v!=="no")) return;
  const surface=String(tags.osm_surface || tags.surface || "").toLowerCase().split(/[;:]/,1)[0].trim();
  if (SOFT.has(surface) || !surface && (tags.class==="path" || tags.class==="bridleway")) return;
  const width=Number(String(tags.width).replace(/\s*m\s*$/i,""));
  return width>=.5 && width<=20 ? width : fallback; // PATH_WIDTH_M excludes area widths and typos.
}

/** The roads with a built width that the tiles of an installed track were made from. */
export async function mappedRoads(files:Map<string,TrackFile>,paving?:PavingInput[],works?:BuiltWorks) {
  const roads=new Map<string,MappedRoad>();
  const tiles=[...files].filter(([path])=>/^data\/map2lap_editor\/.*\.zip$/.test(path));
  // Leave two of the local HTTP connections for the KN5 and the first view. Process results in file order.
  const connections=4;
  for (let i=0;i<tiles.length;i+=connections) {
    const data=await Promise.all(tiles.slice(i,i+connections).map(([,file])=>file.arrayBuffer()));
    for (const bytes of data) {
      const tile=unzipSync(new Uint8Array(bytes),{filter:f=>f.name==="tile.json"})["tile.json"];
      const part=JSON.parse(new TextDecoder().decode(tile));
      const key=Array.isArray(part.tile) && part.tile.length===2 && part.tile.every(Number.isInteger) ? part.tile.join("_") : null;
      if (works && key) readWorks(works,key,part.build);
      const paint=paving && key && Array.isArray(part.layers) ? gatherPaving(part,new Uint8Array(bytes)) : undefined;
      const paths:MappedRoad[]=[];
      const seen=new Set<string>();
      for (const f of part.features) {
        if (f.layer!=="roads" || seen.has(f.id)) continue;
        const path=paint?.walks.length && !f.spec && f.tags && pathWidth(f.tags,!!f.level_ranges?.length);
        if (path) {
          paths.push({line:f.geometry[0].map(([x,y]:number[])=>({x,y})),width:path,levels:f.level_ranges ?? []});
          continue;
        }
        const structure=f.level_ranges?.length && f.tags?.subtype==="road" && CLASS_WIDTH.get(f.tags.class);
        const width=f.spec?.width ?? (structure ? Number(f.tags.width) || structure : undefined);
        if (!Number.isFinite(width) || width<=0) continue;
        seen.add(f.id);
        const road=roads.get(f.id), shape=f.geometry[0];
        if (!road) {
          roads.set(f.id,{id:String(f.id),line:shape.map(([x,y]:number[])=>({x,y})),width,levels:f.level_ranges ?? []});
        } else if (key && width!==road.width && shape.length===road.line.length &&
          road.line.every(({x,y},i)=>x===shape[i][0] && y===shape[i][1])) {
          // A multipart feature can use one ID for unrelated lines. Only identical samples identify the same stretch.
          (road.widths ??= {})[key]=width;
        }
      }
      if (paint) {
        // An empty route makes every path independent. Split at the same bridge and tunnel limits.
        if (paths.length) paint.paths=roadSegments(paths,[]);
        paving!.push(paint);
      }
    }
  }
  return [...roads.values()];
}

interface Segment<T> {road:T; index:number; x:number; y:number; ux:number; uy:number; length:number}

/** Index the mapped segments once. A square about four road widths across keeps a crossing together. Splitting
 * the search box of a diagonal avoids filling cells miles from the road. Distances still use the full segment. Pure. */
function nearby<T extends {line:Vec[]}>(roads:readonly T[],reach:number) {
  const cell=32, grid=new Map<number,Segment<T>[]>();
  // More than the circumference of the earth in cell units.
  const key=(i:number,j:number)=>i*2**21+j;
  for (const road of roads) {
    const {line}=road;
    for (let k=1;k<line.length;k++) {
      const {x,y}=line[k-1], ux=line[k].x-x, uy=line[k].y-y, length=Math.hypot(ux,uy);
      const segment={road,index:k-1,x,y,ux,uy,length}, pieces=Math.max(1,Math.ceil(length/cell));
      for (let i=0;i<pieces;i++) {
        const ax=x+ux*i/pieces, bx=x+ux*(i+1)/pieces, ay=y+uy*i/pieces, by=y+uy*(i+1)/pieces;
        for (let u=Math.floor((Math.min(ax,bx)-reach)/cell);u<=Math.floor((Math.max(ax,bx)+reach)/cell);u++) {
          for (let v=Math.floor((Math.min(ay,by)-reach)/cell);v<=Math.floor((Math.max(ay,by)+reach)/cell);v++) {
            const id=key(u,v), here=grid.get(id);
            if (!here) grid.set(id,[segment]);
            else if (here.at(-1)!==segment) here.push(segment);
          }
        }
      }
    }
  }
  return (x:number,y:number)=>grid.get(key(Math.floor(x/cell),Math.floor(y/cell))) ?? [];
}

// Within a lane of the mapped centre, allowing the corner to turn while excluding intersecting roads.
const NEAR=2.5, ALONG=Math.cos(25*Math.PI/180);

/** Project a point on the unbroken route. Keep its tangent and distinguish the continuation beyond either end. Pure. */
export function projectRoute(line:Vec[],reach=NEAR) {
  const grid=nearby([{line}],reach), s=distances(line);
  return (x:number,y:number)=>{
    let best=reach, result;
    for (const {x:a,y:b,ux,uy,length,index} of grid(x,y)) {
      if (!length) continue;
      const at=((x-a)*ux+(y-b)*uy)/length, d=clamp(at,0,length);
      const off=Math.hypot(x-a-d*ux/length,y-b-d*uy/length);
      if (off>=best) continue;
      best=off;
      result={s:s[index]+d,off,dx:ux/length,dy:uy/length,outside:!index && at<0 || index===line.length-2 && at>length};
    }
    return result;
  };
}

/** A short piece of one mapped road. The same road can be a continuation, a crossing and the race line. */
export interface RoadSegment {a:Vec; b:Vec; half:number; main:boolean; level:Structure|undefined; id:string|undefined}

/** Localise widths, levels and route ownership before the road is removed from the ground pictures.
 * A four-metre piece can distinguish two arms meeting in a single lane. Pure. */
export function roadSegments(roads:readonly MappedRoad[],route:string|Vec[]):RoadSegment[] {
  const path=typeof route==="string" ? routeOf(route) : route, project=projectRoute(path);
  const across=projectRoute(path,WIDTH[1]/2);
  const ends=path.length && distance(path[0],path.at(-1)!)>0 ? [path[0],path.at(-1)!] : [];
  const out:RoadSegment[]=[];
  for (const road of roads) {
    const {id,line,levels}=road, at=distances(line), whole=at.at(-1)!;
    let anchor=-1;
    for (let k=1;k<line.length;k++) {
      const p=line[k-1], q=line[k], length=at[k]-at[k-1];
      if (!length) continue;
      const dx=(q.x-p.x)/length,dy=(q.y-p.y)/length, cuts=[0,length];
      const cut=(s:number)=>{ if (s>0 && s<length) cuts.push(s); };
      for (const [from,to] of levels) { cut(from*whole-at[k-1]); cut(to*whole-at[k-1]); }
      for (const side of ["x","y"] as const) {
        const low=Math.min(p[side],q[side]),high=Math.max(p[side],q[side]);
        for (let v=(Math.floor(low/TILE)+1)*TILE;v<high;v+=TILE) cut(length*(v-p[side])/(q[side]-p[side]));
      }
      for (const e of ends) if (Math.abs((e.x-p.x)*dy-(e.y-p.y)*dx)<NEAR) cut((e.x-p.x)*dx+(e.y-p.y)*dy);
      cuts.sort((a,b)=>a-b);
      for (let i=1;i<cuts.length;i++) {
        const start=cuts[i-1],run=cuts[i]-start,n=Math.ceil(run/4);
        for (let j=0;j<n;j++) {
          const a=mix(p,q,(start+run*j/n)/length), b=mix(p,q,(start+run*(j+1)/n)/length);
          const {x,y}=mix(a,b,.5), hit=project(x,y), share=(at[k-1]+start+run*(j+.5)/n)/whole;
          const half=widthAt(road,x,y)/2;
          const near=hit ?? (half>NEAR ? across(x,y) : undefined);
          const along=near && !near.outside && Math.abs(dx*near.dx+dy*near.dy)>ALONG;
          const main=!!hit && !!along;
          // A lane change can leave the centre-line tolerance while remaining on the
          // same carriageway. Require alignment and an identified portion at both ends.
          // This keeps a separate parallel road independent.
          if (!along || !near || near.off>Math.max(half,NEAR)) anchor=-1;
          if (main) {
            if (anchor>=0) for (let n=anchor+1;n<out.length;n++) out[n].main=true;
            anchor=out.length;
          }
          const level=levels.find(([l,r])=>l<=share && share<=r)?.[2];
          out.push({id,a,b,main,half,level:level==="bridge" || level==="tunnel" ? level : undefined});
        }
      }
    }
  }
  return out;
}

/** The built width of the mapped road that each point of a line lies on. Null beside every road, and where the line turns from one
 * into another. Pure. */
export function widthsAlong(roads:readonly MappedRoad[],line:Vec[]):(number|null)[] {
  const grid=nearby(roads,NEAR);
  return line.map((p,i)=>{
    const a=line[Math.max(0,i-1)], b=line[Math.min(line.length-1,i+1)], dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy) || 1;
    let best=NEAR, width:number|null=null;
    for (const {road,x,y,ux,uy,length:l} of grid(p.x,p.y)) {
      if (!l || Math.abs(ux*dx+uy*dy)<ALONG*l*d) continue;
      const t=Math.min(1,Math.max(0,((p.x-x)*ux+(p.y-y)*uy)/(l*l))), off=Math.hypot(p.x-x-t*ux,p.y-y-t*uy);
      if (off<best) { best=off; width=widthAt(road,p.x,p.y); }
    }
    return width;
  });
}

/** From where to where along the opened road, and what it runs on there. */
export type Stretch=[from:number,to:number,kind:Structure];
export type MappedStretch=[...Stretch,owners:Set<string>];

/** Project both ends of each mapped level even where the route runs against its recorded direction. Pure. */
export function mappedStructures(roads:readonly MappedRoad[],project:ReturnType<typeof projectRoute>) {
  return spansOn(roads,(x,y,ux,uy)=>{
    const hit=project(x,y);
    if (hit && Math.abs(ux*hit.dx+uy*hit.dy)>=ALONG) return hit.s;
  });
}

/** Sample no further apart than a metre so a very short bridge cannot fall between two sites. Pure. */
function spansOn(roads:readonly MappedRoad[],project:(x:number,y:number,ux:number,uy:number)=>number|undefined) {
  const out:MappedStretch[]=[];
  for (const {id,line,levels} of roads) {
    if (!levels.length) continue;
    const lengths=line.slice(1).map((p,i)=>Math.hypot(p.x-line[i].x,p.y-line[i].y)), whole=lengths.reduce((a,b)=>a+b,0) || 1;
    let before=0;
    lengths.forEach((length,i)=>{
      const from=before/whole, to=(before+length)/whole, ux=(line[i+1].x-line[i].x)/(length || 1), uy=(line[i+1].y-line[i].y)/(length || 1);
      before+=length;
      for (const [a,b,level] of levels) {
        const start=(Math.max(a,from)-from)*whole, run=(Math.min(b,to)-Math.max(a,from))*whole;
        if (run<=0) continue;
        const count=Math.ceil(run);
        for (let j=0;j<=count;j++) {
          const d=start+run*j/count, at=project(line[i].x+ux*d,line[i].y+uy*d,ux,uy);
          if (at===undefined) continue;
          const last=out.at(-1), kind=level==="tunnel" ? "tunnel" : "bridge";
          if (last && last[2]===kind && at>=last[0]-2 && at<=last[1]+2) { last[0]=Math.min(last[0],at); last[1]=Math.max(last[1],at); }
          else out.push([at,at,kind,new Set()]);
          if (id) out.at(-1)![3].add(id);
        }
      }
    });
  }
  // Two mapped roads can carry one bridge, and a short piece of land between two of them is no road of its own.
  return out.sort((a,b)=>a[0]-b[0]).reduce<MappedStretch[]>((all,[from,to,kind,owners])=>{
    const last=all.at(-1);
    if (last && from<=last[1]+JOINED_M) {
      if (last[2]===kind) {
        last[1]=Math.max(last[1],to);
        for (const id of owners) last[3].add(id);
        return all;
      }
      from=last[1];
    }
    if (to-from>=SHORT_M) all.push([from,to,kind,owners]);
    return all;
  },[]);
}

/** Kilometre maximum so road settings never apply to a whole mountain pass in one click. */
const SECTION=1000;

/** Cut a single measured band into Studio sections, with independent sections for each structure.
 * Snap a short stub to the end before dividing long sections. Each cut keeps the original directions. Pure. */
export function withStructures(plan:Layout,stretches:readonly Stretch[],joints?:ReadonlyMap<number,Vec>):Layout {
  const [start,last=start]=plan.nodes, nodes:Knot[]=[];
  let {nextId}=plan, point=start, rest=bandLine(start.curve as Band,start,last), at=0;
  const length=rest.length;
  const runs:{end:number;structure?:Structure}[]=[];
  function append(end:number,structure?:Structure) {
    if (length-end<STUB) end=length;
    if (end-(runs.at(-1)?.end ?? 0)>=STUB) runs.push({end,structure});
  }
  for (const [from,to,structure] of stretches) {
    append(from);
    append(to,structure);
  }
  append(length);
  // A lap still needs three points when the author changes all of its measured curves to lines.
  const parts=runs.map(({end},i)=>Math.ceil((end-(runs[i-1]?.end ?? 0))/SECTION));
  if (plan.closed && parts.reduce((a,b)=>a+b,0)<3) {
    if (runs.length===1) parts[0]=3;
    else if (runs.length===2) {
      const road=runs.findIndex(({structure,end},i)=>!structure && end-(runs[i-1]?.end ?? 0)>=2*STUB);
      parts[road>=0 ? road : runs[0].end>=length/2 ? 0 : 1]=2;
    }
  }
  for (const [i,{end,structure}] of runs.entries()) {
    const from=at;
    for (let j=1;j<=parts[i];j++) {
      if (structure) point={...point,structure};
      if (end===length && j===parts[i]) break;
      const s=j===parts[i] ? end : from+(end-from)*j/parts[i];
      const [before,after]=cutBand(rest,(s-at)/rest.length), [x,y]=after.rows[0];
      // Both adjoining bands must face the same way at an oblique abutment.
      const direction=joints?.get(s);
      if (direction) before.ends![1]=after.ends![0]=direction;
      nodes.push({...point,curve:before});
      point={id:nextId++,x,y,curve:after};
      rest=bandLine(after,point,last);
      at=s;
    }
  }
  nodes.push(point);
  return {...plan,nextId,nodes:plan.closed ? nodes : [...nodes,last]};
}

/** A short piece of a mapped road on the ground. road: tells the pieces of one road from those of another. */
export interface Beside {road:number; a:Vec; b:Vec; half:number}

/** The mapped roads on the ground without the opened one, in pieces. The road that leads on behind its ends is among them. Pure. */
export function besideRoads(roads:readonly MappedRoad[],rows:Float64Array,width:number,find:(x:number,z:number)=>[number,number]|null):Beside[] {
  const along=Math.cos(25*Math.PI/180);
  return roads.flatMap(({line,levels},road)=>{
    const lengths=line.slice(1).map((p,i)=>Math.hypot(p.x-line[i].x,p.y-line[i].y)), whole=lengths.reduce((a,b)=>a+b,0) || 1, out:Beside[]=[];
    let before=0;
    lengths.forEach((length,i)=>{
      const {x,y}=line[i], ux=(line[i+1].x-x)/(length || 1), uy=(line[i+1].y-y)/(length || 1), n=Math.ceil(length/4);
      for (let k=0;k<n;k++) {
        const from=length*k/n, to=length*(k+1)/n, mid=(from+to)/2, share=(before+mid)/whole, hit=find(x+ux*mid,y+uy*mid), r=hit ? Math.round(hit[0])*width : 0;
        if (levels.some(([a,b])=>share>=a && share<=b) || hit && hit[1]<2.5 && Math.abs(ux*rows[r+4]-uy*rows[r+3])>along) continue;
        out.push({road,a:{x:x+ux*from,y:y+uy*from},b:{x:x+ux*to,y:y+uy*to},half:widthAt(roads[road],x+ux*mid,y+uy*mid)/2});
      }
      before+=length;
    });
    return out;
  });
}
