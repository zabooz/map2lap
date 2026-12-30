import type {RoadTile} from "../terrainSkin";
import {splitAt} from "../layout";
import type {Ribbon,RoadGuide} from "../road";
import type {RoadFacets} from "./road";
import {roadPoint} from "./roadFrame";
import {markedRoad} from "./roadMarks";
import {frame} from "./roadRim";

interface Grid {
  position:Float32Array; indices:Uint32Array; stations:Float32Array; ends:number[];
  uv:Float32Array; split?:Float32Array;
}
interface Run {section:number; first:number; last:number; profile?:{from:number; data:RoadFacets; current:(q:number)=>number}}

/** Reposition the painted geometry with its band. It has no grip, so it remains
 * outside the arrays used for both wheel contact and terrain boundaries. Pure. */
function drawings(surface:Ribbon,runs:Run[],reserve?:(bytes:number)=>void) {
  let size=0,count=0;
  for (const {profile} of runs) if (profile?.data.paint) {
    size+=profile.data.paint.vertices.length/3;
    count+=profile.data.paint.indices.length;
  }
  if (!count) return;
  // Position, normal and UV at each vertex, three indices and the material per face.
  reserve?.(size*32+count/3*14);
  const position=new Float32Array(3*size),uv=new Float32Array(2*size),indices=new Uint32Array(count);
  const materials=new Uint16Array(count/3),ends=new Array<number>(surface.parts.length).fill(0);
  let vertex=0,face=0;
  for (const {section,profile} of runs) {
    if (!profile?.data.paint) continue;
    const {vertices:v,indices:t,picture}=profile.data.paint,rows=surface.parts[section].rows;
    uv.set(picture!.uv,vertex*2);
    materials.set(picture!.materials,face/3);
    for (const i of t) indices[face++]=i+vertex;
    for (let k=0;k<v.length;k+=3) {
      const q=profile.current(profile.from+v[k]),p=roadPoint(rows,q,v[k+1],v[k+2]);
      position[3*vertex]=p.x; position[3*vertex+1]=p.h; position[3*vertex+2]=p.z;
      vertex++;
    }
    ends[section]=vertex;
  }
  for (let i=1;i<ends.length;i++) if (!ends[i]) ends[i]=ends[i-1];
  return {position,normal:normals(position,indices),uv,indices,materials,ends};
}

/** Unmeasured stretches are regular strips. At a join retain both copies of the shared row. Pure. */
function runsOf(surface:Ribbon,grid:Grid) {
  const runs:Run[]=[];
  for (const [section,part] of surface.road.sections.entries()) {
    if (surface.parts[section].gap) continue;
    const start=section ? grid.ends[section-1] : 0,end=grid.ends[section]-1;
    let first=start;
    if ("line" in part && part.line.surface) {
      const {line}=part,{current}=frame(surface.parts[section].rows,line);
      let row=start;
      const at=(i:number)=>{
        const s=Math.fround(part.s+line.s[i]);
        while (row<end && grid.stations[row]<s) row++;
        return row;
      };
      for (const piece of part.line.surface) {
        const next=at(piece.from),last=at(piece.to);
        if (next>first) runs.push({section,first,last:next});
        runs.push({section,first:next,last,profile:{from:piece.from,data:markedRoad(piece,line,surface.plan,section),current}});
        first=last;
      }
    }
    if (first<end) runs.push({section,first,last:end});
  }
  return runs;
}

/** Area-weighted normals of the actual facets, independent of how AC splits the mesh. Pure. */
function normals(p:Float32Array,t:Uint32Array) {
  const n=new Float32Array(p.length);
  for (let k=0;k<t.length;k+=3) {
    const a=3*t[k],b=3*t[k+1],c=3*t[k+2];
    const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2];
    const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    for (let j=k;j<k+3;j++) {
      const i=3*t[j];
      n[i]+=x; n[i+1]+=y; n[i+2]+=z;
    }
  }
  for (let i=0;i<n.length;i+=3) {
    const d=Math.hypot(n[i],n[i+1],n[i+2]);
    if (!d) n[i+1]=1;
    else { n[i]/=d; n[i+1]/=d; n[i+2]/=d; }
  }
  return n;
}

/** The grid supports traffic, timing and markings. Sample the true pavement beneath it
 * without adding a second visible or collidable road. */
function contacts(grid:Grid,columns:number,run:Run,p:Float32Array,t:Uint32Array,stations:Float32Array,from:number,to:number) {
  const a=grid.position,s=grid.stations;
  for (let k=from;k<to;k+=3) {
    const i=3*t[k],j=3*t[k+1],m=3*t[k+2],x=p[i],z=p[i+2];
    const dx=p[j]-x,dz=p[j+2]-z,ex=p[m]-x,ez=p[m+2]-z,det=dx*ez-ex*dz;
    if (!det) continue;
    const u=stations[t[k]],v=stations[t[k+1]],w=stations[t[k+2]],lo=Math.min(u,v,w),hi=Math.max(u,v,w);
    let first=run.first,last=run.last;
    while (first<last) {
      const mid=(first+last)>>1;
      if (s[mid]<lo) first=mid+1; else last=mid;
    }
    // Include the row on each side: an oblique facet can pass beyond a guide cross section.
    while (last<run.last && s[last]<hi) last++;
    const end=3*columns*(Math.min(last+1,run.last)+1);
    for (let h=3*columns*Math.max(first-1,run.first);h<end;h+=3) {
      const r=a[h]-x,b=a[h+2]-z,f=(r*ez-b*ex)/det;
      if (f<0 || f>1) continue;
      const g=(dx*b-dz*r)/det;
      if (g>=0 && f+g<=1) a[h+1]=p[i+1]+f*(p[j+1]-p[i+1])+g*(p[m+1]-p[i+1]);
    }
  }
}

