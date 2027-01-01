import {expect,test} from "bun:test";
import {DDS,pictureBytes,previewSheet,streetSheet} from "../pictures";
import {roadPixels} from "./roadPixels";
import {overview,levelBytes} from "../pictureLevels";
import {patchPicture} from "../pictures";

function dds(kind:"BC1"|"BC3"|"BC7") {
  const head=kind==="BC7" ? 148 : 128,block=kind==="BC1" ? 8 : 16;
  let length=head;
  for (let pixels=1024;pixels>0;pixels>>=1) length+=Math.ceil(pixels/4)**2*block;
  const bytes=new Uint8Array(length).fill(0x56);
  const view=new DataView(bytes.buffer);
  const fmt=kind==="BC7" ? 0x30315844 : kind==="BC3" ? 0x35545844 : 0x31545844;
  for (const [k,v] of [[0,0x20534444],[12,1024],[16,1024],[28,11],[84,fmt],[128,98]]) view.setUint32(k,v,true);
  return {bytes,head,block};
}

test("mixed path blocks survive both the distant overview and full photo without leaking to another mip",async()=>{
  const {bytes,head,block}=dds("BC7");
  const image=new Blob([bytes],{type:DDS}),first=head+(256**2+128**2+64**2)*block;
  const pixels=new Uint8Array(2*block).fill(59);
  pixels.fill(17,block);
  const patches=Uint32Array.of(head,image.size,block,first,image.size+block,block);
  const photo=patchPicture(image,patches,pixels);
  const result=await overview(photo);
  expect(result).toBeDefined();
  const small=new Uint8Array(result!.bytes);
  expect(small.slice(head,head+block)).toEqual(pixels.slice(block));
  const full=new Uint8Array(await levelBytes(result!.source,1024));
  expect(full.slice(head,head+block)).toEqual(pixels.slice(0,block));
  expect(full.slice(first)).toEqual(small.slice(head));
});

for (const kind of ["BC1","BC3","BC7"] as const) test("road pixels keep wrapped UVs and the full filter footprint at every "+kind+" mip",async()=>{
  const {bytes,head,block}=dds(kind);
  const source=new Blob([bytes],{type:DDS});
  const compact=await roadPixels(source,[.96,1.05,-2.01,-1.98]);
  expect(compact.size).toBeLessThan(source.size/4);
  const restored=streetSheet(compact);
  expect(restored.size).toBe(compact.size);
  const read=new Uint8Array(await pictureBytes(restored));
  expect(read.length).toBe(bytes.length);
  expect(read.subarray(0,head)).toEqual(bytes.subarray(0,head));
  expect(read[head+(128*256+128)*block]).toBe(0);
  for (let base=head,n=1024;n;n>>=1) {
    const size=Math.ceil(n/4);
    const wrap=(v:number)=>((v%size)+size)%size;
    for (const du of [-16,0,16]) for (const dv of [-16,0,16]) {
      const x=wrap(Math.floor((n*(du<0 ? .96 : 1.05)+du)/4)),y=wrap(Math.floor((n*(dv<0 ? -2.01 : -1.98)+dv)/4));
      const start=base+(y*size+x)*block;
      expect(read.subarray(start,start+block)).toEqual(bytes.subarray(start,start+block));
    }
    base+=size**2*block;
  }
  expect(await previewSheet(restored)).toEqual(read.buffer);
  expect(await pictureBytes(source)).toEqual(bytes.buffer);
  await expect(pictureBytes(streetSheet(compact.slice(0,-1,compact.type)))).rejects.toThrow();
});

test("a non-DDS or a sheet covered entirely by the road stays untouched",async()=>{
  const png=new Blob(["test"],{type:"image/png"}),source=new Blob([dds("BC7").bytes],{type:DDS});
  expect(await roadPixels(png,[0,1,0,1])).toBe(png);
  expect(await roadPixels(source,[0,1,0,1])).toBe(source);
});

for (const kind of ["BC1","BC3","BC7"] as const) test("the "+kind+" overview and its upgrades use exact existing mip levels without a full image copy",async()=>{
  const {bytes,head,block}=dds(kind);
  for (let i=head;i<bytes.length;i++) bytes[i]=(i/block|0)%251;
  const start=head+(256**2+128**2+64**2)*block;
  const raw=new Blob([bytes],{type:DDS});
  const patched=patchPicture(raw,Uint32Array.of(head,head+block,block,start,start+block,block,start+block,start,block));
  const sparse=streetSheet(await roadPixels(raw,[.12,.13,.5,.56]));
  for (const image of [raw,patched,sparse]) {
    const full=await pictureBytes(image);
    const read=image.arrayBuffer;
    if (image!==sparse) image.arrayBuffer=async()=>{ throw new Error("unnecessary full read"); };
    const small=await overview(image);
    expect(small).toBeDefined();
    const {source,bytes:tiny}=small!;
    expect(source.width).toBe(1024);
    expect(new DataView(tiny).getUint32(16,true)).toBe(128);
    expect(new DataView(tiny).getUint32(28,true)).toBe(8);
    expect(tiny.slice(head)).toEqual(full.slice(start));
    const medium=await levelBytes(source,512);
    expect(new DataView(medium).getUint32(12,true)).toBe(512);
    expect(medium.slice(head)).toEqual(full.slice(head+256**2*block));
    image.arrayBuffer=read;
    expect(await levelBytes(source,1024)).toEqual(full);
    expect(await pictureBytes(image)).toEqual(full);
  }
});

test("incomplete or non-standard compressed chains fall back to the ordinary Studio loader",async()=>{
  const {bytes}=dds("BC7");
  expect(await overview(new Blob([bytes.subarray(0,512)],{type:DDS}))).toBeUndefined();
  expect(await overview(new Blob(["image"],{type:"image/png"}))).toBeUndefined();
  const raw=new Blob([bytes],{type:DDS});
  expect(await overview(patchPicture(raw,Uint32Array.of(bytes.length-16,148,16)))).toBeUndefined();
});
