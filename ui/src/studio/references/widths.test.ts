import {expect, test} from "bun:test";
import type {BandRow} from "../band";
import {setLanes, setLaneWidth} from "../lanes";
import {blank, crossSection, patch, patchPoint, patchSection, split, trace, type Layout} from "../layout";
import {edit, history, validate} from "../project";
import {batches, propose, samples, type Piece} from "./widths";

function route(n=3,length=84):Layout {
  const nodes=Array.from({length:n},(_,i)=>{
    const rows:BandRow[]=Array.from({length:length+1},(_,x)=>[i*length+x,0,20+x/100,null,7,.035,.01]);
    return {id:i+1,x:i*length,y:0,curve:{kind:"band" as const,rows}};
  });
  return validate({...blank(),geo:[47,13],width:7,nextId:n+2,nodes:[...nodes,{id:n+1,x:n*length,y:0,curve:{kind:"auto"}}]});
}
const readings=(plan:Layout):Piece[]=>batches(plan,trace(plan)).flatMap(b=>b.spans.map(p=>({...p,reading:{width:9,confidence:.95}})));

test("fixed sampling along a selected section agrees with a whole track survey",()=>{
  const plan=route(3,420),road=trace(plan);
  const own=batches(plan,road,1);
  expect(own).toEqual(batches(plan,road).filter(b=>b.section===1));
  expect(own.length).toBe(3);
  const rows=own.flatMap(b=>samples(plan,road,b).flat());
  expect(rows.length).toBe(140);
  expect(rows[0]).toEqual([421.5,0,1,0,7]);
  expect(rows.at(-1)).toEqual([838.5,0,1,0,7]);
});

test("do not send tunnels, bridges, gaps, resketched shapes or unlocated roads to photo services",()=>{
  for (const change of [{gap:true as const},{structure:"tunnel" as const},{structure:"bridge" as const},{curve:{kind:"line" as const}}]) {
    const plan=patch(route(),1,change);
    expect(batches(plan,trace(plan),1)).toEqual([]);
  }
  const plan=route();
  expect(batches({...plan,geo:undefined},trace(plan))).toEqual([]);
  expect(batches(route(1,5),trace(route(1,5)))).toEqual([]);
});

test("vary existing band rows locally, keep the rest of the road unchanged and undo in one step",()=>{
  const original=route(), plan=structuredClone(original), road=trace(plan), pieces=readings(plan);
  pieces[6].reading={width:10,confidence:.9};
  const {plan:after,accepted}=propose(plan,road,pieces,{section:1});
  expect(accepted).toBe(4);
  expect(plan).toEqual(original);
  expect(after.nodes[0]).toBe(plan.nodes[0]);
  expect(after.nodes[2]).toBe(plan.nodes[2]);
  expect(crossSection(after,0,.98)).toEqual(crossSection(plan,0,.98));
  expect(crossSection(after,2,.03)).toEqual(crossSection(plan,2,.03));
  expect(crossSection(after,1,.375).width).toBeCloseTo(9,2);
  expect(crossSection(after,1,.625).width).toBeCloseTo(10,2);
  expect(crossSection(after,1,.625).bank).toBeCloseTo(crossSection(plan,1,.625).bank);
  expect(after.nodes[1].curve).toMatchObject({kind:"band"});
  if (after.nodes[1].curve.kind==="band") expect(after.nodes[1].curve.rows[52]).toEqual([136,0,20.52,null,expect.any(Number),.035,.01]);
  expect(validate(JSON.parse(JSON.stringify(after)))).toEqual(after);
  expect(edit(edit(history(plan),{commit:after}),"undo").saved).toEqual(original);
});

