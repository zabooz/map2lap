import {expect,test} from "bun:test";
import {zipSync} from "fflate";
import {fittedMeshes,shellWalls} from "../export/assetto";
import {kn5Pieces,type PackedMesh} from "../export/kn5Pack";
import {trackScene,type Kit} from "../export/scene";
import {DEFAULT_DESIGN} from "../fastDesign";
import {withoutGroundPictures} from "../files/resources";
import {translate} from "../layout";
import {attachRoad,secondaryWorks} from "../measured/roadPictures";
import {validSpan,type SideSpan} from "../measured/sideWorks";
import {decode,encode} from "../project";
import {toBlueprint} from "./blueprint";
import type {TrackSource} from "./files";

/** One tile batches the active bridge, a second bridge and a tunnel in a single KN5 mesh.
 * The tunnel has the same footprint as the road above it. Coordinates in the chunks point north. */
function fixture({boreFirst=false,trimmed=false,shared=false,joint=false,offset=0,split=false,collapsed=false}={}) {
  function strip(z:number,h:number,from=20,to=80) {
    return [[from,z-4],[from,z+4],[to,z-4],[to,z+4]].flatMap(([x,y],i)=>
      [x,h,y,0,1,0,i%2,-(i>>1),1,0,0]);
  }
  function mesh(name:string,material:number,...strips:number[][]):PackedMesh {
    return {name,material,vertices:Float32Array.from(strips.flat()),
      indices:Uint16Array.from(strips.flatMap((_,i)=>[0,1,2,2,1,3].map(p=>4*i+p))),
      sphere:[50,35,0,90],active:true,visible:true,shadows:false,transparent:false,renderable:true,layer:0,lodIn:0,lodOut:500};
  }
  const decks="1ROAD_deck_asphalt_0_-1";
  const ground=[strip(8,35,0,20),strip(8,35,80,100)];
  const strips=[strip(8,35),strip(30,40),strip(8,24)],owners=[["own",2],["side",2],["bore",2]];
  if (split) {
    strips.splice(0,1,strip(8,35,20,40),strip(8,35,60,80));
    owners[0][1]=4;
    ground.push(strip(8,35,40,60));
  }
  if (joint) {
    strips.splice(1,1,strip(30,40,20,50),strip(30,40,50,80));
    owners[1][1]=4;
  }
  if (collapsed) {
    strips.splice(1,1,strip(30,40,20,20),strip(30,40,80,80));
    owners[1][1]=4;
  }
  if (trimmed) { strips[2][2]=7; strips[2][24]=7; }
  if (boreFirst) { strips.reverse(); owners.reverse(); }
  const meshes=[mesh("1ROAD_ground_0_-1",0,...ground),
    mesh("1GRASS_ground_0_-1",0,strip(8,18),strip(30,18)),mesh(decks,1,...strips),
    mesh("nocol_deck_concrete_0_-1",2,strip(30,38)),mesh("1WALL_tunnel_tub_0_-1",2,strip(8,31))];
  const materials=["ground_0_-1","asphalt","old_concrete"].map(name=>({name,shader:"ksPerPixel",depth:0,props:[],
    maps:[],alphaTest:false,blend:0}));
  const source=new Blob([...kn5Pieces({root:"source",meshes,materials,points:[],textures:[]})] as BlobPart[]);
  const chunks:object[]=[["own",8,35],["side",30,40],["bore",8,24]].map(([fid,z,h])=>({fid,deck:true,w:8,
    n:[[20,-Number(z),h],[80,-Number(z),h]],...fid==="bore" && {tunnel:true,tunnel_h:5,no_tube:shared,portal:[!trimmed,!trimmed]}}));
  if (shared) chunks.push({tube_only:true,tunnel:true,tunnel_h:5,portal:[false,false],
    n:[[20,-12,24],[80,-12,24]],outer_rows:[20,80].map(x=>[[x,-4,24],[x,-20,24]])});
  if (joint) chunks.splice(1,1,
    {fid:"side",deck:true,w:8,n:[[20,-30,40],[50,-30,40]],ground_ends:[true,false]},
    {fid:"side",deck:true,w:8,tunnel:true,n:[[50.000000001,-30,40],[80,-30,40]],portal:[true,true]});
  if (split) chunks.splice(0,1,...[20,60].map(x=>({fid:"own",deck:true,w:8,n:[[x,-8,35],[x+20,-8,35]]})));
  const roads={tile:[0,-1],size:2048,layers:[],build:{editor:{chunks},source_ownership:{[decks]:owners}},
    features:[{id:"own",layer:"roads",spec:{width:8},geometry:[[[0,8],[100,8]]],level_ranges:[[.2+offset,.8+offset,"bridge"]]}]};
  return {name:"test",objects:{},files:new Map([
    ["test.kn5",source],["data/map2lap_route.txt",new Blob(["anchor 46 15\n0 8\n100 8\n"])],
    ["data/map2lap_editor/0_-1.zip",new Blob([zipSync({"tile.json":new TextEncoder().encode(JSON.stringify(roads))})])],
  ])} satisfies TrackSource;
}

