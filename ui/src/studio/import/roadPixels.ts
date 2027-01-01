import {packPictures,type GroundPictures} from "../ground/pictures";
import type {Layout} from "../layout";
import {readRoad,type RoadFacets} from "../measured/road";
import type {StreetPaint} from "../measured/roadPictures";
import {blockLayout,DDS,STREET_BLOCKS} from "../pictures";

/** A texture repeats across both axes. Wrap negative UVs and triangles crossing an integer.
 * The filter can touch sixteen texels along a sloping road plus the neighbouring bilinear tap.
 * Keep that margin in every mip, even at the edge of a tile. Pure. */
function coverage(n:number,bounds:number[]) {
  const wrap=(v:number)=>(v%n+n)%n,guard=Math.ceil(17/4);
  const used=new Uint8Array(n*n);
  for (let i=0;i<bounds.length;i+=4) {
    const col=Math.floor(bounds[i]*n)-guard,row=Math.floor(bounds[i+2]*n)-guard;
    const w=Math.min(n,Math.floor(bounds[i+1]*n)+guard+1-col);
    const h=Math.min(n,Math.floor(bounds[i+3]*n)+guard+1-row);
    const x=wrap(col),y=wrap(row);
    for (let j=0;j<h;j++) {
      const start=((y+j)%n)*n;
      used.fill(1,start+x,start+Math.min(n,x+w));
      if (x+w>n) used.fill(1,start,start+x+w-n);
    }
  }
  return used;
}

/** Record only the DDS byte ranges sampled by the street, without decoding or recompressing.
 * Keep a whole sheet if it is smaller, including formats without a known block layout. */
export async function roadPixels(source:Blob,bounds:number[]) {
  if (source.type!==DDS || !bounds.length) return source;
  const data=new Uint8Array(await source.arrayBuffer()),format=blockLayout(new DataView(data.buffer));
  if (!format || (format.width & (format.width-1))) return source;
  const {head,width,bytes,mips}=format;
  const ranges=[0,head];
  let base=head,total=head;
  function keep(at:number,n:number) {
    if (ranges[ranges.length-2]+ranges[ranges.length-1]===at) ranges[ranges.length-1]+=n;
    else ranges.push(at,n);
    total+=n;
  }
  // The smallest levels fit in a filter footprint and share the same tail as the DDS file.
  for (let level=0,n=width/4;level<mips && n>16;level++,n>>=1) {
    if (base+n*n*bytes>data.length) return source;
    const used=coverage(n,bounds);
    for (let i=0;i<used.length;) {
      if (!used[i]) { i++; continue; }
      const first=i++;
      while (used[i]) i++;
      keep(base+first*bytes,(i-first)*bytes);
    }
    base+=n*n*bytes;
  }
  if (base<data.length) keep(base,data.length-base);
  if (total+8+4*ranges.length>=data.length) return source;
  const packet=new Uint32Array([data.length,ranges.length/2,...ranges]);
  // Each earlier range only overwrites bytes already consumed. The Blob copies the short prefix.
  let dest=0;
  for (let i=0;i<ranges.length;i+=2) {
    data.copyWithin(dest,ranges[i],ranges[i]+ranges[i+1]);
    dest+=ranges[i+1];
  }
  return new Blob([packet,data.subarray(0,dest)],{type:STREET_BLOCKS});
}

/** One UV rectangle per pavement triangle, using the original vertices after the road cut. Pure. */
function sampled({nodes}:Layout,paints:StreetPaint[]) {
  const groups=new Map<string,number[]>();
  const uses=paints.map(({texture})=>{
    if (!texture?.startsWith("survey_picture_")) return;
    if (!groups.has(texture)) groups.set(texture,[]);
    return groups.get(texture);
  });
  function visit({indices,picture}:RoadFacets) {
    if (!picture) return;
    const {uv,materials}=picture;
    for (let i=0;i<materials.length;i++) {
      const bounds=uses[materials[i]-1];
      if (!bounds) continue;
      const a=2*indices[3*i],b=2*indices[3*i+1],c=2*indices[3*i+2];
      bounds.push(Math.min(uv[a],uv[b],uv[c]),Math.max(uv[a],uv[b],uv[c]),
        Math.min(uv[a+1],uv[b+1],uv[c+1]),Math.max(uv[a+1],uv[b+1],uv[c+1]));
    }
  }
  for (const {curve} of nodes) if (curve.kind==="band") for (const piece of curve.surface ?? []) {
    const faces=readRoad(piece);
    visit(faces);
    if (faces.paint) visit(faces.paint);
  }
  return groups;
}

/** The optional ground pack owns the large tile images. The road owns its markings and the
 * exact blocks it can still show when that ground is absent. Read one tile at a time. */
export async function splitPictures(plan:Layout,paints:StreetPaint[],ground?:GroundPictures,signal?:AbortSignal) {
  if (!ground) return {};
  const {tiles,patches,blocks,details,works}=ground;
  const sheets:GroundPictures["sheets"]={},street:GroundPictures["sheets"]={};
  for (const [name,file] of Object.entries(ground.sheets)) {
    if (name.startsWith("survey_detail_")) street[name]=file;
    else sheets[name]=file;
  }
  for (const [name,bounds] of sampled(plan,paints)) {
    signal?.throwIfAborted();
    if (sheets[name]) street[name]=await roadPixels(sheets[name],bounds);
  }
  const photos=tiles.some(Boolean) ? packPictures({tiles,sheets,patches,blocks,details:[]}) : undefined;
  const pavement=details.length || works || Object.keys(street).length ? packPictures({tiles:[],sheets:street,patches:{},details,works}) : undefined;
  return {photos,pavement};
}
