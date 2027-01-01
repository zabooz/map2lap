import {expect,spyOn,test} from "bun:test";
import {roadFootprint} from "./footprint";
import {mixEdges,pictureChanges,projection} from "./groundPictures";
import type {RoadSegment} from "./roads";
import {survey} from "./survey";

const main:RoadSegment={a:{x:40,y:0},b:{x:40,y:256},half:8,main:true,level:undefined,id:"through"};
const side:RoadSegment={a:{x:40,y:88},b:{x:256,y:88},half:6,main:false,level:undefined,id:"side"};
const mask=roadFootprint([main,side]);

function header(dx10=false) {
  const view=new DataView(new ArrayBuffer(148));
  for (const [k,v] of [[0,0x20534444],[12,512],[16,512],[28,3],[84,dx10 ? 0x30315844 : 0x31545844],[128,98]]) view.setUint32(k,v,true);
  return view;
}

for (const width of [2048,4096]) test("moving a diagonal street leaves no strip of old asphalt, including 4×4 block corners at "+width,()=>{
  const view=header(true),scale=31/32/256;
  for (const at of [12,16]) view.setUint32(at,width,true);
  const diagonal=roadFootprint([{...main,a:{x:10,y:15},b:{x:235,y:135},half:5.6}]);
  const patches=pictureChanges(view,[scale,scale,0,0],0,0,diagonal).strips;
  const n=width/4,step=1/(n*scale),limit=148+16*n*n;
  const sources=new Map<number,number>();
  for (let k=0;k<patches.length && patches[k]<limit;k+=3) sources.set(patches[k],patches[k+1]);
  const missing:number[]=[],asphalt:number[]=[];
  // The closest texel to the road can be three eighths of a block from its centre on both axes.
  for (let i=100;i<200;i++) for (let j=0;j<n;j++) {
    const x=(i+.5)*step,z=(j+.5)*step,d=Math.abs(15*(z-15)-8*(x-10))/17;
    const key=148+16*(j*n+i),from=sources.get(key);
    if (d<=5.6+.2+3/8*step*23/17 && !from) missing.push(key);
    if (from) {
      const index=(from-148)/16;
      if (diagonal.wheel((index%n+.5)*step,(Math.floor(index/n)+.5)*step)) asphalt.push(from);
    }
  }
  expect(missing).toHaveLength(0);
  expect(asphalt).toHaveLength(0);
});

test("the replacement never borrows asphalt from a parallel street or a crossing",()=>{
  const view=header(true),n=512;
  for (const at of [12,16]) view.setUint32(at,4*n,true);
  const parallel={...side,a:{x:51,y:0},b:{x:51,y:256},half:2.5};
  const paved=roadFootprint([{...parallel,main:true},{...side,main:true}]);
  const patches=pictureChanges(view,[1/256,1/256,0,0],0,0,roadFootprint([main,parallel,side])).strips;
  const bad:number[]=[];
  for (let k=0;k<patches.length && patches[k]<148+16*n*n;k+=3) {
    const index=(patches[k+1]-148)/16;
    if (paved.picture((index%n+.5)/2,(Math.floor(index/n)+.5)/2)) bad.push(index);
  }
  expect(bad).toHaveLength(0);
});

for (const bc7 of [false,true]) test("the picture changes only in the main street, preserving the junction and all mip levels "+bc7,()=>{
  const offsets=pictureChanges(header(bc7),[1/256,1/256,0,0],0,0,mask).strips;
  const size=bc7 ? 16 : 8, start=bc7 ? 148 : 128;
  const moves=new Map<number,number>();
  for (let k=0;k<offsets.length;k+=3) {
    expect(offsets[k+2]).toBe(size);
    moves.set(offsets[k],offsets[k+1]);
  }
  for (let level=0,base=start;level<3;level++) {
    const across=128>>level,metres=256/across;
    const at=(x:number,z:number)=>base+size*(Math.floor(x/metres)+Math.floor(z/metres)*across);
    expect(moves.has(at(40,40))).toBe(true);
    expect(moves.has(at(40,88))).toBe(false);
    expect(moves.has(at(90,40))).toBe(false);
    const bank=(moves.get(at(40,40))!-base)/size%across*metres;
    expect(bank<32 || bank>=48).toBe(true);
    base+=across*across*size;
  }
});

