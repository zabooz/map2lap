import {clamp} from "../curves";
import {SHOULDER_WIDTH} from "../edges";
import type {Kit,Part} from "../model";
import type {Placement} from "../scenery";
import type {TerrainSites} from "../terrain";
import {edgeField,link,type GroundPoint} from "../terrainField";
import {atRow,DECK_SHOULDER,type VergeRow} from "../vergePlan";
import type {CutRoad} from "./carve";
import {asphalt,DECK,HEADROOM} from "./clearance";
import {axesOf} from "./frame";
import type {SceneResource} from "./sceneryResource";

export interface RoadsideEdit {
  cut?:CutRoad;
  move?:(x:number,h:number,z:number)=>GroundPoint|undefined;
}
type Feature="sidewalk"|"barrier";

// Beyond a narrow grass verge a path may belong to another street. Allow for the measured
// pavement wandering a little across its mapped curb, especially on an inside bend.
const GAP=1.5,INSIDE=.5;
// The generator's 2.5 m slab includes a sloping back. A raised walk or a guard on
// another level must stay where it is even if it shares this footprint.
const BAND=4.5,LEVEL=1.5;
// Along the main street the verge already tapers 1:3. Let a crossing street absorb at most
// another quarter metre of displacement per metre, leaving room for long diagonal curb faces.
const RETURN=4;
const replaces=(r:VergeRow,kind:Feature)=>r.own?.[kind]!==undefined;
// Imported bridges already have a shoulder. Only an author's additional width displaces the original strip.
function shift(r:VergeRow,kind:Feature) {
  const shoulder=r.held===undefined && r.source<0 ? 0 : Math.max(0,r.shoulder-(r.bridge || r.tunnel ? DECK_SHOULDER*r.cosine : 0));
  // With an entered barrier the new wall takes the place of the old rail, before the original sidewalk.
  if (kind==="sidewalk" && r.support && !r.bridge) return Math.max(shoulder,r.own?.barrierType ? r.rim : Math.min(r.rim,r.support));
  return shoulder+(kind==="sidewalk" && r.own?.barrier && r.concrete && !r.bridge ? r.cap-r.rim : 0);
}

/** The part of an imported strip that an explicit On or Off replaces. A single tile can
 * cover both sides and several sections. Cut the actual faces and hulls at the joints. Pure. */
function replacement(rows:VergeRow[],kind:Feature):CutRoad|undefined {
  const lanes:{own:GroundPoint[]}[]=[],ceiling=new Map<GroundPoint,number>();
  for (const side of [0,1]) {
    let own:GroundPoint[]|undefined;
    const pair=(k:number)=>{
      // The generator and the measured road can disagree at a bend. Once a strip is identified
      // on this side, take its overhanging lip with it right up to the centre line.
      const r=rows[k],p=r.p,q=rows[k^1].p;
      const a={x:(p.x+q.x)/2,h:(p.h+q.h)/2,z:(p.z+q.z)/2},b=atRow(r,BAND);
      ceiling.set(a,LEVEL); ceiling.set(b,LEVEL);
      return [a,b];
    };
    for(let i=side;i+2<rows.length;i+=2) {
      if (!replaces(rows[i],kind)) { own=undefined; continue; }
      if (!own) { own=pair(i); lanes.push({own}); }
      own.push(...pair(i+2));
    }
  }
  if (lanes.length) return {current:asphalt({points:[],lanes}),fresh:()=>true,ceiling};
}

/** Positions of an imported part in track coordinates. Pure. */
export function positionsOf({position:v}:Part,p:Placement) {
  const m=axesOf(p);
  return Array.from({length:v.length/3},(_,k)=>{
    const i=3*k;
    return {x:p.x+v[i]*m[0]+v[i+1]*m[3]+v[i+2]*m[6],z:p.z+v[i]*m[2]+v[i+1]*m[5]+v[i+2]*m[8],
      h:p.h+v[i]*m[1]+v[i+1]*m[4]+v[i+2]*m[7]};
  });
}

/** Match tagged pavement and steel to the side and level they actually follow. A minor street can
 * end right at the asphalt without running beside it. Record the outside of each original strip. Pure. */
