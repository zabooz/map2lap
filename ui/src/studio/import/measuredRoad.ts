import type {BandRow} from "../band";
import {clamp, distance, minus, right, unit, type Vec} from "../curves";
import {BANK, WIDTH, type Layout} from "../layout";
import {validate} from "../project";
import {deckEdges,deckSurface,withDecks,type DeckRow} from "./deckEdges";
import {TILED} from "./horizon";
import {STRIDE, type Kn5Mesh, type Kn5Point} from "./kn5Read";
import {distances, fillGaps, routeOf, surveyLine, withRunUp} from "./line";
import {surveyRoad} from "./surveyRoad";
import type {BuiltWorks} from "./sideWorks";
import {withGrid} from "./grid";
import type {Palette} from "./roadWriter";
import {mappedStructures, projectRoute, widthsAlong, withStructures, type MappedRoad, type Stretch} from "./roads";

interface RouteFile {name:string; route:string; memoryGb?:number}
export interface RoadMesh {
  source:Pick<Kn5Mesh,"name"|"material"> & Partial<Pick<Kn5Mesh,"active"|"visible"|"renderable">>;
  vertices:Float32Array; indices:Uint16Array; shown?:boolean;
}
interface Survey extends RouteFile {
  pictures?:Palette;
  works?:BuiltWorks;
  meshes:readonly RoadMesh[];
  materials:readonly {name:string}[];
  roads:readonly MappedRoad[];
  points:readonly Pick<Kn5Point,"name"|"matrix">[];
}

/** Mapped centre including the start grid on point-to-point roads. Pure. */
export function mappedCourse(route:string,points:Survey["points"]) {
  const saved=routeOf(route);
  const closed=saved.length>3 && distance(saved[0],saved.at(-1)!)<1;
  const places=points.flatMap(({name,matrix:m})=>/^M2_GRID_\d+$/.test(name) ?
    [{at:Number(name.slice(8)),x:m[12],y:m[14]}] : []).sort((a,b)=>a.at-b.at);
  return {line:closed ? saved : withRunUp(saved,places),closed};
}

function course({route,memoryGb}:RouteFile,points:Survey["points"]=[]) {
  const {line:path,closed}=mappedCourse(route,points);
  const line=surveyLine(path,closed,memoryGb);
  if (line.length<2) throw new Error("The saved route of this track is empty.");
  return {line,closed};
}

/** The direction of a row in a Studio band, including the shared seam of a lap. Pure. */
function tangent(line:Vec[],i:number,closed:boolean) {
  const last=line.length-1, a=i ? i-1 : closed ? last-1 : 0, b=i<last ? i+1 : closed ? 1 : last;
  return unit(minus(line[b],line[a]));
}

/** A free-standing measured road. A null fourth field is Studio's own row without a link to any old road. Pure. */
function layout(name:string,line:Vec[],closed:boolean,width:number,rows:BandRow[],spans:Stretch[],deck?:Map<Vec,DeckRow>):Layout {
  const seam=tangent(line,0,closed);
  const start={id:1,...line[0],curve:{kind:"band" as const,rows,...closed && {ends:[seam,seam] as [Vec,Vec]}}};
  const plan:Layout={version:1,name:name.slice(0,120),closed,width,levels:[],nextId:closed ? 2 : 3,
    nodes:closed ? [start] : [start,{id:2,...line.at(-1)!,curve:{kind:"auto"}}]};
  const joints=new Map<number,Vec>();
  if (deck?.size) {
    const s=distances(line);
    for (const [i,p] of line.entries()) {
      const direction=deck.get(p)?.direction;
      if (direction && !rows[i][6]) joints.set(s[i],direction);
    }
  }
  return validate(withStructures(plan,spans,joints));
}

/** The shape alone, while the actual elevation, widths and structures are being read. Pure. */
export function previewRoad(input:RouteFile):Layout {
  const {line,closed}=course(input);
  return layout(input.name,line,closed,7,line.map(({x,y})=>[x,y,0,null]),[]);
}

// Three pairs over the inside of the road keep the median independent of the slope of a single bank at the edge.
const ACROSS=[0,-.3,.3,-.6,.6,-.85,.85];
const FLOATS=STRIDE/4;
interface Site extends Vec {road:number[]; deck:number[]}

/** Look up the KN5 triangles at a group of sample points. Store the alternatives at a crossing on different levels.
 * The ground stitch may have a second mesh for a vertical face. It is not part of the road. */
