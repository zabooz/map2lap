import {blockLayout,DDS,pictureLevels,pictureSource} from "./pictures";

// At one pixel per two metres a 256 m ground tile already fits a route overview.
export const OVERVIEW=128;
export interface PictureLevel {
  source:ReturnType<typeof pictureSource>;
  width:number;
  head:number;
  offsets:number[];
}

/** Select an existing DDS level and every smaller one. Pixel blocks and their order
 * remain unchanged. Reading the full size returns the exact bytes used for export. */
export async function levelBytes({source,width,head,offsets}:PictureLevel,pixels:number) {
  if (pixels>=width) return pictureLevels(source);
  const level=Math.log2(width/pixels),skip=offsets[level];
  const data=await pictureLevels(source,skip,head),header=new DataView(data);
  header.setUint32(12,pixels,true);
  header.setUint32(16,pixels,true);
  header.setUint32(20,offsets[level+1]-skip,true);
  header.setUint32(28,offsets.length-1-level,true);
  return data;
}

/** Keep the initial image small enough for the entire landscape. For unusual layouts
 * or edits that cross levels leave the original Studio loader in control. */
export async function overview(image:Blob) {
  if (image.type!==DDS || image.size<128) return;
  const source=pictureSource(image);
  let at=0,length=image.size;
  if (source.compact) {
    const [size,count]=new Uint32Array(await image.slice(0,8).arrayBuffer());
    length=size;
    at=8+8*count;
  }
  const format=blockLayout(new DataView(await image.slice(at,at+148).arrayBuffer()));
  if (!format) return;
  const {head,width,bytes,mips}=format;
  if (width<=OVERVIEW || width & (width-1) || mips>1+Math.log2(width) || width>>(mips-1)>OVERVIEW) return;
  const offsets=[0];
  for (let i=0;i<mips;i++) offsets.push(offsets[i]+Math.ceil((width>>i)/4)**2*bytes);
  if (head+offsets[mips]!==length) return;
  const strips=source.strips;
  if (strips) for (let k=0;k<strips.length;k+=3) {
    // A block stored alongside the strip list has no source mip to load.
    const to=strips[k],from=source.blocks && strips[k+1]>=length ? to : strips[k+1];
    const lo=Math.min(to,from),hi=Math.max(to,from)+strips[k+2];
    for (const start of offsets) if (lo<head+start && hi>head+start) return;
  }
  const detail={source,width,head,offsets};
  return {source:detail,bytes:await levelBytes(detail,OVERVIEW)};
}
