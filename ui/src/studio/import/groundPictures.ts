import {groundImage,type GroundImage,type GroundPictures} from "../ground/pictures";
import {pavingAt} from "../ground/pavingMask";
import {edgeMaterial} from "../ground/verge";
import type {Part} from "../model";
import type {RoadGuide} from "../road";
import type {TrackSource} from "./files";
import type {Footprint} from "./footprint";
import {TILED} from "./horizon";
import {STRIDE,type Kn5} from "./kn5Read";
import {roadDetails} from "./roadDetails";
import {blockLayout} from "../pictures";
import {materialsOf,SceneBuild} from "./sceneBuild";
import {localPart,type SceneMesh} from "./sceneModels";
import {sideWorks,type BuiltWorks} from "./sideWorks";

// The generator phases its 256 m square images in world coordinates with a guard ring.
const TILE=256;
type UV=GroundImage["uv"];
type Painted=ReturnType<typeof pavingAt>;
interface Edge {index:number;keep:Uint8Array}

/** Global maps give the exact scale. For a regional image use the farthest available
 * samples along each axis, avoiding the rounding of one short triangle side. Pure. */
export function projection(v:Float32Array,global?:number):UV {
  if (global) return [global/TILE,global/TILE,0,0];
  const axis=(p:number,t:number)=>{
    let a=0,b=0;
    for (let i=STRIDE/4;i<v.length;i+=STRIDE/4) {
      if (v[i+p]<v[a+p]) a=i;
      if (v[i+p]>v[b+p]) b=i;
    }
    const scale=(v[b+t]-v[a+t])/(v[b+p]-v[a+p] || 1);
    return [scale,v[a+t]-v[a+p]*scale];
  };
  const [u,x]=axis(0,6),[w,z]=axis(2,7);
  return [u,w,x,z];
}

/** A donor must have space for the centre and the outer texels of its whole block. Pure. */
function touchesPaint(paved:Painted,x:number,z:number,sx:number,sz:number) {
  const dx=3*sx/8,dz=3*sz/8;
  return paved(x,z) || paved(x-dx,z-dz) || paved(x+dx,z-dz) || paved(x-dx,z+dz) || paved(x+dx,z+dz);
}

/** Reconstruct the path coverage at the image's own resolution and world phase.
 * The one-texel tent filter reads across block and tile boundaries. Filtering
 * each block in isolation would leave a step at every fourth texel. */
function pathCoverage(paved:Painted,x:number,z:number,sx:number,sz:number,samples:Uint8Array,keep:Uint8Array) {
  let count=0;
  for (let j=0,k=0;j<6;j++) for (let i=0;i<6;i++) {
    count+=samples[k++]=paved(x+(i-2.5)*sx/4,z+(j-2.5)*sz/4);
  }
  if (!count || count===36) return count;
  for (let j=0;j<4;j++) for (let i=0;i<4;i++) {
    const k=6*j+i;
    const corners=samples[k]+samples[k+2]+samples[k+12]+samples[k+14];
    const sides=samples[k+1]+samples[k+6]+samples[k+8]+samples[k+13];
    keep[4*j+i]=Math.round(255*(corners+2*sides+4*samples[k+7])/16);
  }
  return count;
}

/** Replace covered DDS blocks with matching blocks from the nearest bank. Keeping the
 * source copy avoids a second image for the road and preserves all other texels exactly.
 * The small mip levels can span a junction with one block, so also test its centre. Pure. */
export function pictureChanges(header:DataView,[u,v,ox,oz]:UV,left:number,top:number,mask:Footprint,paved?:Painted) {
  const changes:number[]=[],edges:Edge[]=[],none={strips:new Uint32Array(),edges};
  const samples=new Uint8Array(36),keep=new Uint8Array(16);
  const format=blockLayout(header);
  if (!format || u<=0 || v<=0) return none;
  const {width,mips,bytes,head}=format;
  const areas=[...mask.pictureAreas(left,top,TILE)];
  if (!areas.length) return none;
  let base=head;
  for (let n=0,px=width;n<mips && px>=4;n++,px>>=1) {
    const blocks=Math.ceil(px/4),scale=px/4;
    const sx=1/(u*scale),sz=1/(v*scale),radius=Math.hypot(sx,sz)/2;
    const wrap=(i:number)=>(i%blocks+blocks)%blocks;
    const offset=(i:number,j:number)=>base+(wrap(j)*blocks+wrap(i))*bytes;
    const first=(p:number,s:number,o:number)=>Math.ceil((p*s+o)*scale-.5);
    function verge(own:NonNullable<ReturnType<Footprint["picture"]>>,d:number,to:number) {
      // Reflect past the wheel margin even on high resolution images. Rounding
      // to the nearest complete source block can cost another half diagonal.
      const reach=own.half+Math.max(sx,sz,mask.bankMargin+radius)+Math.max(0,own.half-d);
      // If both verges carry paths, step just beyond a normal two-way cycle
      // path. Searching farther could pick a different city lot altogether.
      for (const extra of [0,1.25,2.5]) for (const side of [1,-1]) {
        const col=Math.floor(((own.x+side*own.nx*(reach+extra))*u+ox)*scale);
        const row=Math.floor(((own.z+side*own.nz*(reach+extra))*v+oz)*scale);
        const a=((col+.5)/scale-ox)/u,b=((row+.5)/scale-oz)/v;
        if (a<left || b<top || a>=left+TILE || b>=top+TILE || !mask.bare(a,b)) continue;
        if (paved && touchesPaint(paved,a,b,sx,sz)) continue;
        const from=offset(col,row);
        if (from!==to) return from;
      }
    }
    for (const area of areas) {
      const endX=first(area.x+area.size,u,ox),endZ=first(area.z+area.size,v,oz);
      for (let j=first(area.z,v,oz);j<endZ;j++) for (let i=first(area.x,u,ox);i<endX;i++) {
        const x=((i+.5)/scale-ox)/u,z=((j+.5)/scale-oz)/v;
        const own=mask.picture(x,z,radius);
        if (!own) continue;
        const preserved=paved && pathCoverage(paved,x,z,sx,sz,samples,keep);
        if (preserved===samples.length) continue;
        const to=offset(i,j),from=verge(own,Math.hypot(x-own.x,z-own.z),to);
        if (from===undefined) continue;
        if (preserved) edges.push({index:changes.length,keep:keep.slice()});
        changes.push(to,from,bytes);
      }
    }
    base+=blocks*blocks*bytes;
  }
  return {strips:Uint32Array.from(changes),edges};
}

