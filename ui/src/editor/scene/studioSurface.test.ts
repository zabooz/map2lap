import {expect, test} from "bun:test";
import * as THREE from "three";
import {add,blank,patch,split,trace} from "../../studio/layout";
import {packRoad} from "../../studio/measured/road";
import {profile} from "../../studio/profile";
import {ribbon} from "../../studio/road";
import {trackScene} from "../../studio/export/scene";
import {roadMesh} from "../../studio/pavement";
import {DEFAULT_LINES,lineStrips} from "../../studio/roadLook";
import {attachRoad,packRoadPictures} from "../../studio/measured/roadPictures";
import type {Kit} from "../../studio/model";
import {readRoad} from "../../studio/measured/road";
import {courseGeometry} from "./studioPreview";
import {roadFinish} from "./studioMaterials";
import {courseFinishes,courseGuide} from "./studioSurface";

const rows=[0,50,100].map(x=>[x,0,10,null,8,0] as const);
const patchData=packRoad(0,2,{
  vertices:Float64Array.of(0,0,0, 0,1,-2, 1,0,0, 1,1,-1, 2,0,0, 2,1,-1.5),
  indices:Uint32Array.of(0,1,2, 2,1,3, 2,3,4, 4,3,5),
  grip:Uint8Array.of(1,2,1,0)
});
const plan=patch(add({...blank(),looks:{gate:"none",pit:"none"}},[{x:0,y:0},{x:100,y:0}]),
  0,{curve:{kind:"band",rows,surface:[patchData]}});
const road=trace(plan),guide=ribbon(plan,road,profile(plan,road));

test("the road and the ground share the unmodified image with independent texture coordinates",()=>{
  const map=new THREE.Texture(),scans=new Map([["street",map]]),material=new THREE.MeshPhongMaterial();
  roadFinish(material,scans,{texture:"street",metres:24},true);
  expect(material.map!.source).toBe(map.source);
  expect(map.channel).toBe(0);
  expect(material.map!.channel).toBe(3);
  expect(material.map!.repeat.y).toBe(1);
  const before=material.map!;
  roadFinish(material,scans,{texture:"street",metres:24},true);
  expect(material.map).toBe(before);
  roadFinish(material,scans,{texture:"street",metres:24,across:8});
  expect(material.map!.channel).toBe(1);
  expect(map.channel).toBe(0);
});

test("the preview draws and colours the actual measured triangles without a second banked layer",()=>{
  const geometry=courseGeometry({...guide,parts:[{...guide.parts[0],warnings:[{from:40,to:60}]}]},0);
  const p=geometry.getAttribute("position"),uv=geometry.getAttribute("uv"),metres=geometry.getAttribute("uv1");
  expect(p.count).toBe(6);
  expect(geometry.index!.count).toBe(12);
  expect(p.getY(1)).toBe(8);
  expect(p.getY(5)).toBe(8.5);
  expect(uv.getY(2)).toBeCloseTo(50/12,5);
  expect(metres.getX(3)).toBe(4);
  expect(metres.getY(3)).toBe(50);
  const colour=geometry.getAttribute("color");
  expect(colour.getX(2)).toBeGreaterThan(colour.getX(0));
});

test("AC and Blender use the same geometry as the preview, with the original contact per facet",()=>{
  const geometry=courseGeometry(guide,-1);
  for (const format of ["ac","glb"] as const) {
    const scene=trackScene(plan,{models:{},sheets:{}},2,format);
    const road=scene.meshes[0].parts;
    expect(road).toHaveLength(1);
    expect(road[0].position.length).toBe(18);
    expect(road[0].position).toEqual(geometry.getAttribute("position").array as Float32Array);
    expect(road[0].indices).toEqual(geometry.index!.array as Uint32Array);
    expect(road[0].grip).toEqual(Uint8Array.of(1,2,1,0));
  }
});

