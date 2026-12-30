import type {GroundScan} from "./ground/library";
import {unzlibSync} from "fflate";
import {stands} from "../designCatalog";
import {normals,type Dye,type GroundKit,type RoadKit,type RoadTile,type SurfaceTile} from "./terrainSkin";
import type {Pave} from "./roadLook";
import type {ModelSize} from "./sceneryCatalog";
import type {ShellKit} from "./designShells";
import type {InstanceCell} from "./sceneryBatches";

interface RoomStyle {grid:boolean;share:number}
export interface Kit {
  /** ready, guest: a model of the library that the author placed. Its parts are unpacked already (objects/glbModel.ts). */
  models:Record<string,ModelSize & {parts:PackedPart[];windows?:PackedPart & {id:number;windows:RoomStyle};
    /** Terrain-following geometry. An anchor can be outside the visible part after trimming. */
    conform?:{radius:number;road?:Float32Array; anchors:{x:number;h:number;z:number;yaw:number;scale:number}[]};
    ready?:Part[];hulls?:Hulls;guest?:{name:string;solid:boolean;building:boolean;missing:boolean;vehicle?:boolean;vegetation?:boolean}}>;
  sheets:Record<string,Blob>;
  /** One bit per texel of a shared leaf card, in UV row order. */
  cutouts?:Record<string,{width:number;height:number;data:string}>;
  /** What the texture brush painted with, by its id in the Library. */
  paints?:Record<string,GroundScan>;
  ground?:GroundKit;
  roads?:RoadKit;
  /** Pavings without lines, for the author to choose from. */
  surfaces?:Partial<Record<Pave,RoadTile>>;
  shells?:ShellKit;
}

/** A temporary geometry key, never a saved model ID. */
export const fittedKey=(key:string)=>key.startsWith("@land/");

/** plant: the species of one that TreeFX draws in AC. */
export type ModelBank=Record<string,{parts:Part[];plant?:string}>;