/** Only re-encode blocks split by a path edge. Point their strips at the compact
 * bank following the untouched DDS, so reopening and exporting need no server. */
export async function mixEdges(image:Blob,header:DataView,strips:Uint32Array,edges:Edge[],signal?:AbortSignal) {
  const {bytes,head}=blockLayout(header)!;
  const code=bytes===8 ? 1 : head===148 && header.getUint32(128,true)>=98 ? 7 : 3;
  const original=new Uint8Array(await image.arrayBuffer()),blocks=new Uint8Array(bytes*edges.length);
  const invalid=()=>new Error("Could not prepare the ground picture edges.");
  // Match studiotextures.MAX_VERGE. The server packs one column, 8192 pixels tall.
  const batch=8192/4,stride=bytes*2+16;
  for (let i=0;i<edges.length;i+=batch) {
    signal?.throwIfAborted();
    const n=Math.min(edges.length-i,batch),body=new Uint8Array(1+n*stride);
    body[0]=code;
    for (let j=0;j<n;j++) {
      const {index,keep}=edges[i+j],to=strips[index],from=strips[index+1],at=1+j*stride;
      if (Math.max(to,from)+bytes>original.length) throw invalid();
      body.set(original.subarray(to,to+bytes),at);
      body.set(original.subarray(from,from+bytes),at+bytes);
      body.set(keep,at+2*bytes);
    }
    // A blob worker needs the absolute URL of its own Map2Lap instance.
    const address=(globalThis.location?.origin ?? "")+"/api/studio/verge";
    const response=await fetch(address,{method:"POST",headers:{"Content-Type":"application/x-map2lap-textures"},body,signal});
    if (!response.ok) throw invalid();
    const result=await response.arrayBuffer();
    if (result.byteLength!==n*bytes) throw invalid();
    blocks.set(new Uint8Array(result),i*bytes);
  }
  edges.forEach(({index},i)=>{strips[index+1]=image.size+i*bytes;});
  return blocks;
}

/** Keep ground pictures, the nearby part of the horizon and surface detail on side streets.
 * Each image is read once and the main carriageway gets its own material reference. */
export async function collectPictures(source:TrackSource,kn:Kn5,meshes:SceneMesh[],pages:number[],mask:Footprint,surface:RoadGuide,
  taken:WeakMap<Float32Array,Uint8Array>,sourceWorks:BuiltWorks,paint?:Promise<string[]>,signal?:AbortSignal) {
  const build=new SceneBuild(signal);
  const files=materialsOf(kn,source.files.get(source.name+".kn5")!,source,build,"survey_detail_");
  const geometry=new Map(meshes.filter(m=>m.indices.length).map(m=>[m.source.material,m.vertices]));
  const pictures=new Map<number,GroundImage>();
  const sheets:GroundPictures["sheets"]={},patches:GroundPictures["patches"]={};
  for (const material of new Set(pages)) {
    const paint=files.paint(material);
    if (!paint.texture) continue;
    const props=kn.materials[material].props,scale=props.find(p=>p.name==="m2lUVScale")?.values[0];
    pictures.set(material,{material,light:paint.light,uv:projection(geometry.get(material)!,scale)});
  }
  const strips=roadDetails(meshes,mask,surface,kn.materials,taken),details:Part[]=[];
  for (const [i,m] of strips.entries()) {
    const paint=files.paint(m.source.material);
    const material=edgeMaterial(paint.name) ? {...paint,name:"Side street gravel"} : paint;
    const part=localPart(strips,[[i,0,m.indices.length/3]],material,[0,0,0],0);
    if (part) details.push(part);
  }
  const works=sideWorks(meshes,kn.materials,sourceWorks,files.paint);
  if (!pictures.size && !details.length && !works) return;
  const [,paving]=await Promise.all([files.load(),paint]);
  const paved=paving?.length ? pavingAt(paving) : undefined;
  const blocks:Record<number,Uint8Array>={};
  for (const {material,uv} of pictures.values()) {
    const image=build.sheets[files.paint(material).texture!];
    sheets[groundImage(material)]=image;
    const at=TILED.exec(kn.materials[material].name);
    if (at) {
      signal?.throwIfAborted();
      const header=new DataView(await image.slice(0,148).arrayBuffer());
      const {strips,edges}=pictureChanges(header,uv,Number(at[1])*TILE,-(Number(at[2])+1)*TILE,mask,paved);
      if (edges.length) blocks[material]=await mixEdges(image,header,strips,edges,signal);
      if (strips.length) patches[material]=strips;
    }
  }
  for (const {material} of [...details,...works?.floors ?? []]) for (const key of [material.texture,material.normalMap]) if (key) sheets[key]=build.sheets[key];
  return {tiles:pages.map(i=>pictures.get(i) ?? null),sheets,patches,blocks,details,works};
}
