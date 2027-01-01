import {bridgeShells} from "../bridgeDeck";
import type {Shell} from "../designShells";
import {withinLand} from "../ground/trim";
import type {Part} from "../model";
import {edgesOf} from "../pitWays";
import type {Row} from "../road";
import type {TerrainSites} from "../terrain";
import {boundary,edgeField} from "../terrainField";
import {tunnelShells} from "../tunnelTube";
import {vergePlan} from "../vergePlan";
import {vergeMeshes} from "../verges";

/** Left and right pavement edge in AC coordinates. A positive clearance means a tunnel.
 * Only actual ends get an abutment or portal. A tile boundary is neither. */
export type Rim=[number,number,number,number,number,number,trimLeft?:number,trimRight?:number];
export interface SideSpan {rims:Rim[]; clear:number; ends:[boolean,boolean]}
export interface SideWorks {floors:Part[]; spans:SideSpan[]}

/** Bound both coordinates and the amount of geometry a saved span can generate. Pure. */
export function validSpan(span:SideSpan) {
  if (!span || !Array.isArray(span.rims) || span.rims.length<2 ||
    !Array.isArray(span.ends) || span.ends.length!==2 || !span.ends.every(v=>typeof v==="boolean") ||
    !Number.isFinite(span.clear) || span.clear<0 || span.clear>100) return false;
  return span.rims.every((r,i)=>{
    if (!Array.isArray(r) || r.length!==6 && r.length!==8 ||
        !r.every(n=>typeof n==="number" && Number.isFinite(n) && Math.abs(n)<=1e7)) return false;
    // Keep the full elevation range of roads on Earth. Even a combined bore
    // and both of its cut margins must fit across one generator tile.
    if (Math.max(Math.abs(r[1]),Math.abs(r[4]))>10000 || (r[6] ?? 0)<0 || (r[7] ?? 0)<0 ||
        Math.hypot(r[0]-r[3],r[2]-r[5],r[1]-r[4])+(r[6] ?? 0)+(r[7] ?? 0)>256) return false;
    const prev=span.rims[i-1];
    // The generator cuts its structures into 256 m tiles. Allow a full diagonal
    // and the width of the crossing, including a shared multi-lane bore.
    return !prev || Math.hypot(r[0]-prev[0],r[2]-prev[2],r[3]-prev[3],r[5]-prev[5])<1024;
  });
}

/** Read the two surveyed rims back into the same row frame used by the editable road. Pure. */
function rowsOf(rims:Rim[]) {
  const guide:Row[]=[],walls:[number,number][]=[];
  let s=0;
  for (const [lx,lh,lz,rx,rh,rz,left=0,right=0] of rims) {
    const x=(lx+rx)/2,y=(lz+rz)/2,h=(lh+rh)/2,prev=guide.at(-1),width=Math.hypot(rx-lx,rz-lz);
    const d=prev ? Math.hypot(x-prev.x,y-prev.y) : 0;
    if (!width || prev && !d) continue;
    s+=d;
    // roadmesh.TUNNEL_SHOULDER leaves 1.2 m of concrete before the original
    // wall. Widen only the outside of the lining to meet that terrain cut.
    walls.push([left+1.2,right+1.2]);
    guide.push({x,y,h,s,left:{x:lx,y:lz},right:{x:rx,y:rz},rise:(lh-rh)/2,crossSlope:(lh-rh)/width,
      grade:prev ? (h-prev.h)/d : 0});
  }
  return {guide,walls};
}

/** Fixed secondary roads use the surveyed pavement exactly once. Studio builds
 * the bridge or bore around it, just as on the main road and the pit lane. Pure. */
export function sideShells(works:SideWorks|undefined,sites:TerrainSites,land:NonNullable<Parameters<typeof bridgeShells>[1]>) {
  if (!works || !sites.measured) return [];
  const meshes:Shell[]=[{name:"side_road",parts:works.floors,collision:false,surface:"road"}];
  for (const [i,span] of works.spans.entries()) {
    const {guide,walls}=rowsOf(span.rims);
    if (guide.length<2) continue;
    const own=edgesOf(guide),nearest=edgeField(boundary(own).edges),on=guide.map(()=>true);
    const bridge=span.clear ? undefined : on,tunnel=span.clear ? on : undefined;
    const verges=vergePlan({guide,open:true,pit:undefined,spans:[],start:0,barriers:true},own,nearest,[],{bridge,tunnel});
    const way={guide,open:true,bridge,tunnel,verges,clear:guide.map(()=>span.clear),outside:sites.outside,contact:sites.contact};
    const shells=span.clear ? tunnelShells(way,{ends:span.ends,walls}) : bridgeShells(way,land,span.ends);
    for (const shell of [...vergeMeshes(verges),...shells]) meshes.push({...shell,name:"side_"+i+"_"+shell.name});
  }
  const limit=sites.limit;
  if (!limit) return meshes.filter(m=>m.parts.length);
  return meshes.flatMap(mesh=>{
    const parts=mesh.parts.flatMap(p=>withinLand(p,limit));
    return parts.length ? [{...mesh,parts}] : [];
  });
}
