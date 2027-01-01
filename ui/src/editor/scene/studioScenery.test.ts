import {expect, test} from "bun:test";
import * as THREE from "three";
import {shadeMap, shadowField, packScenery} from "../../studio/sceneryBatches";
import type {Paint,Part} from "../../studio/model";
import {CACHE_PIXELS} from "./studioAtlas";
import {pictureSize,studioScenery} from "./studioScenery";
import {roadFinish} from "./studioMaterials";

function triangle(material:Paint={name:"brick",colour:[.85,.5,.1,1]}):Part {
  return {position:Float32Array.of(-5,-2,-3, 5,-2,-3, -5,6,3),normal:Float32Array.of(0,-.6,.8, 0,-.6,.8, 0,-.6,.8),
    uv:Float32Array.of(0,.177, 1,0, 0,1),indices:Uint32Array.of(0,1,2),material};
}

test("the asphalt uses the full DirectX normal scan at the same repeat as its colour and clears it for neon",()=>{
  const material=new THREE.MeshPhongMaterial(),colour=new THREE.Texture(),normal=new THREE.Texture();
  const maps=new Map([["road",colour],["normal",normal]]);
  roadFinish(material,maps,{texture:"road",normal:"normal",metres:32,wet:true});
  expect(material.map).toBe(colour);
  expect(material.normalMap).toBe(normal);
  expect(material.normalScale.y).toBeLessThan(0);
  expect(normal.repeat.y).toBeCloseTo(12/32);
  expect(normal.repeat.y).toBe(colour.repeat.y);
  expect(normal.colorSpace).toBe(THREE.NoColorSpace);
  expect(colour.colorSpace).toBe(THREE.SRGBColorSpace);
  const wet=material.specular.r;
  roadFinish(material,maps,{texture:"road",metres:16,emissive:true});
  expect(material.normalMap).toBeNull();
  expect(material.specular.r).toBeLessThan(wet);
  expect(material.emissiveMap).toBe(colour);
  expect(colour.repeat.y).toBeCloseTo(12/16);
  roadFinish(material,maps);
  expect(material.map).toBeNull();
  expect(material.emissiveMap).toBeNull();
});

test("ground shading stays under the trees and clears when the design is removed",()=>{
  const tree={key:"tree/fir",x:80,h:20,z:25,scale:1,yaw:0,shade:7};
  const image=new Uint8Array(100*100),terrain={x0:30,z0:-25,x1:130,z1:75};
  shadeMap([tree],image,terrain);
  expect(image[5050]).toBeGreaterThan(50);
  expect(image[5020]).toBe(0);
  shadeMap([],image,terrain);
  expect(image[5050]).toBe(0);
});

test("tree shadows stay round on a long narrow stage and use a bounded image",()=>{
  const tree={key:"tree/fir",x:20000,h:20,z:500,scale:1,yaw:0,shade:7};
  const {pixels,width,height}=shadowField([tree],{x0:0,z0:0,x1:40000,z1:1000});
  expect(width/height).toBeCloseTo(40,0);
  expect(pixels.length).toBeLessThan(1100000);
  expect(pixels.some(value=>value>0)).toBe(true);
  for (let i=0;i<pixels.length;i++) if (pixels[i]) {
    expect(Math.abs((i%width+.5)*40000/width-20000)).toBeLessThan(20);
    expect(Math.abs((Math.floor(i/width)+.5)*1000/height-500)).toBeLessThan(20);
  }
});

test("the preview switches room lighting without recreating a house or its material",()=>{
  const scene=studioScenery();
  scene.reset();
  const material={name:"Night windows",windows:{grid:false,share:90}};
  const face=scene.paints.finish(material);
  expect(face.visible).toBe(false);
  scene.night(true);
  expect(face.visible).toBe(true);
  expect(scene.paints.finish(material)).toBe(face);
  scene.night(false);
  expect(face.visible).toBe(false);
  scene.dispose();
});

