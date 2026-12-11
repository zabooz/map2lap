import {expect, test} from "bun:test";
import * as THREE from "three";
import {GLIDE_DELAY_MS, LiveTrail, type LiveCar, type WorldPosition} from "../../components/liveRace";
import {speedUpRays} from "./geometry";
import {Navigation} from "./navigation";
import {RaceCars} from "./raceCars";

/** A square of upward-facing road at y + east*x + south*z in the installed track's coordinates. */
function road(name: string, y: number, east: number, south: number, cx = 0, cz = 0, radius = 8) {
  const geometry = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(cx, 0, cz);
  const p = geometry.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setY(i, y + east * p.getX(i) + south * p.getZ(i));
  geometry.computeBoundingBox();
  const mesh = new THREE.Mesh(geometry);
  mesh.name = name;
  speedUpRays(mesh);
  return mesh;
}

function spectator(trail = new LiveTrail()) {
  const labels = {append() {}, ownerDocument: {createElement: () => ({style: {}, dataset: {}})}} as unknown as HTMLElement;
  const cars = new RaceCars(labels, trail);
  const camera = new THREE.PerspectiveCamera();
  const navigation = new Navigation(camera, () => undefined, () => {});
  cars.follow("free");
  return {cars, camera, frame: (now?: number) => cars.frame(camera, navigation, now), place(position: WorldPosition, heading_deg: number | null) {
    cars.update({cars: [{slot: 0, kind: "player", name: "Driver", place: 1, position, heading_deg} as LiveCar]});
    cars.frame(camera, navigation);
    return cars.group.children[0];
  }};
}

function expectPose(car: THREE.Object3D, heading: number, east: number, south: number) {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(car.quaternion);
  const normal = new THREE.Vector3(-east, 1, -south).normalize();
  expect(up.distanceTo(normal)).toBeLessThan(0.00001);
  const nose = new THREE.Vector3(0, 0, -1).applyQuaternion(car.quaternion).setY(0).normalize();
  const h = THREE.MathUtils.degToRad(heading);
  expect(nose.distanceTo(new THREE.Vector3(Math.sin(h), 0, -Math.cos(h)))).toBeLessThan(0.00001);
}

/** Signed vertical clearance of each rendered tyre's lowest vertex above the road plane. */
function expectTyresOnRoad(car: THREE.Object3D, y: number, east: number, south: number) {
  car.updateMatrixWorld(true);
  const wheels = car.children.filter(child => (child as THREE.Mesh).geometry.type === "CylinderGeometry");
  expect(wheels).toHaveLength(4);
  for (const wheel of wheels) {
    const points = (wheel as THREE.Mesh).geometry.getAttribute("position");
    let lowest = Infinity;
    for (let i = 0; i < points.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(points, i).applyMatrix4(wheel.matrixWorld);
      lowest = Math.min(lowest, p.y - (y + east * p.x + south * p.z));
    }
    expect(lowest).toBeCloseTo(0, 5);
  }
}

test("the ego camera glides through north in step with the buffered car, including a turn in place", () => {
  const trail = new LiveTrail();
  const {cars, camera, frame} = spectator(trail);
  cars.follow("leader", "ego");
  function report(time: number, heading: number, z: number) {
    const race = {server_time_ms: time, cars: [{slot: 0, place: 1, position: [0, 0, z], heading_deg: heading} as LiveCar]};
    trail.push(race, time);
    cars.update(race);
  }
  report(1000, 354, 0);
  report(1060, 6, -2);
  report(1120, 354, -2);
  for (let ms = 0; ms <= 120; ms += 15) {
    frame(1000 + ms + GLIDE_DELAY_MS);
    const degrees = 6 - Math.abs(ms - 60) / 5;
    expectPose(camera, degrees, 0, 0);
    expect(camera.position.z).toBeCloseTo(-2 * Math.min(ms / 60, 1));
  }
});

test("the ego camera rides at eye height and turns and banks with the selected car", () => {
  const {cars, camera, place, frame} = spectator();
  cars.road.add(road("1ROAD_ground", 0, .1, -.2));
  cars.follow("leader", "ego");
  for (const heading of [0, 90]) {
    const car = place([1, 0, -2], heading);
    const eye = car.worldToLocal(camera.position.clone());
    expect(eye.y).toBeGreaterThan(.8);
    expect(eye.y).toBeLessThan(1.5);
    expect(Math.abs(eye.x)).toBeLessThan(1);
    expect(Math.abs(eye.z)).toBeLessThan(2);
    expect(camera.quaternion.angleTo(car.quaternion)).toBeLessThan(.00001);
    expect(car.visible).toBe(false);
  }
  cars.follow("leader", "follow");
  expect(frame()).toBe(true);
  const car = cars.group.children[0];
  expect(car.visible).toBe(true);
  expect(camera.position.distanceTo(car.position)).toBeGreaterThan(10);
});

