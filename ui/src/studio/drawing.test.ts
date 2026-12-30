import {layStart} from "./startPit";
import {expect, test} from "bun:test";
import {add, applyCurve, blank, trace} from "./layout";
import {drawStroke, fitCamera, problemView, planCoords, samePlanSection, toWorld, zoomAt} from "./drawing";
import {foldHere, markProblems, warningEdges} from "./warnings";
import {profile} from "./profile";
import {ribbon} from "./road";

test("the road and its height overlay use the same millimetres, including near a half-millimetre",()=>{
  for (const x of [0,.0001,.0005,.0015,1.2345,1.2355,1.5005,65535.9995,1e7-.0005,1e7]) {
    expect(planCoords({x,y:-x})).toBe(Number(x.toFixed(3))+","+Number((-x).toFixed(3)));
  }
});

test("the plan keeps an unchanged section through a height edit but updates its edges, lanes, arrows and warnings",()=>{
  const plan=add(blank(),[{x:0,y:0},{x:350,y:0}]), road=trace(plan);
  const part=road.sections[0], strip=ribbon(plan,road,profile(plan,road)).parts[0];
  const points=[part.samples[0],part.samples.at(-1)!];
  const drawn={part,strip,index:0,active:false,zoom:1,width:7,lines:[{centre:true,points}]};
  const raised=structuredClone(drawn);
  for (const row of raised.strip.rows) row.h+=3;
  expect(samePlanSection(drawn,raised)).toBe(true);
  for (const tweak of [{active:true},{index:1},{zoom:.8},{width:8},{lines:undefined},
    {part:{...part,length:25}},{lines:[{centre:true,points:[{x:0,y:1},part.samples.at(-1)!]}]},
    {lines:[{centre:false,points}]},{paving:{surface:"dark" as const}},{own:{surface:"concrete" as const}}]) {
    expect(samePlanSection(drawn,{...raised,...tweak})).toBe(false);
  }
  for (const key of ["gap","tooTight","bridge","tunnel"] as const) {
    expect(samePlanSection(drawn,{...raised,strip:{...strip,[key]:true}})).toBe(false);
  }
  raised.strip.rows[2].left.x+=.1;
  expect(samePlanSection(drawn,raised)).toBe(false);
});

test("zoom keeps the cursor fixed and fit includes the whole curve", () => {
  const size = {width:700,height:350};
  const plan = applyCurve(add(blank(), [{x:2200,y:500},{x:2800,y:500}]),0,{kind:"arc",sweep:270});
  const route = trace(plan);
  const camera = fitCamera(route,plan.nodes,size);
  for (const p of route.sections[0].samples) {
    expect(Math.abs(p.x-camera.x)*camera.zoom).toBeLessThan(330);
    expect(Math.abs(p.y-camera.y)*camera.zoom).toBeLessThan(150);
  }
  const mouse = {x:40,y:100};
  const here = toWorld(camera,mouse,size), after = toWorld(zoomAt(camera,mouse,size,2),mouse,size);
  expect(here.x).toBeCloseTo(after.x,6);
  expect(here.y).toBeCloseTo(after.y,6);
});

test("finishing a sketch near its first point closes it once without a duplicate at the seam", () => {
  const stroke = [{x:10,y:15},{x:100,y:-60},{x:120,y:38},{x:15,y:16}];
  const lap = drawStroke(blank(), stroke, 1, 4);
  expect(lap.closed).toBe(true);
  expect(lap.nodes).toHaveLength(3);
  const route = add(blank(),stroke.slice(0,2));
  expect(drawStroke(route,stroke.slice(1),1,4)).toEqual(lap);
  expect(drawStroke(route,[stroke[1],stroke[1]],1,4)).toEqual(route);
  expect(drawStroke(blank(),stroke,4,4).closed).toBe(false);
});

test("freehand closes a route at its laid start line",()=>{
  const plan=layStart(blank(),{x:500,y:0})!;
  const lap=drawStroke(plan,[plan.nodes.at(-1)!,{x:800,y:200},{x:500,y:400},{x:100,y:200},plan.nodes[0]],1,4);
  expect(lap.closed).toBe(true);
  expect(lap.nodes[0].x).toBeCloseTo(500);
  expect(lap.grid!.laid).toBeUndefined();
});