async function opened(source:TrackSource) {
  const blobs=new Map<string,Blob>();
  const plan=withoutGroundPictures(decode(encode(await toBlueprint(source,{store:async blob=>{
    const id=String(blobs.size+1).padStart(64,"0");
    blobs.set(id,blob);
    return id;
  }}))));
  source.files.clear();
  const kit:Kit={models:{},sheets:{}},read=async(id:string)=>blobs.get(id)!;
  await attachRoad(kit,plan.resources!.road,undefined,undefined,read);
  return {plan,kit,read};
}

test("the route follows its own bridge even if the tunnel below comes first in the KN5",async()=>{
  const {kit}=await opened(fixture({boreFirst:true}));
  const other=secondaryWorks(kit)!;
  expect(new Set(other.floors.flatMap(p=>[...p.indices].map(i=>p.position[3*i+1])))).toEqual(new Set([24,40]));
  expect(other.spans.filter(s=>s.clear)).toHaveLength(1);
});

test("two collapsed rows with distinct KN5 indices cannot create a bridge without pavement",async()=>{
  const {kit}=await opened(fixture({collapsed:true}));
  const {spans,floors}=secondaryWorks(kit)!;
  expect(spans.filter(s=>!s.clear)).toHaveLength(0);
  expect(floors.reduce((n,f)=>n+f.indices.length/3,0)).toBe(2);
});

test("a narrowed tunnel floor keeps its own width while the outer wall reaches the original cut",async()=>{
  const {kit,plan}=await opened(fixture({trimmed:true}));
  const side=trackScene(plan,kit,4).meshes.filter(m=>m.name.startsWith("side_"));
  const floor=secondaryWorks(kit)!.spans.find(s=>s.clear)!;
  expect(floor.rims[0].slice(0,6)).toEqual([20,24,7,20,24,12]);
  const shell=side.find(m=>m.name.endsWith("tunnel_lining"))!.parts[0].position;
  expect(Math.min(...shell.filter((_,i)=>i%3===2))).toBeLessThanOrEqual(2.8);
  expect(Math.min(...shell.filter((_,i)=>i%3===0))).toBeLessThan(20);
  expect(side.some(m=>m.name.endsWith("tunnel_portals"))).toBe(false);
});

test("a shared bore gets one lining and a tile boundary has no portal",async()=>{
  const {kit,plan}=await opened(fixture({shared:true}));
  const side=trackScene(plan,kit,4).meshes.filter(m=>m.name.startsWith("side_"));
  expect(side.filter(m=>m.name.endsWith("tunnel_lining"))).toHaveLength(1);
  expect(side.some(m=>m.name.endsWith("tunnel_portals"))).toBe(false);
  expect(secondaryWorks(kit)?.spans.find(s=>s.clear)?.rims[0]).toEqual([20,24,4,20,24,20]);
});

