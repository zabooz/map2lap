import {expect, test} from "bun:test";
import * as THREE from "three";
import {carReference} from "./carReference";

test("the reference car is as large as an ordinary car and stands on the ground point, facing the heading", () => {
  const car = carReference(new THREE.Vector3(10, 5, -20), 90);
  car.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(car), size = box.getSize(new THREE.Vector3());
  expect([size.x, size.z]).toEqual([expect.closeTo(4.5), expect.closeTo(1.8)]);     // (facing east: long along x)
  expect(box.min.y).toBeCloseTo(5);
  expect(box.getCenter(new THREE.Vector3()).x).toBeCloseTo(10);
});