export interface Paint {
  name:string; colour?:number[]; texture?:string; cutout?:boolean; transparent?:boolean; normalMap?:string; wet?:boolean; emissive?:number[];
  /** A painted wall combines a colour chip with detail and a neutral specular sheet. */
  facade?:{chip:string;matte:string;tint:number[]};
  alphaRef?:number; foliage?:boolean;
  /** Ambient, diffuse, specular and exponent for an authored material. */
  light?:readonly [number,number,number,number];
  /** Cut a lit pattern out of the lit wall, or light the whole lens of a lamp. */
  night?:{kind:"windows"|"pane"|"lamp"|"emissive";mask?:string};
  /** One source sheet can supply the original roadside colour and a neutral terrain detail. */
  source?:string;
  dye?:Dye;
  /** The scan ends in a ragged rim across a strip of this width. metres: how much the scan covers. */
  fringe?:{width:number;metres:readonly [number,number]};
  /** A tiled base and a transparent crest texture, moving independently of the object. */
  flow?:{kind:"water"|"foam";waves:string};
  openSea?:boolean;
  sea?:boolean;
  windows?:RoomStyle;
  /** mask: the picture of its shares, where it is not that of the whole land. */
  layers?:{width:number;height:number;tiles:SurfaceTile[];mask?:string};
}
export interface Part {
  position:Float32Array; normal:Float32Array; uv:Float32Array; indices:Uint32Array; material:Paint;
  /** One wheel surface per triangle, independent of the picture and of the vertex height. */
  grip?:Uint8Array;
  tangent?:Float32Array; weights?:Float32Array; tint?:Uint8Array;
  /** Faces of the same vertices that another part draws. The picture of the land covers them, so its rim has their rock. */
  walls?:Uint32Array;
}
export type Surface="road"|"kerb"|"grass"|"gravel";
/** Optional collision shapes on an editable model, in the same frame as the visible parts. */
export interface Hulls {wall?:Part[]; kerb?:Part[]; gravel?:Part[]}
export interface Mesh {
  hulls?:Hulls;
  name:string; parts:Part[]; matrices?:Float32Array; cells?:InstanceCell[];
  windows?:{id:number;origin:number[]};
  /** Places of lamps within a fitted shell, each with an optional colour behind it. */
  reflections?:number[][];
  barrier?:boolean; collision?:boolean; surface?:Surface; invisible?:boolean;
  /** Cars hit every face of it at each of its places. */
  solid?:boolean;
}
export interface PackedPart extends Paint {vertices:number; data:string}
export function decodeBytes(data:string) {
  const raw=atob(data), bytes=new Uint8Array(raw.length);
  for (let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
  return bytes;
}

/** Decode the original indexed geometry only for models in this layout. Pure. */
export function decode({data,vertices,...material}:PackedPart):Part {
  const bytes=unzlibSync(decodeBytes(data));
  const floats=new Float32Array(bytes.buffer,bytes.byteOffset,vertices*8);
  const position=new Float32Array(vertices*3), normal=new Float32Array(vertices*3), uv=new Float32Array(vertices*2);
  for (let i=0;i<vertices;i++) {
    for (let j=0;j<3;j++) {
      position[3*i+j]=floats[8*i+j];
      normal[3*i+j]=floats[8*i+3+j];
    }
    uv[2*i]=floats[8*i+6];
    uv[2*i+1]=floats[8*i+7];
  }
  const indices=new Uint32Array(bytes.buffer,bytes.byteOffset+vertices*32,(bytes.byteLength-vertices*32)/4);
  return {position,normal,uv,indices,material};
}

/** Fast Design places a centred unit box under hillside houses with a shallow foundation. Pure. */
function podium():Part {
  const position=Float32Array.from([-1,-1,-1, 1,-1,-1, 1,1,-1, -1,1,-1, -1,-1,1, 1,-1,1, 1,1,1, -1,1,1],x=>x/2);
  const indices=Uint32Array.of(0,2,1,0,3,2, 4,5,6,4,6,7, 0,4,7,0,7,3, 1,2,6,1,6,5, 0,1,5,0,5,4, 3,7,6,3,6,2);
  return {position,indices,normal:normals(position,indices),uv:new Float32Array(16),
    material:{name:"Foundation",colour:[.26,.23,.21,1]}};
}

/** Blender has no simulation clock. Keep a stable selection of lit panes
 * on one independently editable emissive material per type of light. Pure. */
function litRooms(part:Part,id:number,{grid,share}:RoomStyle):Part[] {
  const warm:number[]=[],cool:number[]=[];
  const seed=1+(id*73+(id*id%101)*31)%256;
  for (let k=0;k<part.indices.length;k+=3) {
    const room=Math.floor(part.uv[2*part.indices[k]]);
    const h=((room+7)*seed+(room*room+11)*13)%257;
    if (h>=share) continue;
    const target=grid && h%5===1 ? cool : warm;
    target.push(part.indices[k],part.indices[k+1],part.indices[k+2]);
  }
  const result:Part[]=[];
  for (const list of [warm,cool]) if (list.length) {
    const emissive=list===warm ? [1,.58,.24] : [.62,.85,1];
    result.push({...part,indices:Uint32Array.from(list),material:{
      name:list===warm ? "Warm windows" : "Cool windows",colour:[.09,.07,.05,1],emissive,
    }});
  }
  return result;
}

/** Preview, Blender and AC use one original indexed mesh and material set per model. Pure. */
export function modelParts(kit:Kit,key:string,format:"ac"|"glb"|"preview"="ac") {
  if (!key) return [podium()];
  const {ready}=kit.models[key];
  // The view hands its copy over to the page.
  if (ready) return format!=="preview" ? ready : ready.map(p=>({...p,position:p.position.slice(),normal:p.normal.slice(),uv:p.uv.slice(),indices:p.indices.slice()}));
  const parts=kit.models[key].parts.map(decode);
  const glass=kit.models[key].windows;
  if (glass && format!=="ac") {
    const pane=decode(glass);
    if (format==="preview") parts.push(pane);
    else parts.push(...litRooms(pane,glass.id,glass.windows));
  }
  if (key==="alpine_grandstand" || key==="beco_grandstand") for (const part of parts) {
    if (part.material.name==="banner") part.material={name:"Grandstand",texture:"title_stand"};
  }
  // The others name the track in the colour of their design's gates, on a board with lamps of its own.
  const style=(["amalfi","halong","medina","norway","redwood","touge"] as const).find(s=>stands[s]===key);
  if (style) for (const part of parts) {
    if (part.material.name==="banner") part.material={name:"Grandstand",texture:"title_stand_"+style,emissive:[.4,.37,.3]};
  }
  return parts;
}
