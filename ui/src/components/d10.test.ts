import {describe, expect, test} from "bun:test";
import {readFileSync} from "node:fs";
import * as THREE from "three";
import {landing, THROWS} from "./diceThrows";
import {d10Faces, digits, renumbering, restingTurn, symmetries, throwPose, topDigit} from "./d10";

describe("digits", () => {
  test("splits a roll into the tens and the ones die", () => {
    expect(digits(63)).toEqual({tens: 6, ones: 3});
    expect(digits(7)).toEqual({tens: 0, ones: 7});
    expect(digits(90)).toEqual({tens: 9, ones: 0});
  });
  test("refuses what the site never rolls", () => {
    for (const roll of [0, 100, 4.5]) expect(() => digits(roll)).toThrow();
  });
});

describe("d10Faces", () => {
  const faces = d10Faces();
  test("ten faces, each digit once, opposite faces sum to nine", () => {
    expect(faces.map(f => f.digit).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const face of faces) {
      const opposite = faces.find(f => f.normal.dot(face.normal) < -0.999)!;
      expect(face.digit + opposite.digit).toBe(9);
    }
  });
  test("every face is a flat kite facing outward", () => {
    for (const {corners, normal} of faces) {
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, corners[0]);
      for (const corner of corners) expect(Math.abs(plane.distanceToPoint(corner))).toBeLessThan(1e-9);
      const centre = corners.reduce((sum, c) => sum.add(c), new THREE.Vector3()).divideScalar(4);
      expect(normal.dot(centre)).toBeGreaterThan(0);
      const winding = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0]));
      expect(winding.dot(normal)).toBeGreaterThan(0);
    }
  });
});

describe("restingTurn", () => {
  test("turns a face toward the camera (+z) with its number upright (+y)", () => {
    for (const face of d10Faces()) {
      const turn = restingTurn(face);
      const normal = face.normal.clone().applyQuaternion(turn), up = face.up.clone().applyQuaternion(turn);
      expect(normal.distanceTo(new THREE.Vector3(0, 0, 1))).toBeLessThan(1e-9);
      expect(up.distanceTo(new THREE.Vector3(0, 1, 0))).toBeLessThan(1e-9);
    }
  });
});

/** The node and each primitive's positions (by material name) of a GLB from tools/dice/make_d10.py. */
function glb(path: string) {
  const bytes = readFileSync(new URL(path, import.meta.url));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength)));
  const bin = 20 + jsonLength + 8;
  const positions = (index: number) => {
    const accessor = json.accessors[index], buffer = json.bufferViews[accessor.bufferView];
    const start = bin + (buffer.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    return Array.from({length: accessor.count}, (_, i) => new THREE.Vector3(
      ...[0, 1, 2].map(k => view.getFloat32(start + (i * 3 + k) * 4, true)) as [number, number, number]));
  };
  const primitives: {material: string; points: THREE.Vector3[]}[] = json.meshes[0].primitives.map(
    (p: {material: number; attributes: {POSITION: number}}) => ({material: json.materials[p.material].name, points: positions(p.attributes.POSITION)}));
  return {node: json.nodes[0], primitives};
}

describe("the dice models", () => {
  for (const [name, ink] of [["d10_tens", "tens_ink"], ["d10_ones", "ones_ink"]]) test(`${name} has d10.ts's shape and a number on every face`, () => {
    const {node, primitives} = glb(`../../assets/dice/${name}.glb`);
    expect(node.rotation ?? [0, 0, 0, 1]).toEqual([0, 0, 0, 1]);           // (no y-up turn: the apex stays on +z)
    expect(node.translation ?? [0, 0, 0]).toEqual([0, 0, 0]);
    expect(node.scale ?? [1, 1, 1]).toEqual([1, 1, 1]);
    const all = primitives.flatMap(p => p.points);
    expect(Math.max(...all.map(p => p.z))).toBeGreaterThan(0.85);          // (the apex, a little under 0.95 by the bevel)
    expect(Math.max(...all.map(p => Math.abs(p.y)))).toBeLessThanOrEqual(1);
    const engraved = primitives.find(p => p.material === ink)!.points;
    for (const face of d10Faces())
      expect(engraved.some(p => p.distanceTo(face.centre) < 0.2)).toBe(true);
  });
});