test("no readings, disabled uncertain results and protection never flatten a section or leak across its boundary",()=>{
  const plan=route(1),road=trace(plan), pieces=readings(plan);
  pieces[1].reading=null;
  pieces[2].reading={width:12,confidence:.4};
  const result=propose(plan,road,pieces);
  expect(result.accepted).toBe(2);
  expect(result.uncertain).toBe(1);
  for (const t of [.25,.3,.4,.5,.65,.749]) expect(crossSection(result.plan,0,t).width).toBeCloseTo(7);
  const all=propose(plan,road,pieces,{includeUncertain:true}).plan;
  expect(crossSection(all,0,.375).width).toBe(7);
  expect(crossSection(all,0,.625).width).toBeCloseTo(12,2);
  expect(propose(plan,road,pieces.map(p=>({...p,reading:null}))).plan).toBe(plan);
});

test("whole-track lane edits and explicit widths at a point or along a band survive by default",()=>{
  const base=route(1);
  for (const plan of [patchPoint(base,0,{width:11}), patchSection(base,0,{width:11}), setLaneWidth(base,5), setLanes(base,3)]) {
    const result=propose(plan,trace(plan),readings(plan));
    expect(result.protected).toBe(4);
    expect(result.plan).toBe(plan);
    const changed=propose(plan,trace(plan),readings(plan),{protect:false}).plan;
    expect(crossSection(changed,0,.5).width).toBeCloseTo(9);
    expect(validate(changed)).toBe(changed);
  }
  const lane=patchPoint(base,0,{lanes:3});
  expect(batches(lane,trace(lane))).toEqual([]);
});

test("a section override does not lock every adjoining road but its endpoints stay fixed",()=>{
  const plan=patchSection(route(),1,{width:11}), road=trace(plan);
  const result=propose(plan,road,readings(plan));
  expect(result.protected).toBe(4);
  expect(result.accepted).toBe(8);
  for (const t of [0,.5,1]) expect(crossSection(result.plan,1,t).width).toBe(11);
  for (const i of [0,2]) expect(crossSection(result.plan,i,.5).width).toBeCloseTo(9);
});

test("individual decisions survive section filtering but never bypass the manual lock",()=>{
  const plan=route(2), road=trace(plan), pieces=readings(plan);
  pieces[5].reading={width:10,confidence:.3};
  const choices=new Map([[pieces[5],true],[pieces[6],false]]);
  const result=propose(plan,road,pieces,{section:1,choices});
  expect(result.accepted).toBe(3);
  expect(crossSection(result.plan,1,.375).width).toBeCloseTo(10);
  expect(crossSection(result.plan,1,.625).width).toBe(7);
  expect(crossSection(result.plan,0,.375).width).toBe(7);
  const manual=patchSection(plan,1,{width:12});
  expect(propose(manual,trace(manual),pieces,{section:1,choices}).plan).toBe(manual);
});

test("opting in to replace a section leaves shared endpoints, bank and protected neighbours alone",()=>{
  const base=patchSection(route(),1,{width:11,bank:6}), pieces=readings(base);
  const after=propose(base,trace(base),pieces,{section:1,protect:false}).plan;
  expect(crossSection(after,1,.5).width).toBeCloseTo(9);
  expect(crossSection(after,1,.5).bank).toBeCloseTo(6);
  for (const i of [0,2]) for (const t of [0,.5,1]) expect(crossSection(after,i,t)).toEqual(crossSection(base,i,t));
});

test("varying a uniform band's width does not shorten a hand-set banking transition",()=>{
  const plan=patchPoint(route(1,168),0,{bank:10}), road=trace(plan), pieces=readings(plan);
  pieces[2].reading={width:10,confidence:.9};
  const after=propose(plan,road,pieces).plan;
  for (const t of [.05,.25,.5,.75]) expect(crossSection(after,0,t).bank).toBeCloseTo(crossSection(plan,0,t).bank,6);
  const cut=split(after,0,.5);
  expect(crossSection(cut,0,.5).bank).toBeCloseTo(crossSection(plan,0,.25).bank,6);
  expect(crossSection(cut,0,.5).width).toBeCloseTo(crossSection(after,0,.25).width,6);
});
