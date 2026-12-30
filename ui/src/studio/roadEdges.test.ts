import {expect, test} from "bun:test";
import type {SongDesign} from "../designCatalog";
import {setEdge, type Edge, type Sides} from "./edges";
import {trackScene} from "./export/scene";
import {DEFAULT_DESIGN, EDGE_LAYERS, type DesignLayer, type FastDesign} from "./fastDesign";
import {add, blank, patch, trace, type Layout} from "./layout";
import {DEFAULT_TERRAIN, worldDefaults} from "./landscape";
import {profile} from "./profile";
import {ribbon} from "./road";
import {edgeShoulder, edgeStrips} from "./roadEdges";
import {terrainSampler} from "./scenery";
import {shapeTerrain, terrainSites} from "./terrain";

const road = add(blank(), [0,200,400,600].map(x => ({x, y:0})));
const surfaceOf = (plan: Layout) => { const path = trace(plan); return ribbon(plan, path, profile(plan, path)); };
const designed = (world: SongDesign, hidden: DesignLayer[] = []): FastDesign =>
  ({world, ...DEFAULT_DESIGN, generated: {...worldDefaults(world), width: world === "space" ? 9 : 250}, hidden});

test("the plan and the export show the same shoulder and red limit in front of an imported house", () => {
  const surface = surfaceOf(setEdge(road, 0, "right", {shoulder: 3}));
  const sites = terrainSites(surface, 120, undefined, undefined, undefined, false, () => (_, p) => p.x > 40 && p.x < 80 ? 1.45 : Infinity);
  const room = Float32Array.from(sites.verges!.rows, r => r.room);
  const [strip] = edgeStrips(surface, undefined, room);
  expect(strip.tight).toHaveLength(1);
  const i = strip.inner.findIndex(p => p.x > 40 && p.x < 80);
  expect(strip.shoulder[i].y-strip.inner[i].y).toBeCloseTo(1.45);
  expect(strip.shoulder[i].y).toBeCloseTo(sites.verges!.rows[2*i+1].p.z+1.45);
});

function build(plan: Layout, design?: FastDesign) {
  const settings = design?.generated ?? {...DEFAULT_TERRAIN, width: 120};
  const sites = terrainSites(surfaceOf(plan), settings.width, design), mesh = shapeTerrain(sites, settings);
  const names = mesh.verges.map(m => m.name);
  const rows = (side: number) => sites.verges!.rows.filter(r => r.side === side);
  return {sites, mesh, names, rows, shell: (name: string) => mesh.verges.find(m => m.name === name)};
}
const edged = (edge: Edge, side: Sides = "left", plan = road) => setEdge(plan, 1, side, edge);

test("a strip without a design has the entered surface and width and grows out of the road at 1:3", () => {
  const {rows, names, shell, mesh, sites} = build(edged({surface: "gravel", width: 12}));
  expect(names).toEqual(["gravel_left"]);
  expect(shell("gravel_left")).toMatchObject({surface: "gravel", collision: false});
  for (const r of rows(0)) {
    const inside = Math.min(r.s-200, 400-r.s);
    expect(r.outer).toBeCloseTo(Math.max(0, Math.min(12, inside/3)), 2);
  }
  expect(rows(1).every(r => r.outer === 0)).toBe(true);
  // The left edge is at z = -5. The land starts behind the strip, which carries the car up to there.
  const at = terrainSampler(mesh);
  expect(at(300, -11)).toBeCloseTo(0, 5);
  expect(sites.outside(300, -11).d).toBeLessThan(0);
  expect(sites.outside(300, 11).d).toBeGreaterThan(5);
});

const span = (part: {position: Float32Array; indices: Uint32Array}, from: number, to: number) => {
  const z = [...part.indices].filter(i => part.position[3*i] > from && part.position[3*i] < to).map(i => -5-part.position[3*i+2]);
  return [Math.min(...z), Math.max(...z)];
};

