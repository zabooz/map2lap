import {type Vec} from "../curves";
import {trace,type Layout} from "../layout";
import {packRoad} from "../measured/road";
import {column,plane} from "../measured/roadFrame";
import {profile} from "../profile";
import {ribbon,type Row} from "../road";
import {faceEdges,splitFace,type Face} from "../surfaceClip";
import {link,type Edge,type GroundPoint} from "../terrainField";
import {cornerKey,deckSurface,faceOwner,type Slab} from "./deckEdges";
import {GROUND,OUTER_GROUND,TILED} from "./horizon";
import {STRIDE} from "./kn5Read";
import {edgeMaterial} from "../ground/verge";
import type {RoadMesh} from "./measuredRoad";
import type {BuiltWorks} from "./sideWorks";
import {roadWriter,type Palette,type Place,type TextureFace} from "./roadWriter";

/** For each deck face claimed by the editable road, only the part still outside it.
 * A single mesh may also contain the opposite carriageway or a tunnel underneath. */
export type DeckCuts=WeakMap<Float32Array,Map<number,Face[]>>;
interface Source {meshes:readonly RoadMesh[];materials:readonly {name:string}[];pictures?:Palette;works?:BuiltWorks}
// The edge dirt is the outer shoulder. Studio supplies the road edge itself.
const DETAIL=/^nocol_(?:road_(?:paint|asphalt|cobble|concrete|dirt|rail|arrows)|stitchcut|stitch_paint)_/;
const FLOATS=STRIDE/4;

/** Boundary of one piece. Keep the centre of an end if the road makes a corner there. Pure. */
function edgesOf(rows:Row[]) {
  const edges:Edge[]=[];
  function join(a:Vec,b:Vec) {
    const edge=link({x:a.x,z:a.y,h:0},{x:b.x,z:b.y,h:0});
    if (edge.length2) edges.push(edge);
  }
  for (let i=1;i<rows.length;i++) {
    join(rows[i-1].left,rows[i].left);
    join(rows[i].right,rows[i-1].right);
  }
  const a=rows[0],b=rows.at(-1)!;
  if (a.rim) { join(a.right,a); join(a,a.left); } else join(a.right,a.left);
  if (b.rim) { join(b.left,b); join(b,b.right); } else join(b.left,b.right);
  return faceEdges(edges);
}

/** When the border nearly coincides with an original edge, the tiny outside polygon
 * can collapse in the shared cut. Clip that one face against the individual guide cells.
 * The transverse edge of a slab may differ from its centre vertex by one float32 step. Pure. */
function alongCell(face:Face,corners:Vec[]) {
  let polygon:GroundPoint[]=face;
  for (let k=0;k<corners.length;k++) {
    const r=corners[k],s=corners[(k+1)%corners.length];
    const side=(p:GroundPoint)=>(s.x-r.x)*(p.z-r.y)-(s.y-r.y)*(p.x-r.x);
    if (!polygon.some(p=>side(p)<0)) continue;
    const next:GroundPoint[]=[];
    let a=polygon.at(-1)!;
    for (const b of polygon) {
      const u=side(a),v=side(b);
      if (u*v<0) {
        const t=u/(u-v);
        next.push({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),h:a.h+t*(b.h-a.h)});
      }
      if (v>=0) next.push(b);
      a=b;
    }
    if (next.length<3) return [];
    polygon=next;
  }
  const faces:Face[]=[];
  for (let k=2;k<polygon.length;k++) faces.push([polygon[0],polygon[k-1],polygon[k]]);
  return faces;
}

// Roundoff in a parameter on a shared edge. On a hundred-metre road this is one micrometre.
const JOIN=1e-8;
const unit=(t:number)=>t<JOIN ? 0 : t>1-JOIN ? 1 : t;

/** Locate a point on one half of a road cell. Use both diagonally opposed triangles,
 * so a turn that collapses one edge to a point still has a well-defined coordinate. Pure. */
function locate(p:GroundPoint,a:Row,b:Row,i:number,k:number,back:boolean):Place|undefined {
  const x0=column(a,k),x1=column(b,k+1),next=column(b,k),side=column(a,k+1);
  const from=back ? x1 : x0,to=back ? side : next,across=back ? next : side;
  const dx=to.x-from.x,dz=to.y-from.y,ex=across.x-from.x,ez=across.y-from.y;
  const x=p.x-from.x,z=p.z-from.y,det=dx*ez-dz*ex;
  if (!det) return;
  const t=(x*ez-z*ex)/det,f=(z*dx-x*dz)/det;
  if (t< -JOIN || f< -JOIN || t+f>1+JOIN) return;
  const u=unit(back ? 1-t : t),v=(k+unit(back ? 1-f : f))/2;
  return {q:i+u,v,offset:p.h-plane(a,b,u,v)};
}