test("runoff uses both the terrain photo and the DirectX relief with a single image per scan",()=>{
  const scenery=studioScenery();
  let closed=0;
  const image=()=>({width:1,height:1,close:()=>closed++});
  scenery.load({},{grass:image(),rock:image()});
  const material=scenery.paints.finish({name:"verge",texture:"grass",normalMap:"rock"});
  expect(material.normalMap).toBe(scenery.paints.scans.get("rock")!);
  expect(material.normalScale.y).toBe(-1);
  expect(material.map).toBe(scenery.paints.scans.get("grass")!);
  expect(material.map!.colorSpace).toBe(THREE.SRGBColorSpace);
  scenery.dispose();
  expect(closed).toBe(2);
});

test("multiple foliage batches share the same cutout texture and close it with the scene",()=>{
  const scenery=studioScenery();
  let closed=0;
  const image:ImageBitmap={width:1,height:1,close:()=>closed++};
  const model={size:[3,10,3] as [number,number,number],bottom:0,
    parts:[triangle({name:"leaves",texture:"green",cutout:true})]};
  const bank={palm:model,fern:model};
  scenery.load(bank,{green:image});
  scenery.place(packScenery(["palm","fern"].map((key,i)=>({key,x:i*20,z:0,h:2,yaw:0,scale:1})),bank));
  const [a,b]=scenery.group.children as THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>[];
  expect(a.material).toBe(b.material);
  expect(a.material.map?.image).toBe(image);
  expect(a.material.alphaTest).toBeGreaterThan(0);
  expect(a.geometry.getAttribute("uv").getY(2)).toBe(1);
  scenery.dispose();
  expect(closed).toBe(1);
});

test("the Studio keeps indexed materials, exact UVs and authored normals in each instance",()=>{
  const models=studioScenery();
  const parts=[triangle(),triangle({name:"glass",transparent:true,colour:[1,1,1,.45]})];
  const hut={size:[10,8,6] as [number,number,number],bottom:-2,parts};
  models.load({hut});
  const item={key:"hut",x:10,h:2,z:5,scale:1,yaw:0};
  models.place(packScenery([item,{...item,x:19}],{hut}));
  const mesh=models.group.children[0] as THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshLambertMaterial[]>;
  expect(mesh.count).toBe(2);
  expect(mesh.geometry.index?.count).toBe(6);
  expect(mesh.geometry.groups).toHaveLength(2);
  expect(mesh.geometry.getAttribute("uv").getY(0)).toBeCloseTo(.177,6);
  expect(mesh.geometry.getAttribute("normal").getY(4)).toBeCloseTo(-.6);
  expect(mesh.material[0].color.r).toBeCloseTo(.85);
  expect(mesh.material[1].transparent).toBe(true);
  expect(mesh.material[1].opacity).toBeCloseTo(.45);
  models.dispose();
});

test("the Studio batches models once, keeps their foundation depth and releases old instances",()=>{
  const models=studioScenery();
  const bank={hut:{size:[10,8,6] as [number,number,number],bottom:-2,parts:[triangle()]}};
  models.load(bank);
  const item={key:"hut",x:102,h:22,z:70,scale:1,yaw:0};
  models.place(packScenery([item,{...item,x:70}],bank));
  expect(models.group.children).toHaveLength(1);
  const batch=models.group.children[0] as THREE.InstancedMesh;
  expect(batch.isInstancedMesh).toBe(true);
  expect(batch.count).toBe(2);
  const p=new THREE.Vector3().fromBufferAttribute(batch.geometry.getAttribute("position"),0);
  const m=new THREE.Matrix4();
  batch.getMatrixAt(0,m);
  expect(p.applyMatrix4(m).toArray()).toEqual([97,20,67]);
  const geometry=batch.geometry;
  let freed=false;
  batch.addEventListener("dispose",()=>freed=true);
  models.place(packScenery([],bank));
  expect(models.group.children).toHaveLength(0);
  expect(freed).toBe(true);
  models.place(packScenery([{...item,tilt:Math.PI/6,stretch:2}],bank));
  const rail=models.group.children[0] as THREE.InstancedMesh;
  expect(rail.geometry).toBe(geometry);
  rail.getMatrixAt(0,m);
  expect(new THREE.Vector3(5,0,0).applyMatrix4(m).y).toBeCloseTo(27);
  models.dispose();
  expect(models.group.children).toHaveLength(0);
});

