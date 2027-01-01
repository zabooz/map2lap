import {coastalWater} from "./harbour";
import {fitted,type Shell} from "./designShells";
import type {DesignLayer,FastDesign} from "./fastDesign";
import {reflectionLights} from "./glints";
import {frayedSheet} from "./fringe";
import {previewKeys,previewSheet,type Scans} from "./pictures";
import {overview,type PictureLevel} from "./pictureLevels";
import {DEFAULT_TERRAIN,type TerrainOptions} from "./landscape";
import {clearances} from "./terrainClearance";
import type {TerrainPart} from "./terrainStart";
import type {HeightMap} from "./measured/map";
import type {RoadGuide} from "./road";
import {roadTile} from "./roadLook";
import {sectionScans,type RoadAppearance,type SectionScans} from "./roadSections";
import type {MostLanes} from "./layout";
import {heightChange, placedDesign, previewCapacity, sceneryPreview, type Ground, type HeightChange, type Placement} from "./scenery";
import {layerBatches,previewLayers,type SceneryPacket} from "./sceneryBatches";
import {fittedKey,modelParts,type Kit,type ModelBank,type Paint,type Part} from "./model";
import type {Relief} from "./sculpt/relief";
import {groundPatch} from "./groundPatch";
import {carryGround,previewGround} from "./previewGround";
import {prepareBrush} from "./sculpt/painter";
import {netHeights,type NetGrid} from "./landNet";
import {pitSurface, shapeTerrain, terrainSites, type TerrainSites} from "./terrain";
import {landSkin,panorama} from "./terrainPalette";
import {railPanels} from "./brush/railPanels";
import type {RoadTile,TerrainSkin} from "./terrainSkin";
import {workerKit,type StudioPacks} from "./workerKit";
import {plantOf} from "./export/trees";
import type {OwnObjects} from "../editor/scene/studioObjects";
import {admit,guestKey,type Guest} from "./objects/glbModel";
import {clearOf,isBuilding,LANDSCAPE,modelKey,sitesOf,type Gone,type Site} from "./objects/generated";
import {fittedKit} from "./objects/conform";
import {attachScene,initialEdges,initialPaving,initialRoad,initialRoom,initialScenery,needsRoom} from "./objects/initial";
import {sectionEdges,type RoadReport} from "./edgeState";
import {attachPictures,coverPhotos,pavementDetails,type Photo} from "./ground/pictures";
import {pavedLand,type GroundPaving} from "./ground/paving";
import {pavingAtlas} from "./ground/pavingMask";
import {pavingUpload,type PavingUpload} from "./ground/pavingUpload";
import type {GroundScan} from "./ground/library";
import {attachRoad,secondaryWorks,sideStreets} from "./measured/roadPictures";
import {sideShells} from "./measured/sideWorks";
import type {Resources} from "./files/resources";
import type {Pickable,Shape} from "../editor/scene/studioPicker";
import type {Objects} from "./objects/objects";
import {objectPlacer,standingSurvey} from "./objects/place";
import {strew,type Standing,type StrewJob} from "./objects/strew";

const library=workerKit<Kit>();
const standings=standingSurvey();

export interface NetJob {grid:NetGrid; turn:number}
export interface CancelTerrain {cancelTerrain:number}
/** surface and sculpt: only together, when one of them changed.
 * net: the points whose heights the page wants ahead of everything else. */
export interface TerrainJob {ticket:number; net?:NetJob; surface?:RoadGuide; settings:TerrainOptions; memoryGb:number; design?:FastDesign; sculpt?:Relief; paving?:RoadAppearance; lanes?:MostLanes;
  /** The page still has the last mesh. These vertices already moved under the mouse. */
  stroke?:Uint32Array;
  /** Omit an unchanged base, use null when removing one. */
  heightMap?:HeightMap|null;
  resources?:Resources;
}
/** The author's objects. guests: their models, once each. turn: counts the requests. */
export interface ObjectJob {objects:Objects|undefined; gone?:Gone; guests:Guest[]; turn:number}
/** A stroke of the group brush, with the models of its mixture that were not sent before. */
export interface PaintJob {strew:StrewJob; guests:Guest[]; turn:number}
export interface StrewnObjects {turn:number; objects:Objects; limited:boolean; packet:SceneryPacket; models:ModelBank; shapes:OwnObjects["shapes"]; scans:Scans}
export type TerrainMesh = Omit<Ground,"verges"> & {verges?:Shell[]};
/** Objects of the design that the author can take up. turn: counts the landscapes, and is part of every number. raise: metres above the
 * place that the ground gives one of the author's. */