/** Collect whole triangles in the band's coordinates, cutting only actual road boundaries. */
function piece(rows:Row[],plate?:Slab,pictures?:Palette) {
  const near:number[]=[],edges=edgesOf(rows);
  function position(p:GroundPoint) {
    // Both halves of a slab share the same crown. Averaging the two float32 rims
    // in double precision can leave that exact vertex just outside the end cap.
    if (plate) for (const q of [0,rows.length-1]) {
      const row=rows[q];
      if (Math.fround(row.x)===p.x && Math.fround(row.y)===p.z) return {q,v:.5,offset:p.h-row.h};
    }
    for (const i of near) {
      const a=rows[i],b=rows[i+1];
      const hit=locate(p,a,b,i,0,false) ?? locate(p,a,b,i,0,true) ??
        locate(p,a,b,i,1,false) ?? locate(p,a,b,i,1,true);
      if (hit) return hit;
    }
  }
  function ink(p:GroundPoint) {
    const inside=position(p);
    if (inside) return inside;
    for (const i of near) {
      const a=rows[i],b=rows[i+1];
      const hit=locate(p,a,b,i,-1,false) ?? locate(p,a,b,i,-1,true) ??
        locate(p,a,b,i,2,false) ?? locate(p,a,b,i,2,true);
      if (hit) return hit;
    }
  }
  const marks=new WeakMap<GroundPoint,Place>();
  const pavement=roadWriter(position,pictures),details=roadWriter(p=>marks.get(p) ?? position(p),pictures);
  /** A source stripe rounds the inside of a bend independently of the mapped
   * chord. Keep all three exact corners together when they belong to this road. */
  function stripe(face:Face,art:TextureFace) {
    if (plate) return false;
    const a=ink(face[0]),b=ink(face[1]),c=ink(face[2]);
    if (!a || !b || !c) return false;
    marks.set(face[0],a); marks.set(face[1],b); marks.set(face[2],c);
    return details.append(face,0,false,art);
  }
  function add(face:Face,contact:number,art?:TextureFace,detail=false):Face[]|undefined {
    if (plate && !detail && !plate.corners.has(cornerKey(face[0].x,face[0].h,face[0].z))) return;
    if (plate && detail) {
      // A street can run under the bridge. Only its own paint lies on the upper
      // plate, within the same 30 cm used by roadmesh.TRIM_DZ_SAME.
      const [a,b,c]=face;
      const at=position({x:(a.x+b.x+c.x)/3,h:(a.h+b.h+c.h)/3,z:(a.z+b.z+c.z)/3}) ??
        position(a) ?? position(b) ?? position(c);
      if (at && Math.abs(at.offset)>.3) return;
    }
    const writer=detail ? details : pavement,deck=plate && !detail;
    // A matched deck supplies its own transverse edges. Keep each complete facet
    // intact, even when the float32 crown and either edge round in opposite directions.
    if (deck && writer.append(face,contact,false,art)) return [];
    const before=deck ? writer.faceCount : 0;
    const boundary=edges(face),cut=splitFace(face,boundary,true);
    const [p,q,r]=face,plane=(q.x-p.x)*(r.z-p.z)!==(q.z-p.z)*(r.x-p.x);
    for (const triangle of cut?.inside ?? [face]) {
      if (writer.append(triangle,contact,!!cut && plane,art)) continue;
      if (!boundary.length) continue;
      for (const i of near) {
        const a=rows[i],b=rows[i+1];
        for (const cell of [[a.left,b.left,b,a],[a,b,b.right,a.right]]) {
          for (const clipped of alongCell(triangle,cell)) writer.append(clipped,contact,plane,art);
        }
      }
    }
    // A neighbouring face may touch only a rounded corner. The writer accepts
    // a collapsed clip without adding a triangle. In that case the neighbour keeps it.
    if (deck && writer.faceCount>before) return cut?.outside ?? [];
  }
  function finish() {
    const data=pavement.finish();
    if (!data) return;
    const paint=details.finish();
    if (paint) data.paint=paint;
    return packRoad(0,rows.length-1,data);
  }
  return {rows,near,add,finish,plate,stripe};
}

type Piece=ReturnType<typeof piece>;
interface Cell {part:Piece;i:number;x0:number;x1:number;z0:number;z1:number;seen:number}
// Roughly two lanes per square. Index a crossing independently on the ground and on the deck.
const SIZE=8,key=(x:number,z:number)=>x*2**23+z;
function index(parts:Piece[]) {
  const grids=[new Map<number,Cell[]>(),new Map<number,Cell[]>()];
  for (const part of parts) {
    const {rows}=part,grid=grids[part.plate ? 1 : 0];
    for (let i=0;i<rows.length-1;i++) {
      const a=rows[i],b=rows[i+1];
      const x0=Math.min(a.left.x,a.x,a.right.x,b.left.x,b.x,b.right.x),x1=Math.max(a.left.x,a.x,a.right.x,b.left.x,b.x,b.right.x);
      const z0=Math.min(a.left.y,a.y,a.right.y,b.left.y,b.y,b.right.y),z1=Math.max(a.left.y,a.y,a.right.y,b.left.y,b.y,b.right.y);
      const cell={part,i,x0,x1,z0,z1,seen:0};
      for (let x=Math.floor(x0/SIZE);x<=x1/SIZE;x++) for (let z=Math.floor(z0/SIZE);z<=z1/SIZE;z++) {
        const k=key(x,z),list=grid.get(k);
        if (list) list.push(cell); else grid.set(k,[cell]);
      }
    }
  }
  return grids;
}