test("near and distant models share their original geometry and culling preserves every position",()=>{
  const scene=studioScenery(),key="tree/fir";
  const model={size:[6,14,5] as [number,number,number],bottom:0,parts:[triangle()]};
  scene.load({[key]:model});
  const trees=[-80,-81,-3500,3500].map(z=>({key,x:0,h:0,z,yaw:0,scale:1}));
  const packet=packScenery(trees,{[key]:model});
  expect(packet.trees).toBe(4);
  expect(packet.batches[0].cells).toHaveLength(3);
  scene.place(packet);
  const first=scene.group.children[0] as THREE.InstancedMesh;
  const view=new THREE.PerspectiveCamera(42,1,.1,1e5);
  scene.follow(view);
  expect(first.count).toBe(3);
  expect(scene.group.children).toHaveLength(1);
  expect(first.geometry.index?.count).toBe(3);
  view.position.z=-3400;
  scene.follow(view);
  expect(first.count).toBe(1);
  const m=new THREE.Matrix4();
  first.getMatrixAt(0,m);
  expect(m.elements[14]).toBe(-3500);
  view.position.z=0;
  scene.follow(view);
  first.getMatrixAt(0,m);
  expect(m.elements[14]).toBe(-80);
  scene.dispose();
});

test("subpixel loose props stop drawing until they can cover a pixel and return at full detail",()=>{
  const renderer={domElement:{height:800}} as THREE.WebGLRenderer;
  const scene=studioScenery(renderer),key="runoff:ocean_float_1";
  const model={size:[.41,.46,.41] as [number,number,number],bottom:0,parts:[triangle()]};
  const item={key,x:0,z:-4000,h:0,yaw:0,scale:1};
  scene.load({[key]:model});
  scene.place(packScenery([item],{[key]:model}));
  const mesh=scene.group.children[0] as THREE.InstancedMesh;
  const view=new THREE.PerspectiveCamera(42,1,.1,1e5);
  scene.follow(view);
  expect(mesh.visible).toBe(false);
  view.position.z=-3900;
  scene.follow(view);
  expect(mesh.visible).toBe(true);
  expect(mesh.geometry.index?.count).toBe(3);
  view.position.z=0;
  renderer.domElement.height=12000;
  scene.follow(view);
  expect(mesh.visible).toBe(true);
  scene.dispose();
});

test("dense distant foliage reuses views rendered from the full model and restores every original when approaching",()=>{
  const captured:THREE.InstancedMesh[]=[];
  const renderer={
    domElement:{height:800},getRenderTarget:()=>null,setRenderTarget:()=>{},
    getClearColor:(c:THREE.Color)=>c,getClearAlpha:()=>0,setClearColor:()=>{},
    render(scene:THREE.Scene) {
      scene.traverse(object=>{if (object instanceof THREE.InstancedMesh) captured.push(object);});
    },
  } as unknown as THREE.WebGLRenderer;
  const scene=studioScenery(renderer),key="tree/maple";
  const leaves=triangle({name:"Leaves",cutout:true});
  // A dense stand of repeated copies of a detailed mesh, all in one culling cell and more than the graphics card should draw.
  leaves.indices=new Uint32Array(36000).map((_,i)=>i%3);
  const model={size:[10,8,6] as [number,number,number],bottom:-2,parts:[leaves]};
  const trees=Array.from({length:6000},(_,i)=>({key,x:i%100,z:-4000-Math.floor(i/100),h:0,yaw:0,scale:1}));
  scene.load({[key]:model});
  const packet=packScenery(trees,{[key]:model});
  packet.batches[0].layer="vegetation";
  scene.place(packet);
  const view=new THREE.PerspectiveCamera(42,1,.1,1e5);
  const mesh=scene.group.children[0] as THREE.InstancedMesh;
  scene.follow(view);
  expect(captured).toHaveLength(1);
  expect(captured[0].geometry).toBe(mesh.geometry);
  // Every view has the middle of the model in the middle of its field, or the trees would rise as they turn into pictures.
  const middle=mesh.geometry.boundingSphere!.center,field=new THREE.Matrix4();
  for (const i of [0,3,8,31]) {
    captured[0].getMatrixAt(i,field);
    const {x,y}=middle.clone().applyMatrix4(field);
    expect(x).toBeCloseTo(i%8+.5-4,5);
    expect(y).toBeCloseTo(Math.floor(i/8)+.5-2,5);
  }
  expect(captured[0].material).toBe(mesh.material);
  expect(mesh.count).toBe(0);
  expect((scene.group.children[1] as THREE.InstancedMesh).count).toBe(trees.length);
  scene.hide(["vegetation"]);
  scene.follow(view);
  expect(scene.group.children.every(c=>!c.visible)).toBe(true);
  scene.hide([]);
  scene.follow(view);
  expect(scene.group.children[1].visible).toBe(true);
  view.position.z=-3900;
  scene.follow(view);
  expect(mesh.count).toBe(trees.length);
  expect(mesh.geometry.index?.count).toBe(leaves.indices.length);
  expect(mesh.instanceMatrix.array).toEqual(packet.batches[0].matrices);
  view.position.z=0;
  scene.place(packet);
  scene.follow(view);
  expect(captured).toHaveLength(1);
  scene.dispose();
});