test("an asphalt shoulder lies between the road and the runoff", () => {
  const plan = edged({shoulder: 2, surface: "gravel", width: 12}), {rows, names, shell} = build(plan);
  expect(names).toEqual(["shoulder_left", "gravel_left"]);
  expect(shell("shoulder_left")!.surface).toBe("road");
  const reach = (name: string) => shell(name)!.parts.map(p => span(p, 290, 310)).filter(v => Number.isFinite(v[0]));
  expect(reach("shoulder_left")[0]).toEqual([expect.closeTo(0, 4), expect.closeTo(2, 4)]);
  expect([Math.min(...reach("gravel_left").map(v => v[0])), Math.max(...reach("gravel_left").map(v => v[1]))])
    .toEqual([expect.closeTo(2, 4), expect.closeTo(14, 4)]);
  // The shoulder keeps its width up to both ends and runs out beside the neighbours. The runoff grows inside.
  for (const r of rows(0)) {
    const inside = Math.min(r.s-200, 400-r.s)/3;
    expect(r.shoulder).toBeCloseTo(Math.max(0, Math.min(2, 2+inside)), 2);
    expect(r.rim-r.shoulder).toBeCloseTo(Math.max(0, Math.min(12, inside)), 2);
  }
  expect(edgeShoulder(plan, 1, "left")).toBe(2);
  const [strip] = edgeStrips(surfaceOf(plan)), k = strip.outer.findIndex(p => p.x >= 300);
  expect([strip.inner[k].y-strip.shoulder[k].y, strip.inner[k].y-strip.outer[k].y]).toEqual([expect.closeTo(2, 3), expect.closeTo(14, 3)]);
});

test("a shoulder alone needs no runoff, and a kerb may be wider than the shoulder", () => {
  const alone = build(edged({shoulder: 3}));
  expect(alone.names).toEqual(["shoulder_left"]);
  expect(alone.rows(0).find(r => r.s >= 300)!.outer).toBeCloseTo(3, 5);
  const {shell} = build(edged({shoulder: .5, surface: "grass", width: 5, kerb: true}));
  const edge = (name: string) => shell(name)!.parts.map(p => span(p, 290, 310)).filter(v => Number.isFinite(v[0]));
  expect(Math.max(...edge("kerb_left").map(v => v[1]))).toBeCloseTo(.8, 4);
  expect(Math.min(...edge("grass_left").map(v => v[0]))).toBeCloseTo(.8, 4);
});

test("a shoulder has a surface of its own, and choosing one lays a shoulder of the usual width", () => {
  const {names, shell, rows} = build(edged({shoulderSurface: "gravel", surface: "grass", width: 5}));
  expect(names).toEqual(["shoulder_gravel_left", "grass_left"]);
  expect(shell("shoulder_gravel_left")!.surface).toBe("gravel");
  expect(rows(0).find(r => r.s >= 300)!.shoulder).toBeCloseTo(1.8, 4);
  expect(edgeStrips(surfaceOf(edged({shoulderSurface: "grass"})))[0].shoulderSurface).toBe("grass");
});

