import {collisionBytes,hullsOf} from "./hulls";
import {fitted} from "../designShells";
import {modelParts,type Kit,type Mesh,type Paint,type Part} from "../model";
import {roadGroups,type Paving} from "../streetPaving";
import {scanned,type RoadTile} from "../terrainSkin";
import {isLap, trace, type Layout} from "../layout";
import {measuredTerrain,terrainFor} from "../landscape";
import {roadMesh, STRIPS} from "../pavement";
import {roadFinishes,tangents} from "../measured/finishes";
import {profile} from "../profile";
import {courseSurface} from "../courseSurface";
import type {FastDesign} from "../fastDesign";
import {heightChange, placedDesign, previewCapacity, scenery, type Ground, type HeightChange} from "../scenery";
import {clearOf, sitesOf, type Gone} from "../objects/generated";
import {missingModels, placeObjects} from "../objects/place";
import {fittedKit} from "../objects/conform";
import {initialPaving,initialRoad,initialRoom,initialScenery} from "../objects/initial";
import {packScenery, shadowField} from "../sceneryBatches";
import {railModel, worldModels} from "../sceneryCatalog";
import {railPanels} from "../brush/railPanels";
import {pitSurface, shapeTerrain, terrainSites} from "../terrain";
import {groundParts} from "./terrain";
import {paintedLand,paintedRunoffs,reached} from "../ground/pieces";
import {coverPhotos,pavementDetails,photoParts} from "../ground/pictures";
import {asphaltTile,pavedLand} from "../ground/paving";
import {secondaryWorks,sideStreets} from "../measured/roadPictures";
import {sideShells} from "../measured/sideWorks";
import {landSkin} from "../terrainPalette";
import {mostLanes} from "../lanes";
import {roadTile} from "../roadLook";
import {roadAppearance,roadMarkings,sectionScans,sectionTiles,type SectionScans} from "../roadSections";
import {gridPaint,picturedRoad} from "../measured/roadParts";

export {decodeBytes,type Kit,type Mesh,type Part,type Paint} from "../model";
export type Textures=Map<string,Uint8Array<ArrayBuffer>>;
export type Scene=ReturnType<typeof trackScene>;

/** The atlas U axis runs across the bank. Use the same chord as courseNormals. Pure. */
function roadTangents(p:Float32Array) {
  const result=new Float32Array(p.length/3*4);
  for (let i=0;i<p.length/3;i++) {
    const j=i%(STRIPS+1),a=3*(j===0 ? i : i-1),b=3*(j===STRIPS ? i : i+1);
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],len=Math.hypot(x,y,z)||1;
    result[4*i]=x/len; result[4*i+1]=y/len; result[4*i+2]=z/len; result[4*i+3]=1;
  }
  return result;
}

/** Keep the same vertices, normals and continuous UVs at every change of finish.
 * Slice just the rows used by the run, including its shared transverse seams. Pure. */
function streetParts(deck:ReturnType<typeof roadMesh>,tile?:RoadTile,runs?:Paving[],extra?:SectionScans):Part[] {
  const lighting=(t?:RoadTile)=>({wet:t?.wet,emissive:t?.emissive ? [1.15,1.15,1.3] : undefined});
  const asphalt:Paint={...tile ? scanned(tile) : {texture:"road"},name:"Asphalt",...lighting(tile)};
  const overrides=extra?.tiles.map(t=>({...scanned(t),...lighting(t)}));
  const variants=tile?.variants?.map(({texture,normal,name=texture})=>({name,texture,normalMap:normal,wet:tile.wet}));
  // Redrawing every section can leave the import palette attached without any picture faces.
  const paints=[asphalt,...tile?.pictures ?? variants ?? [],...overrides ?? []];
  const sortedRuns=variants && runs || [];
  const single=!extra && sortedRuns.length<=1;
  const relief=tile?.normal || extra?.tiles.some(t=>t.normal);
  if (deck.facets) {
    if (tile?.pictures && deck.facets.picture) return picturedRoad(deck.facets,tile.pictures,asphalt,extra,overrides);
    const {position,normal,uv,indices,grip}=deck.facets;
    const base={position,normal,uv,tangent:relief ? tangents(deck.facets) : undefined};
    if (single) return [{...base,indices,grip,material:asphalt}];
    const sorted=roadFinishes(deck.facets,sortedRuns,extra);
    return sorted.groups.map(({start,count,finish})=>({...base,indices:sorted.indices.subarray(start,start+count),
      grip:sorted.grip.subarray(start/3,(start+count)/3),material:paints[finish]}));
  }
  const tangent=relief ? roadTangents(deck.position) : undefined;
  if (single) return [{...deck,material:asphalt,tangent}];
  return roadGroups(deck.stations,deck.ends,sortedRuns,extra).map(({start,count,first,last,finish})=>{
    const a=first*(STRIPS+1),b=(last+1)*(STRIPS+1);
    return {position:deck.position.subarray(a*3,b*3),normal:deck.normal.subarray(a*3,b*3),
      uv:deck.uv.subarray(a*2,b*2),tangent:tangent?.subarray(a*4,b*4),
      indices:deck.indices.subarray(start,start+count).map(i=>i-a),material:paints[finish]};
  });
}