test("the overview fits tall trees in portrait views but keeps wide crowns and nearby trees in 3D",()=>{
  const sizes:number[][]=[];
  const renderer={
    domElement:{height:800},getRenderTarget:()=>null,
    setRenderTarget:(t:THREE.WebGLRenderTarget|null)=>{ if (t) sizes.push([t.width,t.height]); },
    getClearColor:(c:THREE.Color)=>c,getClearAlpha:()=>0,setClearColor:()=>{},
    render(scene:THREE.Scene,camera:THREE.OrthographicCamera) {
      // Even at diagonal angles, each silhouette must fit inside its own tile.
      const mesh=scene.children[0] as THREE.InstancedMesh,field=new THREE.Matrix4(),point=new THREE.Vector3();
      const p=mesh.geometry.getAttribute("position");
      camera.updateMatrixWorld();
      for (let i=0;i<mesh.count;i++) {
        mesh.getMatrixAt(i,field);
        for (let j=0;j<p.count;j++) {
          point.fromBufferAttribute(p,j).applyMatrix4(field).project(camera);
          expect(Math.floor((point.x+1)*4)).toBe(i%8);
          expect(Math.floor((point.y+1)*2)).toBe(Math.floor(i/8));
        }
      }
    },
  } as unknown as THREE.WebGLRenderer;
  const pace={room:0,short:false},scene=studioScenery(renderer,pace);
  const tree=(r:number)=>{
    const part=triangle();
    part.position=Float32Array.of(-r,0,-r, r,0,r, -r,80,-r);
    part.indices=new Uint32Array(3000).map((_,i)=>i%3);
    return {size:[2*r,80,2*r] as [number,number,number],bottom:0,parts:[part]};
  };
  const models={"tree/slim":tree(6),"tree/wide":tree(8)};
  const items=Object.keys(models).flatMap(key=>Array.from({length:100},(_,i)=>({key,x:i,h:0,z:-500,yaw:0,scale:1})));
  scene.load(models);
  scene.place(packScenery(items,models));
  const [slim,wide]=scene.group.children as THREE.InstancedMesh[];
  const camera=new THREE.OrthographicCamera(-500,500,500,-500,.1,1000); // 80 m at 64 px
  scene.follow(camera);
  expect(sizes).toEqual([[512,1024]]);
  expect([slim.count,wide.count]).toEqual([0,100]);
  const portrait=scene.group.children[2] as THREE.InstancedMesh<THREE.PlaneGeometry>;
  expect(portrait.geometry.parameters.width).toBe(.25);
  camera.zoom=2;
  camera.updateProjectionMatrix();
  scene.follow(camera);
  expect([slim.count,wide.count]).toEqual([100,100]);
  camera.zoom=.5;
  camera.updateProjectionMatrix();
  scene.follow(camera);
  expect(sizes).toEqual([[512,1024],[1024,512]]);
  expect([slim.count,wide.count]).toEqual([0,0]);
  pace.room=1e6;
  scene.follow(camera);
  expect([slim.count,wide.count]).toEqual([100,100]);
  scene.dispose();
});

