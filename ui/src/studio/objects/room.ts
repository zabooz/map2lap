import type {Edge} from "../edges";
import type {Placement} from "../scenery";
import type {GroundPoint} from "../terrainField";
import {positionsOf, type ImportedEdges} from "./roadside";
import type {SceneResource} from "./sceneryResource";

/** One vertical collision face viewed from above. */
interface Wall {a: GroundPoint; dx: number; dz: number; low: number; high: number}
// A cell covers a typical house front and a full width shoulder and sidewalk.
const cell = (x: number) => Math.floor(x/24);
const key = (x: number, z: number) => x*2**21+z;

/** The actual faces that a car could hit. A wall high over the road or below its surface takes no room here.
 * The same index serves all subsequent edits, without a new pass over the houses. Pure. */
export function buildingWalls({models}: SceneResource, items: Placement[]) {
  const cells = new Map<number, Wall[]>(), long: Wall[] = [];
  items.forEach(p => {
    const model = models[p.key];
    if (!model?.guest?.building) return;
    for (const part of model.hulls?.wall ?? []) {
      const positions = positionsOf(part, p), t = part.indices;
      for (let i = 0; i < t.length; i += 3) {
        const face = [positions[t[i]], positions[t[i+1]], positions[t[i+2]]];
        const low = Math.min(...face.map(q => q.h)), high = Math.max(...face.map(q => q.h));
        if (high-low < .01) continue;
        // A wall has two different feet. Its two triangles can share the same diagonal.
        let a = face[0], dx = 0, dz = 0;
        face.forEach((v, k) => {
          const w = face[(k+1)%3], x = w.x-v.x, z = w.z-v.z;
          if (x*x+z*z > dx*dx+dz*dz) { a = v; dx = x; dz = z; }
        });
        if (!dx && !dz) continue;
        const wall = {a, dx, dz, low, high};
        const x0 = cell(Math.min(a.x, a.x+dx)), x1 = cell(Math.max(a.x, a.x+dx));
        const z0 = cell(Math.min(a.z, a.z+dz)), z1 = cell(Math.max(a.z, a.z+dz));
        // Keep the index bounded for unusually long diagonals of imported structures.
        if ((x1-x0+1)*(z1-z0+1) > 64) { long.push(wall); continue; }
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
          const k = key(x, z);
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k)!.push(wall);
        }
      }
    }
  });
  /** Nearest intersection of the outward road cross section with a wall, in metres. */
  return (p: GroundPoint, ux: number, uz: number, span: number) => {
    let distance = Infinity;
    const check = ({a, dx, dz, low, high}: Wall) => {
      if (low > p.h+1.5 || high < p.h) return;
      const x = a.x-p.x, z = a.z-p.z, det = ux*dz-uz*dx;
      if (!det) return;
      const s = (x*dz-z*dx)/det, t = (x*uz-z*ux)/det;
      if (t >= 0 && t <= 1 && s >= 0 && s < distance) distance = s;
    };
    const x = p.x+ux*span, z = p.z+uz*span;
    for (let i = cell(Math.min(x, p.x)); i <= cell(Math.max(x, p.x)); i++)
      for (let j = cell(Math.min(z, p.z)); j <= cell(Math.max(z, p.z)); j++) cells.get(key(i, j))?.forEach(check);
    long.forEach(check);
    return distance;
  };
}

/** Reserve the width to the outermost original strip that will move with the shoulder. Pure. */
export function roomAt({sidewalk, barrier}: ImportedEdges, walls: ReturnType<typeof buildingWalls>) {
  return (k: number, p: GroundPoint, ux: number, uz: number, span: number, edge?: Edge) => {
    const reserve = Math.max(edge?.sidewalk === undefined ? sidewalk[k] : 0, edge?.barrier === undefined ? barrier[k] : 0);
    const room = walls(p, ux, uz, span+reserve);
    // Leave five centimetres at a wall for the curb bevel and rounding of the imported meshes.
    return Math.max(0, room-reserve-.05);
  };
}