test("a shoulder has its width on the whole of even a short section, and the wider of two neighbours holds", () => {
  const short = add(blank(), [0,100,110,120,220].map(x => ({x, y:0})));
  const at = (plan: Layout, s: number, design?: FastDesign) => build(plan, design).rows(0).reduce((a, b) => Math.abs(b.s-s) < Math.abs(a.s-s) ? b : a);
  const one = setEdge(short, 1, "left", {shoulder: 3, shoulderSurface: "gravel"});
  for (const s of [100, 105, 110]) expect(at(one, s).shoulder).toBeCloseTo(3, 4);
  expect(at(one, 90).shoulder).toBeLessThan(.1);
  // The end that lies beside the neighbour has the same surface.
  expect(build(one).names).toEqual(["shoulder_gravel_left"]);
  const [strip] = edgeStrips(surfaceOf(one));
  expect(Math.min(...strip.shoulder.map(p => p.x))).toBeLessThan(93);
  expect(Math.max(...strip.shoulder.map(p => p.x))).toBeGreaterThan(116);
  const [plain] = edgeStrips(surfaceOf(setEdge(short, 1, "left", {surface: "grass"})));
  expect([Math.min(...plain.inner.map(p => p.x)), Math.max(...plain.inner.map(p => p.x))]).toEqual([100, 110]);
  const two = setEdge(one, 2, "left", {shoulder: 1});
  expect(at(two, 110).shoulder).toBeCloseTo(3, 4);
  expect(at(two, 120).shoulder).toBeCloseTo(1, 4);
  // A narrower one holds against the automatic shoulder of a design too.
  const narrow = setEdge(short, 1, "left", {shoulder: .5});
  for (const s of [100, 105, 110]) expect(at(narrow, s, designed("alpine")).shoulder).toBeCloseTo(.5, 4);
  expect(at(narrow, 60, designed("alpine")).shoulder).toBeCloseTo(1.8, 4);
  // Over the start of a lap as well.
  const lap = {...add(blank(), [[0,0],[200,0],[200,200],[0,200]].map(([x,y]) => ({x,y}))), closed: true};
  const rows = build(setEdge(lap, 0, "left", {shoulder: 3})).rows(0);
  expect([rows[0].shoulder, rows.at(-1)!.shoulder]).toEqual([expect.closeTo(3, 4), expect.closeTo(3, 4)]);
  expect(rows.at(-2)!.shoulder).toBeGreaterThan(1);
});

test("a design keeps its own shoulder until one is entered", () => {
  const own = edged({surface: "gravel", width: 12}), plan = {...own, fastDesign: designed("alpine")};
  expect(edgeShoulder(plan, 1, "left")).toBe(1.8);
  expect(build(own, designed("alpine")).rows(0).find(r => r.s >= 300)!.rim).toBeCloseTo(13.8, 2);
  const none = build(edged({shoulder: 0}), designed("alpine")).rows(0).find(r => r.s >= 300)!;
  expect([none.shoulder, none.rim]).toEqual([0, expect.closeTo(12, 2)]);
});

test("nothing changes on a road without entered edges", () => {
  expect(build(road).sites.verges).toBeUndefined();
  const plain = build(road, designed("alpine")), again = build(setEdge(edged({width: 3}), 1, "left", {width: undefined}), designed("alpine"));
  expect(again.mesh.positions).toEqual(plain.mesh.positions);
  expect(again.names).toEqual(plain.names);
});

test("a wide strip continues the bank of the road", () => {
  const {rows} = build(edged({surface: "asphalt", width: 10}, "both", patch(patch(road, 1, {bank: 4}), 2, {bank: 4})));
  const r = rows(0).find(p => p.s >= 300)!;
  expect(r.slope).toBeCloseTo(Math.tan(4*Math.PI/180), 3);
  expect(r.outer).toBeCloseTo(10*Math.cos(4*Math.PI/180), 2);
});

test("an entered kerb runs along its section, needs no strip and leaves the start clear", () => {
  const {shell, rows} = build(edged({kerb: true}));
  const kerb = shell("kerb_left")!;
  expect(kerb.surface).toBe("kerb");
  const heights = kerb.parts.flatMap(p => [...p.position].filter((_, i) => i%3 === 1));
  expect(Math.max(...heights)).toBeCloseTo(.04, 5);
  expect(rows(0).find(r => r.s >= 300)!.outer).toBeCloseTo(.8, 5);
  const first = build(setEdge(road, 0, "left", {kerb: true})).rows(0).filter(r => r.kerb);
  expect(first[0].s).toBeGreaterThan(12);
  expect(first.at(-1)!.s).toBe(200);
  const {names} = build(edged({kerb: false}, "both"), designed("desert"));
  expect(names).toContain("runoff_left");
});

