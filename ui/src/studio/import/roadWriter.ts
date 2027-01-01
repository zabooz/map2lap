import type {RoadFacets} from "../measured/road";
import type {Face} from "../surfaceClip";
import type {GroundPoint} from "../terrainField";
import {cornerKey} from "./deckEdges";
import type {Footprint} from "./footprint";

export interface Palette {
  material:(index:number,marking?:boolean)=>number;
  mask?:Footprint;
  /** Whole painted faces already stored on the editable road, keyed by source vertex array. */
  taken?:WeakMap<Float32Array,Uint8Array>;
}
export interface TextureFace {v:Float32Array; a:number; b:number; c:number; material:number; marking:boolean}
export interface Place {q:number; v:number; offset:number}

/** Retain the source UV verbatim at an existing corner. At a cut use the two
 * barycentric coordinates on the original triangle, including across a UV wrap. Pure. */
function texture(p:GroundPoint,{v,a,b,c}:TextureFace) {
  for (const k of [a,b,c]) if (p.x===v[k] && p.h===v[k+1] && p.z===v[k+2]) return [v[k+6],v[k+7]];
  const x=p.x-v[a],z=p.z-v[a+2],dx=v[b]-v[a],dz=v[b+2]-v[a+2],ex=v[c]-v[a],ez=v[c+2]-v[a+2];
  const det=dx*ez-ex*dz;
  // An upright wall has no area in plan. Use its height as the second coordinate.
  const y=p.h-v[a+1],dy=v[b+1]-v[a+1],ey=v[c+1]-v[a+1];
  const along=Math.abs(dx)+Math.abs(ex)>Math.abs(dz)+Math.abs(ez);
  const d=det || (along ? dx*ey-dy*ex : dz*ey-dy*ez) || 1;
  const u=(det ? x*ez-z*ex : along ? x*ey-y*ex : z*ey-y*ez)/d;
  const w=(det ? z*dx-x*dz : along ? y*dx-x*dy : y*dz-z*dy)/d;
  const at=(k:number)=>Math.fround(v[a+k]+u*(v[b+k]-v[a+k])+w*(v[c+k]-v[a+k]));
  return [at(6),at(7)];
}

/** Collect one layer of a road section. A UV seam shares its physical position
 * but each side owns its own texture coordinates. */
export function roadWriter(position:(p:GroundPoint)=>Place|undefined,palette?:Palette) {
  const points=new Map<string,number>(),vertices:number[]=[],indices:number[]=[],grip:number[]=[];
  const uv:number[]=[],materials:number[]=[];
  function vertex(p:GroundPoint,source?:TextureFace) {
    const tex=source && texture(p,source);
    const key=cornerKey(p.x,p.h,p.z)+(tex ? ","+tex[0]+","+tex[1] : ""),old=points.get(key);
    if (old!==undefined) return old;
    const hit=position(p);
    if (!hit) return;
    const index=vertices.length/3;
    vertices.push(hit.q,hit.v,hit.offset);
    if (tex) uv.push(tex[0],tex[1]);
    points.set(key,index);
    return index;
  }
  function append([a,b,c]:Face,contact:number,created:boolean,source?:TextureFace) {
    if (created) {
      // Earcut can connect three collinear cuts on the same border. Remove only
      // zero-area construction faces within the rounding error of the two products.
      const dx=b.x-a.x,dz=b.z-a.z,ex=c.x-a.x,ez=c.z-a.z;
      const error=Number.EPSILON*(Math.abs(a.x)+Math.abs(a.z))*(Math.abs(dx)+Math.abs(dz)+Math.abs(ex)+Math.abs(ez));
      if (Math.abs(dx*ez-ex*dz)<=error) return true;
    }
    const i=vertex(a,source);
    if (i===undefined) return false;
    const j=vertex(b,source);
    if (j===undefined) return false;
    const k=vertex(c,source);
    if (k===undefined) return false;
    if (i!==j && j!==k && k!==i) {
      indices.push(i,j,k); grip.push(contact);
      if (palette && source) materials.push(palette.material(source.material,source.marking));
    }
    return true;
  }
  function finish():RoadFacets|undefined {
    if (!grip.length) return;
    // Drop tentative points belonging solely to discarded pieces beyond the edge.
    const remap=new Uint32Array(vertices.length/3);
    for (const i of indices) remap[i]=1;
    let n=0;
    for (let i=0;i<remap.length;i++) if (remap[i]) {
      remap[i]=n++;
      for (let k=0;k<3;k++) vertices[3*remap[i]+k]=vertices[3*i+k];
      if (palette) for (let k=0;k<2;k++) uv[2*remap[i]+k]=uv[2*i+k];
    }
    vertices.length=3*n;
    const data:RoadFacets={vertices:Float64Array.from(vertices),indices:Uint32Array.from(indices,i=>remap[i]),grip:Uint8Array.from(grip)};
    if (palette) {
      uv.length=2*n;
      data.picture={uv:Float32Array.from(uv),materials:Uint16Array.from(materials)};
    }
    return data;
  }
  return {append,finish,get faceCount(){return grip.length;}};
}
