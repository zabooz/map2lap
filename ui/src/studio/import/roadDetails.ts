import type {RoadGuide} from "../road";
import {edgeMaterial,vergeSamples} from "../ground/verge";
import {faceEdges,splitFace,type Face} from "../surfaceClip";
import {edgeField,roadBoundary,type GroundPoint} from "../terrainField";
import type {Footprint} from "./footprint";
import {STRIDE} from "./kn5Read";
import type {SceneMesh} from "./sceneModels";

const floats=STRIDE/4;
const detail=/^nocol_(?:road_(?:paint|edge_dirt|asphalt|cobble|concrete|dirt|rail|arrows)|stitchcut|stitch_paint)_/;
const verge=/^nocol_road_edge_dirt_/;
type Road=ReturnType<typeof roadBoundary>;

/** A street may pass above a tunnel or below a bridge. The nearest edge already follows
 * the grade on both sides, including the side indexed backwards. Allow for banking to
 * that edge and the generator's deck tolerance (roadmesh.TRIM_DZ_SAME). Pure. */
function onOtherLevel({guide,off}:Road,row:number,d:number,delta:number) {
  if (!off?.[row] && !off?.[row-1]) return false;
  return Math.abs(delta)>.3+Math.abs(d*guide[row].crossSlope);
}

/** A dirt strip projects beyond the asphalt. Its U=1 edge follows a rounded
 * bend and can miss the mapped chord. Sample one strip width further into its
 * own lane too, keeping V fixed even at a cut through the strip. Pure. */
function mainVerge(mask:Footprint,v:Float32Array,a:number,b:number,c:number,x:number,z:number) {
  const step=(k:number,s:number,t:number)=>s*(v[b+k]-v[a+k])+t*(v[c+k]-v[a+k]);
  return vergeSamples(v,a+6,b+6,c+6,(s,t,ds,dt)=>mask.owner(
    x+step(0,s,t),z+step(2,s,t),step(0,ds,dt),step(2,ds,dt)));
}

/** The original triangle supplies all attributes, including the small height of paint above the land.
 * The cut follows the Studio outline in plan while preserving the original UV phase. */
function interpolate(out:number[],v:Float32Array,a:number,b:number,c:number,p:GroundPoint) {
  const x=p.x-v[a],z=p.z-v[a+2],dx=v[b]-v[a],dz=v[b+2]-v[a+2],ex=v[c]-v[a],ez=v[c+2]-v[a+2];
  const det=dx*ez-ex*dz,s=(x*ez-z*ex)/det,t=(dx*z-dz*x)/det,at=out.length;
  out.push(p.x,p.h,p.z);
  for (let i=3;i<floats;i++) out.push(v[a+i]+s*(v[b+i]-v[a+i])+t*(v[c+i]-v[a+i]));
  for (const i of [at+3,at+8]) {
    const length=Math.hypot(out[i],out[i+1],out[i+2])||1;
    for (let j=i;j<i+3;j++) out[j]/=length;
  }
}

/** Reuse source indices and cut points within each output mesh. A split can push a nearly
 * full input mesh over the KN5 vertex limit. Keep each complete triangle in one piece. */
export function detailWriter(mesh:SceneMesh,output:SceneMesh[]) {
  const v=mesh.vertices;
  let vertices:number[]=[], indices:number[]=[];
  const used=new Map<number|GroundPoint,number>();
  const flush=()=>{
    if (!indices.length) return;
    const source={...mesh.source,name:"nocol_ground_detail_"+output.length,vertices:vertices.length/floats,indices:indices.length};
    output.push({shown:true,source,vertices:new Float32Array(vertices),indices:new Uint16Array(indices)});
    vertices=[]; indices=[]; used.clear();
  };
  const corner=(point:number|GroundPoint,a:number,b:number,c:number)=>{
    let k=used.get(point);
    if (k===undefined) {
      k=used.size;
      used.set(point,k);
      if (typeof point==="number") for (let i=point;i<point+floats;i++) vertices.push(v[i]);
      else interpolate(vertices,v,a,b,c,point);
    }
    indices.push(k);
  };
  function face(a:number,b:number,c:number,original?:Face,cut?:Face) {
    if (used.size+3>65535) flush();
    if (!original || !cut) {
      corner(a,a,b,c); corner(b,a,b,c); corner(c,a,b,c);
    } else for (const p of cut) {
      corner(p===original[0] ? a : p===original[1] ? b : p===original[2] ? c : p,a,b,c);
    }
  }
  return {face,flush};
}

/** Keep the visible details on side roads as a ground layer. The mapped footprint
 * identifies the old verge. The exact drawn outline clips even large faces that
 * cross the road with all three corners outside it. No collision geometry. Pure. */
export function roadDetails(meshes:readonly SceneMesh[],mask:Footprint,surface:RoadGuide,
  materials?:readonly {name:string}[],taken?:WeakMap<Float32Array,Uint8Array>):SceneMesh[] {
  const road=roadBoundary(surface), nearest=edgeField(road.edges), near=faceEdges(road.edges);
  const output:SceneMesh[]=[],verges=new Set(meshes.filter(m=>verge.test(m.source.name)).map(m=>m.source.material));
  for (const mesh of meshes) {
    const {indices:t,vertices:v,source}=mesh;
    if (!mesh.shown || !source.active || !source.visible || !detail.test(source.name)) continue;
    const edge=verge.test(source.name) || source.name.startsWith("nocol_stitchcut_") &&
      (verges.has(source.material) || edgeMaterial(materials?.[source.material]?.name));
    const onRoad=taken?.get(v);
    const out=detailWriter(mesh,output), point=(i:number)=>({x:v[i],h:v[i+1],z:v[i+2]});
    for (let k=0;k<t.length;k+=3) {
      if (onRoad?.[k/3]) continue;
      const a=t[k]*floats,b=t[k+1]*floats,c=t[k+2]*floats;
      if (a===b || b===c || a===c) continue;
      const x=(v[a]+v[b]+v[c])/3,z=(v[a+2]+v[b+2]+v[c+2])/3,h=(v[a+1]+v[b+1]+v[c+1])/3;
      const {d,row,h:rim}=nearest(x,z);
      // The approach or a second section of this same route may occupy the
      // ground level here as well. In that case its mapped picture still owns it.
      if (onOtherLevel(road,row,d,h-rim) && !mask.picture(x,z)) { out.face(a,b,c); continue; }
      if (edge && mainVerge(mask,v,a,b,c,x,z)) continue;
      const extent=Math.max(Math.abs(x-v[a]),Math.abs(x-v[b]),Math.abs(x-v[c]))+
        Math.max(Math.abs(z-v[a+2]),Math.abs(z-v[b+2]),Math.abs(z-v[c+2]));
      if (Math.abs(d)<=extent) {
        const face:Face=[point(a),point(b),point(c)], split=splitFace(face,near(face),true);
        if (split) {
          const reverse=(v[b]-v[a])*(v[c+2]-v[a+2])>(v[c]-v[a])*(v[b+2]-v[a+2]);
          for (const part of split.outside) {
            const [p,q,r]=part;
            if (mask.picture((p.x+q.x+r.x)/3,(p.z+q.z+r.z)/3)) continue;
            out.face(a,b,c,face,reverse ? [p,r,q] : part);
          }
          continue;
        }
      }
      if (d>=0 && !mask.picture(x,z)) out.face(a,b,c);
    }
    out.flush();
  }
  return output;
}
