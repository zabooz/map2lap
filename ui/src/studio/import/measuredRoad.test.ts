import {expect, test} from "bun:test";
import {reverse, split, trace, type Layout} from "../layout";
import {profile} from "../profile";
import {decode, encode} from "../project";
import {ribbon} from "../road";
import {roadMesh} from "../pavement";
import {checkBandBuffers} from "../roadBuffers";
import {measuredRoad, previewRoad} from "./measuredRoad";
import {STRIDE} from "./kn5Read";
import {roadSegments,type MappedRoad} from "./roads";
import {readRoad} from "../measured/road";
import {roadFootprint} from "./footprint";
import {roadPoint} from "../measured/roadFrame";
import {builtWorks,readWorks} from "./sideWorks";
import type {Band} from "../band";

/** A measured strip and the same two triangles on each half as a deck in a KN5. */
function strip(from:number,to:number,height:(x:number,z:number)=>number,half=5,name="1ROAD_ground_0_0",material=0) {
  const vertices=new Float32Array(6*STRIDE/4);
  for (const [k,z] of [-half,0,half].entries()) for (const [j,x] of [from,to].entries()) {
    vertices.set([x,height(x,z),z,0,1,0,k/2,-j],(k*2+j)*STRIDE/4);
  }
  return {source:{name,material},vertices,indices:new Uint16Array([0,2,3,3,1,0,2,4,5,5,3,2])};
}

const road=(width:number,levels:MappedRoad["levels"]=[]):MappedRoad=>({line:[{x:0,y:0},{x:100,y:0}],width,levels});
const base={name:"River",route:"anchor 46 15\n0 0\n100 0\n",points:[],roads:[road(8)],materials:[{name:"ground_0_0"},{name:"asphalt"}]};

test("a long overview keeps the last kilometre and every dense point on either side of a section cut",()=>{
  const route="0 0\n50000 0\n50000.25 0\n50000.5 0\n51000 0\n";
  const plan=previewRoad({...base,route});
  const line=trace(plan);
  expect(line.length).toBe(51_000);
  expect(line.sections).toHaveLength(51);
  expect(line.sections[50].samples.slice(0,3).map(p=>p.x)).toEqual([50000,50000.25,50000.5]);
  expect(line.sections.at(-1)!.samples.at(-1)!.x).toBe(51000);
});

test("memory is checked before expanding sparse map coordinates for either drawing",()=>{
  const tiny={...base,memoryGb:.00001};
  expect(()=>previewRoad(tiny)).toThrow("memory");
  expect(()=>measuredRoad({...tiny,meshes:[strip(0,100,()=>23)]})).toThrow("memory");
  expect(()=>previewRoad({...base,route:"0 0\n1e100 0\n"})).toThrow("memory");
});

test("the road budget includes measured facets, their UVs and the markings at their actual sizes",()=>{
  const meshes=[strip(0,100,()=>10,5),strip(0,100,()=>10.03,.08,"nocol_road_paint_0_0",1)];
  const plan=measuredRoad({...base,meshes,pictures:{material:(i:number)=>i+1}});
  const guide=surface(plan);
  expect(()=>checkBandBuffers(plan,.00001)).toThrow("memory");
  expect(()=>checkBandBuffers(plan,1)).not.toThrow();
  const count=(o:unknown):number=>ArrayBuffer.isView(o) ? o.byteLength :
    o && typeof o==="object" ? Object.values(o).reduce<number>((n,a)=>n+count(a),0) : 0;
  const deck=roadMesh(guide);
  expect(deck.facets?.picture?.paint).toBeDefined();
  const budget=(bytes:number)=>roadMesh(guide,{memoryGb:3*bytes/1024**3});
  expect(()=>budget(count(deck))).not.toThrow();
  expect(()=>budget(count(deck)-1)).toThrow("export memory budget");
});
const point=(name:string,x:number,z:number,h:number)=>({name,matrix:[1,0,0,0,0,1,0,0,0,0,1,0,x,h,z,1]});
function surface(plan:Layout) {
  const path=trace(plan);
  return ribbon(plan,path,profile(plan,path));
}