type Format="ac"|"glb";
type Sites=ReturnType<typeof terrainSites>;

/** The extra asphalt of a pit lane beside the road. Pure. */
function pitLane(sites:Sites,kit:Kit,tile?:RoadTile):Mesh[] {
  const lane=pitSurface(sites);
  if (!lane) return [];
  const pit=tile?.pit ?? "pit", material:Paint=kit.sheets[pit] ? {name:"Pit paving",texture:pit,normalMap:pit+"_nm"} : {name:"Pit paving",colour:[.24,.23,.22,1]};
  return [{name:"Pit lane",parts:[{...lane,material}]}];
}

/** Everything that a design and the author place on the ground, one mesh per model with all its places. Pure. */
function placed(sites:Sites,land:Ground,design:FastDesign|undefined,{objects,resources,...gone}:Gone & Pick<Layout,"objects"|"resources">,kit:Kit,memoryGb:number,format:Format,change?:HeightChange) {
  const lost=objects ? missingModels(objects,kit.models) : [];
  if (lost.length) throw new Error("The library no longer has "+lost.join(", ")+". Import it again or delete its objects before exporting.");
  const skin=design && kit.ground?.[design.world], tile=design && kit.roads?.[design.world];
  const own=placedDesign(sites,design), wall=sites.facilities?.kit?.wall;
  const planned=initialScenery(kit,resources?.scenery,design,own ? scenery(sites,land,own,kit.models,previewCapacity(memoryGb,sites,land,skin,tile),kit.cutouts) : [],change,sites);
  const kept=clearOf(planned,sitesOf(planned),{objects,...gone},kit.models);
  const items=kept.concat(railPanels(sites,land,kit.models).items,objects ? placeObjects(objects,sites,land,kit.models,change).items : []);
  kit=fittedKit(kit,items);
  const {batches,count}=packScenery(items,kit.models), guards=format==="ac" ? items.filter(p=>p.guard) : [];
  const meshes=batches.map(({key,matrices,cells}):Mesh=>{
    // The rooms behind windows belong to the design. A house of another one gets panes that shine by themselves, as in Blender.
    const model=kit.models[key], live=!!design && worldModels(design.world).has(key);
    const parts=modelParts(kit,key,model?.windows && !live ? "glb" : format);
    if (format==="ac" && key.startsWith("orbit/")) {
      // These landmarks can lie far beyond the terrain. A small rock at the edge of a
      // kilometre-wide belt would never load at its normal prop draw distance.
      for (const cell of cells) {
        const {d,h}=sites.nearest(cell.x,cell.z);
        cell.minRange=Math.hypot(d,h-cell.h)+300;
      }
    }
    const windows=live && model?.windows && model.origin ? {id:model.windows.id,origin:model.origin} : undefined;
    return {name:model?.guest?.name || key || "Foundation",solid:model?.guest?.solid,hulls:format==="ac" ? hullsOf(model) : undefined,
      matrices,cells,parts,windows,barrier:key===wall || !!design && railModel(key,design.world)};
  });
  const walls=format==="ac" ? meshes.reduce((n,m)=>n+collisionBytes(m),0) : 0;
  if (walls>Math.min(memoryGb*1024**3/4,2**30)) {
    throw new Error("The objects that cars can hit are too detailed for this export. Place fewer of them, import them again without collision, or increase the memory setting.");
  }
  return {items,meshes,count,guardKeys:new Set(guards.map(p=>p.key)),guardLinks:guards.map(p=>p.guard!)};
}

