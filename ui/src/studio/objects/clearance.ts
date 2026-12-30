import type {Placement} from "../scenery";
import type {TerrainSites} from "../terrain";
import type {GroundPoint} from "../terrainField";
import type {ModelSize} from "../sceneryCatalog";
import type {Hulls} from "../model";
import {around, frame} from "./frame";

/** Metres above the asphalt that stay free for a truck, and what a bridge takes below its asphalt. */
export const HEADROOM = 4.5;
export const DECK = 1.2;
/** Side of a cell of the asphalt index in metres. */
const CELL = 24;
// A Blueprint allows ±10⁷ metres. At 24 m per cell, 21 bits also leave
// room for the shoulders and object footprints beyond the last point.
const cell=(x:number,z:number)=>x*2**21+z;

const matches=(p:GroundPoint,row:Float32Array,i:number)=>
  Math.fround(p.x)===row[3*i] && Math.fround(p.h)===row[3*i+1] && Math.fround(p.z)===row[3*i+2];

/** Each asphalt triangle starts at one of the two corners of its source row. Pure. */
export function tunnelHeights(sites:Pick<TerrainSites,"points"|"lanes"|"tunnel"|"clear">) {
  const tubes=new Map<GroundPoint,number>();
  const read=({points,tunnel,clear}:Pick<TerrainSites,"points"|"tunnel"|"clear">)=>tunnel?.forEach((on,i)=>{
    if (on) for (const k of [2*i,2*i+1]) tubes.set(points[k],clear[i]);
  });
  read(sites);
  for (const lane of sites.lanes) read({...lane,points:lane.own});
  return tubes;
}

/** Heights of asphalt on every level, including the pit lanes. A tunnel cut indexes
 * only its lined rows and excludes those same rows when testing other levels. Pure. */
export function asphalt({points, lanes}: {points:GroundPoint[]; lanes:{own:GroundPoint[]}[]},saved?:Float32Array,only?:ReadonlyMap<GroundPoint,number>) {
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  const cells = new Map<number, GroundPoint[][]>();
  const long:GroundPoint[][]=[];
  for (const edge of [points, ...lanes.map(l => l.own)]) for (let i = 0; i+3 < edge.length; i += 2) {
    const a=edge[i],b=edge[i+1],c=edge[i+2],d=edge[i+3];
    if (only && !only.has(a)) continue;
    // An unchanged pair of rows contributes no new surface. A lane has no previous main-road rows.
    if (saved && edge===points && matches(a,saved,i) && matches(b,saved,i+1) && matches(c,saved,i+2) && matches(d,saved,i+3)) continue;
    const x0=Math.min(a.x,b.x,c.x,d.x),x1=Math.max(a.x,b.x,c.x,d.x);
    const z0=Math.min(a.z,b.z,c.z,d.z),z1=Math.max(a.z,b.z,c.z,d.z);
    minX=Math.min(minX,x0); maxX=Math.max(maxX,x1); minZ=Math.min(minZ,z0); maxZ=Math.max(maxZ,z1);
    const left=Math.floor(x0/CELL),right=Math.floor(x1/CELL);
    const near=Math.floor(z0/CELL),far=Math.floor(z1/CELL);
    // Normal road rows touch one to four cells. Indexing the entire bounding box of an
    // exceptionally long diagonal would take more memory than testing its two faces directly.
    if ((right-left+1)*(far-near+1)>64) {
      long.push([a,b,c],[b,d,c]);
      continue;
    }
    const first=[a,b,c],second=[b,d,c];
    for (let x=left;x<=right;x++) for (let z=near;z<=far;z++) {
      const key = cell(x,z);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key)!.push(first,second);
    }
  }
  const near = (x: number, z: number) => cells.get(cell(Math.floor(x/CELL),Math.floor(z/CELL)));
  const within=(x:number,z:number,r=0)=>x+r>=minX && x-r<=maxX && z+r>=minZ && z-r<=maxZ;
  // The bounding box of a winding route can cover whole mountainsides.
  // Only test an object's box and walls when its reach includes a road cell.
  const reaches=(x:number,z:number,r=0)=>{
    if (!within(x,z,r)) return false;
    if (!r || long.length) return true;
    const left=Math.floor((x-r)/CELL),right=Math.floor((x+r)/CELL);
    const top=Math.floor((z-r)/CELL),bottom=Math.floor((z+r)/CELL);
    // A very large model is cheaper to check directly than cell by cell.
    if ((right-left+1)*(bottom-top+1)>64) return true;
    for (let i=left;i<=right;i++) for (let j=top;j<=bottom;j++) if (cells.has(cell(i,j))) return true;
    return false;
  };
  const heights=(x: number, z: number, cut?:ReadonlyMap<GroundPoint,number>) => {
    const found: number[] = [];
    if (!within(x,z)) return found;
    const local=near(x,z);
    for (const [a, b, c] of local ? long.length ? local.concat(long) : local : long) {
      if (cut?.has(a)) continue;
      const dx = b.x-a.x, dz = b.z-a.z, ex = c.x-a.x, ez = c.z-a.z, det = dx*ez-dz*ex;
      if (!det) continue;
      const u = ((x-a.x)*ez-(z-a.z)*ex)/det, v = ((z-a.z)*dx-(x-a.x)*dz)/det;
      if (u >= 0 && v >= 0 && u+v <= 1) found.push((1-u-v)*a.h+u*b.h+v*c.h);
    }
    return found;
  };
  // A long walk can reach the road without a single corner on the asphalt.
  const over=(x0:number,z0:number,x1:number,z1:number)=>{
    const left=Math.floor(x0/CELL),right=Math.floor(x1/CELL),near=Math.floor(z0/CELL),far=Math.floor(z1/CELL);
    if (x1<minX || x0>maxX || z1<minZ || z0>maxZ) return new Set<GroundPoint[]>();
    const found=new Set(long);
    if ((right-left+1)*(far-near+1)>cells.size) {
      for (const cell of cells.values()) for (const tri of cell) found.add(tri);
    } else for (let x=left;x<=right;x++) for (let z=near;z<=far;z++) {
      for (const tri of cells.get(cell(x,z)) ?? []) found.add(tri);
    }
    return found;
  };
  const same=(face:GroundPoint[])=>{
    const a=face[0],local=near(Math.fround(a.x),Math.fround(a.z));
    const match=(other:GroundPoint[])=>face.every(({x,h,z},i)=>
      Math.fround(x)===other[i].x && Math.fround(h)===other[i].h && Math.fround(z)===other[i].z);
    return local?.some(match) || long.some(match);
  };
  return Object.assign(heights,{over,same,reaches});
}

