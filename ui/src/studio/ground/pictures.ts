import {getResource,packResource,unpackResource} from "../files/resources";
import type {Kit,Paint,Part} from "../model";
import {patchPicture} from "../pictures";
import type {TerrainOptions} from "../landscape";
import type {HeightChange} from "../scenery";
import {normals} from "../terrainSkin";
import type {Footprint} from "../footprint";
import {withinLand} from "./trim";
import {sideDetails} from "./verge";
import {validSpan,type SideWorks} from "../measured/sideWorks";

/** Each marking follows the ground under its vertices, keeping its original paint offset. Pure. */
export function pavementDetails(parts:Part[],change?:HeightChange,limit?:Footprint,original?:Float32Array) {
  if (original) parts=sideDetails(parts,original);
  const kept=limit ? parts.flatMap(part=>withinLand(part,limit)) : parts;
  if (!change) return kept;
  return kept.map(part=>{
    const p=part.position;
    let position:Float32Array|undefined;
    for (let i=0;i<p.length;i+=3) {
      const dh=change(p[i],p[i+2]);
      if (!dh) continue;
      position ??= p.slice();
      position[i+1]+=dh;
    }
    return position ? {...part,position,normal:normals(position,part.indices)} : part;
  });
}

/** One world-space projection per surveyed tile. UV = (x,z) * scale + offset. */
export interface GroundImage {
  material:number;
  uv:[number,number,number,number];
  light?:Paint["light"];
}
export type Photo=GroundImage & {texture:string};
export const groundImage=(material:number)=>"survey_picture_"+material;
export interface GroundPictures {
  tiles:(GroundImage|null)[];
  sheets:Kit["sheets"];
  /** Destination, source and length in bytes for each compressed strip hidden beneath a road. */
  patches:Record<number,Uint32Array>;
  /** Mixed 4×4 path edges. Offsets after the end of the source DDS refer to this small bank. */
  blocks?:Record<number,Uint8Array>;
  details:Part[];
  works?:SideWorks;
}
interface Table {
  format:"ground";version:1|2;
  tiles:GroundPictures["tiles"];
  sheets:string[];
  patches:(number|[material:number,stripBytes:number])[];
  details:{vertices:number;material:Paint}[];
  works?:{first:number;spans:SideWorks["spans"]};
}

/** Keep the original compressed images and a sparse list of replacements under the road.
 * The road itself still samples the originals after a move. */
export function packPictures({tiles,sheets,patches,blocks,details,works}:GroundPictures):Blob {
  const keys=Object.keys(patches).map(Number);
  const parts=works ? details.concat(works.floors) : details;
  const info:Table={format:"ground",version:blocks || works ? 2 : 1,tiles,sheets:Object.keys(sheets).sort(),
    patches:keys.map(id=>blocks || works ? [id,patches[id].byteLength] : id),
    works:works && {first:details.length,spans:works.spans},
    details:parts.map(({position,material})=>({vertices:position.length/3,material}))};
  return packResource(info,[...info.sheets.map(name=>sheets[name]),
    ...keys.map(id=>new Blob([patches[id],blocks?.[id] ?? new Uint8Array()] as BlobPart[])),
    ...parts.map(({position,normal,uv,indices})=>new Blob([position,normal,uv,indices] as BlobPart[]))]);
}

const damaged=()=>new Error("This Blueprint has damaged ground pictures.");

/** Copy whole compressed blocks at their native mip level without recompressing neighbouring colours. */
async function patched(image:Blob,changes:Blob,stripBytes=changes.size) {
  if (!image || !Number.isSafeInteger(stripBytes) || stripBytes<0 || stripBytes>changes.size || stripBytes%12) throw damaged();
  const buffer=await changes.arrayBuffer(),strips=new Uint32Array(buffer,0,stripBytes/4);
  const blocks=stripBytes<buffer.byteLength ? new Uint8Array(buffer,stripBytes) : undefined;
  for (let k=0;k<strips.length;k+=3) {
    const to=strips[k],from=strips[k+1],n=strips[k+2];
    const limit=from<image.size ? image.size : image.size+(blocks?.length ?? 0);
    if (to+n>image.size || from+n>limit || !n || n>16) throw damaged();
  }
  return patchPicture(image,strips,blocks);
}