test("a barrier stands at the outside of the strip and stops the car", () => {
  const {shell, rows} = build(edged({surface: "grass", width: 8, barrier: true}));
  const wall = shell("barrier_left")!;
  expect(wall).toMatchObject({collision: true, layer: undefined});
  const r = rows(0).find(p => p.s >= 300)!;
  expect([r.rim, r.outer-r.rim]).toEqual([expect.closeTo(8, 5), expect.closeTo(.24, 5)]);
  expect(Math.max(...wall.parts[0].position.filter((_, i) => i%3 === 1))).toBeCloseTo(1.05, 5);
  expect(build(edged({barrier: true})).rows(0).find(p => p.s >= 300)!.rim).toBe(0);
});

test("the strip narrows beside another leg and the plan marks where the entered width does not fit", () => {
  const hairpin = add(blank(), [[0,0],[280,0],[310,14],[280,28],[0,28]].map(([x,y]) => ({x,y})));
  const plan = setEdge(hairpin, 0, "right", {surface: "gravel", width: 30});
  const {rows, sites} = build(plan);
  for (const r of rows(1)) expect(sites.nearest(r.p.x+r.ux*r.outer, r.p.z+r.uz*r.outer).d).toBeGreaterThan(-1e-6);
  const [strip] = edgeStrips(surfaceOf(plan));
  expect(strip).toMatchObject({section: 0, side: "right", surface: "gravel"});
  expect(strip.tight.length).toBeGreaterThan(0);
  expect(edgeStrips(surfaceOf(edged({surface: "gravel", width: 12})))[0].tight).toEqual([]);
  expect(edgeStrips(surfaceOf(road))).toEqual([]);
});

test("in a design one section can differ from the automatic edges around it", () => {
  const plain = build(road, designed("alpine")), own = build(edged({surface: "asphalt", width: 20}), designed("alpine"));
  expect(own.names).toEqual(expect.arrayContaining(["asphalt_left", "runoff_left", "runoff_right"]));
  expect(own.rows(0).find(r => r.s >= 300)!.outer).toBeGreaterThan(19.9);
  expect(own.rows(0).filter(r => r.s <= 200).map(r => r.outer)).toEqual(plain.rows(0).filter(r => r.s <= 200).map(r => r.outer));
  expect(own.rows(1).map(r => r.outer)).toEqual(plain.rows(1).map(r => r.outer));
});

test("the plan shows the shoulders of a design like entered ones", () => {
  const wide = (strips: ReturnType<typeof edgeStrips>, x: number, side = "left") =>
    strips.filter(s => s.side === side && s.inner[0].x <= x && s.inner.at(-1)!.x >= x).map(({inner, shoulder}) => {
      const k = inner.findIndex(p => p.x >= x);
      return Math.hypot(inner[k].x-shoulder[k].x, inner[k].y-shoulder[k].y);
    });
  const design = designed("alpine"), plain = edgeStrips(surfaceOf(road), design);
  expect(plain.map(s => s.section+s.side).sort()).toEqual(["0left", "0right", "1left", "1right", "2left", "2right"]);
  for (const x of [100, 300, 500]) expect(wide(plain, x)).toEqual([expect.closeTo(1.8, 3)]);
  // The runoff of the design belongs to Design, and too little room for it is no fault of the shoulder.
  expect(plain.every(s => !s.tight.length && !s.barrier && !s.kerb.length)).toBe(true);
  // The width for the whole road holds, and that of a section comes first. Its end is not drawn a second time by the neighbour.
  const own = edgeStrips(surfaceOf(edged({shoulder: 10})), {...design, edges: {shoulder: 4}});
  for (const [x, d] of [[100, 4], [300, 10], [500, 4]]) expect(wide(own, x)).toEqual([expect.closeTo(d, 3)]);
  expect(wide(own, 300, "right")).toEqual([expect.closeTo(4, 3)]);
  const left = own.filter(s => s.side === "left").map(s => [s.inner[0].x, s.inner.at(-1)!.x]).sort((a, b) => a[0]-b[0]);
  expect(left[0][1]).toBeCloseTo(left[1][0], 3);
  expect(left[1][1]).toBeCloseTo(left[2][0], 3);
  // The same rows as the land.
  const {rows} = build(edged({shoulder: 10}), {...design, edges: {shoulder: 4}});
  expect(rows(0).find(r => r.s >= 300)!.shoulder).toBeCloseTo(10, 3);
  // Turned off, only entered ones are left.
  const off = designed("alpine", ["shoulders"]);
  expect(edgeStrips(surfaceOf(road), off)).toEqual([]);
  const lone = edgeStrips(surfaceOf(edged({shoulder: 3})), off);
  expect(wide(lone, 300)).toEqual([expect.closeTo(3, 3)]);
  // Its ends run out at 1:3 and nothing is drawn beyond them.
  expect(Math.min(...lone.flatMap(s => s.inner.map(p => p.x)))).toBeGreaterThan(185);
  expect(Math.max(...lone.flatMap(s => s.inner.map(p => p.x)))).toBeLessThan(415);
});