export function importedEdges(points:GroundPoint[],{models,keys,refs}:SceneResource,items:Placement[]) {
  const at=edgeField(points.slice(0,-2).map((p,k)=>k%2 ? link(points[k+2],p,k) : link(p,points[k+2],k)).filter(e=>e.length2));
  const matched=new Map<number,Feature>();
  const widths={sidewalk:new Float32Array(points.length),barrier:new Float32Array(points.length)};
  items.forEach((p,index)=>{
    const {role,variant}=refs[keys[index]],kind=role==="walk" ? "sidewalk" : variant==="guardrail" ? "barrier" : undefined;
    const model=models[p.key];
    if (!kind || !model?.conform || !Number.isFinite(at(p.x,p.z,false,model.conform.radius*p.scale+BAND).d)) return;
    for (const part of model.ready ?? []) {
      const positions=positionsOf(part,p),t=part.indices;
      const hits=positions.map(q=>{
        const hit=at(q.x,q.z,false,BAND);
        return Number.isFinite(hit.d) && hit.d>=-INSIDE && Math.abs(hit.h-q.h)<=LEVEL ? hit : null;
      });
      for (let i=0;i<t.length;i+=3) {
        const corners=[t[i],t[i+1],t[i+2]];
        const near=corners.flatMap(k=>hits[k] ?? []),first=near.find(h=>h.d<=GAP);
        if (!first) continue;
        const k=first.row,a=points[k],b=points[k+2];
        let longest=0,along=0;
        for (let j=0;j<3;j++) {
          const v=positions[corners[j]],w=positions[corners[(j+1)%3]],x=w.x-v.x,z=w.z-v.z;
          if (x*x+z*z>longest) { longest=x*x+z*z; along=x*(b.x-a.x)+z*(b.z-a.z); }
        }
        // More along than across. Square caps and isolated posts give no reliable direction.
        if (2*along*along<=longest*((b.x-a.x)**2+(b.z-a.z)**2)) continue;
        matched.set(index,kind);
        const side=near.filter(h=>h.row%2===k%2);
        const width=Math.max(.01,...side.map(h=>h.d)),rows=side.map(h=>h.row);
        const end=Math.max(...rows);
        // Only the adjoining rows count at a lap seam.
        for (let row=Math.min(...rows);row<=end;row+=2) {
          if (Math.hypot(points[row].x-a.x,points[row].z-a.z)>Math.sqrt(longest)+2*BAND && !rows.includes(row)) continue;
          widths[kind][row]=Math.max(widths[kind][row],width);
        }
      }
    }
  });
  return {at,matched,...widths};
}

export type ImportedEdges=ReturnType<typeof importedEdges>;

interface Corner {x:number; z:number; level:number; dx:number; dz:number; h:number}

/** In the middle of a hairpin adjacent corners can have different nearest legs. Keep at least a quarter
 * of each chord between them, even on a thin curb where conserving the face area alone can turn it over. */
function easeChord(a:Corner,b:Corner) {
  const x=b.dx-a.dx,z=b.dz-a.dz,length=x*x+z*z;
  const limit=.75**2*((b.x-a.x)**2+(b.z-a.z)**2);
  if (length<=limit) return false;
  const t=(1-Math.sqrt(limit/length))/2;
  a.dx+=x*t; a.dz+=z*t;
  b.dx-=x*t; b.dz-=z*t;
  return true;
}

/** Some junctions are triangulated as a fan with one vertex ten metres down the side street.
 * A change in the shoulder slope between its two ends can fold such a face across its neighbour.
 * Correct the smallest displacement in plan that keeps it open. All coincident vertices, including
 * the wheel surface and both sides of the curb, share the correction. Pure. */
