import type {Footprint} from "../footprint";
import {withinLand} from "../ground/trim";
import {decode,type Kit,type Part} from "../model";
import type {HeightChange,Placement} from "../scenery";
import {normals} from "../terrainSkin";
import {roadCut,type CutRoad} from "./carve";
import {reach} from "./clearance";
import {axesOf} from "./frame";
import {settled} from "./objects";
import {bounds} from "./sceneryResource";
import type {RoadsideEdit} from "./roadside";

type Model=Kit["models"][string];

// A drag may fit the same rock many times. Keep its original parts, never a previous cut.
const originals=new WeakMap<Model,Part[]>();
function parts(model:Model) {
  if (model.ready) return model.ready;
  let parts=originals.get(model);
  if (!parts) originals.set(model,parts=model.parts.map(decode));
  return parts;
}

/** An upright tower only reaches as far as the corners of its footprint. Pure. */
function radius(model:Model,p:Placement) {
  if (model.conform) return model.conform.radius;
  if (p.pose || model.hulls) return reach(model);
  const {size,middle=[0,0,0]}=model;
  return Math.hypot(size[0]/2+Math.abs(middle[0]),size[2]/2+Math.abs(middle[2]));
}

/** A single drawing or export gets only its own modified shapes. No project buffer is overwritten. Pure. */
export function fittedKit(kit:Kit,items:Placement[]) {
  let models:Kit["models"]|undefined;
  for (const p of items) if (p.fitted) {
    models ??= Object.create(kit.models) as Kit["models"];
    models[p.key]=p.fitted;
  }
  return models ? {...kit,models} : kit;
}

/** Keep the same pivot when taking a strip up for editing. A pivot may be above the road
 * or outside a trimmed survey. Recover the exact pose behind Studio's rounded controls.
 * Once the author moves it elsewhere the new ground determines its vertical placement. Pure. */
export function stripPose(model:Model,p:Placement,foot:number|null,change?:HeightChange) {
  const {anchors}=model.conform!;
  for (const a of anchors) {
    const saved=settled({x:a.x,y:a.z,turn:a.yaw*180/Math.PI,scale:a.scale,raise:0});
    if (p.x!==a.x && p.x!==saved.x || p.z!==a.z && p.z!==saved.y) continue;
    const yaw=p.yaw===saved.turn*Math.PI/180 ? a.yaw : p.yaw;
    return {...p,x:a.x,z:a.z,h:p.h+a.h,yaw,scale:p.scale===saved.scale ? a.scale : p.scale};
  }
  const base=foot===null ? anchors[0]?.h ?? 0 : foot-(change?.(p.x,p.z) ?? 0);
  return {...p,h:p.h+base};
}

/** Apply a world-space displacement at each vertex. Transform only the displacement
 * back into the model, preserving the local coordinates away from the brush. Pure. */
function displaced(part:Part,{x,h,z,scale}:Placement,m:number[],change?:HeightChange,move?:RoadsideEdit["move"]) {
  const p=part.position;
  let position:Float32Array|undefined;
  for (let i=0;i<p.length;i+=3) {
    const a=p[i],b=p[i+1],c=p[i+2];
    const u=x+a*m[0]+b*m[3]+c*m[6],v=z+a*m[2]+b*m[5]+c*m[8];
    const delta=move?.(u,h+a*m[1]+b*m[4]+c*m[7],v);
    const dx=delta?.x ?? 0,dz=delta?.z ?? 0,dh=(delta?.h ?? 0)+(change?.(u+dx,v+dz) ?? 0);
    if (!dx && !dh && !dz) continue;
    position ??= p.slice();
    for (let j=0;j<3;j++) position[i+j]+=(dx*m[j*3]+dh*m[j*3+1]+dz*m[j*3+2])/(scale*scale);
  }
  if (!position) return part;
  // Retain authored normals on triangles outside the stroke, even in the same part.
  const t=part.indices,affected=new Uint8Array(p.length/3),normal=normals(position,t);
  for (let i=0;i<t.length;i++) {
    const k=3*t[i];
    if (p[k]!==position[k] || p[k+1]!==position[k+1] || p[k+2]!==position[k+2]) {
      const j=i-i%3;
      affected[t[j]]=affected[t[j+1]]=affected[t[j+2]]=1;
    }
  }
  for (let i=0;i<affected.length;i++) if (!affected[i]) {
    const k=3*i;
    normal[k]=part.normal[k]; normal[k+1]=part.normal[k+1]; normal[k+2]=part.normal[k+2];
  }
  return {...part,position,normal};
}

/** Clip the shape itself, including all of its wheel and wall surfaces. The footprint planes
 * move into the local frame so a cut interpolates the original UVs exactly as for pavement.
 * Different instances of a shared model can end up with different shapes. Pure. */
export function fitPlacement(model:Model,p:Placement,index:number,change?:HeightChange,limit?:Footprint,road?:CutRoad,edge?:RoadsideEdit):Placement {
  if (change?.area) {
    const {x0,x1,z0,z1}=change.area,r=radius(model,p)*p.scale;
    if (p.x+r<x0 || p.x-r>x1 || p.z+r<z0 || p.z-r>z1) change=undefined;
  }
  if (!change && !limit && !road && !edge) return p;
  const m=axesOf(p);
  const planes=limit?.planes.map(({x,z,d})=>({x:m[0]*x+m[2]*z,h:m[3]*x+m[5]*z,z:m[6]*x+m[8]*z,d:d-p.x*x-p.z*z}));
  const cut=road && roadCut(road,p,m,radius(model,p)*p.scale);
  const replace=edge?.cut && roadCut(edge.cut,p,m,radius(model,p)*p.scale);
  if (!change && !limit && !cut && !replace && !edge?.move) return p;
  let edited=false;
  const fit=(part:Part)=>{
    const clipped=planes && !edge?.move ? withinLand(part,{planes})[0] : part;
    const original=clipped && replace ? replace(clipped) : clipped;
    const moved=original && (change || edge?.move) ? displaced(original,p,m,change,edge?.move) : original;
    const draped=moved && planes && edge?.move ? withinLand(moved,{planes})[0] : moved;
    const result=draped && cut ? cut(draped) : draped;
    if (result!==part) edited=true;
    return result ? [result] : [];
  };
  const ready=parts(model).flatMap(fit);
  if (!ready.length) return {...p,hidden:true};
  const h=model.hulls,hulls=h && {wall:h.wall?.flatMap(fit),kerb:h.kerb?.flatMap(fit),gravel:h.gravel?.flatMap(fit)};
  if (!edited) return p;
  return {...p,key:"@land/"+index,fitted:{...model,...bounds(ready),ready,hulls}};
}
