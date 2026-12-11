import * as THREE from "three";
import {tileOf} from "./inspect";

// Distances from the centre to the tyre contact patches of the spectator car, in AC metres.
export const HALF_TRACK = 0.86, HALF_WHEELBASE = 1.34;
// Regional ground and saved road finishes carry the visible faces of a hidden driving surface.
export const TYRE_SURFACE = /^(?:1(?:ROAD|GRAVEL|GRASS|KERB)_|nocol_ground_m2l_region_|nocol_1(?:ROAD|GRAVEL|GRASS|KERB)_.*_(?:finish_[a-f0-9]{64}|unpainted)$)/;

// A tyre one half-wheelbase away can rise that far on a 1:1 grade. Below the car, also allow for
// a telemetry origin inside the body. An airborne car outside this band has no local road attitude.
const ABOVE = HALF_WHEELBASE, BELOW = HALF_WHEELBASE + 1.4;

/** The average rise across the available parallel pairs of tyre contacts. Pure. */
function rise(a: number | null, b: number | null, c: number | null, d: number | null) {
  const first = a !== null && b !== null ? a - b : null;
  const second = c !== null && d !== null ? c - d : null;
  return first === null ? second : second === null ? first : (first + second) / 2;
}

/** Loaded KN5 driving surfaces by map tile. All their vertices are in AC world coordinates. */
export class RaceRoad {
  private tiles = new Map<string, THREE.Mesh[]>();
  private ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, ABOVE + BELOW);
  private hits: THREE.Intersection[] = [];
  revision = 0;

  add(mesh: THREE.Mesh) {
    if (!TYRE_SURFACE.test(mesh.name)) return;
    const box = mesh.geometry.boundingBox!;
    const [west, south] = tileOf(box.min.x, box.max.z), [east, north] = tileOf(box.max.x, box.min.z);
    for (let x = west; x <= east; x++) for (let z = south; z <= north; z++) {
      const key = `${x},${z}`, meshes = this.tiles.get(key);
      if (meshes) meshes.push(mesh);
      else this.tiles.set(key, [mesh]);
    }
    this.revision++;
  }

  clear() {
    this.tiles.clear();
    this.hits.length = 0;
    this.revision++;
  }

  /** At one tyre, find the upward-facing road nearest the reported car height, including stacked decks in one mesh. */
  private height(x: number, y: number, z: number) {
    const meshes = this.tiles.get(tileOf(x, z).join(","));
    if (!meshes) return null;
    this.ray.ray.origin.set(x, y + ABOVE, z);
    this.hits.length = 0;
    this.ray.intersectObjects(meshes, false, this.hits);
    let height: number | null = null;
    for (const hit of this.hits) {
      if (hit.face && hit.face.normal.y > 0 && (height === null || Math.abs(hit.point.y - y) < Math.abs(height - y)))
        height = hit.point.y;
    }
    return height;
  }

  /** Set the tyre-plane height and rotation at the reported position, preserving compass heading (radians).
   * Three contacts still define a plane at a road edge. With fewer contacts retain the reported height. */
  align(position: THREE.Vector3, heading: number, rotation: THREE.Euler) {
    const {x, y, z} = position, sin = Math.sin(heading), cos = Math.cos(heading);
    const fx = sin * HALF_WHEELBASE, fz = -cos * HALF_WHEELBASE, rx = cos * HALF_TRACK, rz = sin * HALF_TRACK;
    const fl = this.height(x + fx - rx, y, z + fz - rz), fr = this.height(x + fx + rx, y, z + fz + rz);
    const rl = this.height(x - fx - rx, y, z - fz - rz), rr = this.height(x - fx + rx, y, z - fz + rz);
    const along = rise(fl, rl, fr, rr), across = rise(fr, fl, rr, rl);
    if (along === null || across === null) {
      rotation.set(0, -heading, 0, "YXZ");
      return;
    }
    // Local y=0 is the tyre contact plane. Opposite wheels straddle the model origin, so their
    // midpoint gives its road height even when the fourth wheel is over an edge.
    const leftDiagonal = fl !== null && rr !== null ? (fl + rr) / 2 : null;
    const rightDiagonal = fr !== null && rl !== null ? (fr + rl) / 2 : null;
    position.y = leftDiagonal !== null && rightDiagonal !== null
      ? (leftDiagonal + rightDiagonal) / 2 : leftDiagonal ?? rightDiagonal ?? y;
    const pitch = Math.atan(along / (2 * HALF_WHEELBASE));
    // Roll about the pitched longitudinal axis: the right-hand wheel tangent must stay in the same contact plane.
    const roll = Math.atan(across * Math.cos(pitch) / (2 * HALF_TRACK));
    rotation.set(pitch, -heading, roll, "YXZ");
  }
}