test("a design that is chosen before the road is drawn has no shoulders yet", () => {
  for (const plan of [blank(), add(blank(), [{x: 0, y: 0}])]) expect(edgeStrips(surfaceOf(plan), designed("grandprix"))).toEqual([]);
});

test("only an entered width is marked where it does not fit", () => {
  const hairpin = add(blank(), [[0,0],[200,0],[200,24],[0,24]].map(([x,y]) => ({x,y}))), wide = {...designed("alpine"), edges: {shoulder: 10}};
  expect(edgeStrips(surfaceOf(hairpin), wide).flatMap(s => s.tight)).toEqual([]);
  expect(edgeStrips(surfaceOf(setEdge(hairpin, 0, "right", {shoulder: 10})), wide).filter(s => s.tight.length).map(s => s.section+s.side)).toEqual(["0right"]);
});

test("around a lap the end of an entered shoulder is drawn once", () => {
  const lap = {...add(blank(), [[0,0],[200,0],[200,200],[0,200]].map(([x,y]) => ({x,y}))), closed: true};
  const strips = edgeStrips(surfaceOf(setEdge(lap, 0, "left", {shoulder: 6})), designed("alpine")).filter(s => s.side === "left");
  const pieces = strips.flatMap(s => s.inner.slice(1).map((p, i) => [s.inner[i], p].map(q => q.x.toFixed(2)+"/"+q.y.toFixed(2)).join(" ")));
  expect(new Set(pieces).size).toBe(pieces.length);
  expect(strips).toHaveLength(4);
});

test("hiding the road edges of a design leaves the entered ones", () => {
  const {names, rows} = build(edged({surface: "gravel", width: 9}), designed("alpine", [...EDGE_LAYERS]));
  expect(names.filter(n => !n.startsWith("retaining"))).toEqual(["gravel_left"]);
  expect(rows(0).filter(r => r.s <= 200).every(r => r.outer === 0)).toBe(true);
});

test("City and Space widen their deck by an entered surface without a hole", () => {
  for (const world of ["city", "space"] as const) {
    const {rows, names} = build(edged({width: 12}), designed(world));
    expect(names).toContain("asphalt_left");
    expect(rows(0).find(r => r.s >= 300)!.rim).toBeCloseTo(13.8, 1);
    expect(rows(0)[0].rim).toBeCloseTo(1.8, 5);
  }
});

test("without a barrier the walls of City, Rio and Morocco open up", () => {
  for (const world of ["city", "favelas", "morocco"] as const) {
    const {rows, names} = build(edged({barrier: false}), designed(world)), row = rows(0).find(r => r.s >= 300)!;
    // The sidewalk is no barrier and stays.
    if (world === "city") expect(row.outer).toBe(row.rim);
    else expect([names.includes("pavement_left"), row.outer > row.rim]).toEqual([true, true]);
  }
});