function measure(sites:Site[],{meshes,materials}:Survey) {
  // One lane across. The key stays unique across the world in metres.
  const cell=4, grid=new Map<number,Site[]>(), key=(x:number,y:number)=>x*2**24+y;
  for (const p of sites) {
    const id=key(Math.floor(p.x/cell),Math.floor(p.y/cell)), inside=grid.get(id);
    if (inside) inside.push(p); else grid.set(id,[p]);
  }
  for (const {source:{name,material},vertices:v,indices:t} of meshes) {
    const match=/^\d*(?:ROAD|GRAVEL)_(ground|deck|stitch(?:cut)?)_/.exec(name);
    if (!match) continue;
    const deck=match[1]==="deck" || deckSurface(name,materials[material]?.name);
    if (!deck && match[1].startsWith("stitch") && !TILED.test(materials[material].name)) continue;
    for (let k=0;k<t.length;k+=3) {
      const a=t[k]*FLOATS, b=t[k+1]*FLOATS, c=t[k+2]*FLOATS;
      const x=v[a],y=v[a+2], ux=v[b]-x,uy=v[b+2]-y, vx=v[c]-x,vy=v[c+2]-y;
      const area=ux*vy-vx*uy;
      if (!area) continue;
      const x0=Math.floor(Math.min(x,v[b],v[c])/cell),x1=Math.floor(Math.max(x,v[b],v[c])/cell);
      const y0=Math.floor(Math.min(y,v[b+2],v[c+2])/cell),y1=Math.floor(Math.max(y,v[b+2],v[c+2])/cell);
      for (let i=x0;i<=x1;i++) for (let j=y0;j<=y1;j++) {
        const candidates=grid.get(key(i,j));
        if (!candidates) continue;
        for (const p of candidates) {
          const s=((p.x-x)*vy-(p.y-y)*vx)/area, u=((p.y-y)*ux-(p.x-x)*uy)/area;
          if (s>=0 && u>=0 && s+u<=1) {
            (deck ? p.deck : p.road).push(v[a+1]+s*(v[b+1]-v[a+1])+u*(v[c+1]-v[a+1]));
          }
        }
      }
    }
  }
}

/** At a junction take the surface meeting the previous row. At an overpass prefer the mapped level. Pure. */
function height(p:Site,deck:boolean,near:number) {
  const heights=p.deck.length && (deck || !p.road.length) ? p.deck : p.road;
  return heights.length ? heights.reduce((a,b)=>Math.abs(a-near)<=Math.abs(b-near) ? a : b) : NaN;
}

/** Median cross slope of all pairs, positive on a high left edge. Ignore banks outside Studio's road range. Pure. */
function bank(heights:number[],half:number) {
  const slopes:number[]=[], limit=Math.tan(BANK*Math.PI/180);
  for (let i=0;i<heights.length;i++) for (let j=0;j<i;j++) {
    const slope=(heights[j]-heights[i])/((ACROSS[i]-ACROSS[j])*half);
    if (Math.abs(slope)<=limit) slopes.push(slope);
  }
  slopes.sort((a,b)=>a-b);
  return slopes[slopes.length>>1] ?? NaN;
}

/** Measure all rows against the driving triangles before cutting the road into independent sections. Pure. */
export function measuredRoad(input:Survey):Layout {
  const {name,points,roads}=input, {line:path,closed}=course(input,points);
  const project=projectRoute(path), marked=mappedStructures(roads,project);
  const groups=new Map<DeckRow[],Set<string>>();
  const {line,deck,sections:spans,plates}=withDecks(path,distances(path),marked,
    marked.length ? deckEdges(input,project,groups) : [],groups);
  const s=distances(line);
  const widths=fillGaps(widthsAlong(roads,line).map((w,i)=>deck.get(line[i])?.width ?? (w===null ? NaN : clamp(w,...WIDTH))),s) ?? line.map(()=>7);
  const width=widths.slice().sort((a,b)=>a-b)[widths.length>>1];
  const sites=line.map((p,i)=>{
    const normal=right(tangent(line,i,closed));
    return ACROSS.map((t):Site=>({x:p.x+t*normal.x*widths[i]/2,y:p.y+t*normal.y*widths[i]/2,road:[],deck:[]}));
  });
  measure(sites.flat(),input);
  const start=points.filter(p=>/^AC_START_\d+$/.test(p.name))
    .map(({matrix:m})=>({h:m[13],d:Math.hypot(m[12]-line[0].x,m[14]-line[0].y)}))
    .reduce((a,b)=>b.d<a.d ? b : a,{h:0,d:Infinity});
  let previous=start.h, span=0;
  const slopes:number[]=[];
  const heights=fillGaps(sites.map((row,i)=>{
    while (span<spans.length && s[i]>spans[span][1]) span++;
    const on=span<spans.length && spans[span][0]<=s[i], slab=deck.get(line[i]), h=slab?.h ?? height(row[0],on,previous);
    if (Number.isFinite(h)) previous=h;
    slopes.push(slab?.slope ?? bank(row.map(p=>height(p,on,previous)),widths[i]/2));
    return h;
  }),s);
  if (!heights) throw new Error("The saved route has no measurable road surface.");
  const slope=fillGaps(slopes,s);
  const rows=line.map((p,i):BandRow=>{
    const row=[p.x,p.y,heights[i],null,widths[i],slope?.[i] ?? 0] as const;
    const dir=deck.get(p)?.direction;
    // At an abutment both approaches already share its direction. Inside a slab the transverse
    // edges of the triangles may be oblique to the measured centre line.
    if (!dir || !deck.has(line[i-1]) || !deck.has(line[i+1])) return row;
    const way=tangent(line,i,closed);
    return [...row,Math.atan2(way.x*dir.y-way.y*dir.x,way.x*dir.x+way.y*dir.y)];
  });
  if (closed) rows[rows.length-1]=rows[0];
  return withGrid(surveyRoad(layout(name,line,closed,width,rows,spans,deck),input,plates),points,input.meshes,input.pictures);
}
