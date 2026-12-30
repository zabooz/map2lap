import {effect} from "../designEffects";
import {CELL_M} from "../../editor/scene/instanceCells";
import type {InstanceCell} from "../sceneryBatches";
import {acMap, routeText} from "./acMap";
import {archive} from "./archive";
import {backdrop,worldFiles,type Effects} from "./environment";
import {kn5} from "./kn5";
import {cluster,viewRange} from "./clusters";
import {drivingMeshes} from "./grip";
import type {Team} from "../team";
import {lanesOf} from "../lanes";
import {traffic} from "../traffic";
import {glassSlots,windowSheets} from "./glass";
import {waterOf} from "./water";
import {drivableHulls,solidWalls} from "./hulls";
import {guardWalls} from "./guardWalls";
import {markings} from "./markings";
import {frame, markers} from "./markers";
import type {Mesh, Paint, Part, Scene, Textures} from "./scene";
import {SEASON_CONFIG} from "./season";
import {seasonOf} from "../season";
import {LIST,TREES,type Planted} from "./trees";

export interface AcFiles {sheets?:Record<string,Blob>;files:Record<string,string>; effects?:Effects; version:string; trackVersion:string}

/** One invisible, double-sided physics plane per visible guardrail. Its ends follow
 * the pitch and exact stretch from the same world matrix as the scenery. Pure. */
function barriers(mesh:Mesh,material:Paint):Mesh {
  const m=mesh.matrices!,n=m.length/16;
  let left=Infinity,right=-Infinity,top=0;
  for (const {position:p} of mesh.parts) for (let i=0;i<p.length;i+=3) {
    left=Math.min(left,p[i]); right=Math.max(right,p[i]); top=Math.max(top,p[i+1]);
  }
  const position=new Float32Array(n*12),normal=new Float32Array(n*12),uv=new Float32Array(n*8),indices=new Uint32Array(n*12);
  for (let i=0;i<n;i++) {
    const k=16*i,a=4*i;
    for (let j=0;j<4;j++) {
      // Sink the lower edge beneath the contact points so wheels cannot slip under on a crest.
      const x=j%2 ? right : left, y=j<2 ? -.3 : top;
      for (let d=0;d<3;d++) {
        position[3*(a+j)+d]=m[k+12+d]+x*m[k+d]+y*m[k+4+d];
        normal[3*(a+j)+d]=m[k+8+d];
      }
    }
    indices.set([a,a+1,a+2,a+2,a+1,a+3,a,a+2,a+1,a+2,a+3,a+1],12*i);
  }
  return {name:"1WALL_studio",parts:[{position,normal,uv,indices,material}]};
}

/** Only the smooth inner shell collides. Back faces catch airborne cars returning from outside.
 * Keep opposing triangles adjacent so both directions split at exactly the same stations. Pure. */
export function shellWalls(meshes:Mesh[],material:Paint):Part[] {
  return meshes.filter(m=>m.collision).flatMap(m=>m.parts.map(part=>{
    const t=part.indices,indices=new Uint32Array(t.length*2);
    for (let i=0;i<t.length;i+=3) {
      indices[2*i]=indices[2*i+5]=t[i];
      indices[2*i+1]=indices[2*i+4]=t[i+1];
      indices[2*i+2]=indices[2*i+3]=t[i+2];
    }
    return {...part,indices,material};
  }));
}

/** Everything along the road that is fitted to it, by the name that tells AC what a car feels there. Pure. */
export const fittedMeshes=(meshes:readonly Mesh[]):Mesh[]=>meshes.filter(m=>m.collision!==undefined).map(({name,surface,parts})=>
  ({name:name.startsWith("KS_START_LIGHT_") ? name : (surface ? "1"+surface.toUpperCase()+"_studio_edge_" : "nocol_")+name,parts}));

interface Group {id:number; cell:InstanceCell; range:number}
interface Region {x:number; z:number; range:number; groups:Group[]}