test("a stationary car gains pitch and bank when its four wheel contacts load, and its tyres settle onto the road", () => {
  const {cars, frame, place} = spectator();
  const car = place([0, 0.6, 0], 0);
  expectPose(car, 0, 0, 0);
  // Only the tyre contact patches carry this plane. A sample at the car centre has no road.
  for (const x of [-0.86, 0.86]) for (const z of [-1.34, 1.34])
    cars.road.add(road("1GRAVEL_ground_0_0", 0, 0.13, -0.24, x, z, 0.1));
  expect(frame()).toBe(true);
  expectPose(car, 0, 0.13, -0.24);
  expectTyresOnRoad(car, 0, 0.13, -0.24);
  expect(frame()).toBe(false);
});

test("a crossing gives each car its own grade and crossfall even after changing heading or jumping levels", () => {
  const {cars, place} = spectator();
  cars.road.add(road("1ROAD_ground_0_0", 0, -0.1, 0.2));
  cars.road.add(road("1ROAD_deck_upper", 5, 0.18, -0.09));
  cars.road.add(road("nocol_props_roof", 0.5, 0, 0));
  for (const heading of [0, 90, 180, 273]) {
    expectPose(place([0, 0.55, 0], heading), heading, -0.1, 0.2);
    const upper = place([0, 5.55, 0], heading);
    expectPose(upper, heading, 0.18, -0.09);
    expectTyresOnRoad(upper, 5, 0.18, -0.09);
  }
  const airborne = place([0, 15, 0], null);
  expectPose(airborne, 273, 0, 0);
  expect(airborne.position.y).toBe(15);
});

test("a saved road finish and its unpainted remainder support tyres above the lower road", () => {
  for (const suffix of ["finish_" + "a".repeat(64), "unpainted"]) {
    const {cars, place} = spectator();
    cars.road.add(road("1ROAD_ground_0_0", 0, 0, 0));
    cars.road.add(road("nocol_1ROAD_deck_asphalt_0_0_" + suffix, 2, 0.1, 0));
    expectTyresOnRoad(place([0, 2.4, 0], 0), 2, 0.1, 0);
  }
});

test("three tyre contacts still define the plane at a kerb, and unloading the course clears those contacts", () => {
  const {cars, frame, place} = spectator();
  for (const [x, z] of [[-0.86, 1.34], [0.86, 1.34], [-0.86, -1.34]])
    cars.road.add(road("1KERB_racing_0_0", 0, -0.07, 0.18, x, z, 0.1));
  const car = place([0, 0.3, 0], 0);
  expectPose(car, 0, -0.07, 0.18);
  expectTyresOnRoad(car, 0, -0.07, 0.18);
  cars.road.clear();
  expect(frame()).toBe(true);
  expectPose(car, 0, 0, 0);
  expect(car.position.y).toBe(0.3);
});

test("grid cars with different reported origins sit on the same flat start surface", () => {
  const {cars, place} = spectator();
  cars.road.add(road("1ROAD_ground_0_0", 12, 0, 0));
  for (const y of [12, 12.35, 12.8]) expectTyresOnRoad(place([1, y, -2], 90), 12, 0, 0);
});

test("the waiting grid prepares each appearance once before positions arrive and shares its geometry", async () => {
  const shape = new THREE.BoxGeometry();
  const loads: string[] = [];
  const labels = {append() {}, ownerDocument: {createElement: () => ({style: {}, dataset: {}})}} as unknown as HTMLElement;
  const cars = new RaceCars(labels, new LiveTrail(), async (model, skin) => {
    loads.push(model + "/" + skin);
    return new THREE.Group().add(new THREE.Mesh(shape));
  });
  const grid = [0, 1, 2].map(slot => ({slot, model: "sport", skin: slot ? "blue" : "red"}));
  cars.setGrid(grid);
  const slots = grid.map(({slot}) => ({slot, position: null} as LiveCar));
  cars.update({cars: slots});
  cars.update({cars: slots});
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(loads.sort()).toEqual(["sport/blue", "sport/red"]);
  cars.update({cars: slots.map(c => ({...c, position: [1, 1, 1]}))});
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(cars.group.children).toHaveLength(3);
  for (const car of cars.group.children) {
    const meshes: THREE.Mesh[] = [];
    car.traverse(o => { if (o instanceof THREE.Mesh) meshes.push(o); });
    expect(meshes.map(m => m.geometry)).toEqual([shape]);
  }
});

