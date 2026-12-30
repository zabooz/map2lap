import {expect,test} from "bun:test";
import {setEdge,type Edge,type Sides} from "../edges";
import {trackScene} from "../export/scene";
import {DEFAULT_TERRAIN} from "../landscape";
import {add,blank,trace,type Layout} from "../layout";
import type {Kit,Part} from "../model";
import {profile} from "../profile";
import {ribbon} from "../road";
import {terrainSites} from "../terrain";
import {sitesOf} from "./generated";
import {attachScene,initialScenery} from "./initial";
import {decodeScenery,packScene,type SceneModel} from "./sceneryResource";

const road=add({...blank(),width:6},[-60,0,60].map(x=>({x,y:0})));
const id="c".repeat(64);

test("a new concrete sidewalk reuses the imported slab and curb finishes even when the last original is replaced",async()=>{
  const kit:Kit={models:{},sheets:{}};
  const parts=["sidewalk","kerbstone"].map((name,i)=>({...strip(.15),material:{name,texture:"sheet"+i,light:[.43,.27,.05,20] as const}}));
  const source=await decodeScenery(id,packScene({models:[{name:"Sidewalk",role:"walk",layer:"props",parts,hulls:{kerb:[strip(0)]}}],
    sheets:{sheet0:new Blob(["slab"]),sheet1:new Blob(["curb"])},keys:Uint32Array.of(0),poses:Float32Array.of(0,0,4,0,1,0,0,1)},sites(road).points));
  await attachScene(kit,id,async()=>source);
  const plan=setEdge({...road,looks:{gate:"none",pit:"none"},terrain:{...DEFAULT_TERRAIN,form:"flat"},resources:{scenery:id}},[0,1],"both",{sidewalk:3,sidewalkStyle:"concrete"});
  for (const format of ["glb","ac"] as const) {
    const scene=trackScene(plan,kit,2,format);
    for (const side of ["left","right"]) for (const [piece,expected] of [["pavement","slab"],["curb","curb"]]) {
      const {material}=scene.meshes.find(m=>m.name===piece+"_"+side)!.parts[0];
      expect(material.light).toEqual([.43,.27,.05,20]);
      expect(await kit.sheets[material.texture!].text()).toBe(expected);
    }
  }
});
function sites(plan:Layout) {
  const path=trace(plan);
  return terrainSites(ribbon(plan,path,profile(plan,path)),50);
}
function strip(h:number):Part {
  return {position:Float32Array.of(-12,h,-1,-12,h,1,12,h,1,12,h,-1),normal:Float32Array.from({length:12},(_,i)=>Number(i%3===1)),
    indices:Uint32Array.of(0,1,2,0,2,3),uv:Float32Array.of(0,0,0,1,24,1,24,0),material:{name:"Bricks"}};
}
async function survey() {
  const kit:Kit={models:{},sheets:{}};
  const models:SceneModel[]=[
    {name:"Sidewalk",role:"walk",layer:"props",parts:[strip(0)],hulls:{kerb:[strip(-.01)]}},
    ...["guardrail","retaining wall","fence","parapet"].map(variant=>({name:variant,role:"guard" as const,variant,layer:"props" as const,parts:[strip(.5)],hulls:{wall:[strip(.45)]}})),
  ];
  const pose=(z:number,h=.15,x=0)=>[x,h,z,0,1,0,0,1];
  const source=await decodeScenery(id,packScene({models,sheets:{},keys:Uint32Array.of(0,0,0,0,1,2,3,4,0),
    poses:Float32Array.from([pose(4),pose(-4),pose(4,6),pose(10),pose(4),pose(4),pose(4),pose(4),pose(4,.15,36)].flat())},sites(road).points));
  await attachScene(kit,id,async()=>source);
  const items=(edge?:Edge,sides:Sides="right",sections=[0,1])=>initialScenery(kit,id,undefined,[],undefined,sites(edge ? setEdge(road,sections,sides,edge) : road));
  return {kit,items};
}