function facets(plan:Layout,index=0) {
  const {rows}=surface(plan).parts[index],cut=(plan.nodes[index].curve as Band).surface![0];
  const {vertices:v,indices,grip}=readRoad(cut);
  const points=Array.from({length:v.length/3},(_,k)=>roadPoint(rows,cut.from+v[3*k],v[3*k+1],v[3*k+2]));
  return {points,indices,grip};
}

test("the measured road owns the tile UV under its paint and the layer continues through a section cut",()=>{
  const meshes=[strip(0,100,()=>10,5),strip(0,100,()=>10.03,.08,"nocol_road_paint_0_0",1)];
  const pictures={material:(i:number)=>i+1};
  const plan=decode(encode(measuredRoad({...base,meshes,pictures})));
  const entry=readRoad((plan.nodes[0].curve as Band).surface![0]);
  expect(new Set(entry.picture!.materials)).toEqual(new Set([1]));
  expect(new Set(entry.paint!.picture!.materials)).toEqual(new Set([2]));
  const {points}=facets(plan);
  for (let i=0;i<points.length;i++) {
    expect(entry.picture!.uv[2*i]).toBeCloseTo((points[i].z+5)/10,5);
    expect(entry.picture!.uv[2*i+1]).toBeCloseTo(-points[i].x/100,5);
  }
  const parts=decode(encode(reverse(split(plan,0,.33))));
  for (const node of parts.nodes.slice(0,2)) {
    const data=readRoad((node.curve as Band).surface![0]);
    expect(data.paint!.picture!.uv.some(f=>Math.abs(f+.33)<1e-5)).toBe(true);
    expect(data.paint!.vertices[2]).toBeCloseTo(.03,5);
  }
});

test("a bridge keeps its own paint and never the street markings beneath the deck",()=>{
  const meshes=[strip(0,100,()=>7,4),strip(20,40,()=>19,4,"1ROAD_deck_asphalt_0_0",1),
    strip(20,40,()=>7.02,.08,"nocol_road_paint_0_0",2),strip(20,40,()=>19.02,.08,"nocol_road_paint_0_0",3)];
  const plan=measuredRoad({...base,meshes,roads:[road(8,[[.2,.4,"bridge"]])],pictures:{material:(i:number)=>i+1}});
  const data=readRoad((plan.nodes[1].curve as Band).surface![0]);
  expect(new Set(data.picture!.materials)).toEqual(new Set([2]));
  expect(new Set(data.paint!.picture!.materials)).toEqual(new Set([4]));
});

test("an edge stripe crossing the measured rim keeps its source geometry while the driving surface stays put",()=>{
  const ground=strip(0,100,()=>10,6);
  const paint=strip(24,28,()=>10.01,.06,"nocol_road_paint_0_0",1);
  // The mapped edge runs straight, the original stripe rounds the corner.
  for (let i=0;i<6;i++) paint.vertices[11*i+2]+=i%2 ? 4.18 : 3.8;
  const other=strip(23,29,()=>10.01,.06,"nocol_road_paint_0_0",1);
  for (let i=0;i<6;i++) other.vertices[11*i+2]+=5.5;
  const mask=roadFootprint(roadSegments(base.roads,base.route));
  const pictures={material:(i:number)=>i+1,mask,taken:new WeakMap<Float32Array,Uint8Array>()};
  const plan=decode(encode(measuredRoad({...base,meshes:[ground,paint,other],pictures})));
  expect(facets(plan)).toEqual(facets(measuredRoad({...base,meshes:[ground]})));
  for (const layout of [plan,reverse(plan),split(plan,0,.26)]) {
    const art=roadMesh(surface(layout)).facets!.picture!.paint!;
    const z=art.position.filter((_,k)=>k%3===2);
    expect(Math.max(...z)).toBeCloseTo(4.24,5);
    expect(Math.min(...z)).toBeCloseTo(3.74,5);
    for (let i=1;i<art.position.length;i+=3) expect(art.position[i]).toBeCloseTo(10.01,5);
  }
  expect(pictures.taken.get(paint.vertices)).toEqual(new Uint8Array(4).fill(1));
  expect(pictures.taken.has(other.vertices)).toBe(false);
});