test("a late model from the previous race cannot replace the next slot's fallback", async () => {
  let finish!: (asset: THREE.Group) => void;
  const late = new Promise<THREE.Group>(resolve => { finish = resolve; });
  const labels = {append() {}, ownerDocument: {createElement: () => ({style: {}, dataset: {}})}} as unknown as HTMLElement;
  const cars = new RaceCars(labels, new LiveTrail(), async model => {
    if (model === "old") return late;
    throw new Error("Car not installed");
  });
  cars.setGrid([{slot: 0, model: "old", skin: "red"}]);
  cars.update({cars: [{slot: 0, position: [1, 0, 0]} as LiveCar]});
  cars.clearGrid();
  cars.setGrid([{slot: 0, model: "missing", skin: ""}]);
  finish(new THREE.Group());
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(cars.group.children[0].children[0]).toBeInstanceOf(THREE.Mesh);
});

test("returning to the same livery keeps the new race's geometry after the discarded load completes", async () => {
  const finishes: ((asset: THREE.Group) => void)[] = [];
  const labels = {append() {}, ownerDocument: {createElement: () => ({style: {}, dataset: {}})}} as unknown as HTMLElement;
  const cars = new RaceCars(labels, new LiveTrail(), () => new Promise(resolve => finishes.push(resolve)));
  const grid = [{slot: 0, model: "sport", skin: "red"}];
  cars.setGrid(grid);
  cars.update({cars: [{slot: 0, position: [1, 0, 0]} as LiveCar]});
  cars.clearGrid();
  cars.setGrid(grid);
  const recent = new THREE.Group();
  recent.name = "fresh";
  finishes[1](recent);
  await new Promise(resolve => setTimeout(resolve, 0));
  finishes[0](new THREE.Group());
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(cars.group.children[0].children[0].name).toBe("fresh");
});

test("installed wheels roll by distance and steer with their uprights through a bend", async () => {
  const labels = {append() {}, ownerDocument: {createElement: () => ({style: {}, dataset: {}})}} as unknown as HTMLElement;
  const asset = new THREE.Group();
  for (const [name, radius, z] of [["LF", .25, -1.5], ["LR", .4, 1.5]] as const) {
    const wheel = new THREE.Group();
    wheel.name = "WHEEL_" + name;
    wheel.position.z = z;
    wheel.userData.wheelRadius = radius;
    asset.add(wheel);
  }
  const upright = new THREE.Group();
  upright.name = "SUSP_LF";
  asset.add(upright);
  const cars = new RaceCars(labels, new LiveTrail(), async () => asset);
  cars.follow("free");
  cars.setGrid([{slot: 0, model: "sport", skin: ""}]);
  const camera = new THREE.PerspectiveCamera();
  const navigation = new Navigation(camera, () => undefined, () => {});
  function move(x: number, z: number, heading = 90) {
    cars.update({cars: [{slot: 0, heading_deg: heading, position: [x, 0, z]} as LiveCar]});
    cars.frame(camera, navigation);
  }
  move(100, 0);
  await new Promise(resolve => setTimeout(resolve, 0));
  const parts = cars.group.children[0].children[0].children;
  for (const part of parts) expect(part.rotation.x).toBeCloseTo(0);
  move(100.5, 0);
  expect(parts[0].rotation.x).toBeCloseTo(-2);
  expect(parts[1].rotation.x).toBeCloseTo(-1.25);
  move(100.5, 0);
  move(100.5, 3);
  expect(parts[0].rotation.x).toBeCloseTo(-2);
  move(100, 3);
  expect(parts[0].rotation.x).toBeCloseTo(0);
  expect(parts[2].rotation.x).toBeCloseTo(0);
  expect(asset.children[0].rotation.x).toBe(0);

  // The right-hand bend has radius 10 m. Its front wheel steers by atan(wheelbase / radius).
  const arc = Math.PI / 18;
  move(100 + 10 * Math.sin(arc), 3 + 10 * (1 - Math.cos(arc)), 100);
  expect(parts[0].rotation.y).toBeCloseTo(-Math.atan(3 / 10), 3);
  expect(parts[1].rotation.y).toBe(0);
  expect(parts[2].rotation.y).toBeCloseTo(parts[0].rotation.y);
  expect(parts[2].rotation.x).toBeCloseTo(0);
  move(100, 3, 90); // Reversing along the same arc keeps the same steering lock.
  expect(parts[0].rotation.y).toBeCloseTo(-Math.atan(3 / 10), 3);
  move(101, 3, 90);
  expect(parts[0].rotation.y).toBeCloseTo(0);
  expect(asset.children[0].rotation.y).toBe(0);
});