/** The last column of an affine frame is implicit in CSP. Pure. */
function frames(matrices:Float32Array,{start,count}:InstanceCell) {
  const rows=[];
  for (let i=start;i<start+count;i++) {
    const row=[];
    for (let k=0;k<16;k++) if (k%4!==3) row.push(matrices[16*i+k]);
    rows.push(row);
  }
  return rows;
}

/** Retain only placement and lighting metadata while the KN5 writer consumes
 * the geometry. Region numbers and material masks follow the same model order. */
function placements() {
  const glass=glassSlots(), regions=new Map<string,Region>();
  const models:{matrices:Float32Array;fx:ReturnType<typeof effect>;windows:Mesh["windows"];
    first:number;glow:ReturnType<typeof glass.bindings>}[]=[];
  let houses=0;
  function record(model:Mesh) {
    const {cells,matrices,windows}=model, id=models.length;
    models.push({matrices:matrices!,fx:effect(model.name,model.parts),windows,first:houses,glow:glass.bindings(model)});
    if (windows) houses+=matrices!.length/16;
    // Four by four cells keep JSON allocation bounded on long tracks.
    const size=4*CELL_M;
    for (const cell of cells!) {
      const x=Math.round(cell.x/size)*size,z=Math.round(cell.z/size)*size;
      const key=x+"/"+z;
      if (!regions.has(key)) regions.set(key,{x,z,range:0,groups:[]});
      const region=regions.get(key)!, range=viewRange(cell);
      region.range=Math.max(region.range,Math.hypot(cell.x-x,cell.z-z)+range);
      region.groups.push({id,cell,range});
    }
    return id;
  }
  function finish(add:(path:string,data:string)=>void) {
    const index=[];
    for (const {x,z,range,groups} of regions.values()) {
      index.push([x,z,range]);
      const cells=groups.map(({id,cell,range})=>{
        const {windows,first,fx:light,glow,matrices}=models[id];
        const base=windows ? {...light,room:[windows.id,first+cell.start,...windows.origin]} : light;
        const fx=glow.length ? {...base,glow} : base;
        return [id,cell.x,cell.h,cell.z,range,frames(matrices,cell),...(fx ? [fx] : [])];
      });
      add("extension/map2lap_studio_"+index.length+".json",JSON.stringify(cells));
    }
    add("extension/map2lap_studio.json",JSON.stringify(index));
    return glass.masks();
  }
  return {record,finish};
}

export function writeRegions(models:Mesh[],add:(path:string,data:string)=>void) {
  const regions=placements();
  models.forEach(regions.record);
  return regions.finish(add);
}

/** The invisible walls along the rails and shells of a design. material: any, nobody sees them. Pure. */
export function designWalls({meshes,guardKeys,guardLinks}:Pick<Scene,"meshes"|"guardKeys"|"guardLinks">,material:Paint):Part[] {
  const walls=meshes.filter(m=>m.matrices && m.barrier && !guardKeys.has(m.name) && !(guardLinks.length && m.name.endsWith("_cap")))
    .flatMap(model=>barriers(model,material).parts);
  if (guardLinks.length) walls.push(guardWalls(guardLinks,material));
  walls.push(...meshes.flatMap(m=>solidWalls(m,material)));
  return [...walls,...shellWalls(meshes,material)];
}

/** The models of a design in a library of their own, and the lists that place them while driving. Pure except for add. */
export function placeModels(models:Mesh[],textures:Textures,script:string,add:(path:string,data:string|Uint8Array<ArrayBuffer>)=>void) {
  if (!models.length) return [];
  const regions=placements();
  function* display() {
    for (const model of cluster(models)) yield {name:"nocol_studio_"+regions.record(model),parts:model.parts};
  }
  add("extension/map2lap_studio.kn5",kn5(display(),textures));
  const masks=regions.finish(add);
  add(SCRIPT,script);
  return masks;
}
export const SCRIPT="extension/map2lap_studio.lua", CONFIG="extension/ext_config.ini";