test("the blueprint carries the original triangles, including a one-sided drop and a gravel contact",()=>{
  const stripRight=strip(0,100,(_,z)=>60-Math.max(0,z)*.625,4),stripLeft=strip(0,100,()=>60,4,"1GRAVEL_ground_0_0");
  stripRight.indices=stripRight.indices.slice(6);
  stripLeft.indices=stripLeft.indices.slice(0,6);
  const plan=decode(encode(measuredRoad({...base,meshes:[stripLeft,stripRight]})));
  const data=facets(plan);
  expect(data.indices.length).toBe(12);
  expect(data.grip).toEqual(Uint8Array.of(2,2,1,1));
  for (const {x,z,h} of data.points) {
    expect([0,100]).toContain(x);
    expect(h).toBe(60-Math.max(0,z)*.625);
  }
});

test("only the outside of an original face is cut along the actual road edges",()=>{
  const plan=measuredRoad({...base,meshes:[strip(0,100,(_,z)=>40-z*.25,6)]});
  const {points}=facets(plan);
  expect(points.some(p=>p.z===4)).toBe(true);
  expect(points.some(p=>p.z===-4)).toBe(true);
  for (const p of points) {
    expect(Math.abs(p.z)).toBeLessThanOrEqual(4);
    expect(p.h).toBeCloseTo(40-p.z*.25,10);
  }
});

test("a rounded edge less than a micrometre past an end never removes a whole driving triangle",()=>{
  const plan=measuredRoad({...base,meshes:[strip(-2e-8,100,()=>50,4)]});
  const {points,indices}=facets(plan);
  let area=0;
  for (let k=0;k<indices.length;k+=3) {
    const [a,b,c]=[points[indices[k]],points[indices[k+1]],points[indices[k+2]]];
    area+=Math.abs((b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z))/2;
  }
  expect(area).toBeCloseTo(800,7);
});

test("the selected slab owns a bridge while a mapped tunnel cut in the ground keeps its road",()=>{
  const meshes=[strip(0,100,()=>7,4),strip(20,40,()=>19,4,"1ROAD_deck_asphalt_0_0",1)];
  const plan=measuredRoad({...base,meshes,roads:[road(8,[[.2,.4,"bridge"],[.6,.8,"tunnel"]])]});
  expect(facets(plan,1).points.every(p=>p.h===19)).toBe(true);
  expect(facets(plan,3).points.every(p=>p.h===7)).toBe(true);
});

test("a stitch touching both decks leaves the opposite carriageway out of the editable road",()=>{
  const works=builtWorks(),own=strip(20,80,()=>10,4,"1ROAD_deck_asphalt_0_0",1);
  const other=strip(20,80,()=>9,4,"1ROAD_deck_asphalt_0_0_1",1);
  for (let k=2;k<other.vertices.length;k+=STRIDE/4) other.vertices[k]+=7;
  const joint=strip(19,20,()=>10,4,"1ROAD_stitchcut_30",1);
  joint.vertices.set([20,9,3],0);
  joint.indices=Uint16Array.of(0,4,5);
  readWorks(works,"0_0",{editor:{chunks:[
    {fid:"north",deck:true,n:[[20,0,10],[80,0,10]]},{fid:"south",deck:true,n:[[20,-7,9],[80,-7,9]]}]},
    source_ownership:{[own.source.name]:[["north",4]],[other.source.name]:[["south",4]]}});
  const plan=measuredRoad({...base,works,meshes:[strip(0,100,()=>10,4),own,other,joint],
    roads:[{...road(8,[[.2,.8,"bridge"]]),id:"north"}]});
  expect(facets(plan,1).points.every(p=>p.h===10)).toBe(true);
  expect(works.cuts.get(other.vertices)).toBeUndefined();
  expect(works.cuts.get(own.vertices)?.size).toBe(4);
});

test("a stitch touching one rounded bridge corner stays on the neighbouring road",()=>{
  const works=builtWorks(),slabs=[20,50].map(x=>strip(x,x+30,()=>10,3,"1ROAD_deck_asphalt_0_0",1));
  // The oblique row reconstructs a rim a fraction of a float past z=3.
  for (const slab of slabs) for (let i=0;i<slab.vertices.length;i+=STRIDE/4) slab.vertices[i]+=slab.vertices[i+2]/12;
  const patch=strip(0,1,()=>10,3,"1ROAD_stitchcut_30",1);
  for (const [j,[x,z]] of [[50.25,3],[49.25,3.25],[50.5,5]].entries()) {
    patch.vertices.set([x,10,z,0,1,0,0,j],j*STRIDE/4);
  }
  patch.indices=Uint16Array.of(0,1,2);
  const plan=measuredRoad({...base,works,meshes:[strip(0,100,()=>10,3),...slabs,patch],
    roads:[road(6,[[.2,.8,"bridge"]])]});
  expect(facets(plan,1).indices.length).toBe(24);
  expect(works.cuts.get(patch.vertices)).toBeUndefined();
});