export interface Wild extends Pickable {turn:number; models:string[]; layers:(DesignLayer|undefined)[]; raise:Float32Array; fixed:Uint8Array}
/** What a design placed, without what the author cleared. */
export type Sown = ReturnType<typeof previewLayers> & {sources:{layer?:DesignLayer;lights:number[][]}[]; wild:Wild};
type Landscape=(TerrainMesh & ReturnType<typeof previewGround>) | (NonNullable<ReturnType<typeof groundPatch>> & {rim:Uint32Array;verges?:Shell[]});
export type TerrainResult = Landscape & Sown & {
  report?:RoadReport;
  /** Omit an unchanged surface outline. Null removes it when returning to photos. */
  sideRoads?:{mask:PavingUpload;scan:GroundScan}|null;
  photos?:(Photo|null)[];
  levels?:Record<string,PictureLevel>;
  models:ModelBank; shapes:Record<string,Shape>; reset:boolean; skin?:TerrainSkin; road?:RoadTile; roadSections?:SectionScans; sky?:string; scans:Scans;
  shells?:Shell[]; lane?:ReturnType<typeof pitSurface>; streets?:TerrainSites["streets"]};

let sites:TerrainSites | undefined;
let base:HeightMap | undefined;
let sentPaving:HeightMap["paving"];
let cached:{key:string;mesh:Ground;rails:ReturnType<typeof railPanels>;photoBounds?:TerrainResult["photoBounds"];asphalt?:GroundPaving;change?:HeightChange;preview:ReturnType<typeof sceneryPreview>}|undefined;
/** Ordinary shapes are immutable. Fitted ones belong to one placement in the current
 * drawing. Send their bounds each time, and their mesh only when its geometry changed. */
function modelCache() {
  const known=new Set<string>();
  let current=new Map<string,Kit["models"][string]>();
  return {
    clear() { known.clear(); current.clear(); },
    forget(key:string) { known.delete(key); },
    changed(bank:Kit["models"],keys:Iterable<string>,shapes:OwnObjects["shapes"]) {
      const next=new Map<string,Kit["models"][string]>(),fresh:string[]=[];
      for (const key of new Set(keys)) {
        if (known.has(key) || key && !bank[key]) continue;
        const model=bank[key];
        if (key) { const {size,middle,bottom}=model; shapes[key]={size,middle,bottom}; }
        if (fittedKey(key)) {
          next.set(key,model);
          if (current.get(key)===model) continue;
        }
        fresh.push(key);
      }
      return {fresh,accept() {
        for (const key of fresh) if (!fittedKey(key)) known.add(key);
        current=next;
      }};
    },
  };
}

const sentModels=modelCache(),sentSheets=new Set<string>();
let set:string|undefined;
let fixedLights:number[][]=[];
let own:Pick<ObjectJob,"objects"|"gone"|"turn">|undefined, placer:{mesh:Ground;place:ReturnType<typeof objectPlacer>}|undefined;
/** The author's objects as the view shows them, for the brush, which stands its plants on the same land. */
let standing:Standing={hidden:[],wild:[],built:[]}, sower:typeof placer;
/** The whole plan of the design, and what of it is shown. */
let planted:{view:Kit;/** One placement per object, and the houses, of what is shown. */ feet:Placement[];built:Placement[];turn:number;items:Placement[];all:Site[];seen:ReturnType<typeof standings>;shown:Placement[]}|undefined;
/** Models that a drawer on the page does not have yet, with their pictures. sent: what it has. */
function drawerOf(sent:{models:ReturnType<typeof modelCache>;pictures:Set<string>}) {
  return async (kit:Kit,keys:Iterable<string>,transfer:Transferable[])=>{
    const models:ModelBank={}, shapes:OwnObjects["shapes"]={}, scans:OwnObjects["scans"]={}, needed=new Set<string>();
    const update=sent.models.changed(kit.models,keys,shapes);
    for (const key of update.fresh) {
      const parts=modelParts(kit,key,"preview");
      for (const {position,normal,uv,indices,material} of parts) {
        for (const name of previewKeys(material)) if (!sent.pictures.has(name) && kit.sheets[name]) needed.add(name);
        transfer.push(position.buffer,normal.buffer,uv.buffer,indices.buffer);
      }
      models[key]={parts,plant:plantOf(key,kit.models[key])};
    }
    await Promise.all([...needed].map(async name=>{
      scans[name]=await previewSheet(kit.sheets[name]);
      transfer.push(scans[name]);
      sent.pictures.add(name);
    }));
    update.accept();
    return {models,shapes,scans};
  };
}
const ownSent={models:modelCache(),pictures:new Set<string>()},strewnSent={models:modelCache(),pictures:new Set<string>()};
const forOwn=drawerOf(ownSent), forStrewn=drawerOf(strewnSent);