test("models stay real as long as the graphics card can draw them, and the smallest turn into pictures first",()=>{
  const none=[0,0,0,0,0,0,0,0];
  expect(pictureSize(none,49e6)).toBe(0);
  // Pictures below 3 px are enough here, and here only everything below the largest size.
  expect(pictureSize([30e6,...none.slice(1)],60e6)).toBe(3);
  expect(pictureSize([1e6,1e6,1e6,1e6,1e6,1e6,1e6,40e6],80e6)).toBeCloseTo(CACHE_PIXELS);
  // Models that are too large for a picture stay as they are.
  expect(pictureSize([1e6,...none.slice(1)],90e6)).toBeCloseTo(CACHE_PIXELS);
});

test("leaves read their own colour however small they are, and solid parts keep the usual shader",()=>{
  const {paints}=studioScenery();
  const shader=()=>({uniforms:{},vertexShader:"#include <uv_pars_vertex>",fragmentShader:"#include <uv_pars_fragment>\n#include <map_fragment>"});
  const leaf=shader(),wall=shader();
  paints.finish({name:"leaves",cutout:true}).onBeforeCompile(leaf as never,null as never);
  paints.finish({name:"wall"}).onBeforeCompile(wall as never,null as never);
  expect(leaf.vertexShader).toContain("centroid varying vec2 vMapUv");
  expect(leaf.fragmentShader).toContain("centroid varying vec2 vMapUv");
  expect(leaf.fragmentShader).toContain("textureGrad(map");
  expect(wall).toEqual(shader());
});

test("all lamps of a grandstand near the camera light it",()=>{
  const models=studioScenery(),key="medina_grandstand";
  const bank={[key]:{size:[72,20,12] as [number,number,number],bottom:0,parts:[triangle()]}};
  models.load(bank);
  models.place(packScenery([{key,x:0,h:0,z:-30,yaw:0,scale:1}],bank));
  models.follow(new THREE.PerspectiveCamera(42,1,.1,1e5),0);
  const lit=models.group.children.filter(c=>c instanceof THREE.PointLight && c.intensity>0);
  expect(lit.length).toBe(12);
  expect(new Set(lit.map(c=>c.position.x)).size).toBe(lit.length);
});

test("visible rotors animate from immutable frames, leaving overhead editing and distant scenes still",()=>{
  const models=studioScenery();
  const key="fan:spinner",model={size:[2,2,2] as [number,number,number],bottom:0,parts:[triangle()]};
  const bank={[key]:model,sodium:model};
  models.load(bank);
  const items=[key,"sodium"].map((key,i)=>({key,x:0,h:2,z:-20-i*2,yaw:0,scale:1}));
  const packet=packScenery(items,bank);
  models.place(packet);
  const original=packet.batches[0].matrices.slice();
  const view=new THREE.PerspectiveCamera(42,1,.1,1e5);
  expect(models.follow(view,.125)).toBe(true);
  const mesh=models.group.children[0] as THREE.InstancedMesh;
  expect(mesh.instanceMatrix.array[0]).toBeCloseTo(0);
  expect(mesh.instanceMatrix.array[1]).toBeCloseTo(1);
  expect(packet.batches[0].matrices).toEqual(original);
  const light=models.group.children.find(c=>c instanceof THREE.PointLight) as THREE.PointLight;
  expect(light.intensity).toBeGreaterThan(0);
  expect(light.position.z).toBe(-22);
  expect(models.follow(new THREE.OrthographicCamera(-50,50,50,-50,.01,1e5),.4)).toBe(false);
  expect(light.intensity).toBe(0);
  view.position.z=155;
  expect(models.follow(view,.5)).toBe(false);
  expect(mesh.instanceMatrix.array[0]).toBeCloseTo(1);
  view.position.z=-2000;
  expect(models.follow(view,.55)).toBe(false);
  models.dispose();
  expect(models.group.children.length).toBe(0);
});