/** Visit places all over a rectangle, given by its middle and half its sides before the turn. Three metres find the narrowest road below a
 * hall, and a house needs its corners and the middle of its walls. */
export function cover({x,z,yaw}: Pick<Placement,"x"|"z"|"yaw">, mx: number, mz: number, w: number, d: number, visit: (u: number, v: number) => void) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const across = Math.min(24, 2*Math.ceil(w/3)), along = Math.min(24, 2*Math.ceil(d/3));
  for (let j = 0; j <= across; j++) for (let k = 0; k <= along; k++) {
    const a = mx+(across ? 2*j/across-1 : 0)*w, b = mz+(along ? 2*k/along-1 : 0)*d;
    visit(x+c*a+s*b, z-s*a+c*b);
  }
}

/** A tall enough arch and a house below a viaduct both clear the road. Pure. */
export const obstructs=(base:number,top:number,road:number)=>base<road+HEADROOM && top>road-DECK;

type Solid=ModelSize & {hulls?:Hulls};
type Check=((x:number,z:number,base:number,top:number)=>boolean) & {reaches?:(x:number,z:number,r:number)=>boolean};
const radii=new WeakMap<Solid,number>();

/** Conservative radius for every point that occupied can test, including rotated offset walls. Pure. */
export function reach(model:Solid) {
  const walls=model.hulls?.wall;
  if (!walls?.length && model.tree) return 0;
  let r=radii.get(model);
  if (r!==undefined) return r;
  if (walls?.length) {
    // Collision vertices may extend well past the visible model.
    let max=0;
    for (const {position:v} of walls) for (let i=0;i<v.length;i+=3) max=Math.max(max,v[i]**2+v[i+1]**2+v[i+2]**2);
    r=Math.sqrt(max);
  } else {
    // Each axis of the upright box enclosing a tilted model is bounded by the original radius.
    // Turning that box about the foot can bring the diagonal to either horizontal axis.
    const {size:[w,h,d],middle=[0,0,0],bottom}=model;
    r=Math.SQRT2*Math.hypot(Math.abs(middle[0])+w/2,Math.max(Math.abs(bottom),Math.abs(bottom+h)),Math.abs(middle[2])+d/2);
  }
  radii.set(model,r);
  return r;
}