/** Actual drawing and driving triangles of a road containing transverse measurements.
 * The ordinary grid remains the coordinate system for all Studio tools. */
export function roadFaces(surface:Ribbon,grid:Grid,strips:number,repeat:number,across?:number,span?:readonly [number,number],reserve?:(bytes:number)=>void,tiles?:readonly (RoadTile|undefined)[]) {
  if (!surface.road.sections.some(p=>"line" in p && p.line.surface)) return;
  const runs=runsOf(surface,grid),columns=strips+1;
  let size=0,count=0;
  for (const {profile,first,last} of runs) {
    size+=profile ? profile.data.vertices.length/3 : (last-first+1)*columns;
    count+=profile ? profile.data.indices.length : (last-first)*strips*6;
  }
  const pictured=runs.some(r=>r.profile?.data.picture);
  // As for the markings, plus station, distance across and width, the lane data
  // and a second UV where present. Every driving triangle also has a grip byte.
  reserve?.(size*(44+(grid.split ? 8 : 0)+(pictured ? 8 : 0))+count/3*(pictured ? 15 : 13));
  const position=new Float32Array(3*size),uv=new Float32Array(2*size),indices=new Uint32Array(count);
  const stations=new Float32Array(size),metres=new Float32Array(size),lanes=grid.split && new Float32Array(size);
  const widths=new Float32Array(size),laneWidths=grid.split && new Float32Array(size);
  const picture=pictured ?
    {uv:new Float32Array(2*size),materials:new Uint16Array(count/3),paint:drawings(surface,runs,reserve)} : undefined;
  const grip=new Uint8Array(count/3),ends=new Array<number>(surface.parts.length).fill(0);
  let vertex=0,face=0;
  for (const run of runs) {
    const {section,profile,first,last}=run,offset=vertex,from=face;
    if (profile) {
      const scale=tiles?.[section] ?? {metres:repeat,across,span};
      const {vertices:v,indices:t,grip:g}=profile.data,rows=surface.parts[section].rows,part=surface.road.sections[section];
      if (profile.data.picture) {
        picture!.uv.set(profile.data.picture.uv,vertex*2);
        picture!.materials.set(profile.data.picture.materials,face/3);
      }
      for (let k=0;k<v.length;k+=3) {
        const q=profile.current(profile.from+v[k]),r=Math.min(rows.length-2,Math.floor(q)),u=q-r;
        const a=rows[r],b=rows[r+1],s=a.s+u*(b.s-a.s),f=v[k+1];
        const p=roadPoint(rows,q,f,v[k+2]);
        position[3*vertex]=p.x; position[3*vertex+1]=p.h; position[3*vertex+2]=p.z;
        const width=Math.hypot((1-u)*(a.right.x-a.left.x)+u*(b.right.x-b.left.x),
          (1-u)*(a.right.y-a.left.y)+u*(b.right.y-b.left.y));
        const [left,all]=lanes ? splitAt(surface.plan,section,(s-part.s)/part.length) : [1,2];
        metres[vertex]=(f-.5)*width;
        widths[vertex]=width;
        if (lanes && laneWidths) { lanes[vertex]=f*all-left; laneWidths[vertex]=width/all; }
        stations[vertex]=s;
        uv[2*vertex]=scale.across ? .5+metres[vertex]/scale.across : scale.span ? (f*all-left+scale.span[0])/scale.span[1] : f;
        uv[2*vertex+1]=s/scale.metres;
        vertex++;
      }
      grip.set(g,face/3);
      if (picture && !profile.data.picture) picture.uv.set(uv.subarray(offset*2,vertex*2),offset*2);
      for (const i of t) indices[face++]=i+offset;
      contacts(grid,columns,run,position,indices,stations,from,face);
    } else {
      const start=first*columns,end=(last+1)*columns;
      position.set(grid.position.subarray(start*3,end*3),vertex*3);
      uv.set(grid.uv.subarray(start*2,end*2),vertex*2);
      picture?.uv.set(grid.uv.subarray(start*2,end*2),vertex*2);
      for (let i=first;i<=last;i++) {
        const a=i*columns*3,b=a+strips*3,p=grid.position;
        const width=Math.hypot(p[a]-p[b],p[a+2]-p[b+2]);
        for (let j=0;j<columns;j++) {
          stations[vertex]=grid.stations[i]; metres[vertex]=(j/strips-.5)*width;
          widths[vertex]=width;
          if (lanes && laneWidths && grid.split) {
            lanes[vertex]=j/strips*grid.split[i*2+1]-grid.split[i*2];
            laneWidths[vertex]=width/grid.split[i*2+1];
          }
          vertex++;
        }
      }
      const lo=(first-section)*strips*6,hi=(last-section)*strips*6;
      for (let i=lo;i<hi;i++) indices[face++]=grid.indices[i]-start+offset;
      grip.fill(1,from/3,face/3);
    }
    ends[section]=vertex;
  }
  for (let i=1;i<ends.length;i++) if (!ends[i]) ends[i]=ends[i-1];
  const prints=(surface as RoadGuide).grid?.places?.prints?.map(p=>{
    reserve?.(p.position.byteLength*2+p.indices.byteLength+p.uv.byteLength);
    return {...p,normal:normals(p.position,p.indices)};
  });
  return {position,normal:normals(position,indices),uv,indices,grip,ends,stations,metres,lanes,widths,laneWidths,picture,prints};
}

export type RoadFaces=NonNullable<ReturnType<typeof roadFaces>>;