test("the painted lines follow the actual diagonal across a one-sided drop in the preview and in AC",()=>{
  const deck=roadMesh(guide),preview=courseGuide(courseGeometry(guide,-1));
  const [lines]=lineStrips(deck,DEFAULT_LINES);
  expect(lineStrips(preview,DEFAULT_LINES)).toEqual([lines]);
  expect(lineStrips(preview,DEFAULT_LINES,false,[true])).toHaveLength(0);
  // Sample triangle interiors too. The height is linear on either side of
  // the measured diagonal, even where an edge has dropped by two metres.
  const {indices:t,position:p}=lines;
  for (let k=0;k<t.length;k+=3) {
    const at=(d:number)=>(p[3*t[k]+d]+p[3*t[k+1]+d]+p[3*t[k+2]+d])/3;
    const x=at(0),v=(at(2)+4)/8,s=x<50 ? 0 : 1,u=x/50-s;
    const left=s ? -1 : -2,right=s ? -1.5 : -1;
    const h=10+left*v+(right-left)*Math.max(0,u+v-1);
    expect(at(1)-h).toBeCloseTo(.02,5);
  }
});

test("the vertical side of a step has no lane marking of its own",()=>{
  const deck=roadMesh(guide),faces=deck.facets!;
  // Replace the last pair with a vertical face along the cross section.
  // The two vertices can round to adjacent float32 values on the same upright seam.
  faces.position[12]=50;
  faces.position[15]=Math.fround(50+4e-6);
  const [lines]=lineStrips(deck,DEFAULT_LINES);
  const {position:p,indices:t}=lines;
  for (let k=0;k<t.length;k+=3) {
    const a=3*t[k],b=3*t[k+1],c=3*t[k+2];
    expect(Math.max(p[a],p[b],p[c])).toBeLessThanOrEqual(50);
    expect((p[b]-p[a])*(p[c+2]-p[a+2])-(p[c]-p[a])*(p[b+2]-p[a+2])).toBeLessThan(0);
  }
});

test("the paving, clipped texture UVs and line work move with the road and return after a change of finish",async()=>{
  const picture={uv:Float32Array.of(.1,.2, .3,.4, .5,.6, .7,.8, .9,1, 1.1,1.2),materials:Uint16Array.of(1,1,2,2)};
  const data=readRoad(patchData),vertices=data.vertices.slice();
  for (let k=2;k<vertices.length;k+=3) vertices[k]+=.03;
  const paint={...data,vertices,picture:{uv:picture.uv,materials:Uint16Array.of(3,3,3,3)}};
  const sheet=packRoad(0,2,{...data,picture,paint});
  const mapped=patch(plan,0,{curve:{kind:"band",rows,surface:[sheet]}});
  const path=trace(mapped),surface=ribbon(mapped,path,profile(mapped,path)),geometry=courseGeometry(surface,-1);
  const kit:Kit={models:{},sheets:{},surfaces:{asphalt:{texture:"plain",metres:12},dark:{texture:"dark",metres:16}}};
  const pictures=[{name:"Stone",texture:"street_image_0"},{name:"Slabs",texture:"street_image_1"},
    {name:"White",texture:"street_image_2",marking:true}];
  const pack=packRoadPictures(pictures,Object.fromEntries(pictures.map(p=>[p.texture,new Blob(["sheet"])])));
  await attachRoad(kit,"street",undefined,undefined,async()=>pack);
  const normalUv=geometry.getAttribute("uv").array.slice();
  const preview=courseFinishes(geometry,[],pictures);
  expect(preview.map(g=>g.finish)).toEqual([1,2]);
  // The elevation view continues to use the ordinary longitudinal coordinates.
  expect(geometry.getAttribute("uv").array).toEqual(normalUv);
  expect(geometry.getAttribute("uv3").array).toEqual(picture.uv);
  courseFinishes(geometry,[{at:0,finish:0}]);
  expect(geometry.getAttribute("uv").array).toEqual(normalUv);
  for (const format of ["ac","glb"] as const) {
    const original=trackScene(mapped,kit,2,format);
    const street=original.meshes[0].parts,line=original.meshes.find(m=>m.name==="road_lines")!;
    expect(street.map(p=>p.material.texture)).toEqual(["street_image_0","street_image_1"]);
    expect(street.map(p=>p.position.length)).toEqual([12,12]);
    expect(street.map(p=>Array.from(p.grip!))).toEqual([[1,2],[1,0]]);
    expect(street[0].uv.slice(0,4)).toEqual(picture.uv.slice(0,4));
    expect(line.collision).toBe(false);
    expect(line.parts[0].position[1]).toBeCloseTo(10.03,5);
    expect(line.parts[0].material.texture).toBe("street_image_2");
    const plain=trackScene({...mapped,paving:{surface:"dark"}},kit,2,format);
    expect(plain.meshes[0].parts[0].material.texture).toBe("dark");
    expect(plain.meshes.find(m=>m.name==="road_lines")!.parts[0].material.texture).toBeUndefined();
    const erased=trackScene({...mapped,paving:{lines:{...DEFAULT_LINES,centre:"none",edge:"none"}}},kit,2,format);
    expect(erased.meshes.find(m=>m.name==="road_lines")).toBeUndefined();
    expect(erased.meshes[0].parts[0].material.texture).toBe("street_image_0");
    expect(trackScene(mapped,kit,2,format).meshes[0]).toEqual(original.meshes[0]);
  }
});