/** A tree stands on its trunk. A house needs the full rectangle, even with its centre off the street. Pure. */
export function occupied(p:Placement,model:Solid,at:Check,tilt=0,lean=0) {
  if (at.reaches && !at.reaches(p.x,p.z,reach(model)*p.scale)) return false;
  const walls=model.hulls?.wall;
  if (!walls?.length && model.tree && !tilt && !lean) {
    // The trunk needs just the vertical interval. Match the rounding of around()
    // at a bridge deck without constructing three axes for every tree.
    const half=model.size[1]/2,mid=(model.bottom+half)*p.scale;
    return at(p.x,p.z,p.h+mid-half*p.scale,p.h+mid+half*p.scale);
  }
  const {middle:[mx,my,mz],half:[w,tall,d]}=around(model,p.scale,tilt,lean);
  const base=p.h+my-tall,top=p.h+my+tall;
  if (walls?.length) {
    // The box of a row of shops can span a courtyard. Test the actual collision edges
    // with the same three metre spacing as the rectangular footprint.
    const m=frame(p.yaw,tilt,lean).map(v=>v*p.scale);
    for (const {position:v,indices:t} of walls) {
      const x=(i:number)=>p.x+v[i]*m[0]+v[i+1]*m[3]+v[i+2]*m[6];
      const z=(i:number)=>p.z+v[i]*m[2]+v[i+1]*m[5]+v[i+2]*m[8];
      for (let k=0;k<t.length;k++) {
        const i=3*t[k],j=3*t[k%3===2 ? k-2 : k+1];
        const a=x(i),b=z(i),dx=x(j)-a,dz=z(j)-b;
        const count=Math.max(1,Math.min(24,Math.ceil(Math.hypot(dx,dz)/3)));
        for (let n=0;n<count;n++) if (at(a+dx*n/count,b+dz*n/count,base,top)) return true;
      }
    }
    return false;
  }
  if (at(p.x,p.z,base,top)) return true;
  if (model.tree || p.layer==="vegetation") return false;
  let hit=false;
  cover(p,mx,mz,w,d,(x,z)=>{if (!hit) hit=at(x,z,base,top);});
  return hit;
}

type Road=ReturnType<typeof asphalt>;
const initial=new WeakMap<Float32Array,Road>();

/** Compare the actual sides, so changing a name, a design or a brush need not visit the objects. Pure. */
function unchanged({points,lanes}:TerrainSites,row:Float32Array) {
  if (lanes.length || 3*points.length!==row.length) return false;
  for (let i=0;i<points.length;i++) if (!matches(points[i],row,i)) return false;
  return true;
}

/** Share one index of the baseline across the scene and its pavement details. Pure. */
export function originalAsphalt(row:Float32Array) {
  if (!initial.has(row)) {
    const points=Array.from({length:row.length/3},(_,i)=>({x:row[3*i],h:row[3*i+1],z:row[3*i+2]}));
    initial.set(row,asphalt({points,lanes:[]}));
  }
  return initial.get(row)!;
}

/** Baseline overlaps are part of the authored scene. Only a new road contact hides the object.
 * The old survey uses the same precision as placements and the exported surface. Pure. */
function compare(sites:TerrainSites,row:Float32Array) {
  if (unchanged(sites,row)) return;
  const current=asphalt(sites,row),before=originalAsphalt(row);
  const blocked=(x:number,z:number,base:number,top:number)=>{
    const hit=(h:number)=>obstructs(base,top,h);
    return current(x,z).some(hit) && !before(x,z).some(hit);
  };
  // A move can change the number of rows. Match individual faces in the old spatial
  // index instead of comparing their array offsets along the entire remaining route.
  const changed=new Map<GroundPoint[],boolean>();
  const fresh=(tri:GroundPoint[])=>{
    if (!changed.has(tri)) changed.set(tri,!before.same(tri));
    return changed.get(tri)!;
  };
  return Object.assign(blocked,{current,before,fresh,reaches:current.reaches});
}

export type RoadChange=NonNullable<ReturnType<typeof compare>>;
const pairs=new WeakMap<TerrainSites,{row:Float32Array;change?:RoadChange}>();

/** One shared comparison for the distribution and every hand-placed strip on the same road. Pure. */
export function newAsphalt(sites:TerrainSites,row?:Float32Array) {
  if (!row) return;
  const last=pairs.get(sites);
  if (last?.row===row) return last.change;
  const change=compare(sites,row);
  pairs.set(sites,{row,change});
  return change;
}
