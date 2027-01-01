import type {FastDesign} from "../fastDesign";
import {getResource,packResource,unpackResource} from "../files/resources";
import {decodePictures,initialCover} from "../ground/pictures";
import {generatedTerrain,type TerrainOptions} from "../landscape";
import type {SideWorks} from "./sideWorks";
import type {Kit,Paint,Part} from "../model";
import {streetSheet} from "../pictures";
import type {RoadLook} from "../roadLook";

export type StreetPaint=Paint & {marking?:boolean};
interface Palette {format:"road";version:1|2;paints:StreetPaint[];sheets:string[]}

/** Paving and line images are immutable, and referenced by every section using them. Pure. */
export function packRoadPictures(paints:StreetPaint[],sheets:Kit["sheets"],pavement?:Blob) {
  const keys=Object.keys(sheets).sort();
  const parts=keys.map(k=>sheets[k]);
  if (pavement) parts.push(pavement);
  return packResource<Palette>({format:"road",version:pavement ? 2 : 1,paints,sheets:keys},parts);
}

const damaged=()=>new Error("This Blueprint has damaged road pictures.");
async function decode(blob:Blob,kit:Kit) {
  const {info,parts}=await unpackResource<Palette>(blob);
  if (info?.format!=="road" || info.version!==1 && info.version!==2 || !Array.isArray(info.paints) ||
    !info.paints.length && info.version===1 || info.paints.length>65535 || !Array.isArray(info.sheets) ||
    info.sheets.length+Number(info.version===2)!==parts.length) throw damaged();
  const sheets:Kit["sheets"]={},required=new Set<string>();
  for (const [i,key] of info.sheets.entries()) {
    if (!/^street_image_\d+$/.test(key) || sheets[key]) throw damaged();
    sheets[key]=parts[i];
  }
  for (const paint of info.paints) {
    if (!paint || typeof paint.name!=="string" || paint.light && (!Array.isArray(paint.light) ||
      paint.light.length!==4 || !paint.light.every(Number.isFinite))) throw damaged();
    for (const key of [paint.texture,paint.normalMap]) {
      if (key===undefined) continue;
      if (Object.hasOwn(sheets,key)) continue;
      if (typeof key!=="string" || !/^survey_picture_\d+$/.test(key)) throw damaged();
      required.add(key);
    }
  }
  // The full tile and the street's own blocks must have different keys. Studio can
  // open a blueprint with or without the large sheets while retaining its palette.
  const name=(key?:string)=>key?.replace(/^survey_picture_/,"street_blocks_");
  let details:Part[]=[];
  let works:SideWorks|undefined;
  if (info.version===2) {
    const road=await decodePictures(parts.at(-1)!);
    if (road.tiles.length) throw damaged();
    details=road.details;
    works=road.works;
    for (const [key,image] of Object.entries(road.sheets)) {
      if (key.startsWith("survey_picture_") && required.has(key)) sheets[name(key)!]=streetSheet(image);
      else if (key.startsWith("survey_detail_")) sheets[key]=image;
      else throw damaged();
    }
  }
  const originals=[...required];
  const compact=originals.every(k=>!!sheets[name(k)!]) ? info.paints.map(p=>({...p,texture:name(p.texture),normalMap:name(p.normalMap)})) : undefined;
  const paints=()=>originals.every(k=>Object.hasOwn(kit.sheets,k)) ? info.paints : compact;
  return {paints,sheets,details,works};
}

type Drawing=Awaited<ReturnType<typeof decode>>;
const attached=new WeakMap<object,{id:string;drawing:Drawing}>();
const active=(design?:FastDesign,look?:RoadLook)=>!design && !look?.surface && !look?.colour;

/** Attach the palette to this worker's normal kit. Keep it across design changes so
 * removing a design restores the exact surface without another disk read. */
export async function attachRoad(kit:Kit,id?:string,design?:FastDesign,_look?:RoadLook,read=getResource) {
  const old=attached.get(kit);
  if (old?.id===id) return;
  // Replacing the main road's asphalt leaves paint on the side streets.
  const drawing=id && !generatedTerrain(design) && await decode(await read(id),kit);
  if (old) for (const key of Object.keys(old.drawing.sheets)) delete kit.sheets[key];
  if (!id || !drawing) { attached.delete(kit); return; }
  Object.assign(kit.sheets,drawing.sheets);
  attached.set(kit,{id,drawing});
}

/** An explicit paving or a design always takes the place of the underlying pictures. Pure. */
export function streetPictures(kit:object,design?:FastDesign,look?:RoadLook) {
  if (!active(design,look)) return;
  const paints=attached.get(kit)?.drawing.paints();
  if (paints?.length) return paints;
}

/** Earlier projects stored the same detail parts with the terrain pictures. Pure. */
export function sideStreets(kit:Kit,previous:Part[]|undefined,settings:TerrainOptions,designed:boolean) {
  if (!initialCover(settings,designed)) return;
  return previous?.length ? previous : attached.get(kit)?.drawing.details;
}

/** Bridges and tunnels fill cuts in measured terrain even under a different paint or design. Pure. */
export const secondaryWorks=(kit:Kit)=>attached.get(kit)?.drawing.works;