/** Stand the author's objects on the finished land. They have models and pictures of their own, which outlive a change of the design. */
async function placeOwn() {
  if (!own || !cached) return;
  const kit=await library(), {mesh}=cached, objects=own.objects ?? {models:[],rows:[]};
  if (placer?.mesh!==mesh) placer={mesh,place:objectPlacer(sites!,mesh,kit.models,cached.change)};
  const {items,poses,tilts,hidden,fitted}=placer.place(objects),view=fittedKit(kit,items);
  const {packet,layers}=layerBatches(items,view.models,sites!.bounds);
  const panels=new Map<number,number[]>();
  const names=objects.models.map(m=>modelKey(m.id)),keys=objects.rows.map((r,i)=>{
    if (r.length>9) panels.set(i,r.slice(9));
    return r[1];
  });
  for (const [i,key] of fitted) keys[i]=names.push(key)-1;
  const ids=Int32Array.from(objects.rows,r=>r[0]), transfer:Transferable[]=[ids.buffer,poses.buffer,tilts.buffer,hidden.buffer,...packet.batches.map(b=>b.matrices.buffer)];
  for (const {shade} of layers) if (shade) transfer.push(shade.buffer);
  const {models,shapes,scans}=await forOwn(view,[...names,...packet.batches.map(b=>b.key)],transfer);
  standing={...standing,objects:own.objects,hidden:hidden.slice()};
  self.postMessage({own:{turn:own.turn,ids,keys,names,poses,tilts,hidden,packet,layers,models,shapes,scans,...panels.size && {panels}} satisfies OwnObjects},{transfer});
}

/** Leave out what the author cleared, and pack the rest. Null while that is what the page already shows. */
function sow(again:boolean):Sown|null {
  const {view:kit,items,all,seen,turn,shown}=planted!, open=clearOf(items,all,{...own?.gone,objects:own?.objects},kit.models);
  if (!again && open.length===shown.length && open.every((p,i)=>p===shown[i])) return null;
  const left=new Set(open), there=all.map((_,i)=>i).filter(i=>left.has(items[all[i].from]));
  // The drawing and picker use the edited shape. The saved ID stays the one in all[i].
  const keyOf=(i:number)=>items[all[i].from].key;
  const names=[...new Set(there.map(keyOf))], place=new Map(names.map((n,i)=>[n,i]));
  Object.assign(planted!,{shown:open,feet:there.map(i=>items[all[i].from]),built:open.filter(p=>isBuilding(kit.models,p.key))});
  // Drawn rails are edited as strokes, never as individual generated objects.
  const rails=cached!.rails.items,visible=rails.length ? open.concat(rails) : open;
  const {packet,shadows,layers}=previewLayers(visible,kit.models,sites!.bounds), sources:Sown["sources"]=[];
  if (fixedLights.length) sources.push({layer:"tunnels",lights:fixedLights});
  // Lamps in a tunnel of the layout belong to the road, whatever layers the design shows.
  const lamps=reflectionLights(cached!.mesh.verges.filter(v=>v.reflections));
  if (lamps.length) sources.push({lights:lamps});
  for (const {key:name,layer,matrices} of packet.batches) {
    const parts=name==="tunnel_lit:glass" ? modelParts(kit,name) : [], lights=reflectionLights([{name,matrices,parts}]);
    if (lights.length) sources.push({layer,lights});
  }
  const panels=new Map<number,number[]>();
  const wild:Wild={turn,ids:Int32Array.from(there,i=>-(turn*LANDSCAPE+i+1)),keys:Uint32Array.from(there,i=>place.get(keyOf(i))!),names,
    poses:Float32Array.from(there.flatMap((i,j)=>{
      const {x,h,z,yaw,scale}=items[all[i].from],panel=seen[i].pose.panel;
      if (panel) panels.set(j,panel);
      return [x,h,z,yaw,scale];
    })),hidden:new Uint8Array(there.length),...panels.size && {panels},
    fixed:Uint8Array.from(there,i=>Number(!seen[i].loose)),raise:Float32Array.from(there,i=>seen[i].pose.raise),layers:there.map(i=>items[all[i].from].layer),models:there.map(i=>all[i].id)};
  return {packet,shadows,layers,sources,wild};
}
/** The buffers of a landscape's objects, handed over instead of copied. */
const carried=({packet,shadows,layers,wild}:Sown):Transferable[]=>[
  wild.ids.buffer,wild.poses.buffer,wild.hidden.buffer,wild.fixed.buffer,wild.raise.buffer,shadows.pixels.buffer,...packet.batches.map(b=>b.matrices.buffer),...layers.flatMap(l=>l.shade ? [l.shade.buffer] : [])];