test("the inner edge of a path cuts through a block, keeps its own pixels and never supplies grass",()=>{
  const view=header(true),n=512;
  for (const at of [12,16]) view.setUint32(at,4*n,true);
  const paved=(x:number)=>Number(x>=46.25 && x<50.5);
  const {strips,edges}=pictureChanges(view,[1/256,1/256,0,0],0,0,mask,paved);
  const at=(x:number,z:number)=>148+16*(Math.floor(z*2)*n+Math.floor(x*2));
  const changed=new Map<number,number>();
  for (let k=0;k<strips.length && strips[k]<148+16*n*n;k+=3) changed.set(strips[k],k);
  expect(changed.has(at(46.75,35))).toBe(false);
  expect(changed.has(at(45.75,35))).toBe(true);
  const index=changed.get(at(46,35));
  expect(index).toBeDefined();
  const edge=edges.find(e=>e.index===index);
  expect(Array.from(edge!.keep)).toEqual(Array(4).fill([0,64,191,255]).flat());
  const bad=[...changed.values()].filter(i=>paved(((strips[i+1]-148)/16%n+.5)/2));
  expect(bad).toHaveLength(0);
});

test("a path on a block boundary has the same one-texel blend on both neighbours",()=>{
  const view=header(true),n=512;
  for (const at of [12,16]) view.setUint32(at,4*n,true);
  const {strips,edges}=pictureChanges(view,[1/256,1/256,0,0],0,0,mask,x=>Number(x>=37 && x<39));
  const boundary=148+16*(70*n+74);
  const row=(i:number)=>edges.find(e=>strips[e.index]===boundary+i*16)?.keep.slice(0,4);
  expect(row(-1)).toEqual(Uint8Array.of(0,0,0,64));
  expect(row(0)).toEqual(Uint8Array.of(191,255,255,255));
});

test("only mixed path blocks go to the local encoder, with the original, donor and a 4×4 mask",async()=>{
  const image=new Blob([new Uint8Array(16).fill(17),new Uint8Array(16).fill(83)]);
  const strips=Uint32Array.of(0,16,16,16,0,16),keep=new Uint8Array(16).fill(128);
  const api=spyOn(globalThis,"fetch").mockResolvedValue(new Response(new Uint8Array(16).fill(47)));
  const previous=Object.getOwnPropertyDescriptor(globalThis,"location");
  Object.defineProperty(globalThis,"location",{value:{origin:"http://localhost:8801",href:"blob:http://localhost:8801/studio"},configurable:true});
  try {
    const blocks=await mixEdges(image,header(true),strips,[{index:3,keep}]);
    expect(api).toHaveBeenCalledTimes(1);
    const [url,request]=api.mock.calls[0];
    expect(String(url)).toBe("http://localhost:8801/api/studio/verge");
    const body=new Uint8Array(await new Response(request!.body).arrayBuffer());
    expect(body).toEqual(Uint8Array.of(7,...Array(16).fill(83),...Array(16).fill(17),...keep));
    expect(strips).toEqual(Uint32Array.of(0,16,16,16,image.size,16));
    expect(blocks).toEqual(new Uint8Array(16).fill(47));
    api.mockResolvedValue(new Response(new Uint8Array(15)));
    await expect(mixEdges(image,header(true),Uint32Array.of(0,16,16),[{index:0,keep}])).rejects.toThrow("ground");
  } finally {
    api.mockRestore();
    if (previous) Object.defineProperty(globalThis,"location",previous);
    else Reflect.deleteProperty(globalThis,"location");
  }
});

test("world texture phase wraps on both sides of zero and the distant map keeps its UV orientation",()=>{
  const scale=31/32/256;
  const uv=projection(new Float32Array(),31/32);
  expect(uv).toEqual([scale,scale,0,0]);
  const vertices=Float32Array.from([[-8192,4096,0,0],[-8128,4096,.0312,0],[-6144,2048,1,-1]]
    .flatMap(([x,z,u,v])=>[x,0,z,0,1,0,u,v,1,0,0]));
  const [a,b,c,d]=projection(vertices);
  expect(-8192*a+c).toBeCloseTo(0,5);
  expect(4096*b+d).toBeCloseTo(0,5);
  expect(-6144*a+c).toBeCloseTo(1,5);
  expect(2048*b+d).toBeCloseTo(-1,5);
  const offset=pictureChanges(header(),uv,0,0,mask).strips;
  const line=pictureChanges(header(),uv,-256,0,roadFootprint([{...main,a:{x:-216,y:0},b:{x:-216,y:256}}])).strips;
  expect(line.length).toBeGreaterThan(0);
  expect(line[0]-offset[0]).toBe(4*8);
});

test("the project remembers the same photo for all tyre materials, with distant tiles in survey order",()=>{
  const vertices=Float32Array.from([[0,0],[0,2],[2,0]].flatMap(([x,z])=>[x,1,z,0,1,0,x,z,1,0,0]));
  const mesh=(name:string,material:number)=>({source:{name,material},vertices,indices:Uint16Array.of(0,1,2)});
  const pages:number[]=[];
  survey([mesh("1GRASS_ground_0_-1",0),mesh("1GRASS_ground_far_1",1),mesh("1ROAD_ground_0_-1",0)],
    [{name:"ground_0_-1"},{name:"distant"}],undefined,pages);
  expect(pages).toEqual([1,0]);
});
