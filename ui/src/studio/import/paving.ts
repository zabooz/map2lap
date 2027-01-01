import {unzipSync} from "fflate";
import {encodePaving} from "../ground/pavingMask";
import type {Footprint} from "./footprint";
import type {RoadSegment} from "./roads";

const TILE=256;
export interface PavingInput {x:number; z:number; size:number; pictures:Uint8Array[]; walks:Uint8Array[]; paths?:RoadSegment[]}
interface LayerTile {tile:[number,number]; size:number; layers:{material:string;mask:string;road_class?:string}[]}
const paved=new Set(["road_asphalt","road_cobble","road_concrete"]);
const invalid=()=>new Error("Invalid road paint image");

/** Retain only the compressed paint masks, alongside the road features from the same ZIP. Pure. */
export function gatherPaving(part:LayerTile,bytes:Uint8Array):PavingInput {
  const {size,tile:[i,j]}=part;
  const layers=part.layers.filter(l=>paved.has(l.material));
  const names=new Set(layers.map(l=>l.mask)),pictures:Uint8Array[]=[],walks:Uint8Array[]=[];
  if (names.size) {
    const raw=unzipSync(bytes,{filter:f=>names.has(f.name)});
    // The generator paints paths below roads. If a look occurs twice, the last
    // mask of that look belongs to the carriageways, even on a service street.
    const first=new Set<string>();
    for (const [i,{mask,road_class:look}] of layers.entries()) {
      if (!raw[mask]) continue;
      const path=look && ["service","cobble","concrete"].includes(look) &&
        (!first.has(look) || layers.some((l,j)=>j>i && l.road_class===look));
      (path ? walks : pictures).push(raw[mask]);
      if (look) first.add(look);
    }
  }
  return {x:TILE*i,z:-TILE*(j+1),size,pictures,walks};
}

/** PNG predictor at (left, above, upper left). Pure. */
function paeth(a:number,b:number,c:number) {
  const u=Math.abs(b-c),v=Math.abs(a-c),w=Math.abs(a+b-2*c);
  return u<=v && u<=w ? a : v<=w ? b : c;
}

/** Map2Lap writes 8-bit grey, non-interlaced PNGs. Read raw coverage in both Bun and the
 * import worker, without a canvas, a colour conversion or a full RGBA image per layer. */
async function addImage(png:Uint8Array,size:number,alpha:Uint8Array,rows:Uint8Array) {
  const view=new DataView(png.buffer,png.byteOffset,png.byteLength);
  if (view.getUint32(0)!==0x89504e47 || view.getUint32(16)!==size || view.getUint32(20)!==size ||
      png[24]!==8 || png[25]!==0 || png[28]!==0) throw invalid();
  const packed=new Uint8Array(png.length);
  let length=0;
  for (let k=8;k+12<=png.length;) {
    const n=view.getUint32(k);
    if (k+n+12>png.length) throw invalid();
    if (view.getUint32(k+4)===0x49444154) {
      packed.set(png.subarray(k+8,k+8+n),length);
      length+=n;
    }
    k+=12+n;
  }
  const chunks=new Blob([packed.subarray(0,length)]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  let total=0;
  for (;;) {
    const {value,done}=await chunks.read();
    if (done) break;
    if (total+value.length>rows.length) {
      await chunks.cancel();
      throw invalid();
    }
    rows.set(value,total);
    total+=value.length;
  }
  if (total!==rows.length) throw invalid();
  const pitch=size+1;
  for (let y=0,k=0;y<size;y++,k+=pitch) {
    const filter=rows[k];
    if (filter>4) throw invalid();
    // Transparent stretches at the border are common on sparse tiles.
    if (!filter) {
      let a=k+1,b=k+pitch;
      while (a<b && !rows[a]) a++;
      while (a<b && !rows[b-1]) b--;
      for (let p=a;p<b;p++) {
        const i=p-y-1;
        if (rows[p]>alpha[i]) alpha[i]=rows[p];
      }
      continue;
    }
    let a=0,c=0;
    for (let p=k+1;p<k+pitch;p++) {
      const b=y ? rows[p-pitch] : 0;
      const predict=filter===1 ? a : filter===2 ? b : filter===3 ? (a+b)>>1 : paeth(a,b,c);
      a=rows[p]=(rows[p]+predict)&255;
      c=b;
      const i=p-y-1;
      if (a>alpha[i]) alpha[i]=a;
    }
  }
}

/** Preserve the visible side streets as native base paint, independent of the optional photos. */
export async function surveyPaving(inputs:readonly PavingInput[],mask:Footprint,signal?:AbortSignal) {
  const paving:string[]=[];
  let alpha=new Uint8Array(),rows=new Uint8Array();
  for (const input of inputs) {
    const {x,z,size,pictures,walks,paths}=input;
    if (!pictures.length && !walks.length) continue;
    if (!Number.isInteger(size) || size<=0 || size>8192) throw invalid();
    if (alpha.length!==size*size) {
      alpha=new Uint8Array(size*size);
      rows=new Uint8Array(size*(size+1));
    } else alpha.fill(0);
    // Remove road paint before adding the paths. Otherwise a main-road pixel
    // can fill a gap where a path ends or its surface changes to gravel.
    for (const group of [pictures,walks]) {
      if (!group.length) continue;
      for (const picture of group) {
        signal?.throwIfAborted();
        await addImage(picture,size,alpha,rows);
      }
      mask.clearPicture(x,z,TILE,size,alpha,rows,group===walks ? paths : undefined);
    }
    const encoded=encodePaving(x,z,size,alpha);
    if (encoded) paving.push(encoded);
  }
  return paving;
}