test("entered edges reach AC with the surface of their name and a wall for the barrier", () => {
  const scene = trackScene({...edged({surface: "grass", width: 8, kerb: true, barrier: true}, "right"), looks: {gate: "none"}}, {models: {}, sheets: {}}, 2, "ac");
  const found = Object.fromEntries(scene.meshes.slice(2).map(m => [m.name, m.surface ?? (m.collision ? "wall" : "none")]));
  expect(found).toMatchObject({grass_right: "grass", kerb_right: "kerb", barrier_right: "wall"});
});

test("a sidewalk starts outside a shoulder and has its own width, curb and driveable top on one side", () => {
  const plan = edged({shoulder: 1.5, sidewalk: 2});
  const {rows, shell, mesh} = build(plan);
  const mid = rows(0).find(r=>r.s>=300)!;
  expect([mid.shoulder,mid.rim,mid.outer]).toEqual([1.5,1.5,3.5]);
  expect(rows(1).every(r=>!r.outer)).toBe(true);
  expect(shell("curb_left")?.surface).toBe("kerb");
  expect(shell("pavement_left")?.surface).toBe("road");
  expect(shell("pavement_left")?.parts[0].material.texture).toBe("favelas_walk");
  expect(shell("pavement_right")).toBeUndefined();
  const at=terrainSampler(mesh);
  expect(at(300,-6)).toBeCloseTo(0,4);
  expect(at(300,-7)).toBeCloseTo(.15,4);
  const [strip]=edgeStrips(surfaceOf(plan)), k=strip.inner.findIndex(p=>p.x>=300);
  expect(strip.walk![k].y).toBeCloseTo(-8.5,4);
  expect(strip.walk![k].h).toBeCloseTo(.15,4);
  expect(build(edged({sidewalk:2})).rows(0).find(r=>r.s>=300)!.outer).toBe(2);
});

test("a sidewalk can be added to a rural design or switched off locally on a paved street", () => {
  const rural=build(edged({sidewalk:2.5}),designed("alpine"));
  expect(rural.shell("pavement_left")).toBeDefined();
  expect(rural.shell("pavement_right")).toBeUndefined();
  const r=rural.rows(0).find(r=>r.s>=300)!;
  expect(r.outer-r.rim).toBeCloseTo(2.5,4);
  const town=build(edged({sidewalk:0}),designed("morocco"));
  const visible=(name:string)=>town.shell(name)!.parts.some(p=>p.indices.some(i=>p.position[3*i]>220 && p.position[3*i]<380));
  expect(visible("curb_left")).toBe(false);
  expect(visible("pavement_left")).toBe(false);
  expect(visible("pavement_right")).toBe(true);
  expect(visible("parapet_left")).toBe(true);
  expect(build(edged({sidewalk:2}),designed("morocco",["sidewalk"])).shell("pavement_left")).toBeDefined();
});

test("a sidewalk clears the barrier and does not widen a tunnel", () => {
  const {shell,rows}=build(edged({barrier:true,sidewalk:2}));
  expect(shell("barrier_left")?.collision).toBe(true);
  expect(rows(0).find(r=>r.s>=300)!.outer).toBeCloseTo(2.24,4);
  expect(span(shell("curb_left")!.parts[0],290,310)[0]).toBeCloseTo(.24,4);
  const tube=build(edged({sidewalk:2},"left",patch(road,1,{structure:"tunnel"})));
  expect(tube.shell("tunnel_pavement_left")).toBeUndefined();
  expect(tube.rows(0).find(r=>r.s>=300)!.outer).toBe(1);
});

test("a short, isolated sidewalk has room to rise and end inside its own section", () => {
  const tiny=add(blank(),[0,50,51,100].map(x=>({x,y:0})));
  const {mesh,shell}=build(edged({sidewalk:2},"left",tiny));
  expect(terrainSampler(mesh)(50.5,-6)).toBeCloseTo(.15,4);
  const {position,indices}=shell("pavement_left")!.parts[0];
  expect(indices.every(i=>position[i*3]>=50 && position[i*3]<=51)).toBe(true);
});
