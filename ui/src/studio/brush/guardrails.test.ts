import {expect, test} from "bun:test";
import {setEdge} from "../edges";
import {trackScene, type Kit} from "../export/scene";
import {designWalls} from "../export/assetto";
import {DEFAULT_TERRAIN} from "../landscape";
import {add, blank, patch, reverse, split, trace, type Layout} from "../layout";
import {profile} from "../profile";
import {validate} from "../project";
import {ribbon, terrainGuide} from "../road";
import {shapeTerrain, terrainSites} from "../terrain";
import {railPanels} from "./railPanels";
import {layAlong, pathOf, reanchor, spotsOf, type FreeStroke} from "./strokes";

const plan = add({...blank(), width: 6, terrain: {...DEFAULT_TERRAIN, form: "flat"}, looks: {gate: "none", pit: "none"}},
  [{x: -60, y: 0}, {x: 0, y: 0}, {x: 60, y: 0}]);
const kit: Kit = {models: {rail_panel: {size: [4, 1, .4], bottom: 0, parts: []}}, sheets: {}};
const steel = {layer: "guardrail", fill: "rail", width: 1.5} as const;
const along = (layout: Layout, from = 10, to = 50) => layAlong(layout, trace(layout), steel, {side: "left", from, to})!.plan;
const line = [{x: -30, y: 10}, {x: -10, y: 10}, {x: 12, y: 18}];
const free = (points = line): FreeStroke => ({kind: "free", ...steel, width: 1, spots: spotsOf(plan, trace(plan), points, 1)});
const surface = (layout: Layout) => ribbon(layout, trace(layout), profile(layout, trace(layout)));

test("a road-following width has to leave room for the selected model",()=>{
  const narrow=along(plan);
  const strokes=narrow.strokes!.map(stroke=>({...stroke,width:.75}));
  expect(()=>validate({...narrow,strokes})).not.toThrow();
  for (const fill of ["concrete","fence","tyres"]) {
    expect(()=>validate({...narrow,strokes:strokes.map(stroke=>({...stroke,fill}))})).toThrow();
  }
});

test("a rail along one side counts from its shoulder and does not change the road or paint the ground", () => {
  const first = setEdge(plan, [0, 1], "left", {shoulder: 2});
  const draft = validate(along(along(first), 49, 100));
  const road = surface(draft);
  expect(road.parts).toEqual(surface(first).parts);
  expect(road.rails).toHaveLength(1);
  expect(road.rails[0].path[0]).toEqual({x: expect.closeTo(-50), y: expect.closeTo(-6.5)});
  expect(road.rails[0].path.at(-1)).toEqual({x: expect.closeTo(40), y: expect.closeTo(-6.5)});
  expect(terrainGuide(road).rails).toEqual(road.rails);
  expect(road.paint).toEqual([]);
  expect(road.cleared).toEqual([]);
});

test("follow road keeps its offset from the fitted shoulder at a wall and through a taper", () => {
  const drawing = along(setEdge(plan, 0, "left", {shoulder: 3}), 25, 64);
  const sites = terrainSites(surface(drawing), 80, undefined, undefined, undefined, false,
    () => (_, p) => p.x < -18 ? 1.25 : Infinity);
  const mesh = shapeTerrain(sites, drawing.terrain!);
  const {items, fits} = railPanels(sites, mesh, kit.models);
  // A 1.5 m offset along the narrowed shoulder, the full width and the last part of the 1:3 taper.
  const run = fits.get(0)!.runs[0];
  expect(run[0].y).toBeCloseTo(-3-1.25-1.5, 3);
  expect(Math.min(...run.map(p => p.y))).toBeCloseTo(-3-3-1.5, 2);
  expect(run.at(-1)!.y).toBeCloseTo(-3-(3-4/3)-1.5, 2);
  expect(items[0].guard!.a.z).toBe(run[0].y);
  expect(items.at(-1)!.guard!.b.z).toBe(run.at(-1)!.y);
});

test("the middle handle set by hand on a straight rail survives a split and a reverse", () => {
  const control = [-45, -35, -8].map(x => free([{x, y: 8}]).spots[0]);
  const start = {...plan, strokes: [{...free(), spots: control}]};
  const cut = reanchor(start, split(start, 0, .6));
  const turned = reanchor(cut, reverse(cut));
  for (const draft of [cut, turned]) {
    const path = surface(draft).rails[0].path;
    expect(path).toHaveLength(3);
    expect(path[1].x).toBeCloseTo(-35);
    expect(trackScene(draft, kit, 2).guardLinks.some(({b}) => Math.abs(b.x+35)<.01)).toBe(true);
  }
});