export async function decodePictures(blob:Blob) {
  const {info,parts}=await unpackResource<Table>(blob);
  if (info?.format!=="ground" || info.version!==1 && info.version!==2 || !Array.isArray(info.tiles) || !Array.isArray(info.sheets) ||
      !Array.isArray(info.patches) || !Array.isArray(info.details) ||
      parts.length!==info.sheets.length+info.patches.length+info.details.length) throw damaged();
  const sheets:Kit["sheets"]={};
  let at=0;
  for (const key of info.sheets) {
    if (!/^survey_(?:picture|detail)_\d+$/.test(key) || sheets[key]) throw damaged();
    sheets[key]=parts[at++];
  }
  const edited=new Map<number,string>();
  for (const entry of info.patches) {
    if (info.version===2 ? !Array.isArray(entry) || entry.length!==2 : typeof entry!=="number") throw damaged();
    const [value,stripBytes]=typeof entry==="number" ? [entry] : entry;
    if (!Number.isSafeInteger(value) || edited.has(value)) throw damaged();
    const key="survey_land_"+value;
    sheets[key]=await patched(sheets[groundImage(value)],parts[at++],stripBytes);
    edited.set(value,key);
  }
  const tiles=info.tiles.map((view):Photo|null=>{
    if (view===null) return null;
    const texture=edited.get(view.material) ?? groundImage(view.material);
    if (!Number.isSafeInteger(view.material) || !sheets[texture] || !Array.isArray(view.uv) ||
        view.uv.length!==4 || !view.uv.every(Number.isFinite)) throw damaged();
    return {...view,texture};
  });
  const details:Part[]=[];
  for (const {vertices:n,material} of info.details) {
    const buf=await parts[at++].arrayBuffer();
    if (!Number.isSafeInteger(n) || n<=0 || buf.byteLength<=32*n || (buf.byteLength-32*n)%12 ||
        !material || material.texture && !Object.hasOwn(sheets,material.texture)) throw damaged();
    const position=new Float32Array(buf,0,3*n),normal=new Float32Array(buf,12*n,3*n);
    const uv=new Float32Array(buf,24*n,2*n),indices=new Uint32Array(buf,32*n);
    if (indices.some(i=>i>=n) || position.some(v=>!Number.isFinite(v))) throw damaged();
    details.push({position,normal,uv,indices,material});
  }
  let works:SideWorks|undefined;
  if (info.works!==undefined) {
    const {first,spans}=info.works ?? {};
    if (info.version!==2 || !Number.isSafeInteger(first) || first<0 || first>=details.length ||
        !Array.isArray(spans) || !spans.every(validSpan)) throw damaged();
    works={floors:details.splice(first),spans};
  }
  return {tiles,details,sheets,works};
}

type Pictures=Awaited<ReturnType<typeof decodePictures>>;
const attached=new WeakMap<Kit,{id:string;pictures:Pictures}>();

/** Share one immutable set of images and road details across design and brush changes in a worker. */
export async function attachPictures(kit:Kit,id?:string,read=getResource) {
  const old=attached.get(kit);
  if (old?.id===id) return;
  const pictures=id && await decodePictures(await read(id));
  if (old) for (const key of Object.keys(old.pictures.sheets)) delete kit.sheets[key];
  if (!id || !pictures) { attached.delete(kit); return; }
  Object.assign(kit.sheets,pictures.sheets);
  attached.set(kit,{id,pictures});
}

export function pictureSet(kit:Kit,id?:string) {
  if (!id) return;
  const set=attached.get(kit);
  if (set?.id!==id) throw new Error("Open the Blueprint ZIP to restore its ground pictures.");
  return set.pictures;
}

/** The picture and side road markings form the initial ground cover. Pure. */
export const initialCover=(settings:TerrainOptions,designed:boolean)=>!designed && !("enabled" in settings) && !settings.cover;

export function coverPhotos(kit:Kit,id:string|undefined,settings:TerrainOptions,designed:boolean) {
  if (initialCover(settings,designed)) return pictureSet(kit,id);
}

/** Project each photo on exactly its own triangles. Compact indices once per image since a
 * far-away vertex or an identical grip on the next tile cannot select the source material. Pure. */
export function photoParts(top:Part,ends:Uint32Array,tiles:(Photo|null)[]):Part[] {
  if (tiles.length!==ends.length || ends.at(-1)!==top.indices.length) throw damaged();
  const parts:Part[]=[],local=new Uint32Array(top.position.length/3);
  for (let j=0,start=0;j<ends.length;start=ends[j++]) {
    const end=ends[j],photo=tiles[j];
    if (end===start) continue;
    const faces=top.indices.subarray(start,end),grip=top.grip?.subarray(start/3,end/3);
    if (!photo) { parts.push({...top,indices:faces,grip}); continue; }
    const indices=new Uint32Array(faces.length),used:number[]=[];
    for (let k=0;k<faces.length;k++) {
      const source=faces[k];
      indices[k]=(local[source] ||= used.push(source))-1;
    }
    const position=new Float32Array(used.length*3),normal=new Float32Array(used.length*3),uv=new Float32Array(used.length*2);
    const [u,v,x,z]=photo.uv;
    for (let i=0;i<used.length;i++) {
      const source=used[i];
      local[source]=0;
      for (let n=0;n<3;n++) {
        position[3*i+n]=top.position[3*source+n];
        normal[3*i+n]=top.normal[3*source+n];
      }
      uv[2*i]=position[3*i]*u+x;
      uv[2*i+1]=position[3*i+2]*v+z;
    }
    parts.push({position,normal,uv,indices,grip,material:{name:"Terrain "+j,texture:photo.texture,light:photo.light}});
  }
  return parts;
}
