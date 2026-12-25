import * as THREE from "three";
import {CAR_M} from "./carSize";

export {CAR_M};

/** A plain car of real size on a ground point, facing a compass heading, to judge the road's width by. */
export function carReference(at: THREE.Vector3, heading: number) {
  const car = new THREE.Group(), {length, width, height} = CAR_M;
  const box = (long: number, wide: number, low: number, high: number, colour: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, high - low, long), new THREE.MeshLambertMaterial({color: colour}));
    mesh.position.y = (low + high) / 2;
    car.add(mesh);
  };
  box(length, width, .25, .9, 0xd23b2f);
  box(length * .5, width * .9, .9, height, 0x27333f);
  for (const end of [-1, 1]) {
    const axle = new THREE.Mesh(new THREE.BoxGeometry(width, .64, .64), new THREE.MeshLambertMaterial({color: 0x111111}));
    axle.position.set(0, .32, end * length * .31);
    car.add(axle);
  }
  car.position.copy(at);
  car.rotation.y = -heading * Math.PI / 180;        // (the car's length lies along z, north at heading 0)
  return car;
}
