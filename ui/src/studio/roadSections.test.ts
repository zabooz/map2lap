import {expect, test} from "bun:test";
import {drop} from "./cut";
import {trackScene, type Kit} from "./export/scene";
import {DEFAULT_DESIGN} from "./fastDesign";
import {DEFAULT_TERRAIN} from "./landscape";
import {add, blank, patch, reverse, split, type Layout} from "./layout";
import {attachRoad, packRoadPictures} from "./measured/roadPictures";
import type {Part} from "./model";
import {STRIPS} from "./pavement";
import {decode, projectFile, validate} from "./project";
import {DEFAULT_LINES, type RoadLines} from "./roadLook";

const flat: Layout = add({...blank(), name:"Promenade", width:8, terrain:{...DEFAULT_TERRAIN,form:"flat"}, looks:{gate:"none",pit:"none"}},
  [-60,-20,20,60].map(x=>({x,y:0})));
const kit: Kit = {models:{},sheets:{},surfaces:{
  asphalt:{texture:"asphalt",metres:12,across:8},dark:{texture:"dark",normal:"dark_nm",metres:8,across:4},
  setts:{texture:"cobbles",metres:5,across:2},
},roads:{alpine:{texture:"mountain",metres:16,wet:true,bare:{texture:"mountain_bare",metres:16,lines:DEFAULT_LINES}}}};
const yellow:RoadLines = {...DEFAULT_LINES,edge:"none",centre:"double",centreColour:"yellow"};
const none:RoadLines = {...DEFAULT_LINES,edge:"none",centre:"none"};
const extent = ({position,indices}:Part) => {
  let low=Infinity,high=-Infinity;
  for (const i of indices) {low=Math.min(low,position[3*i]); high=Math.max(high,position[3*i]);}
  return [low,high];
};
const lines = (scene:ReturnType<typeof trackScene>) => scene.meshes.find(m=>m.name==="road_lines")?.parts ?? [];

test("the outgoing section keeps its appearance through a cut, reversal and blueprint round trip",()=>{
  const paving = {surface:"dark",colour:"#305577",lines:yellow} as const;
  const style = patch(flat,1,{paving});
  const copy = decode(new TextDecoder().decode(projectFile(validate(reverse(split(style,1,.5))))));
  expect(copy.nodes.map(n=>n.paving)).toEqual([undefined,paving,paving,undefined,undefined]);
});

test("invalid section appearance and lane fields inside a finish are rejected",()=>{
  for(const paving of [{surface:"broken"},{colour:"blue"},{lines:{...none,centre:"triple"}},{lanes:4},[],null])
    expect(()=>validate({...flat,nodes:[{...flat.nodes[0],paving},...flat.nodes.slice(1)]})).toThrow();
  expect(()=>validate({...flat,paving:{sections:"damaged"}})).toThrow();
  expect(()=>validate({...flat,nodes:[{...flat.nodes[0],paving:{colour:"#fefe21"}},...flat.nodes.slice(1)]})).toThrow();
});

test("deleting a section clears just its own paving so a replacement starts with the track settings",()=>{
  const first=patch(flat,0,{paving:{surface:"concrete"}});
  const gap=drop(patch(first,1,{paving:{surface:"dark",lines:yellow}}),1);
  expect(gap.nodes[1].gap).toBe(true);
  expect(gap.nodes[1].paving).toBeUndefined();
  expect(gap.nodes[0].paving).toEqual({surface:"concrete"});
});

test("a section changes its own scan, UV scale and lines without changing the driving grid",()=>{
  const track={...flat,paving:{surface:"asphalt",lines:none}} as const;
  const custom=patch(track,1,{paving:{surface:"dark",lines:yellow}});
  const plain=trackScene(track,kit,2);
  for (const format of ["ac","glb"] as const) {
    const scene=trackScene(custom,kit,2,format), parts=scene.meshes[0].parts;
    expect(parts.map(p=>p.material.texture)).toEqual(["asphalt","dark","asphalt"]);
    expect(parts.map(extent)).toEqual([[-60,-20],[-20,20],[20,60]]);
    expect(parts[1].uv[0]).toBeCloseTo(-.5);
    expect(parts[1].uv[1]).toBeCloseTo(5);
    expect(parts[2].uv[1]).toBeCloseTo(80/12);
    expect(parts[1].material.normalMap).toBe("dark_nm");
    expect(parts.reduce((n,p)=>n+p.indices.length,0)).toBe(plain.deck.indices.length);
    expect(scene.deck.position).toEqual(plain.deck.position);
    expect(lines(scene).map(p=>p.material.name)).toEqual(["Yellow line"]);
    expect(lines(scene).map(extent)).toEqual([[-20,20]]);
  }
});

