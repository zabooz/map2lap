import type {FastDesign} from "../fastDesign";
import type {Footprint} from "../footprint";
import type {Kit} from "../model";
import type {HeightChange,Placement} from "../scenery";
import type {TerrainSites} from "../terrain";
import {POSE_SIZE,readScenery,scenePlacement,type SceneResource} from "./sceneryResource";
import {newAsphalt,occupied} from "./clearance";
import {fitPlacement} from "./conform";
import {importedEdges,roadsideEdits,type ImportedEdges} from "./roadside";
import {buildingWalls,roomAt} from "./room";
import type {RoadGuide} from "../road";
import type {GroundPoint} from "../terrainField";
import type {WalkPaint} from "../verges";

interface Distribution {
  id:string;
  source:SceneResource;
  items:Placement[];
  gates:number[];
  cut?:{limit:Footprint;items:Placement[]};
  edges?:{points:GroundPoint[];found:ImportedEdges};
  walls?:ReturnType<typeof buildingWalls>;
  paving?:WalkPaint;
}
const distributions=new WeakMap<Kit,Distribution>();

export const initialRoad=(kit:Kit)=>distributions.get(kit)?.source.road;

/** The original finishes live in the scene even if the last visible slab was replaced. */
export function initialPaving(kit:Kit) {
  const saved=distributions.get(kit);
  if (!saved || saved.paving) return saved?.paving;
  const {refs,models}=saved.source, paving:WalkPaint={};
  for (const {role,key} of refs) {
    if (role!=="walk") continue;
    for (const {material} of models[key]?.ready ?? []) {
      const {name,texture}=material;
      if ((name==="sidewalk" || name==="kerbstone") && texture && kit.sheets[texture]) paving[name]=material;
    }
    if (paving.sidewalk && paving.kerbstone) break;
  }
  return saved.paving=paving;
}

/** One measurement per road, shared between shoulder limits, section switches and model fitting. */
export function initialEdges(kit:Kit,points:GroundPoint[]) {
  const saved=distributions.get(kit);
  if (!saved) return;
  if (saved.edges?.points!==points) saved.edges={points,found:importedEdges(points,saved.source,saved.items)};
  return saved.edges.found;
}

/** Only an edit that adds ground needs the original buildings before the terrain is cut. */
export const needsRoom=(surface:RoadGuide)=>surface.parts.some(({edges})=>edges &&
  [edges.left,edges.right].some(e=>e && (e.shoulder || e.shoulderSurface || e.sidewalk || e.barrier)));

/** Keep the same clearance to the original houses in the terrain worker and in the export. */
export function initialRoom(kit:Kit,surface:RoadGuide,design?:FastDesign) {
  const saved=distributions.get(kit);
  if (!saved || design || !needsRoom(surface)) return;
  const walls=saved.walls ??= buildingWalls(saved.source,saved.items);
  return (points:GroundPoint[])=>roomAt(initialEdges(kit,points)!,walls);
}

/** Load the project's models once per worker. Moved objects keep using them under another design. */
export async function attachScene(kit:Kit,id?:string,read=readScenery) {
  const previous=distributions.get(kit);
  if (previous?.id===id) return;
  const source=id && await read(id);
  if (previous) {
    // Shared library models can still be in use by hand-placed objects.
    for (const {key,id} of previous.source.refs) if (key===id) delete kit.models[key];
    for (const key of Object.keys(previous.source.sheets)) if (key.startsWith("project/")) delete kit.sheets[key];
    distributions.delete(kit);
  }
  if (!id || !source) return;
  Object.assign(kit.models,source.models);
  Object.assign(kit.sheets,source.sheets);
  const items=Array.from(source.keys,(n,i)=>({...scenePlacement(source,i),ref:source.refs[n].id}));
  const gates:number[]=[];
  source.keys.forEach((key,i)=>{ if (source.refs[key].role==="gate") gates.push(i); });
  distributions.set(kit,{id,source,items,gates});
}

/** Keep the original depth of roots and foundations, including tilted placements. Pure. */
function lifted(p:Placement,change:HeightChange) {
  const delta=change(p.x,p.z);
  if (!delta) return p;
  const next={...p,h:p.h+delta};
  if (p.pose) {
    next.pose=p.pose.slice();
    next.pose[13]+=delta;
  }
  return next;
}

/** Keep just the current cut. A stroke can rebuild the terrain sites without changing
 * any supporting line. A new width always starts with the complete original geometry. */
function clipped(saved:Distribution,kit:Kit,limit?:Footprint) {
  if (!limit) { saved.cut=undefined; return saved.items; }
  const last=saved.cut;
  if (last && last.limit.planes.length===limit.planes.length &&
      last.limit.planes.every(({x,z,d},i)=>x===limit.planes[i].x && z===limit.planes[i].z && d===limit.planes[i].d)) return last.items;
  const items=saved.items.map((p,i)=>{
    const model=kit.models[p.key];
    if (model?.conform) return fitPlacement(model,p,i,undefined,limit);
    return limit.inside(p.x,p.z,0) ? p : {...p,hidden:true};
  });
  saved.cut={limit,items};
  return items;
}

/** Use the saved distribution until a Fast Design supplies one. Road furniture remains independent. Pure. */
export function initialScenery(kit:Kit,id:string|undefined,design:FastDesign|undefined,placed:Placement[],change?:HeightChange,sites?:TerrainSites) {
  const saved=distributions.get(kit);
  if (!id || design) {
    if (saved) saved.cut=undefined;
    return placed;
  }
  if (!saved || saved.id!==id) throw new Error("The Blueprint's scenery is missing.");
  const {road,poses,keys,refs}=saved.source;
  const base=clipped(saved,kit,sites?.limit),blocked=sites && newAsphalt(sites,road);
  const edits=sites && roadsideEdits(sites,()=>initialEdges(kit,sites.points)!);
  let items=change || blocked || edits ? base.map((p,i)=>{
    if (p.hidden) return p;
    const model=p.fitted ?? kit.models[p.key];
    if (model?.conform) {
      const edge=edits?.(i,model,p);
      return fitPlacement(model,p,i,change,edge && sites?.limit,blocked,edge);
    }
    const item=change ? lifted(p,change) : p;
    if (!blocked || refs[keys[i]].role || !model) return item;
    const k=POSE_SIZE*i;
    return occupied(item,model,blocked,poses[k+5],poses[k+6]) ? {...item,hidden:true} : item;
  }) : base;
  if (saved.gates.length && sites && !sites.originalGate) {
    // Keep site indices stable for object edits. The posts and their collision leave together.
    if (items===base) items=items.slice();
    for (const i of saved.gates) items[i]={...items[i],hidden:true};
  }
  return placed.length ? items.concat(placed) : items;
}
