import type {Paving} from "../streetPaving";
import type {RoadFaces} from "./roadMesh";
import type {SectionScans} from "../roadSections";

/** The chosen scan replaces the usual one only in this section. Bare design asphalt retains its regional variants. Pure. */
export function sectionFinish(scans:SectionScans|undefined,i:number,usual:number) {
  const slot=scans?.slots[i];
  if (!scans || !slot) return usual;
  const variants=scans.tiles[slot-scans.first].variants;
  return slot+(variants && usual<=variants.length ? usual : 0);
}

/** Unchanged sections still point to the source photographs. Sections are stored in vertex order. Pure. */
export function pictureFinishes(faces:RoadFaces,scans?:SectionScans) {
  const keys=faces.picture!.materials;
  if (!scans) return keys;
  let section=0;
  const result=new Uint32Array(keys.length);
  for (let i=0;i<keys.length;i++) {
    while (faces.indices[3*i]>=faces.ends[section]) section++;
    result[i]=scans.slots[section] || keys[i];
  }
  return result;
}

/** Match the finish at each facet's station without assuming a fixed number of
 * triangles per row. Group by finish once for both the preview and the exporter. Pure. */
export function roadFinishes({stations:s,indices:t,grip:g,ends}:Pick<RoadFaces,"stations"|"indices"|"grip"> & {ends?:number[]},runs:Paving[],scans?:SectionScans) {
  const keys=new Uint32Array(g.length);
  let section=0;
  for (let i=0;i<t.length;i+=3) {
    const at=(s[t[i]]+s[t[i+1]]+s[t[i+2]])/3;
    let a=0,b=runs.length;
    while (b>a+1) {
      const m=(a+b)>>1;
      if (runs[m].at<=at) a=m; else b=m;
    }
    while (ends && t[i]>=ends[section]) section++;
    keys[i/3]=sectionFinish(scans,section,runs[a]?.finish ?? 0);
  }
  return byMaterial(t,g,keys);
}

/** Reorder by image while each triangle keeps its own grip. Pure. */
export function byMaterial(t:Uint32Array,g:Uint8Array,keys:Uint16Array|Uint32Array) {
  const counts=new Map<number,number>();
  for (const key of keys) counts.set(key,(counts.get(key) ?? 0)+3);
  const next=new Map<number,number>();
  let at=0;
  const groups=[...counts].sort((a,b)=>a[0]-b[0]).map(([finish,count])=>{
    const start=at;
    next.set(finish,start); at+=count;
    return {start,count,finish};
  });
  const indices=new Uint32Array(t.length),grip=new Uint8Array(g.length);
  for (let i=0;i<t.length;i+=3) {
    const key=keys[i/3],j=next.get(key)!;
    indices[j]=t[i]; indices[j+1]=t[i+1]; indices[j+2]=t[i+2];
    grip[j/3]=g[i/3]; next.set(key,j+3);
  }
  return {indices,grip,groups};
}

/** Direction of increasing U on the actual triangle for a normal-mapped road scan. Pure. */
export function tangents({position:p,indices:t,uv}:Pick<RoadFaces,"position"|"indices"|"uv">) {
  const out=new Float32Array(p.length/3*4);
  for (let i=0;i<t.length;i+=3) {
    const a=t[i],b=t[i+1],c=t[i+2];
    const u=uv[2*b]-uv[2*a],v=uv[2*b+1]-uv[2*a+1],s=uv[2*c]-uv[2*a],w=uv[2*c+1]-uv[2*a+1];
    const sign=Math.sign(u*w-v*s);
    for (let j=0;j<3;j++) {
      const delta=sign*((p[3*b+j]-p[3*a+j])*w-(p[3*c+j]-p[3*a+j])*v);
      out[4*a+j]+=delta; out[4*b+j]+=delta; out[4*c+j]+=delta;
    }
  }
  for (let i=0;i<out.length;i+=4) {
    const length=Math.hypot(out[i],out[i+1],out[i+2]);
    if (length) { out[i]/=length; out[i+1]/=length; out[i+2]/=length; }
    else out[i]=1;
    out[i+3]=1;
  }
  return out;
}