test("an imported curb and wheel surface move out with the shoulder on their own side and level",async()=>{
  const {kit,items}=await survey(),before=items();
  for (const width of [1,2,3]) {
    const after=items({shoulder:width}),walk=after[0].fitted!;
    expect(walk).toBeDefined();
    for (const p of [walk.ready![0],walk.hulls!.kerb![0]]) {
      expect(p.position[2]+after[0].z).toBeCloseTo(3+width,4);
      expect(p.position[5]+after[0].z).toBeCloseTo(5+width,4);
      expect(p.uv).toEqual(strip(0).uv);
    }
    expect(after[4].fitted?.hulls?.wall?.[0].position[2]).toBeCloseTo(width-1,4);
    for(const i of [1,2,3,5,6,7]) expect(after[i]).toBe(before[i]);
    expect(sitesOf(after)).toEqual(sitesOf(before));
  }
  expect(kit.models[before[0].key].ready![0].position).toEqual(strip(0).position);
  expect(items()).toBe(before);
});

test("a single imported model can carry strips on different levels over the same footprint",async()=>{
  const kit:Kit={models:{},sheets:{}};
  const floors=[strip(0),strip(6)];
  const source=await decodeScenery(id,packScene({models:[
    {name:"Sidewalk",role:"walk",layer:"props",parts:floors,hulls:{kerb:floors}},
    {name:"Guard rail",role:"guard",variant:"guardrail",layer:"props",parts:floors,hulls:{wall:floors}},
  ],sheets:{},keys:Uint32Array.of(0,1),poses:Float32Array.of(0,.15,4,0,1,0,0,1, 0,.5,-4,0,1,0,0,1)},sites(road).points));
  await attachScene(kit,id,async()=>source);
  const next=initialScenery(kit,id,undefined,[],undefined,sites(setEdge(road,[0,1],"both",{shoulder:2})));
  next.forEach(({fitted},i)=>{
    for (const shapes of [fitted!.ready!,i ? fitted!.hulls!.wall! : fitted!.hulls!.kerb!]) {
      expect(shapes[0].position[2]).toBeCloseTo(i ? -3 : 1);
      expect(shapes[1].position).toEqual(floors[1].position);
    }
  });
});

test("the base of a guard post sunk into a steep bank moves as far as the beam",async()=>{
  const kit:Kit={models:{},sheets:{}},rail=strip(0);
  // A low collision foot can be more than a metre and a half below the road, as in Puncak.
  rail.position=Float32Array.of(-6,-1.77,0,-6,-.72,0,6,-.72,0,6,-1.77,0);
  const source=await decodeScenery(id,packScene({models:[{name:"Steel",role:"guard",variant:"guardrail",layer:"props",parts:[rail],hulls:{wall:[rail]}}],
    sheets:{},keys:Uint32Array.of(0),poses:Float32Array.of(0,0,4,0,1,0,0,1)},sites(road).points));
  await attachScene(kit,id,async()=>source);
  const [p]=initialScenery(kit,id,undefined,[],undefined,sites(setEdge(road,[0,1],"right",{shoulder:8})));
  for (const {position:v} of [p.fitted!.ready![0],p.fitted!.hulls!.wall![0]]) {
    expect(v[5]).toBeCloseTo(8);
    expect(v[2]).toBeCloseTo(v[5]);
  }
});

test("a replacement barrier stands between the new shoulder and the original walk",async()=>{
  const {items}=await survey();
  for (const shoulder of [0,2]) {
    const placed=items({barrier:true,shoulder});
    expect(placed[4].hidden).toBe(true);
    const walk=placed[0].fitted!;
    expect(walk).toBeDefined();
    for (const p of [walk.ready![0],walk.hulls!.kerb![0]])
      expect(p.position[2]+placed[0].z).toBeCloseTo(3+shoulder+.24,4);
  }
});