test("the lights of a placed lamp follow its head, and glow only at night",()=>{
  const models=studioScenery(),key="Lamp",glass=triangle({name:"Lens",night:{kind:"lamp"}});
  glass.position.set([0,5,0,1,6,0,.5,6,0]);
  const bank={[key]:{size:[2,7,2] as [number,number,number],bottom:0,parts:[glass]}};
  models.load(bank);
  models.place(packScenery([{key,x:0,h:1,z:-15,yaw:0,scale:1}],bank));
  const camera=new THREE.PerspectiveCamera(42,1,.1,1000);
  const lit=()=>models.group.children.filter(o=>o instanceof THREE.PointLight && o.intensity>0);
  models.follow(camera);
  expect(lit()).toHaveLength(0);
  models.night(true);
  models.follow(camera);
  expect(lit()).toHaveLength(1);
  expect(lit()[0].position.y).toBeCloseTo(6.9);
  models.night(false);
  models.follow(camera);
  expect(lit()).toHaveLength(0);
  models.dispose();
});

test("many different shapes with one paint draw together while retaining individual transforms and visibility",()=>{
  const renderer={domElement:{height:800},extensions:{has:(name:string)=>name==="WEBGL_multi_draw"}} as unknown as THREE.WebGLRenderer;
  const scene=studioScenery(renderer);
  const items=Array.from({length:48},(_,i)=>({key:"Stone "+i,x:i*.1,h:0,z:-25,yaw:0,scale:1}));
  const bank=Object.fromEntries(items.map(({key},i)=>{
    const part=triangle();
    part.position[0]=i/10;
    return [key,{parts:[part],size:[8,8,6] as [number,number,number],bottom:-2}];
  }));
  scene.load(bank);
  const packet=packScenery(items,bank);
  packet.batches[3].layer="rocks";
  scene.place(packet);
  expect(scene.group.children).toHaveLength(1);
  const mesh=scene.group.children[0] as THREE.BatchedMesh;
  expect(mesh.isBatchedMesh).toBe(true);
  expect(mesh.instanceCount).toBe(items.length);
  const position=(id:number)=>mesh.getMatrixAt(id,new THREE.Matrix4()).elements.slice(12,15);
  expect(position(1)).toEqual([Math.fround(.1),0,-25]);
  scene.hide(["rocks"]);
  expect(mesh.getVisibleAt(3)).toBe(false);
  expect(mesh.getVisibleAt(4)).toBe(true);
  scene.hide();
  expect(mesh.getVisibleAt(3)).toBe(true);
  scene.bare(cell=>cell.x>2);
  scene.follow(new THREE.PerspectiveCamera(42,1,.1,1000));
  expect(mesh.getVisibleAt(2)).toBe(true);
  expect(mesh.getVisibleAt(28)).toBe(false);
  scene.bare();
  items[2]={...items[2],x:1000};
  scene.place(packScenery(items.slice(0,47),bank));
  scene.follow(new THREE.PerspectiveCamera(42,1,.1,1000));
  expect(scene.group.children[0]).toBe(mesh);
  expect(position(2)).toEqual([1000,0,-25]);
  expect(mesh.getVisibleAt(2)).toBe(false);
  expect(mesh.getVisibleAt(28)).toBe(true);
  expect(mesh.getVisibleAt(47)).toBe(false);
  const copied=packScenery([...items,{...items[0],x:5}],bank);
  scene.place(copied);
  expect(mesh.getVisibleAt(0)).toBe(false);
  expect(mesh.getVisibleAt(47)).toBe(true);
  const copies=scene.group.children.find(m=>m instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
  expect(copies.count).toBe(2);
  let disposed=0;
  mesh.geometry.addEventListener("dispose",()=>disposed++);
  scene.dispose();
  expect(disposed).toBe(1);
});

test("without multi-draw support the ordinary instanced renderer still draws every model",()=>{
  const renderer={domElement:{height:800},extensions:{has:()=>false}} as unknown as THREE.WebGLRenderer;
  const scene=studioScenery(renderer);
  const items=Array.from({length:32},(_,i)=>({key:"Wall "+i,x:i,h:0,z:-25,yaw:0,scale:1}));
  const bank=Object.fromEntries(items.map(({key})=>[key,{parts:[triangle()],size:[8,8,6] as [number,number,number],bottom:-2}]));
  scene.load(bank);
  scene.place(packScenery(items,bank));
  expect(scene.group.children).toHaveLength(32);
  scene.dispose();
});
