import type {Paint} from "./model";

/** Transfer DDS in the form the graphics card reads, retaining the original mip levels. */
export const DDS="image/vnd-ms.dds";
export const STREET_BLOCKS="application/x-map2lap-dds-blocks";
export type Scans=Record<string,ImageBitmap|ArrayBuffer>;

/** One four by four block per lookup. A DX10 header carries the DXGI format. Pure. */
export function blockLayout(view:DataView) {
  if (view.byteLength<128 || view.getUint32(0,true)!==0x20534444) return;
  const value=(at:number)=>view.getUint32(at,true),width=value(16),kind=value(84),dx=kind===0x30315844;
  if (width!==value(12) || width<4 || width>16384 || dx && view.byteLength<148) return;
  const format=dx ? value(128) : 0;
  const bytes=kind===0x31545844 || format===71 || format===72 ? 8 :
    kind===0x35545844 || [77,78,98,99].includes(format) ? 16 : 0;
  if (bytes) return {width,bytes,head:dx ? 148 : 128,mips:Math.max(1,value(28))};
}

const patches=new WeakMap<Blob,{strips:Uint32Array;blocks?:Uint8Array}>();
const streets=new WeakSet<Blob>();

/** A Blob crosses the worker boundary by reference. Keep its sparse edits beside it. */
export const pictureSource=(image:Blob)=>({image,compact:streets.has(image),...patches.get(image)});

/** A road can carry selected ranges of a larger DDS. Keep them packed until drawing or export. */
export function streetSheet(source:Blob) {
  if (source.type!==STREET_BLOCKS) return source;
  const image=source.slice(0,source.size,DDS);
  streets.add(image);
  return image;
}

/** Validate every range before expanding. A square 16k BC7 sheet with all its mipmaps
 * is the largest tiled image the importer accepts, including the 148-byte header. Pure. */
function expand(data:ArrayBuffer,skip:number,header:number) {
  const damaged=()=>new Error("This Blueprint has damaged road pictures.");
  if (data.byteLength<16) throw damaged();
  const [size,count]=new Uint32Array(data,0,2);
  const head=8+8*count;
  if (!count || head>=data.byteLength || size>16384**2*4/3+256) throw damaged();
  const spans=new Uint32Array(data,8,2*count);
  let pos=head,end=0;
  for (let i=0;i<spans.length;i+=2) {
    const to=spans[i],n=spans[i+1];
    if (to<end || !n || to+n>size || !i && (to!==0 || n<128)) throw damaged();
    pos+=n;
    end=to+n;
  }
  if (pos!==data.byteLength || new DataView(data).getUint32(head,true)!==0x20534444) throw damaged();
  if (skip+header>size || header>spans[1]) throw damaged();
  const result=new Uint8Array(size-skip);
  if (header) result.set(new Uint8Array(data,head,header));
  pos=head;
  for (let i=0;i<spans.length;i+=2) {
    const to=spans[i],n=spans[i+1],omit=Math.max(0,skip+header-to);
    if (omit<n) result.set(new Uint8Array(data,pos+omit,n-omit),to+omit-skip);
    pos+=spans[i+1];
  }
  return result.buffer;
}

/** Slice is a second handle on the same Blob. Only the small byte ranges stay in memory. */
export function patchPicture(source:Blob,strips:Uint32Array,blocks?:Uint8Array) {
  const image=source.slice(0,source.size,source.type);
  patches.set(image,{strips,blocks});
  return image;
}

/** Apply compressed block changes directly in the buffer that goes to the GPU or export.
 * Read the sources first: two disjoint replacements can refer to each other's old pixels. */
export async function pictureLevels({image,compact,strips,blocks}:ReturnType<typeof pictureSource>,skip=0,header=0) {
  if (compact) return expand(await image.arrayBuffer(),skip,header);
  const source=skip ? new Blob([image.slice(0,header),image.slice(skip+header)]) : image;
  const data=await source.arrayBuffer();
  if (!strips) return data;
  const bytes=new Uint8Array(data),saved=new Uint8Array(16*strips.length/3);
  for (let k=0;k<strips.length;k+=3) if (strips[k]>=skip+header) {
    const from=strips[k+1],mixed=blocks && from>=image.size;
    const at=from-(mixed ? image.size : skip);
    saved.set((mixed ? blocks : bytes).subarray(at,at+strips[k+2]),k/3*16);
  }
  for (let k=0;k<strips.length;k+=3) if (strips[k]>=skip+header) {
    bytes.set(saved.subarray(k/3*16,k/3*16+strips[k+2]),strips[k]-skip);
  }
  return data;
}

export const pictureBytes=(image:Blob)=>pictureLevels(pictureSource(image));

export function previewSheet(image:Blob,sky=false) {
  return image.type===DDS ? pictureBytes(image) : createImageBitmap(image,{premultiplyAlpha:"none",imageOrientation:sky ? "flipY" : "none"});
}

/** Every sheet a placed model needs in the view, including when night falls. Pure. */
export function previewKeys({texture,normalMap,night,flow}:Paint) {
  return [texture,normalMap,night?.mask,flow?.waves].filter((key):key is string=>!!key);
}