test("off and a replacement both clear just the selected part of a long imported sidewalk",async()=>{
  const {items}=await survey(),before=items();
  for (const sidewalk of [0,2.5]) {
    const after=items({sidewalk},"right",[0]), walk=after[0].fitted!;
    expect(walk).toBeDefined();
    for(const {position,indices} of [walk.ready![0],walk.hulls!.kerb![0]]) {
      const along=Array.from(indices,i=>position[3*i]);
      expect(Math.min(...along)).toBeCloseTo(0,4);
      expect(Math.max(...along)).toBe(12);
    }
    for(const i of [1,2,3,4,5,6,7,8]) expect(after[i]).toBe(before[i]);
    expect(items({sidewalk},"both").map(p=>!!p.hidden)).toEqual([true,true,false,false,false,false,false,false,true]);
  }
  expect(items()).toBe(before);
});

test("Off also clears a matching curb which strays onto its own half of the carriageway",async()=>{
  const kit:Kit={models:{},sheets:{}};
  // The mapped road is 70 cm wider here. The inner lip and its wheel surface must leave with the sidewalk.
  const source=await decodeScenery(id,packScene({models:[{name:"Sidewalk",role:"walk",layer:"props",parts:[strip(0)],hulls:{kerb:[strip(-.01)]}}],
    sheets:{},keys:Uint32Array.of(0,0),poses:Float32Array.of(0,.15,3.3,0,1,0,0,1, 0,.15,-3.3,0,1,0,0,1)},sites(road).points));
  await attachScene(kit,id,async()=>source);
  const before=initialScenery(kit,id,undefined,[],undefined,sites(road));
  for (const sidewalk of [0,2]) {
    const after=initialScenery(kit,id,undefined,[],undefined,sites(setEdge(road,[0,1],"right",{sidewalk})));
    expect(after[0].hidden).toBe(true);
    expect(after[1]).toBe(before[1]);
  }
});

test("a section barrier replaces only the imported guard rail, never a fence or a retaining wall",async()=>{
  const {items}=await survey();
  for(const barrier of [false,true]) expect(items({barrier}).map(p=>!!p.hidden)).toEqual([false,false,false,false,true,false,false,false,false]);
});

test("the imported sidewalk of a crossing side street stays where it is",async()=>{
  const kit:Kit={models:{},sheets:{}};
  const source=await decodeScenery(id,packScene({models:[{name:"Sidewalk",role:"walk",layer:"props",parts:[strip(0)]}],sheets:{},
    keys:Uint32Array.of(0),poses:Float32Array.of(0,.15,15,Math.PI/2,1,0,0,1)},sites(road).points));
  await attachScene(kit,id,async()=>source);
  const items=(edge:Edge)=>initialScenery(kit,id,undefined,[],undefined,sites(setEdge(road,[0,1],"right",edge)));
  expect(items({shoulder:2})[0]).toBe(items({})[0]);
  expect(items({sidewalk:0})[0]).toBe(items({})[0]);
});

test("the built-in shoulder of an imported bridge never edits the saved scene",async()=>{
  const plan=add({...blank(),width:6},[{x:-60,y:0},{x:60,y:0}]);
  plan.nodes[0].structure="bridge";
  const base=sites(plan),kit:Kit={models:{},sheets:{}};
  const source=await decodeScenery(id,packScene({models:[{name:"Sidewalk",role:"walk",layer:"props",parts:[strip(0)]}],sheets:{},
    keys:Uint32Array.of(0),poses:Float32Array.of(0,.15,4,0,1,0,0,1)},base.points));
  await attachScene(kit,id,async()=>source);
  const items=(s:typeof base)=>initialScenery(kit,id,undefined,[],undefined,s);
  expect(items(base)[0].fitted).toBeUndefined();
  expect(items(sites(setEdge(plan,0,"right",{shoulder:2})))[0].fitted!.ready![0].position[2]).toBeCloseTo(0,4);
});