test("visiting a crossing or pit problem uses the reported place on its section, with the road height there",()=>{
  const plan=add(blank(),[{x:20,y:10},{x:20,y:1010}]);
  plan.levels=[{node:plan.nodes[1].id,t:0,h:100}];
  const road=trace(plan), heights=profile(plan,road), surface=ribbon(plan,road,heights);
  const a=problemView(surface,heights,{kind:"entry",section:0,t:.93,text:"Entry"});
  expect(a.select).toEqual({section:0,t:.93});
  expect(a.spot.y).toBeCloseTo(940);
  expect(a.spot.h).toBeCloseTo(heights.at(930).height);
  const b=problemView(surface,heights,{kind:"crossing",section:0,t:.07,other:1,bridged:false,buried:false,missing:1,depth:0});
  expect(b.spot.y).toBeCloseTo(80);
  expect(b.spot.span).toBeLessThan(150);
  const gap=problemView(surface,heights,{kind:"gap",section:0});
  expect(gap.spot.span).toBeGreaterThan(1000);
});

test("visiting a folded road centres the tight bend even at the end of a long section",()=>{
  const plan=add(blank(),[{x:0,y:0},{x:800,y:0}]);
  plan.nodes[0].curve={kind:"bezier",out:{x:1,y:3},in:{x:-250,y:0}};
  const road=trace(plan), heights=profile(plan,road), surface=ribbon(plan,road,heights);
  expect(surface.parts[0].folds).toBe(true);
  const {spot}=problemView(surface,heights,{kind:"fold",section:0,t:surface.parts[0].foldsAt![0].t});
  expect(spot.x).toBeLessThan(10);
});

test("a second fold in the same section has its own camera destination and two separate red patches",()=>{
  const plan=add(blank(),[{x:0,y:0},{x:600,y:0}]);
  const road=trace(plan), heights=profile(plan,road), surface=ribbon(plan,road,heights);
  const report={kind:"fold" as const,section:0,t:.8};
  expect(problemView(surface,heights,report).spot.x).toBeCloseTo(480);
  const strip={...surface.parts[0],foldsAt:[{from:118,to:120,t:.2},{from:480,to:483,t:.8}]};
  const [marked]=markProblems({...surface,parts:[strip]},[{...report,t:.2},report]).parts;
  expect(marked.warnings).toEqual([{from:113,to:125},{from:475,to:488}]);
  const [[left,right]]=warningEdges(marked);
  for (const edge of [left,right]) {
    expect(edge[0].x).toBeCloseTo(113);
    expect(edge.at(-1)!.x).toBeCloseTo(125);
  }
  const section={part:road.sections[0],strip,index:0,active:false,zoom:1,width:10};
  expect(samePlanSection(section,{...section,strip:marked})).toBe(false);
  expect(strip).not.toHaveProperty("warnings");
});

test("clicking the coloured approach on the previous section targets the actual bend, even across the line",()=>{
  const plan=add({...blank(),closed:true},[{x:0,y:0},{x:120,y:0},{x:100,y:80}]);
  const road=trace(plan),surface=ribbon(plan,road,profile(plan,road));
  const parts=surface.parts.map((part,i)=>i===0?{...part,foldsAt:[{from:2,to:4,t:.02}]}:part);
  expect(foldHere({...surface,parts},0,.8)).toBeNull();
  expect(foldHere({...surface,parts},2,.999)).toEqual({section:0,t:.02});
});

test("the five metre warning on both sides of a joint wraps the lap and stops at a route end",()=>{
  const plan=add(blank(),[{x:0,y:0},{x:120,y:0},{x:120,y:100},{x:0,y:100}]);
  for (const p of plan.nodes) p.curve={kind:"line"};
  for (const closed of [true,false]) {
    const form={...plan,closed},road=trace(form),surface=ribbon(form,road,profile(form,road));
    const {parts}=markProblems(surface,[{kind:"kink",point:0},{kind:"kink",point:1}]);
    expect(parts[0].warnings).toEqual([{from:0,to:5},{from:115,to:120}]);
    expect(parts[1].warnings).toEqual([{from:120,to:125}]);
    expect(parts[2].warnings).toBeUndefined();
    if (closed) expect(parts[3].warnings).toEqual([{from:435,to:440}]);
  }
});
