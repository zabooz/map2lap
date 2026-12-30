import {expect, test} from "bun:test";
import {setEdge} from "./edges";
import {trackScene, type Kit} from "./export/scene";
import {DEFAULT_TERRAIN, worldDefaults} from "./landscape";
import {add, blank, reverse, split, trace, type Layout} from "./layout";
import {decode, projectFile, validate} from "./project";
import {layAlong, spotsOf} from "./brush/strokes";
import {DEFAULT_DESIGN} from "./fastDesign";
import {profile} from "./profile";
import {ribbon} from "./road";
import {terrainSites, shapeTerrain} from "./terrain";
import {railPanels} from "./brush/railPanels";
import {scenery} from "./scenery";
import {worldModels} from "./sceneryCatalog";

const flat = {...DEFAULT_TERRAIN, form: "flat", width: 90} as const;
const road = add({...blank(), width: 6, terrain: flat, looks: {gate: "none", pit: "none"}},
  [-80, 0, 80].map(x => ({x, y: 0})));
const models = {
  rail: ["rail_panel", 4, .31, .855], concrete: ["alpine_pitwall", 8, .70, 1.04],
  tyres: ["grandprix:tyres", 4, 1.71, 1.10], fence: ["grandprix:fence", 4, .594, 3.54],
} as const;
const kit: Kit = {models: {}, sheets: {}};
for (const key of worldModels("alpine")) kit.models[key] = {size: [4,1,.4], bottom: 0, parts: []};
for (const [key, pitch, depth, height] of Object.values(models)) kit.models[key] = {size: [pitch, height+.2, depth], bottom: -.2, parts: []};
const copy = (p: Layout) => decode(new TextDecoder().decode(projectFile(validate(p))));
const surface = (p: Layout) => ribbon(p, trace(p), profile(p, trace(p)));

test("a section keeps its own pavement and barrier when saved, split and driven in reverse", () => {
  const design = copy(setEdge(road, 0, "right", {sidewalk: 2.5, sidewalkStyle: "concrete", barrier: true, barrierType: "fence"}));
  const turned = reverse(split(design, 0, .5));
  expect(turned.nodes.slice(1, 3).map(n => n.edges?.left)).toEqual([design.nodes[0].edges!.right, design.nodes[0].edges!.right]);
  const bad = [{sidewalk: 2, sidewalkStyle: "unknown"}, {sidewalk: 0, sidewalkStyle: "stone"},
    {barrier: true, barrierType: "tyresOops"}, {barrier: false, barrierType: "tyres"}];
  for (const edge of bad) expect(() => validate({...road, nodes: [{...road.nodes[0], edges: {left: edge}}, ...road.nodes.slice(1)]})).toThrow();
});

test("choosing a sidewalk material changes only the selected stretches and never the wheel profile", () => {
  const base = setEdge(road, [0, 1], "both", {sidewalk: 2});
  const read = (p: Layout) => trackScene(copy(p), kit, 2).meshes;
  const old = read(base).find(m => m.name === "pavement_left")!;
  expect(old.parts[0].material.texture).toBe("favelas_walk");
  for (const [style, texture] of [["concrete", "paving_concrete"], ["stone", "morocco_masonry"], ["cobbles", "favelas_setts_bare"]] as const) {
    const meshes = read(setEdge(base, 0, "left", {sidewalkStyle: style}));
    const changed = meshes.find(m => m.name === "pavement_left")!;
    expect(changed.parts.map(p => p.material.texture).sort()).toEqual([texture, "favelas_walk"].sort());
    expect(changed.parts.reduce((n, p) => n+p.indices.length, 0)).toBe(old.parts[0].indices.length);
    for (const p of changed.parts) {
      expect(p.position).toEqual(old.parts[0].position);
      expect(p.indices.every(i => p.position[3*i]*(p.material.texture === texture ? -1 : 1) >= -.001)).toBe(true);
    }
    expect(meshes.find(m => m.name === "pavement_right")?.parts.map(p => p.material.texture)).toEqual(["favelas_walk"]);
  }
});

for (const kind of Object.keys(models) as (keyof typeof models)[]) {
  const [key, , depth, height] = models[kind];
  test(kind+" uses the same model and contact dimensions for a section, a road stroke and a free stroke", () => {
    const paint = {layer: "guardrail", fill: kind, width: 1.5} as const;
    const section = setEdge(road, 0, "left", {barrier: true, barrierType: kind, shoulder: 2, sidewalk: 2});
    const along = layAlong(section, trace(section), paint, {side: "right", from: 98, to: 150})!.plan;
    const line = [{x: 10, y: -15}, {x: 32, y: -12}, {x: 63, y: -10}];
    const full = copy({...along, strokes: [...along.strokes!, {...paint, kind: "free", width: 1, spots: spotsOf(road, trace(road), line, 1)}]});
    const scene = trackScene(full, kit, 2);
    expect([...scene.guardKeys]).toEqual([key]);
    const links = scene.guardLinks;
    expect(links.some(({a}) => a.x < -30 && a.z < -3)).toBe(true);
    expect(links.some(({a}) => a.x > 0 && a.z > 3)).toBe(true);
    expect(links.some(({a}) => a.x > 0 && a.z < -9)).toBe(true);
    expect(links.every(({a}) => Math.abs(a.half-depth/2)<.001 && Math.abs(a.height-height)<.001)).toBe(true);
    expect(links.every(({a,b}) => a.z*b.z > 0 && Math.min(Math.abs(a.z), Math.abs(b.z)) >= 3+depth/2+.49)).toBe(true);
    expect(scene.meshes.some(m => m.name === "barrier_left")).toBe(false);
    expect(trackScene(full, kit, 2, "glb").meshes.find(m => m.name === key)?.matrices).toHaveLength(16*links.length);
  });
}