/** Separate the driving layer once. A mapped tunnel cut in the ground can have no
 * slab at all, and an unrelated road can run underneath a real bridge. Pure. */
export function surveyRoad(plan:Layout,{meshes,materials,pictures,works}:Source,slabs:Slab[]) {
  const cuts=works?.cuts;
  const road=trace(plan),surface=ribbon(plan,road,profile(plan,road));
  const parts=surface.parts.map(({rows})=>{
    const at=(rows[0].s+rows.at(-1)!.s)/2;
    return piece(rows,slabs.find(s=>s.from<=at && at<=s.to),pictures);
  });
  const grids=index(parts),active:Piece[]=[];
  let mark=0;
  for (const {vertices:v,indices:t,source:{name,material,visible,active:enabled,renderable},shown} of meshes) {
    const detail=!!pictures && shown!==false && enabled!==false && visible!==false && renderable!==false &&
      DETAIL.test(name) && !edgeMaterial(materials[material]?.name);
    const marking=detail && (/(?:_paint|_arrows)_/.test(name) || materials[material]?.name==="paint");
    const match=marking && !name.includes("_arrows_") && pictures?.mask && pictures.taken;
    const deck=deckSurface(name,materials[material]?.name),ground=GROUND.exec(name);
    if (!detail && !deck && (!ground || name.startsWith(OUTER_GROUND) || ground[2]!=="ground" && !TILED.test(materials[material].name))) continue;
    const on=detail ? grids : [grids[deck ? 1 : 0]],contact=deck || ground?.[1]==="ROAD" ? 1 : ground?.[1]==="GRAVEL" ? 2 : 0;
    if (!on.some(grid=>grid.size)) continue;
    const owner=faceOwner(works?.tiles.get(name)?.owners);
    const point=(k:number)=>({x:v[k],h:v[k+1],z:v[k+2]});
    for (let k=0;k<t.length;k+=3) {
      const a=t[k]*FLOATS,b=t[k+1]*FLOATS,c=t[k+2]*FLOATS;
      const stripe=match && pictures.mask!.wheel((v[a]+v[b]+v[c])/3,(v[a+2]+v[b+2]+v[c+2])/3);
      // Include the same metre of margin as the wheel footprint for paint only.
      const margin=stripe ? 1 : 0;
      const x0=Math.min(v[a],v[b],v[c])-margin,x1=Math.max(v[a],v[b],v[c])+margin;
      const z0=Math.min(v[a+2],v[b+2],v[c+2])-margin,z1=Math.max(v[a+2],v[b+2],v[c+2])+margin;
      mark++;
      for (const grid of on) for (let x=Math.floor(x0/SIZE);x<=x1/SIZE;x++) for (let z=Math.floor(z0/SIZE);z<=z1/SIZE;z++) {
        const list=grid.get(key(x,z));
        if (!list) continue;
        for (const cell of list) {
          if (cell.seen===mark || x1<cell.x0 || x0>cell.x1 || z1<cell.z0 || z0>cell.z1) continue;
          cell.seen=mark;
          if (!cell.part.near.length) active.push(cell.part);
          cell.part.near.push(cell.i);
        }
      }
      if (!active.length) continue;
      const face:Face=[point(a),point(b),point(c)];
      const art=pictures && {v,a,b,c,material,marking};
      if (match && stripe && active.length===1 && active[0].stripe(face,art!)) {
        if (!match.has(v)) match.set(v,new Uint8Array(t.length/3));
        match.get(v)![k/3]=1;
        active[0].near.length=0;
        active.length=0;
        continue;
      }
      // An asphalt stitch can join two carriageways into a single connected mesh.
      // Their original road IDs still tell which triangles should move with an edit.
      const id=deck && owner(k/3);
      for (const part of active) {
        const other=id && part.plate?.owners && !part.plate.owners.has(id);
        const rest=other ? undefined : part.add(face,contact,art,detail);
        if (rest && cuts) {
          if (!cuts.has(v)) cuts.set(v,new Map());
          cuts.get(v)!.set(k/3,rest);
        }
        part.near.length=0;
      }
      active.length=0;
    }
  }
  return {...plan,nodes:plan.nodes.map((node,i)=>{
    const measured=parts[i]?.finish();
    return measured && node.curve.kind==="band" ? {...node,curve:{...node.curve,surface:[measured]}} : node;
  })};
}