/** Rebuild the saved recipe in world metres, independent of selection, view options and camera LOD. Pure. */
export function trackScene(plan:Layout,kit:Kit,memoryGb:number,format:Format="ac") {
  const road=trace(plan);
  if (!road.length) throw new Error("Draw a road before exporting.");
  const surface=courseSurface(plan,road,profile(plan,road));
  const settings=terrainFor(plan);
  const design=plan.fastDesign;
  const lanes=mostLanes(plan), tile=roadTile(kit,design,plan.paving,lanes);
  const pavingLook=roadAppearance(plan), extra=sectionScans(kit,tile,design,pavingLook,lanes);
  const deck=roadMesh(surface,{memoryGb},tile?.metres,undefined,tile?.across,tile?.span,sectionTiles(extra));
  const photos=coverPhotos(kit,plan.resources?.ground,settings,!!design);
  const skin=photos ? undefined : landSkin(kit.ground,design,settings);
  const sites=terrainSites(surface,settings.width,design,plan.sculpt,measuredTerrain(plan),
    !("enabled" in settings) && !!settings.widthEdited,plan.resources?.scenery ? initialRoom(kit,surface,design) : undefined);
  const land=shapeTerrain(sites,settings,skin,initialPaving(kit));
  const change=design ? undefined : heightChange(sites,land);
  const {items,meshes:models,...rest}=placed(sites,land,design,{objects:plan.objects,cleared:plan.cleared,noStand:plan.looks?.noStand,resources:plan.resources},kit,memoryGb,format,change);
  const paving=format==="ac" && !photos ? measuredTerrain(plan)?.paving : undefined,scan=kit.surfaces?.asphalt;
  const base=paving?.length && scan ? {paving,tile:asphaltTile(scan)} : undefined;
  const paved=pavedLand(land,photos || paving ? undefined : scan);
  const {parts:[top,...cliffs],asphalt}=groundParts(paved.mesh,sites.bounds,skin,format==="ac",plan.ground,paved.asphalt,base?.paving);
  // Blender has no shader that mixes textures by a picture, so the paint only goes to AC.
  const pictures=photos && land.tileEnds ? photoParts(top,land.tileEnds,photos.tiles) : undefined;
  const painted=format==="ac" && !pictures ? paintedLand(top,plan.ground,sites.bounds,kit.paints ?? {},top.material.layers?.tiles,base) : undefined;
  const meshes:Mesh[]=[
    {name:"Road",parts:streetParts(deck,tile,sites.streets,extra)},
    {name:"Terrain",parts:pictures ? [] : [...painted?.parts ?? [top],...cliffs],
      surface:settings.form==="desert" ? "gravel" : "grass"},
  ];
  // The generated picture of the road, without scans, has its lines in it.
  const {strips:lines,details:markings}=roadMarkings(deck,tile,pavingLook,lanes,isLap(plan));
  lines.push(...markings);
  if (lines.length) meshes.push({name:"road_lines",parts:lines,collision:false});
  const course=sites.course;
  if (land.hull) meshes.push({name:"Deck hull",parts:[land.hull],collision:false});
  meshes.push(...pitLane(sites,kit,tile));
  const shown=land.verges.filter(m=>!m.layer || !design?.hidden?.includes(m.layer));
  // Where the brush went on, its own rim is the border.
  const visible=format==="ac" ? shown.flatMap(m=>{
    if (!m.fringe) return [m];
    const parts=m.parts.map(part=>({...part,indices:reached(part.position,part.indices,plan.ground)[1]})).filter(part=>part.indices.length);
    return parts.length ? [{...m,parts}] : [];
  }) : shown;
  // The planet shader multiplies a pale detail map by the terrain colours.
  // The runoff has no vertex colours. Export its unmodified scan separately.
  if (land.tint) for (const mesh of visible) if (mesh.surface==="gravel") {
    // Several facets of a kerb can share one material.
    for (const part of mesh.parts) {
      const {material}=part;
      if (material.texture) part.material={...material,source:material.texture,texture:material.name};
    }
  }
  // Both full photos and the asphalt scan are ground the author can paint over.
  const scans=pictures ?? (asphalt && [asphalt]);
  const paintable=scans ? [{...meshes[1],parts:scans,paintable:true},...visible] : visible;
  const rims=format==="ac" ? paintedRunoffs(paintable,plan.ground,sites.bounds,kit.paints ?? {}) : undefined;
  if (scans) meshes[1].parts.push(...rims?.meshes[0].parts ?? scans);
  meshes.push(...sideShells(secondaryWorks(kit),sites,land));
  const details=sideStreets(kit,photos?.details,settings,!!design);
  if (details?.length) {
    const parts=pavementDetails(details,change,sites.limit,initialRoad(kit));
    if (parts.length) meshes.push({name:"Pavement detail",parts,collision:false});
  }
  meshes.push(...rims?.meshes.slice(scans ? 1 : 0) ?? visible,...fitted(sites.facilities,kit.shells),...models);
  return {meshes,painted,rims,plan,deck,surface,course,tile:tile?.metres ?? 16,closed:isLap(plan),distances:land.distances,...rest,
    gridPaint:gridPaint(deck.facets,tile),bounds:sites.bounds,shadows:shadowField(items,sites.bounds)};
}