test("the end of a displaced sidewalk eases back into a side street without folding its triangles",async()=>{
  const kit:Kit={models:{},sheets:{}};
  const pavement=strip(0);
  // A corner turns away from this road. Farther up the side street the pavement climbs a bank.
  pavement.position=Float32Array.of(0,0,3, 0,0,7, 6,1.7,8, 6,0,7);
  const source=await decodeScenery(id,packScene({models:[{name:"Sidewalk",role:"walk",layer:"props",parts:[pavement]}],sheets:{},
    keys:Uint32Array.of(0),poses:Float32Array.of(0,.15,0,0,1,0,0,1)},sites(road).points));
  await attachScene(kit,id,async()=>source);
  const [p]=initialScenery(kit,id,undefined,[],undefined,sites(setEdge(road,[0,1],"right",{shoulder:3})));
  const v=p.fitted!.ready![0].position;
  expect(v[2]).toBeCloseTo(6);
  expect(v[8]).toBeGreaterThan(v[5]);
  expect(v[8]).toBeGreaterThan(v[11]);
});

test("a wider shoulder leaves room for the original walk up to an imported house, on its own level only",async()=>{
  const kit:Kit={models:{},sheets:{}},wall=strip(0);
  wall.position=Float32Array.of(-10,-2,0,-10,5,0,10,5,0,10,-2,0);
  const source=await decodeScenery(id,packScene({models:[
    {name:"Sidewalk",role:"walk",layer:"props",parts:[strip(0)],hulls:{kerb:[strip(-.01)]}},
    {name:"House",layer:"buildings",building:true,parts:[wall],hulls:{wall:[wall]}},
  ],sheets:{},keys:Uint32Array.of(0,1,1),poses:Float32Array.of(0,.15,4,0,1,0,0,1, 0,0,6.5,0,1,0,0,1, 0,8,-4,0,1,0,0,1)},sites(road).points));
  await attachScene(kit,id,async()=>source);
  const exportWith=(edge:Edge)=>trackScene({...setEdge(road,[0,1],"both",edge),resources:{scenery:id},terrain:{...DEFAULT_TERRAIN,form:"flat"},looks:{gate:"none",pit:"none"}},kit,2);
  const extent=(scene:ReturnType<typeof exportWith>,name:string)=>{
    const m=scene.meshes.find(m=>m.name===name)!;
    return Math.max(...m.parts.flatMap(p=>Array.from(p.position).filter((_,i)=>i%3===2 && Math.abs(p.position[i-2])<5).map(Math.abs)));
  };
  const scene=exportWith({shoulder:3});
  expect(extent(scene,"shoulder_right")).toBeLessThanOrEqual(4.5);
  expect(extent(scene,"shoulder_right")).toBeGreaterThan(4.3);
  expect(extent(scene,"shoulder_left")).toBeCloseTo(6);
  expect(scene.meshes.find(m=>m.name==="House")!.parts[0].position).toEqual(wall.position);
  const fresh=exportWith({sidewalk:5});
  expect(extent(fresh,"pavement_right")).toBeLessThanOrEqual(6.5);
  expect(extent(fresh,"pavement_left")).toBeCloseTo(8);
});

test("a long narrow corner at a side street keeps its winding where the shoulder tapers beside a building",async()=>{
  const kit:Kit={models:{},sheets:{}};
  // Sotschi, about 1050 m from the start, expressed in the local road frame.
  const corner={...strip(0),position:Float32Array.of(4.928,0,2.487, .143,1.58,11.449, .448,1.5,10.755),
    normal:Float32Array.of(0,1,0,0,1,0,0,1,0),indices:Uint32Array.of(0,1,2),uv:new Float32Array(6)};
  const source=await decodeScenery(id,packScene({models:[{name:"Sidewalk",role:"walk",layer:"props",parts:[strip(0),corner],hulls:{kerb:[corner]}}],
    sheets:{},keys:Uint32Array.of(0),poses:Float32Array.of(0,.15,3,0,1,0,0,1)},sites(road).points));
  await attachScene(kit,id,async()=>source);
  const s=sites(setEdge(road,[0,1],"right",{shoulder:8}));
  for (const r of s.verges!.rows) if (r.side) r.shoulder=Math.min(8,Math.max(0,7.045+r.p.x/3));
  const [p]=initialScenery(kit,id,undefined,[],undefined,s);
  for (const {position:v} of [p.fitted!.ready![1],p.fitted!.hulls!.kerb![0]])
    expect((v[3]-v[0])*(v[8]-v[2])-(v[6]-v[0])*(v[5]-v[2])).toBeGreaterThan(0);
});