test("editing only one half of a measured road keeps the other half's original paint, UVs and contact surfaces",async()=>{
  const picture={uv:Float32Array.of(.1,.2, .3,.4, .5,.6, .7,.8, .9,1, 1.1,1.2),materials:Uint16Array.of(1,1,1,1)};
  const data=readRoad(patchData),vertices=data.vertices.slice();
  for (let k=2;k<vertices.length;k+=3) vertices[k]+=.03;
  const paint={...data,vertices,picture:{uv:picture.uv,materials:Uint16Array.of(2,2,2,2)}};
  const sheet=packRoad(0,2,{...data,picture,paint});
  const mapped=split(patch(plan,0,{curve:{kind:"band",rows,surface:[sheet]}}),0,.5);
  const kit:Kit={models:{},sheets:{},surfaces:{asphalt:{texture:"plain",metres:12},dark:{texture:"dark",metres:10,across:8}}};
  const pictures=[{name:"Slabs",texture:"street_image_0"},{name:"White",texture:"street_image_1",marking:true}];
  const pack=packRoadPictures(pictures,Object.fromEntries(pictures.map(p=>[p.texture,new Blob(["sheet"])])));
  await attachRoad(kit,"street",undefined,undefined,async()=>pack);
  const none={...DEFAULT_LINES,centre:"none",edge:"none"} as const;
  for (const format of ["ac","glb"] as const) {
    const changed=trackScene(patch(mapped,1,{paving:{surface:"dark",lines:none}}),kit,2,format);
    const parts=changed.meshes[0].parts;
    expect(parts.map(p=>p.material.texture)).toEqual(["street_image_0","dark"]);
    expect(parts.map(p=>Array.from(p.grip!))).toEqual([[1,2],[1,0]]);
    expect(parts[0].uv.slice(0,4)).toEqual(picture.uv.slice(0,4));
    expect(Math.max(...parts[1].uv)).toBeCloseTo(10);
    const onlyLines=trackScene(patch(mapped,1,{paving:{lines:none}}),kit,2,format);
    expect(onlyLines.meshes[0].parts.map(p=>p.material.texture)).toEqual(["street_image_0"]);
    for (const scene of [changed,onlyLines]) {
      const ink=scene.meshes.find(m=>m.name==="road_lines")!.parts;
      expect(ink.map(p=>p.material.texture)).toEqual(["street_image_1"]);
      expect(ink[0].indices.every(i=>ink[0].position[3*i]<=50)).toBe(true);
    }
  }
});