function fittedWalk(model:Kit["models"][string],p:Placement,move:NonNullable<RoadsideEdit["move"]>) {
  const vertices=new Map<number,Map<number,Corner[]>>();
  const sameLevel=(stack:Corner[],h:number)=>stack.find(v=>Math.abs(v.level-h)<LEVEL);
  function corner({x,z,h}:GroundPoint) {
    let column=vertices.get(x);
    if (!column) vertices.set(x,column=new Map());
    let stack=column.get(z);
    if (!stack) column.set(z,stack=[]);
    const known=sameLevel(stack,h);
    if (known) return known;
    const d=move(x,h,z);
    const point={x,z,level:h,dx:d?.x ?? 0,dz:d?.z ?? 0,h:d?.h ?? 0};
    stack.push(point);
    return point;
  }
  const faces:{a:Corner;b:Corner;c:Corner;area:number}[]=[];
  for (const part of [...model.ready ?? [],...model.hulls?.kerb ?? []]) {
    const points=positionsOf(part,p).map(corner),t=part.indices;
    for (let i=0;i<t.length;i+=3) {
      const a=points[t[i]],b=points[t[i+1]],c=points[t[i+2]];
      const area=(b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z);
      if (area) faces.push({a,b,c,area});
    }
  }
  // A true 1:3 taper preserves area on a straight road. Allow a fourfold narrowing on
  // inside bends and twice the area on the outside. Bound the work on large imported tiles.
  for (let pass=0;pass<12;pass++) {
    let changed=false;
    for (const {a,b,c,area} of faces) {
      if (easeChord(a,b)) changed=true;
      if (easeChord(b,c)) changed=true;
      if (easeChord(c,a)) changed=true;
      const bx=b.x-a.x+b.dx-a.dx,bz=b.z-a.z+b.dz-a.dz,cx=c.x-a.x+c.dx-a.dx,cz=c.z-a.z+c.dz-a.dz;
      const ratio=(bx*cz-bz*cx)/area;
      if (ratio>=.25 && ratio<=2) continue;
      // The area gradient at each vertex is the normal to its opposite edge.
      const total=bx*bx+bz*bz+cx*cx+cz*cz+(bx-cx)**2+(bz-cz)**2;
      if (!total) continue;
      const step=(clamp(ratio,.25,2)-ratio)*area/total;
      a.dx+=(bz-cz)*step; a.dz+=(cx-bx)*step;
      b.dx+=cz*step; b.dz-=cx*step;
      c.dx-=bz*step; c.dz+=bx*step;
      changed=true;
    }
    if (!changed) break;
  }
  return (x:number,h:number,z:number)=>{
    const stack=vertices.get(x)?.get(z),q=stack && sameLevel(stack,h);
    return q ? {x:q.dx,z:q.dz,h:q.h} : move(x,h,z);
  };
}

/** Fit only generator sidewalks and guard rails, keeping fences, parapets, railways and
 * the original model pivots intact. Every edit starts again at the saved geometry. Pure. */
export function roadsideEdits({verges}:TerrainSites,inspect:()=>ImportedEdges) {
  if (!verges) return;
  const {rows}=verges;
  if (!rows.some(r=>replaces(r,"sidewalk") || replaces(r,"barrier") || shift(r,"sidewalk"))) return;
  const {at,matched}=inspect();
  const edits=new Map<Feature,RoadsideEdit>();
  function make(kind:Feature):RoadsideEdit {
    const cut=replacement(rows,kind);
    if (!rows.some(r=>shift(r,kind) && !replaces(r,kind))) return {cut};
    const move=(x:number,h:number,z:number)=>{
      const {d,row,h:level}=at(x,z,false,BAND+RETURN*SHOULDER_WIDTH[1]);
      if (!Number.isFinite(d)) return;
      const a=rows[row],b=rows[row+2];
      if (replaces(a,kind)) return;
      const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
      const t=clamp(((x-a.p.x)*dx+(z-a.p.z)*dz)/(dx*dx+dz*dz),0,1);
      const wa=(1-t)*shift(a,kind),wb=t*shift(b,kind);
      // The corner can climb away from the road on the same slab. Cutting the translation
      // off by height or distance would fold it back over the curb.
      // The collision wall reaches below the beam into the bank. Keep the whole post upright.
      const by=wa+wb,tolerance=kind==="barrier" ? LEVEL+DECK : LEVEL;
      const clearance=(HEADROOM-Math.abs(h-level))/(HEADROOM-tolerance);
      const scale=by && Math.min(clearance,1-Math.max(0,Math.abs(d)-BAND)/(RETURN*Math.max(BAND,by)));
      if (scale<=0) return;
      return {x:(a.ux*wa+b.ux*wb)*scale,z:(a.uz*wa+b.uz*wb)*scale,h:(a.slope*wa+b.slope*wb)*scale};
    };
    return {cut,move};
  }
  return (index:number,model:Kit["models"][string],p:Placement)=>{
    const kind=matched.get(index);
    if (!kind) return;
    if (!edits.has(kind)) edits.set(kind,make(kind));
    const edit=edits.get(kind)!;
    return kind==="sidewalk" && edit.move ? {...edit,move:fittedWalk(model,p,edit.move)} : edit;
  };
}
