import type {ModelSizes} from "../sceneryCatalog";
import type {Mesh} from "../model";

export const LIST="extension/trees/trees.txt", TREES="[TREES]\nLIST_0 = trees/trees.txt\n";
/** The species of a model that TreeFX draws, nothing for any other. Pure. */
export const plantOf=(key:string,model?:Pick<ModelSizes[string],"tree">)=>key.startsWith("tree/") ? model?.tree?.name ?? key.slice(5) : undefined;
/** Where Studio's plants begin in the list of a track (MARK in src/app/studiotrees.py). The colon is needed: CSP takes a comment without
 * one for the name of a model, misses its file and then loads no tree at all. */
const MARK="; Map2Lap: planted in Track Studio\n";
/** CSP uploads 1,000 trees of a model file at a time but draws the total count on every upload. More trees take copies of the file. */
export const BATCH=1000;

/** The plants of a scene for TreeFX. list: their lines, empty without any. files: the models by path. rest: what the script still places. */
export interface Planted {list:string; files:[path:string,data:Uint8Array<ArrayBuffer>][]; rest:Mesh[]; warning?:string}

/** A plant's line, without its model. TreeFX knows a foot, a turn, a height and a width: null for one that leans or is squeezed on
 * one side. origin: how far the drawn model was moved from the pivot of its TreeFX model. Pure. */
function line(m:Float32Array,k:number,[x,y,z]:readonly number[],width=1) {
  const wide=Math.hypot(m[k],m[k+2]),deep=Math.hypot(m[k+8],m[k+10]),high=m[k+5];
  const near=(a:number,b:number)=>Math.abs(a-b)<=.02*wide;
  // Upright, as wide as deep, square and not mirrored.
  if (!(high>0 && wide>0) || Math.max(...[1,4,6,9].map(i=>Math.abs(m[k+i])))>.02*high || !near(wide,deep) || !near(m[k],m[k+10]) || !near(m[k+2],-m[k+8])) return null;
  const at=[12,13,14].map((t,i)=>(m[k+t]-x*m[k+i]-y*m[k+4+i]-z*m[k+8+i]).toFixed(2));
  const angle=(Math.round(Math.atan2(-m[k+2],m[k])*180/Math.PI)+360)%360;
  return `; pos=${at.join(", ")}; angle=${angle}; size=${high.toFixed(3)}; width=${(width*wide/high).toFixed(3)}\n`;
}

/** The places of a model that keep, with their cells. Pure. */
function kept(mesh:Mesh,keep:boolean[]):Mesh {
  const rows:number[]=[],cells=mesh.cells!.flatMap(cell=>{
    const start=rows.length;
    for (let i=cell.start;i<cell.start+cell.count;i++) if (keep[i]) rows.push(i);
    return rows.length>start ? [{...cell,start,count:rows.length-start}] : [];
  });
  const matrices=new Float32Array(rows.length*16);
  rows.forEach((i,n)=>matrices.set(mesh.matrices!.subarray(16*i,16*i+16),16*n));
  return {...mesh,cells,matrices};
}

async function fetched(name:string) {
  // A worker from a blob has no address of its own to start from.
  const response=await fetch((globalThis.location?.origin ?? "")+"/api/studio/trees/"+name+".bin");
  if (!response.ok) throw new Error("HTTP "+response.status);
  return new Uint8Array(await response.arrayBuffer());
}

/** Hand the plants among the placed models to TreeFX, which blends them into a far image. The script shows whole cells at once. */
export async function planted(models:Mesh[],bank:ModelSizes):Promise<Planted> {
  const list:string[]=[],files:Planted["files"]=[],rest:Mesh[]=[];
  const groups=new Map<string,{data?:Uint8Array<ArrayBuffer>;upright:string[]}>();
  let missing=false;
  const names=models.map(({name,matrices})=>{
    const species=matrices && bank[name] && plantOf(name,bank[name]);
    if (!species) return;
    if (!groups.has(species)) groups.set(species,{upright:[]});
    return species;
  });
  await Promise.all([...groups].map(async ([name,group])=>{
    try { group.data=await fetched(name); } catch { missing=true; }
  }));
  models.forEach((mesh,i)=>{
    const group=groups.get(names[i]!);
    if (!group?.data) { rest.push(mesh); return; }
    const m=mesh.matrices!,{origin=[0,0,0],tree}=bank[mesh.name],keep:boolean[]=[];
    for (let k=0;k<m.length;k+=16) {
      const row=line(m,k,origin,tree?.width);
      keep.push(row===null);
      if (row!==null) group.upright.push(row);
    }
    if (keep.includes(true)) rest.push(kept(mesh,keep));
  });
  // Different widths and pivots can share a species. Divide their combined count among its files.
  for (const [name,{data,upright}] of groups) {
    if (!data) continue;
    const copies=Math.ceil(upright.length/BATCH),file=(k:number)=>"studio_"+name+(k ? "_g"+k : "")+".bin";
    for (let k=0;k<copies;k++) files.push(["extension/trees/"+file(k),data]);
    upright.forEach((l,n)=>list.push("tree: "+file(n%copies)+l));
  }
  return {list:list.length ? MARK+list.join("") : "",files,rest,
    warning:missing ? "Some plants could not be prepared for TreeFX. They appear suddenly from far away." : undefined};
}