test("a bridge ending in an asphalt stitch keeps its approach and never imports the riverbed",()=>{
  const meshes=[strip(0,100,()=>3,7,"1GRASS_ground_0_0"),
    strip(0,20,()=>14),strip(80,100,()=>13),
    strip(20,68,()=>14,5,"1ROAD_deck_asphalt_0_0",1),
    strip(68,70,x=>14-(x-68)/4,5,"1ROAD_stitchcut_31",1),
    strip(70,80,x=>13.5-(x-70)/20,5,"1ROAD_stitch_32",1),
    strip(50,55,()=>6,4,"1ROAD_stitch_33")];
  const plan=measuredRoad({...base,meshes,roads:[road(8,[[.2,.8,"bridge"]])]});
  const {points,grip}=facets(plan,1);
  expect(new Set(grip)).toEqual(new Set([1]));
  expect(Math.min(...points.map(p=>p.h))).toBeCloseTo(13,5);
  expect(surface(plan).parts[1].rows.map(r=>[r.x,r.h])).toEqual([[20,14],[68,14],[70,13.5],[80,13]]);
});

test("a blueprint keeps exact centre heights and banking after the measurements are gone",()=>{
  const hill=(x:number,z:number)=>71.015625+Math.abs(x-50)*.0625-z*.03125;
  const meshes=[strip(0,50,hill),strip(50,100,hill)];
  const plan=decode(encode(measuredRoad({...base,meshes})));
  meshes[0].vertices.fill(0);
  expect(plan).not.toHaveProperty("land");
  expect(plan.levels).toEqual([]);
  expect(plan.nodes[0].curve.kind).toBe("band");
  expect(plan.width).toBe(8);
  const section=surface(plan).parts[0];
  for (const row of section.rows) {
    expect(row.h).toBeCloseTo(hill(row.x,row.y),10);
    expect(row.rise).toBeCloseTo(.125,10);
    expect(row.left.y).toBeCloseTo(-4,10);
  }
  expect(profile(plan,trace(plan)).at(50).height).toBe(hill(50,0));
  const edited=decode(encode(reverse(split(plan,0,.517))));
  for (const part of surface(edited).parts) for (const row of part.rows) {
    expect(row.h).toBeCloseTo(hill(row.x,row.y),10);
    expect(row.rise).toBeCloseTo(-.125,10);
  }
});

test("mapped structures retain their exact endpoints when the road points the other way",()=>{
  const plan=measuredRoad({...base,route:"100 0\n0 0",meshes:[strip(0,100,x=>.125*x)],
    roads:[road(8,[[.06125,.40125,"bridge"],[.40125,.8201,"tunnel"]])]});
  expect(plan.nodes.map(p=>p.structure)).toEqual([undefined,"tunnel","bridge",undefined,undefined]);
  for (const [i,x] of [100,82.01,40.125,6.125,0].entries()) expect(plan.nodes[i].x).toBeCloseTo(x,8);
  for (const p of surface(plan).parts) for (const row of p.rows) expect(row.grade).toBeCloseTo(-.125,8);
});

test("use the built deck edges at the abutments and the road below at a crossing",()=>{
  const meshes=[strip(0,100,()=>10),strip(18.375,81.625,(_,z)=>10-z*.0625,5.25,"1ROAD_deck_asphalt_0_0",1),
    strip(42,52,()=>17,10,"1ROAD_deck_asphalt_1_0",1)];
  const plan=measuredRoad({...base,meshes,roads:[road(8,[[.2,.8,"bridge"]])]});
  const parts=surface(plan).parts;
  expect(parts.map(p=>p.bridge)).toEqual([false,true,false]);
  expect(parts[1].rows[0].x).toBeCloseTo(18.375,8);
  expect(parts[1].rows.at(-1)!.x).toBeCloseTo(81.625,8);
  for (const row of parts[1].rows) {
    expect(row.left.y).toBeCloseTo(-5.25,8);
    expect(row.right.y).toBeCloseTo(5.25,8);
    expect(row.h).toBeCloseTo(10,8);
    expect(row.rise).toBeCloseTo(.328125,8);
  }
});