test("a strip between the two legs of a hairpin cannot be pulled through itself",async()=>{
  const kit:Kit={models:{},sheets:{}};
  const bend=add({...blank(),width:6},[{x:-60,y:0},{x:60,y:0},{x:60,y:24},{x:-60,y:24}]);
  bend.nodes.forEach(node=>node.curve={kind:"line"});
  const p=strip(0);
  // Two opposing road edges compete for a long slab in the inside of a bend, as in Heiligenblut.
  const along=[3,5,8,11.98,12.02,14,18,21];
  p.position=Float32Array.from(along.flatMap(z=>[-3,0,z,3,0,z]));
  p.indices=Uint32Array.from(along.slice(1).flatMap((_,i)=>[2*i,2*i+2,2*i+1, 2*i+1,2*i+2,2*i+3]));
  p.normal=p.position.map((_,i)=>Number(i%3===1));
  p.uv=new Float32Array(4*along.length);
  const source=await decodeScenery(id,packScene({models:[{name:"Sidewalk",role:"walk",layer:"props",parts:[p],hulls:{kerb:[p]}}],
    sheets:{},keys:Uint32Array.of(0),poses:Float32Array.of(0,.15,0,0,1,0,0,1)},sites(bend).points));
  await attachScene(kit,id,async()=>source);
  const [placed]=initialScenery(kit,id,undefined,[],undefined,sites(setEdge(bend,[0,2],"right",{shoulder:6})));
  const v=placed.fitted!.ready![0].position;
  expect(v).toEqual(placed.fitted!.hulls!.kerb![0].position);
  expect(v[2]).toBeCloseTo(9,2);
  expect(v.at(-1)).toBeCloseTo(15,2);
  for(let i=8;i<v.length;i+=3) expect(v[i]).toBeGreaterThan(v[i-6]);
});

test("the fan of thin sidewalk faces at the beginning of a taper stays open on both surfaces",async()=>{
  const kit:Kit={models:{},sheets:{}},fan=strip(0);
  fan.position=Float32Array.of(-6.875,0,.108, -6.111,0,.146, -5.361,0,.258, 4.928,.89,2.487);
  fan.indices=Uint32Array.of(0,1,3,1,2,3);
  const source=await decodeScenery(id,packScene({models:[{name:"Sidewalk",role:"walk",layer:"props",parts:[fan],hulls:{kerb:[fan]}}],
    sheets:{},keys:Uint32Array.of(0),poses:Float32Array.of(0,.15,3,0,1,0,0,1)},sites(road).points));
  await attachScene(kit,id,async()=>source);
  const s=sites(setEdge(road,[0,1],"right",{shoulder:5.25}));
  for (const r of s.verges!.rows) if (r.side) r.shoulder=Math.min(5.25,Math.max(0,7.045+r.p.x/3));
  const [p]=initialScenery(kit,id,undefined,[],undefined,s);
  const v=p.fitted!.ready![0].position;
  expect(v).toEqual(p.fitted!.hulls!.kerb![0].position);
  for(const a of [0,3]) expect((v[a+3]-v[a])*(v[11]-v[a+2])-(v[9]-v[a])*(v[a+5]-v[a+2])).toBeGreaterThan(0);
});