describe("renumbering", () => {
  const faces = d10Faces(), near = (a: THREE.Vector3, b: THREE.Vector3) => a.distanceTo(b) < 1e-6;
  test("the die's ten turns onto itself: each lays every face onto a face", () => {
    const turns = symmetries();
    expect(turns).toHaveLength(10);
    for (const turn of turns) for (const face of faces)
      expect(faces.some(other => near(face.centre.clone().applyQuaternion(turn), other.centre))).toBe(true);
    for (const [i, a] of turns.entries()) for (const b of turns.slice(i + 1)) expect(Math.abs(a.dot(b))).toBeLessThan(0.999);
  });
  test("puts any digit on the face that lands on top, its number the same way round", () => {
    for (const want of faces) for (const top of faces) {
      const turn = renumbering(want.digit, top.digit);
      expect(near(want.centre.clone().applyQuaternion(turn), top.centre)).toBe(true);
      expect(near(want.up.clone().applyQuaternion(turn), top.up)).toBe(true);
    }
  });
});

describe("topDigit", () => {
  test("names the face that looks up (+z), however the die is turned about the up axis", () => {
    const about = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 2.1);
    for (const face of d10Faces()) {
      expect(topDigit(restingTurn(face))).toBe(face.digit);
      expect(topDigit(about.clone().multiply(restingTurn(face)))).toBe(face.digit);
    }
  });
});

describe("throwPose", () => {
  const frames = [[0, 0, 0, 0, 0, 0, 1], [2, 4, 6, 0, 0, Math.SQRT1_2, Math.SQRT1_2]];
  test("blends between the frames around a time", () => {
    const {position, turn} = throwPose(frames, 0.5 / 60, 60);
    expect(position.toArray()).toEqual([1, 2, 3]);
    expect(turn.angleTo(new THREE.Quaternion())).toBeCloseTo(Math.PI / 4);
  });
  test("holds the first frame before the throw and the last after it", () => {
    expect(throwPose(frames, -1, 60).position.toArray()).toEqual([0, 0, 0]);
    expect(throwPose(frames, 9, 60).position.toArray()).toEqual([2, 4, 6]);
  });
});

describe("the recorded throws", () => {
  test("includes longer throws from all four sides of the table", () => {
    const sides = new Set<string>();
    for (const {dice} of THROWS.throws) {
      expect((dice[0].length - 1) / THROWS.fps).toBeGreaterThanOrEqual(2.2);
      const x = (dice[0][0][0] + dice[1][0][0]) / (2 * THROWS.table[0]);
      const y = (dice[0][0][1] + dice[1][0][1]) / (2 * THROWS.table[1]);
      sides.add(Math.abs(x) > Math.abs(y) ? (x < 0 ? "left" : "right") : (y < 0 ? "front" : "back"));
    }
    expect(sides.size).toBe(4);
    expect(THROWS.throws.length).toBeGreaterThan(8);
  });
  test("each lands both dice flat on a face, on the table, after clacking together once at least", () => {
    expect(THROWS.throws.length).toBeGreaterThanOrEqual(6);
    for (const thrown of THROWS.throws) {
      const ends = thrown.dice.map(frames => frames.at(-1)!);
      for (const [x, y, z, qx, qy, qz, qw] of ends) {
        const face = d10Faces()[0];
        expect(THROWS.dieScale).toBeGreaterThan(1);
        expect(Math.abs(z - THROWS.dieScale * face.normal.dot(face.centre))).toBeLessThan(0.05);
        const turn = new THREE.Quaternion(qx, qy, qz, qw);
        const up = Math.max(...d10Faces().map(f => f.normal.clone().applyQuaternion(turn).z));
        expect(up).toBeGreaterThan(0.995);
        expect(Math.abs(x)).toBeLessThan(THROWS.table[0]);
        expect(Math.abs(y)).toBeLessThan(THROWS.table[1]);
      }
      expect(thrown.dice[0].length).toBe(thrown.dice[1].length);
      expect(thrown.impacts.some(hit => hit.kind === "dice")).toBe(true);
      const lands = landing(thrown);
      expect(lands.map(d => typeof d)).toEqual(["number", "number"]);
    }
  });
});

describe("a renumbered throw", () => {
  test("shows any roll on top where the dice come to rest", () => {
    for (const thrown of THROWS.throws) for (const roll of [1, 9, 10, 55, 63, 99]) {
      const want = [Math.floor(roll / 10), roll % 10], tops = landing(thrown);
      thrown.dice.forEach((frames, i) => {
        const [, , , qx, qy, qz, qw] = frames.at(-1)!;
        const shown = new THREE.Quaternion(qx, qy, qz, qw).multiply(renumbering(want[i], tops[i]));
        expect(topDigit(shown)).toBe(want[i]);
      });
    }
  });
});