test("a repaired strip uses stitched ground, skipping the sides and any bridge above",()=>{
  const meshes=[strip(0,32,()=>9),strip(32,68,()=>4,5,"1ROAD_stitch_7",1),
    strip(32,53,()=>10,5,"1ROAD_stitch_4"),strip(53,68,()=>10,5,"1ROAD_stitchcut_3"),strip(68,100,()=>11),
    strip(0,100,()=>20,6,"1ROAD_deck_asphalt_4",1)];
  const plan=measuredRoad({...base,meshes,points:[point("AC_START_0",1,0,9)]});
  const elevation=profile(plan,trace(plan));
  for (const s of [40,60]) expect(elevation.at(s).height).toBe(10);
});

test("from a lap preview to the measured lap the timing seam and direction stay put",()=>{
  const lap={...base,route:"0 0\n40 0\n40 40\n0 40\n0 0\n"};
  for (const plan of [previewRoad(lap),measuredRoad({...lap,meshes:[strip(-1,41,(x,z)=>15+x/32-z/64,45)]})]) {
    expect(plan.closed).toBe(true);
    expect(plan.nodes.length).toBeGreaterThanOrEqual(3);
    const parts=surface(decode(encode(plan))).parts;
    const a=parts[0].rows[0], b=parts.at(-1)!.rows.at(-1)!;
    expect(a.x).toBeCloseTo(b.x,8);
    expect(a.y).toBeCloseTo(b.y,8);
    expect(parts[0].rows[1].x).toBeGreaterThan(a.x);
    expect(a.h).toBeCloseTo(b.h,8);
    expect(a.rise).toBeCloseTo(b.rise,8);
    expect(a.left.x).toBeCloseTo(b.left.x,8);
    expect(a.left.y).toBeCloseTo(b.left.y,8);
  }
});

test("extend the measured start under the last grid place, leave laps alone",()=>{
  const points=[point("M2_GRID_1",-16,0,8),point("M2_GRID_0",-8,0,9)];
  const plan=measuredRoad({...base,points,meshes:[strip(-20,100,x=>10+x/8)]});
  expect(plan.nodes[0].x).toBe(-16);
  expect(surface(plan).parts[0].rows[0].h).toBe(8);
  expect(plan.nodes.at(-1)!.x).toBe(100);
});

test("a survey cannot silently substitute a flat road when all heights are missing",()=>{
  expect(()=>measuredRoad({...base,meshes:[]})).toThrow(/road/i);
  expect(()=>previewRoad({...base,route:"anchor 1 2\n"})).toThrow(/route/i);
});

test("the approach meets a skewed abutment at its exact height, in both directions",()=>{
  const meshes=[strip(0,20,()=>60),strip(20,80,()=>48),strip(80,100,()=>61)];
  const slab=strip(20,80,(x,z)=>60+(x-20)/60-z*.0625,5,"1ROAD_deck_asphalt_0_0",1);
  // A 3-4-5 right triangle around the two centres, with the same crossfall on both ends.
  for (let i=0;i<slab.vertices.length;i+=STRIDE/4) {
    const z=slab.vertices[i+2];
    slab.vertices[i]+=z*7/25;
    slab.vertices[i+2]=z*24/25;
  }
  for (const forward of [true,false]) {
    const plan=measuredRoad({...base,route:forward ? "0 0\n100 0" : "100 0\n0 0",meshes:[...meshes,slab],roads:[road(8,[[.202,.798,"bridge"]])]});
    const {parts}=surface(plan), edge=parts[1].rows[0];
    expect(edge.x).toBeCloseTo(forward ? 20 : 80,5);
    expect(edge.h).toBeCloseTo(forward ? 60 : 61,5);
    expect(edge.rise).toBeCloseTo(forward ? .3125 : -.3125,5);
    expect(edge.left.x).toBeCloseTo(forward ? 18.6 : 81.4,5);
    expect(edge.left.y).toBeCloseTo(forward ? -4.8 : 4.8,5);
    expect(parts[0].rows.at(-1)!.left.x).toBeCloseTo(edge.left.x,6);
    expect(parts[0].rows.at(-1)!.h).toBe(edge.h);
  }
});

