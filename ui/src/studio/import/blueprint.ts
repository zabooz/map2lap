import {putResource,type Resources} from "../files/resources";
import {trace,type Layout} from "../layout";
import {courseSurface} from "../courseSurface";
import {profile} from "../profile";
import {terrainGuide} from "../road";
import type {TerrainPart} from "../terrainStart";
import {roadBoundary} from "../terrainField";
import {packScene} from "../objects/sceneryResource";
import {checkProjectSize,encode,validate} from "../project";
import {deckEdges} from "./deckEdges";
import {readText,type TrackSource} from "./files";
import {roadFootprint} from "./footprint";
import {collectPictures} from "./groundPictures";
import {extendGround} from "./horizon";
import {readKn5,STRIDE,type Kn5} from "./kn5Read";
import {mappedCourse,measuredRoad,previewRoad} from "./measuredRoad";
import {roadPictures} from "./roadPictures";
import {trackMetadata} from "./metadata";
import {mappedRoads,projectRoute,roadSegments} from "./roads";
import {surveyPaving,type PavingInput} from "./paving";
import {builtWorks} from "./sideWorks";
import {checkedEdits,type Linked} from "./reference";
import type {SceneMesh} from "./sceneModels";
import {collectScenery} from "./sceneObjects";
import {survey} from "./survey";

interface Transfer {
  prepare?:(data:TerrainPart)=>void;
  name?:string;
  previous?:Linked;
  memoryGb?:number;
  signal?:AbortSignal;
  preview?:(plan:Layout)=>void;
  store?:typeof putResource;
}

/** Consume the temporary geometry block. KN5 puts a four-byte count immediately
 * before each array. Once read, it can accommodate the shift to an aligned view
 * (up to three bytes), without touching another array or the file on disk. */
export function takeMeshes(kn:Kn5) {
  const {body,bodyAt}=kn,bytes=new Uint8Array(body);
  function aligned(offset:number,length:number,alignment:number) {
    const at=offset-bodyAt,start=at-at%alignment;
    if (at<4 || length<0 || at+length>bytes.length) throw new Error("This KN5 file is damaged.");
    if (start!==at) bytes.copyWithin(start,at,at+length);
    return start;
  }
  const meshes:SceneMesh[]=kn.meshes.map(source=>{
    const v=aligned(source.at,source.vertices*STRIDE,4),t=aligned(source.indexAt,source.indices*2,2);
    return {source,shown:source.renderable,
      vertices:new Float32Array(body,v,source.vertices*STRIDE/4),
      indices:new Uint16Array(body,t,source.indices)};
  });
  kn.body=new ArrayBuffer(0);
  return {meshes,release() {
    // Drop the backing store even when the picture loader still holds a view.
    meshes.length=0;
    structuredClone(null,{transfer:[body]});
  }};
}

/** Translate the source once. Only ordinary editable fields and the IDs of independent
 * resource packs cross the boundary. The provisional layout never enters history. */
export async function toBlueprint(source:TrackSource,{name=source.name,memoryGb,previous,signal,preview,prepare,store=putResource}:Transfer={}):Promise<Layout> {
  signal?.throwIfAborted();
  const main=source.files.get(source.name+".kn5");
  if (!main) throw new Error("This track has no KN5 file.");
  const route=await readText(source.files.get("data/map2lap_route.txt"));
  if (!route) throw new Error("This track has no saved route. Track Studio can open Map2Lap routes and circuits.");
  const edits=previous && checkedEdits(previous,source.name,main.size,route);
  signal?.throwIfAborted();
  preview?.(previewRoad({name,route,memoryGb}));
  signal?.throwIfAborted();
  const layers:PavingInput[]=[],works=builtWorks();
  const [kn,roads,metadata]=await Promise.all([readKn5(main),mappedRoads(source.files,layers,works),trackMetadata(source,route)]);
  const {points,materials}=kn, {meshes,release}=takeMeshes(kn);
  const {line}=mappedCourse(route,points);
  const mask=roadFootprint(roadSegments(roads,line),deckEdges({meshes,materials},projectRoute(line)));
  const taken=new WeakMap<Float32Array,Uint8Array>();
  const pictures={...roadPictures(source,kn,signal),mask,taken};
  const road=measuredRoad({name,route,memoryGb,meshes,points,materials,roads,pictures,works});
  signal?.throwIfAborted();
  // Extract the objects with their original mesh numbers, before extending the measured boundary.
  const scenery=collectScenery(source,kn,meshes,signal);
  extendGround(kn,meshes);
  const pages:number[]=[],heightMap=survey(meshes,materials,mask,pages);
  const paint=layers.length ? surveyPaving(layers,mask,signal) : undefined;
  const routePath=trace(road),surface=courseSurface(road,routePath,profile(road,routePath));
  prepare?.({heightMap,surface:terrainGuide(surface)});
  // collectPictures takes all projections and detail geometry before its first
  // await. Only the object reader still needs the indexed source meshes.
  const projected=collectPictures(source,kn,meshes,pages,mask,surface,taken,works,paint,signal);
  const [scene,ground,paving]=await Promise.all([scenery.finally(release),projected,paint]);
  if (paving) heightMap.paving=paving;
  const {photos,skin}=await pictures.packs(road,ground);
  signal?.throwIfAborted();
  const gate=scene.models.some(m=>m.role==="gate") ? {originalGate:true as const} : {gate:"none" as const};
  // An older drawing owns its nodes, their stable IDs and all settings the author changed.
  const plan:Layout={...road,...metadata,heightMap,...edits,looks:{...gate,pit:"none",...edits?.looks}};
  // Every resource ID has exactly 64 ASCII characters. Check the completed file
  // before submitting the first resource, even when the terrain is much larger than the road.
  const id="0".repeat(64),resources:Resources={
    ...scene.keys.length && {scenery:id},...photos && {ground:id},...skin && {road:id}
  };
  if (Object.keys(resources).length) plan.resources=resources;
  checkProjectSize(encode(plan));
  if (scene.keys.length) resources.scenery=await store(packScene(scene,roadBoundary(surface,surface.pits?.yard).points),signal);
  if (photos) resources.ground=await store(photos,signal);
  if (skin) resources.road=await store(skin,signal);
  // Start loading the models only once the converter can drop the picture pack.
  // An incomplete drawing hands no resources to the waiting worker.
  const layout=validate(plan);
  if (layout.resources) prepare?.({resources:layout.resources});
  return layout;
}