test("local lines alone remove only the baked paint of their own Fast Design section",()=>{
  const fast={...flat,fastDesign:{...DEFAULT_DESIGN,world:"alpine",density:0,roadside:false}} as const;
  const custom=patch(fast,1,{paving:{lines:yellow}});
  const scene=trackScene(custom,kit,2),parts=scene.meshes[0].parts;
  expect(parts.map(p=>p.material.texture)).toEqual(["mountain","mountain_bare","mountain"]);
  expect(parts.every(p=>p.material.wet)).toBe(true);
  expect(lines(scene).map(extent)).toEqual([[-20,20]]);
  const empty=trackScene(patch(fast,1,{paving:{lines:none}}),kit,2);
  expect(lines(empty)).toHaveLength(0);
  expect(empty.meshes[0].parts[1].material.texture).toBe("mountain_bare");
});

test("custom neon markings keep the same luminous plates and lane spacing for the entire section",()=>{
  const tile={texture:"plate",emissive:true,metres:16,wet:true,counts:{3:"plate_3"},
    bare:{texture:"plate_bare",metres:16,lines:DEFAULT_LINES}};
  const plates={...kit,roads:{space:tile}};
  const route={...flat,paving:{lanes:3},fastDesign:{...DEFAULT_DESIGN,world:"space",density:0,roadside:false}} as const;
  const custom=patch(route,1,{paving:{lines:yellow}});
  const before=trackScene(route,plates,2),after=trackScene(custom,plates,2);
  const parts=after.meshes[0].parts;
  expect(parts.map(p=>p.material.texture)).toEqual(["plate_3","plate_bare","plate_3"]);
  for (const part of parts) expect(part.material.emissive).toEqual([1.15,1.15,1.3]);
  // Each pair of lanes takes one repeat of the unmarked two-lane plate.
  expect(parts[1].uv[2*STRIPS]-parts[1].uv[0]).toBeCloseTo(1.5);
  expect(parts[1].material.wet).toBe(true);
  expect(after.deck.position).toEqual(before.deck.position);
  expect(lines(after).find(p=>p.material.name==="Yellow line")).toBeDefined();
  expect(lines(after).map(extent).every(([lo,hi])=>lo>=-20 && hi<=20)).toBe(true);
});

test("redrawn sections in a project with an imported palette still resolve their own materials",async()=>{
  const cached={...kit,sheets:{}};
  const drawing=packRoadPictures([{name:"Image",texture:"street_image_0"}],{street_image_0:new Blob(["x"])});
  await attachRoad(cached,"stored",undefined,undefined,async()=>drawing);
  const custom=patch(flat,1,{paving:{surface:"dark",lines:yellow}});
  for (const format of ["ac","glb"] as const) {
    const scene=trackScene(custom,cached,2,format);
    expect(scene.meshes[0].parts.map(p=>p.material?.texture)).toEqual(["asphalt","dark","asphalt"]);
    expect(lines(scene).map(extent)).toEqual([[-20,20]]);
  }
});

test("each selected surface keeps its usual lines unless a track or section has its own",()=>{
  const mixed=patch(patch(flat,0,{paving:{surface:"setts"}}),1,{paving:{lines:none}});
  const original=trackScene(mixed,kit,2);
  expect(lines(original).map(extent)).toEqual([[20,60]]);
  const changed=trackScene({...mixed,paving:{lines:yellow}},kit,2);
  expect(lines(changed).every(p=>p.material.name==="Yellow line")).toBe(true);
  const [ink]=lines(changed);
  expect(extent(ink)).toEqual([-60,60]);
  expect(ink.indices.every(i=>Math.abs(ink.position[3*i])>=20)).toBe(true);
});