test("the interior rows of an oblique slab keep their cross sections and their original triangles",()=>{
  const slabs=[20,50].map(x=>strip(x,x+30,(_,z)=>60-z*.125,5,"1ROAD_deck_asphalt_0_0",1));
  for (const slab of slabs) for (let i=0;i<slab.vertices.length;i+=STRIDE/4) {
    const z=slab.vertices[i+2];
    slab.vertices[i]+=z*7/25;
    slab.vertices[i+2]=z*24/25;
  }
  const plan=decode(encode(measuredRoad({...base,meshes:[strip(0,100,()=>3),...slabs],roads:[road(8,[[.2,.8,"bridge"]])]})));
  for (const current of [plan,reverse(plan)]) {
    const profile=facets(current,1);
    const row=surface(current).parts[1].rows[1],edge=current===plan ? row.left : row.right;
    expect(edge.x).toBeCloseTo(48.6,5);
    expect(edge.y).toBeCloseTo(-4.8,5);
    expect(profile.indices.length).toBe(24);
    expect(profile.points.some(p=>Math.abs(p.x-48.6)<1e-5 && Math.abs(p.z+4.8)<1e-5 && p.h===60.625)).toBe(true);
    expect(profile.points.some(p=>Math.abs(p.x-51.4)<1e-5 && Math.abs(p.z-4.8)<1e-5 && p.h===59.375)).toBe(true);
  }
});

test("the float32 crown of a deck stays shared by both halves right up to a rounded end",()=>{
  const slab=strip(20,80,()=>60,5,"1ROAD_deck_asphalt_0_0",1);
  // The average of two float32 rim positions lies between floats; the crown stores the nearest one.
  const step=2**-17;
  for (let i=0;i<slab.vertices.length;i+=STRIDE/4) if (slab.vertices[i]===80) {
    if (slab.vertices[i+2]<0) slab.vertices[i]=80-1.5*step;
    if (slab.vertices[i+2]>0) slab.vertices[i]=80+step;
  }
  const plan=measuredRoad({...base,meshes:[strip(0,100,()=>3),slab],roads:[road(8,[[.2,.8,"bridge"]])]});
  const deck=facets(plan,1);
  expect(deck.indices.length).toBe(12);
  expect(deck.points).toHaveLength(6);
});

test("do not move a mapped city corner, its straight approaches or its lap start",()=>{
  const lap={...base,route:"0 0\n40 0\n40 40\n0 40\n0 0\n"};
  for (const plan of [previewRoad(lap),measuredRoad({...lap,meshes:[strip(-1,41,(x,z)=>15+x/32-z/64,45)]})]) {
    const rows=surface(plan).parts.flatMap(p=>p.rows);
    expect([rows[0].x,rows[0].y]).toEqual([0,0]);
    expect(rows.some(p=>p.x===40 && p.y===0)).toBe(true);
    expect(rows.every(p=>p.x===0 || p.x===40 || p.y===0 || p.y===40)).toBe(true);
    expect(trace(plan).length).toBeCloseTo(160,8);
  }
});

test("the steep deck, including its faulty step, survives above the lower road in the blueprint",()=>{
  // The actual driving surface climbs 25 %, then climbs twice as fast for a quarter metre.
  const meshes=[strip(0,100,()=>3),strip(20,50,x=>15+x*.25,4,"1ROAD_deck_asphalt_0_0",1),
    strip(50,50.25,x=>27.5+(x-50)*.5,4,"1ROAD_deck_asphalt_0_0",1),
    strip(50.25,80,x=>27.625+(x-50.25)*.25,4,"1ROAD_deck_asphalt_1_0",1)];
  const plan=decode(encode(measuredRoad({...base,meshes,roads:[road(8,[[.202,.798,"bridge"]])]})));
  const deck=surface(plan).parts.find(p=>p.bridge)!;
  expect(deck.rows.map(p=>[p.x,p.h])).toEqual([[20,20],[50,27.5],[50.25,27.625],[80,35.0625]]);
  const elevation=profile(plan,trace(plan));
  expect(elevation.at(50.125).height).toBe(27.5625);
  expect(elevation.at(50.125).grade).toBe(.5);
});
