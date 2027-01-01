import {expect,test} from "bun:test";
import type {Kit} from "../model";
import {DDS} from "../pictures";
import {attachPictures,groundImage,packPictures,pavementDetails,pictureSet,type GroundImage} from "./pictures";
import {pictureBytes} from "../pictures";

const view:GroundImage={material:4,uv:[1/256,1/256,0,0],light:[.4,.6,.1,10]};
const photo=new Blob([Uint8Array.from({length:40},(_,i)=>i)],{type:DDS});
const id="1".repeat(64);

test("earlier picture packs drop only gravel facing the original road, even after the road moves",()=>{
  const original=Float32Array.of(0,0,-2, 0,0,2, 32,0,-2, 32,0,2);
  const strip=(x:number,h:number,z:number,into:number)=>({
    position:Float32Array.of(x,h,z, x,h,z+into, x+1,h,z, x+1,h,z+into),
    uv:Float32Array.of(1,0, 0,0, 1,1, 0,1),indices:Uint32Array.of(0,1,2,2,1,3),
    normal:new Float32Array(12),material:{name:"edge_dirt"}
  });
  const old=strip(3,0,2.25,1.6),side=strip(12,0,3,-1.6),under=strip(9,-8,2.25,1.6);
  const paint={...old,material:{name:"paint"}};
  const mixed={...old,position:Float32Array.of(...old.position,...side.position),
    uv:Float32Array.of(...old.uv,...side.uv),normal:new Float32Array(24),indices:Uint32Array.of(...old.indices,...side.indices.map(i=>i+4))};
  const all=[old,side,under,paint,mixed];
  const result=pavementDetails(all,undefined,undefined,original);
  expect(result).toHaveLength(4);
  expect(result.slice(0,3)).toEqual([side,under,paint]);
  expect(result[3].indices).toEqual(Uint32Array.of(4,5,6,6,5,7));
  expect(pavementDetails(all)).toEqual(all);
  expect(mixed.indices).toHaveLength(12);
});

test("the road and the editable land share their source image without sharing the changed blocks",async()=>{
  const blob=packPictures({tiles:[view,null],sheets:{[groundImage(4)]:photo},patches:{4:Uint32Array.of(8,24,8)},details:[]});
  const kit:Kit={models:{},sheets:{}};
  await attachPictures(kit,id,async()=>blob);
  await attachPictures(kit,id,async()=>{throw new Error("reread unchanged pictures");});
  const picture=pictureSet(kit,id)!;
  expect(picture.tiles[0]?.uv).toEqual(view.uv);
  expect(picture.tiles[1]).toBeNull();
  const land=kit.sheets[picture.tiles[0]!.texture];
  expect(land.type).toBe(DDS);
  // Only the compact patch is attached. No copy of the large pixels exists until drawing.
  expect(await land.arrayBuffer()).toEqual(await photo.arrayBuffer());
  expect(new Uint8Array(await pictureBytes(land))).toEqual(Uint8Array.from({length:40},(_,i)=>i>=8&&i<16 ? i+16 : i));
  expect(await kit.sheets[groundImage(4)].arrayBuffer()).toEqual(await photo.arrayBuffer());
  expect(pictureSet(kit,undefined)).toBeUndefined();
  await attachPictures(kit);
  expect(Object.keys(kit.sheets)).toEqual([]);
});

test("the land reopens with mixed footway blocks and the road keeps the complete original",async()=>{
  const kit:Kit={models:{},sheets:{}};
  const data={tiles:[view],sheets:{[groundImage(4)]:photo},patches:{4:Uint32Array.of(8,24,8,16,photo.size,8)},details:[]};
  const blob=packPictures({...data,blocks:{4:new Uint8Array(8).fill(91)}});
  await attachPictures(kit,id,async()=>blob);
  const land=kit.sheets[pictureSet(kit,id)!.tiles[0]!.texture];
  const expected=new Uint8Array(await photo.arrayBuffer());
  expected.copyWithin(8,24,32);
  expected.fill(91,16,24);
  expect(new Uint8Array(await pictureBytes(land))).toEqual(expected);
  expect(await pictureBytes(kit.sheets[groundImage(4)])).toEqual(await photo.arrayBuffer());
  const broken=packPictures({...data,blocks:{4:new Uint8Array(7)}});
  await expect(attachPictures(kit,"2".repeat(64),async()=>broken)).rejects.toThrow("ground");
});

test("unaffected land reuses its exact original image, including mipmaps",async()=>{
  const blob=packPictures({tiles:[view,view],sheets:{[groundImage(4)]:photo},patches:{},details:[]});
  const kit:Kit={models:{},sheets:{}};
  await attachPictures(kit,id,async()=>blob);
  expect(pictureSet(kit,id)!.tiles[1]?.texture).toBe(groundImage(4));
  expect(Object.keys(kit.sheets)).toHaveLength(1);
  expect(await kit.sheets[groundImage(4)].arrayBuffer()).toEqual(await photo.arrayBuffer());
});

test("broken picture references cannot silently replace the land",async()=>{
  const kit:Kit={models:{},sheets:{}};
  const blob=packPictures({tiles:[view],sheets:{},patches:{},details:[]});
  await expect(attachPictures(kit,id,async()=>blob)).rejects.toThrow("ground");
  expect(()=>pictureSet(kit,id)).toThrow("ground");
});
