import {sectionAt} from "./curves";
import {crossSection, isLap, mostLanes, splitAt} from "./layout";
import {profile} from "./profile";
import type {Ribbon, Row} from "./road";
import {FINE_PITCH} from "./insideEdges";
import type {RoadTile} from "./terrainSkin";
import {roadFaces} from "./measured/roadMesh";
import {gridBytes,roadBudget,STRIPS} from "./roadBuffers";
export {STRIPS} from "./roadBuffers";

export const PAINT_REPEAT = 12; // Length in metres of one dashed centre marking and gap.
// About 2.2 million extra vertices at most for the preview of a very long import.
export const EXTRA_PREVIEW_ROWS = 131072;
const PITCH = .25;
// A change of one percentage point in ten metres, equivalent to a vertical
// radius of about a kilometre. A steady climb can keep the normal pitch.
const SLOPE_RATE = .001;

/** Split both approaches to a crest or dip and quick changes of grade or banking. Pure. */
function steps(a:Row,b:Row) {
  const ds=b.s-a.s;
  const fine=Math.abs(a.grade-b.grade)>=ds*SLOPE_RATE ||
    Math.abs(a.crossSlope-b.crossSlope)>=ds*SLOPE_RATE ||
    (a.grade!==b.grade && a.grade*b.grade<=0);
  return Math.max(1,Math.ceil(Math.hypot(ds,b.h-a.h)/(fine ? FINE_PITCH : PITCH)-1e-8));
}

/** A compact grid only for the asphalt. Retain every guide row, even on an oversized import. coarse: pieces between two rows that need no more
 * than these. Pure. */
export function pavement(surface:Ribbon,extraBudget=Infinity,coarse?:(a:Row,b:Row)=>boolean,reserve?:(bytes:number)=>void) {
  const {plan,road,parts}=surface, elevation=profile(plan,road);
  let extra=0;
  const counts=parts.map(({rows},i)=>{
    const section=road.sections[i],line="line" in section && section.line,measured=line && line.surface;
    // A fully measured road already has every driving triangle. Its guide needs only the authored rows.
    const complete=measured && measured.at(-1)!.to===line.rows.length-1 &&
      measured.every((p,i)=>p.from===(i ? measured[i-1].to : 0));
    return rows.map((row,j)=>{
      const n=j && !complete && !coarse?.(rows[j-1],row) ? steps(rows[j-1],row) : 1;
      extra+=n-1;
      return n;
    });
  });
  const scale=extra>extraBudget ? extraBudget/extra : 1;
  let size=0;
  const ends=counts.map(spans=>{
    for (let j=0;j<spans.length;j++) {
      spans[j]=1+Math.floor((spans[j]-1)*scale);
      size+=spans[j];
    }
    return size;
  });
  reserve?.(gridBytes(size,ends.length,!mostLanes(plan).plain));
  const position=new Float32Array(size*(STRIPS+1)*3);
  const stations=new Float32Array(size);
  let cursor=0;
  function write(a:Row,b:Row,t:number) {
    const u=1-t, s=t===1 ? b.s : a.s+(b.s-a.s)*t;
    let x=b.x, y=b.y, h=b.h, rise=b.rise, dx=b.right.x-b.x, dy=b.right.y-b.y;
    if (t!==1) {
      // Re-evaluate the authored curves. Subdividing just the old triangles
      // leaves a vertical kink at every original sample of a rounded crest.
      const hit=sectionAt(road,s);
      const {width,bank}=crossSection(plan,hit.i,hit.t);
      x=hit.position.x; y=hit.position.y;
      h=elevation.at(s).height;
      rise=Math.tan(bank*Math.PI/180)*width/2;
      // Blend the guide directions into the shared bisector at an explicit
      // corner. Jumping straight to its tangent folds the innermost cells.
      dx=u*(a.right.x-a.x)+t*dx;
      dy=u*(a.right.y-a.y)+t*dy;
      const scale=width/2/(Math.hypot(dx,dy)||1);
      dx*=scale; dy*=scale;
    }
    let k=cursor*(STRIPS+1)*3;
    stations[cursor++]=s;
    // Keep the outside edges exactly on the coarser terrain chords.
    position[k++]=u*a.left.x+t*b.left.x;
    position[k++]=u*(a.rim?.left ?? a.h+a.rise)+t*(b.rim?.left ?? b.h+b.rise);
    position[k++]=u*a.left.y+t*b.left.y;
    for (let j=1;j<STRIPS;j++) {
      const fraction=2*j/STRIPS-1;
      if (a.rim || b.rim) {
        const side=fraction<0 ? "left" : "right", f=Math.abs(fraction);
        const edgeA=a.rim?.[side] ?? (side==="left" ? a.h+a.rise : a.h-a.rise);
        const edgeB=b.rim?.[side] ?? (side==="left" ? b.h+b.rise : b.h-b.rise);
        position[k++]=x+f*(u*a[side].x+t*b[side].x-x);
        position[k++]=h+f*(u*edgeA+t*edgeB-h);
        position[k++]=y+f*(u*a[side].y+t*b[side].y-y);
        continue;
      }
      position[k++]=x+fraction*dx;
      position[k++]=h-fraction*rise;
      position[k++]=y+fraction*dy;
    }
    position[k++]=u*a.right.x+t*b.right.x;
    position[k++]=u*(a.rim?.right ?? a.h-a.rise)+t*(b.rim?.right ?? b.h-b.rise);
    position[k]=u*a.right.y+t*b.right.y;
  }
  parts.forEach(({rows},i)=>{
    write(rows[0],rows[0],1);
    for (let j=1;j<rows.length;j++) {
      const n=counts[i][j];
      for (let k=1;k<=n;k++) write(rows[j-1],rows[j],k/n);
    }
  });
  return {position,stations,ends};
}