test("the last rim of a bridge is also the first rim of an adjoining tunnel",async()=>{
  const {kit}=await opened(fixture({joint:true}));
  const {spans,floors}=secondaryWorks(kit)!;
  const bridge=spans.find(s=>!s.clear)!,bore=spans.find(s=>s.clear && s.rims[0][1]===40);
  expect(bridge.rims.at(-1)).toEqual([50,40,26,50,40,34]);
  expect(bore?.rims[0]).toEqual(bridge.rims.at(-1)!);
  expect(floors.reduce((n,f)=>n+f.indices.length/3,0)).toBe(6);
});

test("a mapped interval shifted along the same road never leaves a second road over the bridge",async()=>{
  const {plan,kit}=await opened(fixture({offset:.05}));
  expect(plan.nodes.filter(n=>n.structure).map(n=>n.x)).toEqual([20]);
  expect(secondaryWorks(kit)?.spans).toHaveLength(2);
});

test("two built spans in a single mapped interval leave their stretch of ordinary road in between",async()=>{
  const {plan,kit}=await opened(fixture({split:true}));
  expect(plan.nodes.filter(n=>n.structure).map(n=>n.x)).toEqual([20,60]);
  expect(secondaryWorks(kit)?.spans).toHaveLength(2);
});

test("a saved span cannot turn a small floor into a continent-wide structure",()=>{
  const span:SideSpan={clear:0,ends:[true,false],rims:[[0,1400,0,0,1400,10],[50,1400,0,50,1400,10]]};
  expect(validSpan(span)).toBe(true);
  span.rims[0][1]=span.rims[0][4]=1e6;
  expect(validSpan(span)).toBe(false);
  span.rims[0][1]=span.rims[0][4]=1400;
  span.rims[0][5]=span.rims[1][5]=1e6;
  expect(validSpan(span)).toBe(false);
});

test("opening a road keeps every other deck once and builds Studio structures on it, including a bore below the route",async()=>{
  const {plan,kit,read}=await opened(fixture());
  const {meshes}=trackScene(plan,kit,4);
  const side=meshes.filter(m=>m.name.startsWith("side_"));
  const tops=side.find(m=>m.name==="side_road");
  expect(tops?.surface).toBe("road");
  expect(tops!.parts.reduce((n,p)=>n+p.indices.length,0)).toBe(12);
  expect(new Set(tops!.parts.flatMap(p=>[...p.indices].map(i=>p.position[3*i+1])))).toEqual(new Set([24,40]));
  expect(meshes.filter(m=>m.name==="bridge_deck")).toHaveLength(1);
  expect(side.filter(m=>m.name.endsWith("bridge_deck"))).toHaveLength(1);
  expect(side.filter(m=>m.name.endsWith("tunnel_lining"))).toHaveLength(1);
  expect(side.some(m=>m.name.endsWith("tunnel_portals"))).toBe(true);
  expect(side.some(m=>m.parts.some(p=>p.material.name==="old_concrete"))).toBe(false);
  expect(fittedMeshes(side).filter(m=>m.name==="1ROAD_studio_edge_side_road")).toHaveLength(1);
  expect(shellWalls(side,{name:"WALL"}).length).toBeGreaterThan(0);
  const moved=translate(plan,1,{x:0,y:-4});
  const edited=trackScene(moved,kit,4).meshes.find(m=>m.name==="side_road");
  expect(edited?.parts.map(p=>p.position)).toEqual(tops!.parts.map(p=>p.position));
  const fresh:Kit={models:{},sheets:{}};
  const design={...DEFAULT_DESIGN,world:"alpine" as const};
  await attachRoad(fresh,plan.resources!.road,design,undefined,read);
  expect(secondaryWorks(fresh)?.floors).toEqual(tops!.parts);
  expect(secondaryWorks(fresh)?.spans).toHaveLength(2);
});