async function welcome(kit:Kit,guests:Guest[]) {
  for (const guest of guests) {
    // A model that cannot be read stands there as a box, like one that is gone.
    try { await admit(kit,guest); } catch { await admit(kit,{...guest,glb:undefined}); }
    for (const {models} of [ownSent,strewnSent]) models.forget(guestKey(guest.id));
    placer=undefined;
  }
}
/** Plant what a stroke of the group brush would leave behind, for the view only. */
async function paint({strew:job,guests,turn}:PaintJob) {
  const kit=await library();
  await welcome(kit,guests);
  if (sower?.mesh!==cached?.mesh) sower=undefined;
  if (cached) sower ??= {mesh:cached.mesh,place:objectPlacer(sites!,cached.mesh,kit.models,cached.change)};
  const {objects,items,limited}=sower ? strew(job,{...standing,wild:planted?.feet ?? [],built:planted?.built ?? []},sower.place,kit.models) : {objects:{models:[],rows:[]},items:[],limited:false};
  const view=fittedKit(kit,items),{packet}=layerBatches(items,view.models), transfer:Transferable[]=packet.batches.map(b=>b.matrices.buffer);
  const {models,shapes,scans}=await forStrewn(view,packet.batches.map(b=>b.key),transfer);
  self.postMessage({strewn:{turn,objects,limited,packet,models,shapes,scans} satisfies StrewnObjects},{transfer});
}

async function furnish({objects,gone,guests,turn}:ObjectJob) {
  const kit=await library();
  await welcome(kit,guests);
  own={objects,gone,turn};
  const sown=planted && cached && sow(false);
  if (sown) self.postMessage({sown},{transfer:carried(sown)});
  await placeOwn();
}

/** A return to edited land can need a new net without a new landscape. */
function rise({grid,turn}:NetJob) {
  const risen=netHeights(cached!.mesh,grid);
  self.postMessage({risen,turn},{transfer:[risen.buffer]});
}

let ahead:HeightMap|undefined;
async function prepare(part:TerrainPart) {
  if ("surface" in part) {
    const {surface,heightMap}=part;
    const land=terrainSites(surface,DEFAULT_TERRAIN.width,undefined,undefined,heightMap);
    clearances(land,land.edgeHeight);
    ahead=heightMap;
    return;
  }
  const kit=await library(),{scenery,ground,road}=part.resources;
  await Promise.allSettled([attachScene(kit,scenery),attachPictures(kit,ground),attachRoad(kit,road)]);
}

let cancelled=0;
/** The first cut can be superseded after sending the new net heights. Keep reusable
 * tile cuts and object standings. Nothing from this scene has reached the page yet. */
function discardFirst(ticket:number,scans?:Scans) {
  if (ticket>cancelled) return false;
  for (const image of Object.values(scans ?? {})) if ("close" in image) image.close();
  cached=undefined;
  planted=undefined;
  sites=undefined;
  set=undefined;
  fixedLights=[];
  self.postMessage({skipped:true});
  return true;
}