test("the sidewalk stays behind the last panel where a barrier ends between two sections",()=>{
  const both=setEdge(road,[0,1],"right",{sidewalk:2});
  for (const [type,[, ,depth]] of Object.entries(models)) {
    const styled=setEdge(both,0,"right",{barrier:true,barrierType:type as keyof typeof models});
    const sites=terrainSites(surface(styled),flat.width);
    const placed=railPanels(sites,shapeTerrain(sites,flat),kit.models);
    const end=placed.items.at(-1)!.guard!.b;
    expect(end.x).toBeCloseTo(0);
    const joint=sites.verges!.rows.find(r=>r.side===1 && Math.abs(r.p.x)<.001)!;
    expect(joint.p.z+joint.rim).toBeGreaterThanOrEqual(end.z+depth/2-.001);
    expect(joint.outer-joint.rim).toBeCloseTo(2);
    expect(sites.verges!.rows.at(-1)!.rim).toBe(0);
  }
});

test("a section overrides Fast Design only on its side and still stands when the design hides barriers", () => {
  const draft = setEdge(road, 0, "left", {barrier: true, barrierType: "fence"});
  const fast = {...DEFAULT_DESIGN, world: "alpine", density: 0, roadside: true, edges: {barrier: "rail"}} as const;
  const sites = terrainSites(surface(draft), flat.width, fast);
  const terrain = shapeTerrain(sites, flat);
  const steel = scenery(sites, terrain, fast, kit.models).filter(p => p.guard && p.key === "streets:alpine");
  expect(steel.some(p => p.z > 0 && p.x < -25)).toBe(true);
  expect(steel.some(p => p.z < 0 && p.x < -25)).toBe(false);
  expect(steel.some(p => p.z < 0 && p.x > 25)).toBe(true);
  const hidden = {...fast, hidden: ["barriers" as const]};
  const edited = terrainSites(surface(draft), flat.width, hidden);
  expect(railPanels(edited, shapeTerrain(edited, flat), kit.models).items.filter(p => p.key === "grandprix:fence").length).toBeGreaterThan(5);
});

test("a styled barrier takes the place of the design's masonry without switching off the other side", () => {
  for (const world of ["city", "morocco", "favelas"] as const) {
    const fast = {...DEFAULT_DESIGN, world, generated: {...worldDefaults(world), width: 160}};
    const drawing = setEdge(road, [0,1], "right", {barrier: true, barrierType: "tyres", sidewalk: 2});
    const sites = terrainSites(surface(drawing), 160, fast), mesh = shapeTerrain(sites, fast.generated);
    expect(mesh.verges.some(m => m.name === "wall_right" || m.name === "parapet_right" || m.name === "barrier_right" || m.name === "concrete_right")).toBe(false);
    expect(railPanels(sites, mesh, kit.models).items.some(p => p.key === "grandprix:tyres" && p.z > 0)).toBe(true);
    expect(mesh.verges.some(m => m.name === "pavement_right")).toBe(true);
  }
});

test("an authored tyre wall follows the far edge of a painted runoff and the plan shows just the supported stretches", () => {
  const section = setEdge(road, 0, "left", {barrier: true, barrierType: "tyres"});
  const paved = layAlong(section, trace(section), {layer: "runoff", fill: "gravel", width: 8}, {side: "left", from: 12, to: 62})!.plan;
  const sites = terrainSites(surface(paved), flat.width);
  const placed = railPanels(sites, shapeTerrain(sites, flat), kit.models);
  const beside = placed.items.filter(p => p.x > -55 && p.x < -25);
  expect(beside.length).toBeGreaterThan(3);
  expect(beside.every(p => p.z < -11.8)).toBe(true);
  expect(placed.sections.flatMap(line => line.slice(1))).toHaveLength(placed.items.length);
});

test("a bridge carries the chosen barrier at deck height while a tunnel provides its own walls", () => {
  const plan = setEdge(road, [0,1], "right", {barrier: true, barrierType: "fence"});
  const bridge: Layout = {...plan, nodes: plan.nodes.map((node,i) => ({...node, structure: i === 0 ? "bridge" : i === 1 ? "tunnel" : undefined}))};
  const sites = terrainSites(surface(bridge), flat.width);
  const {items} = railPanels(sites, shapeTerrain(sites, flat), kit.models);
  expect(items.length).toBeGreaterThan(8);
  expect(items.every(p => p.x < 0 && p.z > 3 && Math.abs(p.h+.02) < .001)).toBe(true);
});

test("City and Space leave a paved base under a selected tyre wall even when shoulders are hidden",()=>{
  for (const world of ["city","space"] as const) {
    const design={...DEFAULT_DESIGN,world,hidden:["shoulders" as const],generated:{...worldDefaults(world),width:160}};
    const custom=setEdge(road,[0,1],"left",{barrier:true,barrierType:"tyres"});
    const sites=terrainSites(surface(custom),160,design), land=shapeTerrain(sites,design.generated);
    const panels=railPanels(sites,land,kit.models);
    expect(panels.items.length,world).toBeGreaterThan(5);
    const supports=land.verges.filter(m=>m.surface==="road" && m.name.endsWith("_left"));
    // On the 6 m road solid ground must extend to the far face of the stacks.
    const outer=panels.items.find(p=>Math.abs(p.x)<10)!.guard!.a;
    expect(supports.some(m=>m.parts.some(p=>p.indices.some(i=>p.position[i*3+2]<=outer.z-outer.half+.01))),world).toBe(true);
  }
});