/** A complete Content Manager ZIP. Its single track folder can also be installed locally by Map2Lap.
 * team: packs it on several cores. plants: those that TreeFX draws, without them all stay models. season: the files of seasonal. */
export async function assetto(scene:Scene,textures:Textures,kit:AcFiles,name:string,project:Uint8Array,team?:Team,plants?:Planted,season:[path:string,data:Uint8Array][]=[]) {
  const {plan,meshes,closed,surface}=scene;
  const grid=markers(scene), {nodes,slots}=grid;
  const {add,finish}=archive(name,undefined,team);
  const main=drivingMeshes(meshes[0],meshes[1]);
  main.push(markings(scene,grid));
  const sky=backdrop(scene);
  if (sky) main.push(sky);
  const water=waterOf(plants?.rest ?? meshes.filter(m=>m.matrices)), models=water.rest;
  const lane=meshes.find(m=>m.name==="Pit lane");
  if (lane) main.push({name:"1PIT_studio",parts:lane.parts});
  main.push(...fittedMeshes(meshes));
  if (main.some(m=>m.name==="KS_START_LIGHT_0")) {
    add("data/startinglights.ini",kit.files["data/startinglights.ini"]);
  }
  main.push(...drivableHulls(meshes,main[0].parts[0].material));
  const walls=designWalls(scene,main[0].parts[0].material);
  if (walls.length) main.push({name:"1WALL_studio",parts:walls});
  function* track() { yield* main; yield* water.surfaces(); }
  add(name+".kn5",kn5(track(),textures,nodes));
  const masks=placeModels(models,textures,kit.files[SCRIPT],add);
  await windowSheets(masks,kit.sheets,add);
  for (const [path,data] of plants?.files ?? []) add(path,data);
  if (plants?.list) add(LIST,plants.list);
  for (const [path,data] of season) add(path,data);
  const displays=await water.write(kit,add);
  worldFiles(scene,kit.effects,(models.length ? kit.files[CONFIG] : "")+(plants?.list ? TREES : "")+displays,add,kit.files["data/surfaces.ini"],
    season.length ? SEASON_CONFIG : "");
  const title=plan.name.trim() || "Untitled track";
  const length=Math.round(surface.length);
  add("data/studio.m2l.json",project);
  const lanes=traffic(scene);
  if (lanes) add("data/traffic.json",JSON.stringify(lanes));
  add("data/map2lap.json",JSON.stringify({studio:true,title,version:kit.version,track_version:kit.trackVersion,
    built:Date.now()/1000,kind:closed ? "circuit" : "route",length_m:length,width:plan.width,...lanes && {lanes:lanesOf(plan)},...season.length && {season:seasonOf(plan)},
    points:[],line:null,area:null,area_m:null,tiles:1}));
  const {city="",country="",geo,credits}=plan;
  if (credits?.licenses) add("ui/credits.txt",[...new Set(credits.licenses)].join("\n\n"));
  const description="Created in Map2Lap Track Studio. Requires Custom Shaders Patch."+(credits?.map ? " "+credits.map : "");
  add("ui/ui_track.json",JSON.stringify({name:title,description,
    author:"Map2Lap",version:kit.version,run:closed ? "free" : "point-to-point",tags:["map2lap",closed ? "circuit" : "point to point"],
    length:String(length),width:String(plan.width),pitboxes:String(slots),city,country,geotags:geo?.map(v=>v.toFixed(5)) ?? []}));
  const spot=(station:number)=>{ const [x,,y]=frame(scene.deck,station).surface(0); return {x,y}; };
  const map=await acMap(grid.rows,spot(grid.start),closed ? undefined : spot(grid.finish));
  add("data/map.ini",map.ini);
  add("data/map2lap_route.txt",routeText(grid.rows,geo && "anchor "+geo.map(v=>v.toFixed(8)).join(" ")));
  add("map.png",map.map);
  add("ui/preview.png",map.preview);
  add("ui/outline.png",map.outline);
  return finish();
}