async function generate({ticket,net,surface,settings,memoryGb,design,sculpt,paving,lanes,heightMap,resources,stroke}:TerrainJob) {
  const kit=await library();
  const {models:bank,ground,shells:sections}=kit;
  // The cut caches belong to the exact measured tiles. The paving is packed later and
  // has no effect on the cut. The ordinary terrainSites call checks every edited edge.
  if (ahead && heightMap && ahead.tiles.length===heightMap.tiles.length && ahead.tiles.every((s,i)=>s===heightMap.tiles[i])) {
    ahead.paving=heightMap.paving;
    base=ahead;
  } else if (heightMap!==undefined) base=heightMap ?? undefined;
  ahead=undefined;
  if (ticket<=cancelled) { self.postMessage({skipped:true}); return; }
  // Start the large local read while cutting the terrain. A point may move during that first cut.
  // Keep the measurements, their tile cache and the pictures, but don't build or send a superseded scene.
  const scenery=attachScene(kit,resources?.scenery);
  const fit=surface && !design && resources?.scenery && needsRoom(surface);
  const [cut]=await Promise.all([
    (fit ? scenery : Promise.resolve()).then(()=>surface ? terrainSites(surface,settings.width,design,sculpt,base,
      !("enabled" in settings) && !!settings.widthEdited,fit ? initialRoom(kit,surface) : undefined) : sites!),
    !design && attachPictures(kit,resources?.ground),
    scenery,
  ]);
  await attachRoad(kit,resources?.road,design,paving);
  // With warm pictures there was no event loop turn to receive an edit during the cut.
  if (surface) await new Promise<void>(resolve=>setTimeout(resolve,0));
  if (ticket<=cancelled) { self.postMessage({skipped:true}); return; }
  sites=cut;
  // A new design can release all textures and GPU buffers of the previous one.
  const identity=JSON.stringify([design?.world,resources?.ground,resources?.scenery,resources?.road]);
  const reset=set!==identity;
  if (reset) {
    sentModels.clear();
    sentSheets.clear();
    set=identity;
  }
  const {course,facilities,streets}=sites!;
  const shells=surface ? fitted(facilities,sections) : undefined;
  const lane=pitSurface(sites!);
  const pictures=coverPhotos(kit,resources?.ground,settings,!!design);
  const road=roadTile(kit,design,paving,lanes),roadSections=sectionScans(kit,road,design,paving,lanes);
  const skin=pictures ? undefined : landSkin(ground,design,settings);
  const scan=kit.surfaces?.asphalt;
  const outline=!pictures && sites!.measured && scan ? base?.paving : undefined;
  // Shuffling the objects, density or roadside must not recarve a mountain pass, and neither must a colour.
  const details=sideStreets(kit,pictures?.details,settings,!!design);
  const key=JSON.stringify([{...settings,cover:undefined,cliff:undefined},!!skin?.cliff,skin?.layers.length,!!pictures,!!details?.length,!!outline]);
  // The next forest and the object picker both need a terrain query. Release the
  // old queries before planning, once the new surface has taken its brush bounds.
  const first=!cached;
  let changed=false;
  let local:ReturnType<typeof groundPatch>;
  if (surface || cached?.key!==key) {
    const raw=shapeTerrain(sites!,settings,skin,initialPaving(kit));
    const {mesh,asphalt}=pavedLand(raw,pictures || outline ? undefined : scan);
    if (stroke && !reset && cached?.key===key && cached.asphalt?.end===asphalt?.end) {
      local=groundPatch(cached.mesh,mesh,stroke,asphalt ? [asphalt.photo] : pictures?.tiles,asphalt ? Uint32Array.of(asphalt.end) : mesh.tileEnds,cached.photoBounds);
    }
    if (mesh.sculpted) mesh.sculpted=local ? {...mesh.sculpted,bounds:cached!.mesh.sculpted!.bounds}
      : prepareBrush(mesh.sculpted,mesh.positions,mesh.triangles);
    cached={mesh,asphalt,key,rails:railPanels(sites!,mesh,bank),change:design ? undefined : heightChange(sites!,mesh),preview:sceneryPreview(sites!,mesh,bank,kit.cutouts)};
    if (placer?.mesh!==mesh) placer=undefined;
    if (sower?.mesh!==mesh) sower=undefined;
    changed=true;
  }
  const {mesh,change,asphalt}=cached;
  // Planning the scenery and reading the pictures takes as long again as the land itself.
  if (net) rise(net);
  if (first) {
    // A movement during shaping may have superseded the first hidden scene.
    await new Promise<void>(resolve=>setTimeout(resolve,0));
    if (discardFirst(ticket)) return;
  }
  const verges=changed ? mesh.verges.map(v=>mesh.bay?.open && v.name==="morocco_bay_open"
    ? coastalWater(mesh.bay,mesh) : v) : undefined;
  // Geometry-dependent switches have already been applied by terrainSites. Keep all other
  // layers ready for local visibility changes, including those hidden in a reopened layout.
  const placed=placedDesign(sites!,design);
  if (verges) verges.push(...sideShells(secondaryWorks(kit),sites!,mesh));
  if (details?.length && verges) {
    const parts=pavementDetails(details,change,sites!.limit,initialRoad(kit));
    if (parts.length) verges.push({name:"Pavement detail",parts,collision:false,paintable:true});
  }
  const items=initialScenery(kit,resources?.scenery,design,placed ? cached.preview({...placed,hidden:undefined},previewCapacity(memoryGb,sites!,mesh,skin,road)) : [],change,sites);
  const room=fit && sites.verges?.rows.some(r=>Number.isFinite(r.room)) ? Float32Array.from(sites.verges.rows,r=>r.room) : undefined;
  const report=surface && {room,designLines:design && kit.roads?.[design.world]?.bare?.lines,rails:cached.rails.fits,barriers:cached.rails.sections,edges:sectionEdges(surface,sites,!design && resources?.scenery ? initialEdges(kit,sites.points) : undefined)};
  if (shells) fixedLights=reflectionLights(shells,course);
  if (planted?.items!==items) {
    const all=sitesOf(items);
    planted={view:fittedKit(kit,items),turn:(planted?.turn ?? 0)+1,items,all,seen:standings(items,all,sites!,mesh,bank),shown:[],feet:[],built:[]};
  } else if (changed) {
    // A changed ground can affect the height of a picked object even if the
    // distribution stayed the same. Preserve its selection number.
    planted.seen=standings(items,planted.all,sites!,mesh,bank);
  }
  if (first) {
    // Listen for a completed Layout edit before making a second copy of every object.
    await new Promise<void>(resolve=>setTimeout(resolve,0));
    if (discardFirst(ticket)) return;
  }
  const view=planted!.view,sown=sow(true)!, {packet}=sown;
  const models:ModelBank={}, shapes:TerrainResult["shapes"]={};
  const sky=panorama(design?.world);
  const needed=new Set<string>();
  const request=(key?:string)=>{
    if (key && key!=="lens" && !key.startsWith("title_") && !sentSheets.has(key)) needed.add(key);
  };
  request(sky);
  if (lane) {
    const pit=road?.pit ?? "pit";
    request(pit); request(pit+"_nm");
  }
  request(road?.texture);
  request(road?.normal);
  for (const tile of roadSections?.tiles ?? []) { request(tile.texture); request(tile.normal); }
  for (const paint of road?.pictures ?? []) { request(paint.texture); request(paint.normalMap); }
  const photos=asphalt ? [asphalt.photo] : pictures?.tiles;
  for (const photo of photos ?? []) request(photo?.texture);
  if (streets) for (const tile of road?.variants ?? []) { request(tile.texture); request(tile.normal); }
  for (const tile of skin?.layers ?? []) { request(tile.texture); request(tile.normal); }
  request(skin?.base?.texture);
  request(skin?.base?.normal);
  request(skin?.cliff?.texture);
  request(skin?.cliff?.normal);
  // Only new meshes and their original full-sized sheets cross to the renderer. The placement
  // matrices and masks change with a layer switch, the model data is shared across edits.
  const transfer=carried(sown);
  function geometry(parts:Part[]) {
    for (const {position,normal,uv,indices,material} of parts) {
      for (const name of previewKeys(material)) request(name);
      transfer.push(position.buffer,normal.buffer,uv.buffer,indices.buffer);
    }
  }
  for (const {parts} of shells ?? []) geometry(parts);
  // The cached strips support future placements. Copy only on a terrain
  // change and keep the worker's buffers attached when posting the result.
  const frays=new Map<string,Paint>();
  for (const {parts} of verges ?? []) for (const {material} of parts) {
    if (material.fringe) {
      if (!sentSheets.has(material.texture!)) frays.set(material.texture!,material);
      continue;
    }
    request(material.texture);
    request(material.normalMap);
  }
  // Also what the author has cleared. It can come back by a change of objects alone, which brings no models.
  const keys=packet.batches.map(p=>p.key);
  for (const p of items) if (!p.hidden) keys.push(p.key);
  const update=sentModels.changed(view.models,keys,shapes);
  for (const key of update.fresh) {
    const parts=modelParts(view,key,"preview");
    geometry(parts);
    models[key]={parts,plant:plantOf(key,view.models[key])};
  }
  const scans:Scans={},levels:Record<string,PictureLevel>={};
  const sheets=new Set((photos ?? []).map(view=>view?.texture));
  // Only terrain photographs can also supply pavement. Keep the markings' own atlases full size.
  for (const {texture} of road?.pictures ?? []) if (texture && /^(survey_picture|street_blocks)_/.test(texture)) sheets.add(texture);
  const images=Promise.all([...needed].map(async name=>{
    const small=sheets.has(name) && await overview(kit.sheets[name]);
    if (small) levels[name]=small.source;
    const bitmap=small ? small.bytes : await previewSheet(kit.sheets[name],name===sky);
    scans[name]=bitmap;
    transfer.push(bitmap);
  }));
  const tileEnds=asphalt ? Uint32Array.of(asphalt.end) : mesh.tileEnds;
  // Let image reads overlap the last mesh passes. Soil normals belong to the cached
  // surface. A lighting field created just for this draw can move to the page outright.
  const viewData:Landscape=local ? {...local,rim:mesh.rim} : {...mesh,...previewGround(mesh,photos,tileEnds)};
  cached.photoBounds=viewData.photoBounds;
  if ("normal" in viewData && !mesh.normal) transfer.push(viewData.normal.buffer);
  await images;
  await Promise.all([...frays].map(async ([name,{source,fringe}])=>{
    const {data,width,height}=await frayedSheet(kit.sheets[source!],fringe!);
    transfer.push(scans[name]=await createImageBitmap(new ImageData(data,width,height),{premultiplyAlpha:"none"}));
    sentSheets.add(name);
  }));
  if (first && discardFirst(ticket,scans)) return;
  update.accept();
  for (const key of needed) sentSheets.add(key);
  let sideRoads:TerrainResult["sideRoads"];
  if (sentPaving!==outline) {
    const atlas=outline && pavingAtlas(outline);
    if (atlas && scan) {
      const {texture,normal,metres,across=metres}=scan,mask=pavingUpload(atlas);
      sideRoads={mask,scan:{repeat:[across,metres],colour:kit.sheets[texture],normal:normal ? kit.sheets[normal] : undefined,down:true}};
      transfer.push(mask.pixels.buffer);
    } else sideRoads=null;
  }
  const viewMesh="positions" in viewData ? carryGround(viewData,transfer) : viewData;
  self.postMessage({...viewMesh,photos,tileEnds,sideRoads,streets,verges,report,...sown,models,shapes,reset,skin,road,roadSections,sky,lane,scans,levels,shells} satisfies TerrainResult,{transfer});
  sentPaving=outline;
  if (changed) await placeOwn();
}

let receiving:MessagePort|undefined;
let last:Promise<unknown>=Promise.resolve();
self.onmessage=({data}:MessageEvent<TerrainJob|ObjectJob|PaintJob|NetJob|CancelTerrain|{prepare:MessagePort}|StudioPacks>)=>{
  if ("models" in data) { library.hold(data); return; }
  if ("prepare" in data) {
    const port=receiving=data.prepare;
    port.onmessage=({data}:MessageEvent<TerrainPart>)=>{
      // A missed or failed prefetch uses the ordinary resource read when the drawing arrives.
      if (receiving===port) last=Promise.all([last,prepare(data).catch(()=>{})]);
    };
    return;
  }
  receiving?.close();
  receiving=undefined;
  if ("cancelTerrain" in data) { cancelled=data.cancelTerrain; return; }
  // One after the other: the objects stand on the land that was asked for before them.
  last=last.then(()=>"grid" in data ? rise(data) : "strew" in data ? paint(data) : "guests" in data ? furnish(data) : generate(data)).catch(()=>self.postMessage(null));
};