test("a rail spanning the start of a lap has one continuous run on the chosen side", () => {
  const lap = {...add({...blank(), width: 6, terrain: plan.terrain, looks: plan.looks},
    [{x: 0, y: 0}, {x: 170, y: 0}, {x: 170, y: 155}, {x: 0, y: 155}]), closed: true};
  const {length} = trace(lap);
  const draw = along(setEdge(lap, [0, 3], "left", {shoulder: 2}), length-25, length+35);
  const sites = terrainSites(surface(draw), 80);
  const {items, fits} = railPanels(sites, shapeTerrain(sites, plan.terrain!), kit.models);
  expect(fits.get(0)?.runs).toHaveLength(1);
  expect(items.length).toBeGreaterThan(12);
  for (let i=1;i<items.length;i++) expect(items[i].guard!.a).toBe(items[i-1].guard!.b);
  for (const {guard} of items) expect(sites.road(guard!.a.x,guard!.a.z).d).toBeCloseTo(3.5, 1);
});

test("a freehand rail keeps its shape when split or reversed and is independent of the runoff eraser", () => {
  const eraser = {...free(), layer: "runoff", fill: "grass", width: 8, erase: true} as const;
  const draft = validate({...plan, strokes: [eraser, free()]});
  const cut = reanchor(draft, split(draft, 0, .45));
  const turned = reanchor(cut, reverse(cut));
  for (const layout of [draft, cut, turned]) {
    const shape = surface(layout);
    expect(shape.paint).toEqual([]);
    expect(shape.rails[0].index).toBe(1);
    expect(shape.rails[0].path).toEqual(pathOf(layout, trace(layout), layout.strokes![1] as FreeStroke));
    shape.rails[0].path.forEach(({x, y}, i) => {
      expect(x).toBeCloseTo(line[i].x);
      expect(y).toBeCloseTo(line[i].y);
    });
  }
  for (const invalid of [{...free(), erase: true}, {...free(), drape: true}, free(line.slice(0, 1)), {...free(), width: 40}])
    expect(() => validate({...plan, strokes: [invalid]})).toThrow();
});

test("steel panels share posts, follow authored corners and form one AC collision wall per run", () => {
  for (const drawing of [along(plan), {...plan, strokes: [free()]}]) {
    const scene = trackScene(drawing, kit, 2);
    const links = scene.guardLinks;
    expect(links.length).toBeGreaterThan(5);
    for (let i = 1; i < links.length; i++) expect(links[i].a).toBe(links[i-1].b);
    if (drawing.strokes![0].kind === "free") {
      expect(links.some(({b}) => Math.hypot(b.x+10, b.z-10) < .001)).toBe(true);
    } else {
      expect(links[0].a.x).toBeCloseTo(-50);
      expect(links.at(-1)!.b.x).toBeCloseTo(-10);
      expect(links.every(({a, b}) => a.z < -4 && b.z < -4)).toBe(true);
    }
    const walls = designWalls(scene, {name: "wall"});
    expect(walls).toHaveLength(1);
    expect(walls[0].indices.length).toBeGreaterThan(links.length*12);
    expect(walls[0].position.every(Number.isFinite)).toBe(true);
    expect(scene.meshes.find(m => m.name === "rail_panel")?.matrices).toHaveLength(links.length*16);
    expect(trackScene(drawing, kit, 2, "glb").meshes.find(m => m.name === "rail_panel")?.matrices).toHaveLength(links.length*16);
  }
});

test("a freehand stroke crossing the road leaves a gap for the cars", () => {
  const {guardLinks} = trackScene({...plan, strokes: [free([{x: 10, y: -25}, {x: 10, y: 25}])]}, kit, 2);
  expect(guardLinks.some(({a}) => a.z < 0)).toBe(true);
  expect(guardLinks.some(({b}) => b.z > 0)).toBe(true);
  for (const {a, b} of guardLinks) {
    expect(Math.abs(a.z)).toBeGreaterThan(3);
    expect(Math.abs(b.z)).toBeGreaterThan(3);
    expect(a.z*b.z).toBeGreaterThan(0);
  }
});

test("a rail following a road stops at a bridge, portal or gap instead of standing on unrelated ground below", () => {
  for (const change of [{gap: true}, {structure: "bridge"}, {structure: "tunnel"}] as const) {
    const drawing = along(patch(plan, 1, change), 10, 112);
    const {guardLinks} = trackScene(drawing, kit, 2);
    expect(guardLinks.length).toBeGreaterThan(5);
    expect(guardLinks.every(({a, b}) => a.x <= .001 && b.x <= .001)).toBe(true);
    expect(guardLinks.at(-1)!.b.x).toBeCloseTo(0);
    expect(surface(drawing).rails[0].path.at(-1)!.x).toBeCloseTo(52);
  }
});