/** Take one derivative in each direction per vertex. Look past a duplicate seam
 * so both sections use the same normal, including the timing line on a lap. Pure. */
function courseNormals(position:Float32Array, ends:number[], closed:boolean) {
  const normal=new Float32Array(position.length), stride=3*(STRIPS+1), size=position.length/stride;
  let start=0;
  for (const end of ends) {
    for (let row=start;row<end;row++) {
      const prev=row>start ? row-1 : row>0 ? row-2 : closed ? size-2 : row;
      const next=row<end-1 ? row+1 : end<size ? row+2 : closed ? 1 : row;
      for (let j=0;j<=STRIPS;j++) {
        const k=row*stride+j*3, a=k-(j ? 3 : 0), b=k+(j<STRIPS ? 3 : 0);
        const c=prev*stride+j*3, d=next*stride+j*3;
        const x=position[b]-position[a], y=position[b+1]-position[a+1], z=position[b+2]-position[a+2];
        const u=position[d]-position[c], v=position[d+1]-position[c+1], w=position[d+2]-position[c+2];
        const nx=y*w-z*v, ny=z*u-x*w, nz=x*v-y*u;
        const length=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
        normal[k]=nx/length;
        normal[k+1]=nx || ny || nz ? ny/length : 1;
        normal[k+2]=nz/length;
      }
    }
    start=end;
  }
  return normal;
}

/** Metres from one edge of the road to the other. Pure. */
export function rowWidth(p:Float32Array,row:number) {
  const a=3*row*(STRIPS+1),b=a+3*STRIPS;
  return Math.hypot(p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]);
}

/** The lanes left of the middle and all lanes, for every row. Undefined where the road has two everywhere. Pure. */
function splits({plan,road}:Ribbon,stations:Float32Array,ends:number[]) {
  if (mostLanes(plan).plain) return;
  const split=new Float32Array(2*stations.length);
  let row=0;
  ends.forEach((end,i)=>{
    const first=row,from=splitAt(plan,i,0),steady=from[1]===splitAt(plan,i,1)[1];
    for (;row<end;row++) split.set(steady ? from : splitAt(plan,i,row===first ? 0 : row===end-1 ? 1 : sectionAt(road,stations[row]).t),2*row);
  });
  return split;
}

/** The grid shared by tools and the visible pavement. Pure. */
function roadGrid(surface:Ribbon,extraBudget:number,repeat:number,coarse?:(a:Row,b:Row)=>boolean,across?:number,span?:readonly [number,number],reserve?:(bytes:number)=>void,tiles?:readonly (RoadTile|undefined)[]) {
  const {position,stations,ends}=pavement(surface,extraBudget,coarse,reserve),split=splits(surface,stations,ends);
  const columns=STRIPS+1, size=stations.length;
  const uv=new Float32Array(size*columns*2);
  const indices=new Uint32Array((size-ends.length)*STRIPS*6);
  let row=0,k=0;
  for (const [section,end] of ends.entries()) {
    const scale=tiles?.[section] ?? {metres:repeat,across,span};
    for (;row<end;row++) {
      const s=stations[row]/scale.metres,wide=scale.across ? rowWidth(position,row)/scale.across : 1,left=split?.[2*row] ?? 1,all=split?.[2*row+1] ?? 2;
      for (let j=0;j<columns;j++) {
        const a=row*columns+j;
        uv[a*2]=scale.across ? .5+(j/STRIPS-.5)*wide : scale.span ? (j/STRIPS*all-left+scale.span[0])/scale.span[1] : j/STRIPS;
        uv[a*2+1]=s;
        if (row+1===end || j===STRIPS) continue;
        indices[k++]=a; indices[k++]=a+1; indices[k++]=a+columns;
        indices[k++]=a+columns; indices[k++]=a+1; indices[k++]=a+columns+1;
      }
    }
  }
  return {position,uv,indices,stations,ends,split};
}

/** The guide rows for immediate feedback while the complete surface is drawn. Pure. */
export function guideMesh(surface:Ribbon) {
  const grid=roadGrid(surface,0,PAINT_REPEAT);
  return {...grid,normal:courseNormals(grid.position,grid.ends,isLap(surface.plan))};
}

/** The shared road surface in metres. Only the interactive view may limit its extra rows. across: how wide one repeat of a scan is that lies in metres,
 * from the middle of the road. span: a scan that lies on the lanes, with so many left of the middle and so many in all. Pure. */
export function roadMesh(surface:Ribbon,limit:number|{memoryGb:number}=Infinity,repeat=PAINT_REPEAT,coarse?:(a:Row,b:Row)=>boolean,across?:number,span?:readonly [number,number],tiles?:readonly (RoadTile|undefined)[]) {
  const reserve=typeof limit==="number" ? undefined : roadBudget(limit.memoryGb,"export");
  const guide=roadGrid(surface,typeof limit==="number" ? limit : Infinity,repeat,coarse,across,span,reserve,tiles),{position,ends}=guide;
  const facets=roadFaces(surface,guide,STRIPS,repeat,across,span,reserve,tiles);
  return {...guide,normal:courseNormals(position,ends,isLap(surface.plan)),...facets && {facets}};
}
