// The ten-sided die of the qualifying roll: its shape, which face shows which digit, and the turn that shows a face.
import * as THREE from "three";

/** One kite of the die: its corners (apex, side, far tip, side; counter-clockwise seen from outside), outward normal,
 * the upright direction of its number (from the far tip toward the apex), and where the number's centre sits. */
export interface D10Face {digit: number; corners: THREE.Vector3[]; normal: THREE.Vector3; up: THREE.Vector3; centre: THREE.Vector3}

/** Half the height step between neighbouring points of the equator (the ring's radius is 1). With it the apex height
 * below makes the kites flat and the die about as tall as it is wide, like a real d10. */
const STEP = 0.105;
/** The apex height that puts each kite's far tip in the plane of its apex and two sides (cos 36° from the ring of 5). */
const APEX = STEP * (1 + Math.cos(Math.PI / 5)) / (1 - Math.cos(Math.PI / 5));

/** The tens and ones digit of a site roll (1-99): 63 shows 60 and 3. Pure. */
export function digits(roll: number) {
  if (!Number.isInteger(roll) || roll < 1 || roll > 99) throw new RangeError(`not a qualifying roll: ${roll}`);
  return {tens: Math.floor(roll / 10), ones: roll % 10};
}

function point(index: number, z: number) {
  const angle = index * Math.PI / 5;
  return new THREE.Vector3(Math.cos(angle), Math.sin(angle), z);
}

/** A face from four corners in any winding: turned counter-clockwise seen from outside. Pure. */
function face(digit: number, corners: THREE.Vector3[]): D10Face {
  const [apex, , tip] = corners;
  let normal = tip.clone().sub(apex).cross(corners[3].clone().sub(corners[1])).normalize();
  if (normal.dot(apex.clone().add(tip)) < 0) { normal = normal.negate(); corners = [corners[0], corners[3], corners[2], corners[1]]; }
  const toApex = apex.clone().sub(tip);
  const up = toApex.clone().addScaledVector(normal, -toApex.dot(normal)).normalize();
  const sides = corners[1].clone().add(corners[3]).multiplyScalar(0.5);
  return {digit, corners, normal, up, centre: sides.lerp(apex, 0.3)};
}

/** The ten kites: five round the top apex with the even digits, five round the bottom with the odd ones, each
 * opposite face summing to nine as on a real die. Pure. */
export function d10Faces(): D10Face[] {
  const top = new THREE.Vector3(0, 0, APEX), bottom = new THREE.Vector3(0, 0, -APEX);
  const ring = (i: number) => point(i % 10, i % 2 ? -STEP : STEP);
  const faces: D10Face[] = [];
  for (let k = 0; k < 5; k++) {
    faces.push(face(2 * k, [top, ring(2 * k), ring(2 * k + 1), ring(2 * k + 2)]));
    faces.push(face(9 - 2 * ((k + 3) % 5), [bottom, ring(2 * k + 1), ring(2 * k + 2), ring(2 * k + 3)]));
  }
  return faces;
}

/** The die's turn that shows a face to a camera on +z, its number upright (+y). Pure. */
export function restingTurn(face: D10Face) {
  const right = face.up.clone().cross(face.normal);
  const basis = new THREE.Matrix4().makeBasis(right, face.up, face.normal);
  return new THREE.Quaternion().setFromRotationMatrix(basis).invert();
}

/** The ten turns that lay the die onto itself: five about its axis (72° apart) and five half turns about the
 * horizontal axes between an upper and a lower point of the equator (18° + 36° k). Pure. */
export function symmetries() {
  const z = new THREE.Vector3(0, 0, 1);
  return Array.from({length: 5}, (_, k) => [
    new THREE.Quaternion().setFromAxisAngle(z, k * 2 * Math.PI / 5),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos((18 + 36 * k) * Math.PI / 180),
      Math.sin((18 + 36 * k) * Math.PI / 180), 0), Math.PI)]).flat();
}

/** The turn of a model inside its thrown die that puts `digit` where the face `top` is: a throw that lands on `top`
 * then shows `digit`, the shape and so the throw unchanged. Pure. */
export function renumbering(digit: number, top: number) {
  const faces = d10Faces(), from = faces.find(f => f.digit === digit)!.centre, to = faces.find(f => f.digit === top)!.centre;
  return symmetries().find(turn => from.clone().applyQuaternion(turn).distanceTo(to) < 1e-6)!;
}

/** The digit on top (+z) of a die turned by `turn`. Pure. */
export function topDigit(turn: THREE.Quaternion) {
  const faces = d10Faces(), up = (f: D10Face) => f.normal.clone().applyQuaternion(turn).z;
  return faces.reduce((best, f) => up(f) > up(best) ? f : best).digit;
}

/** A die's pose at `time` (s) of a throw: its frames ([x, y, z, qx, qy, qz, qw] at `fps`) blended, held at both
 * ends. Pure. */
export function throwPose(frames: number[][], time: number, fps: number) {
  const at = Math.min(Math.max(time * fps, 0), frames.length - 1), i = Math.min(Math.floor(at), frames.length - 2);
  const [a, b] = [frames[i], frames[i + 1] ?? frames[i]], k = frames.length > 1 ? at - i : 0;
  const position = new THREE.Vector3(...a.slice(0, 3) as [number, number, number])
    .lerp(new THREE.Vector3(...b.slice(0, 3) as [number, number, number]), k);
  const turn = new THREE.Quaternion(...a.slice(3) as [number, number, number, number])
    .slerp(new THREE.Quaternion(...b.slice(3) as [number, number, number, number]), k);
  return {position, turn};
}
