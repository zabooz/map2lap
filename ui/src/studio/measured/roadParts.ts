import type {Paint,Part} from "../model";
import type {RoadTile} from "../terrainSkin";
import {byMaterial,pictureFinishes,tangents} from "./finishes";
import type {RoadFaces} from "./roadMesh";
import type {SectionLook} from "../roadLook";
import type {SectionScans} from "../roadSections";

type Surface=Pick<Part,"position"|"normal"|"uv"|"indices"|"grip">;

/** Reindex just the vertices of each picture. A long road can cross hundreds
 * of sheets. The Blender file must not contain a full road per sheet. Pure. */
function parts(layer:Surface,keys:Uint16Array|Uint32Array,paint:(key:number)=>Paint|undefined,coords?:(key:number)=>Float32Array) {
  const grouped=byMaterial(layer.indices,layer.grip ?? new Uint8Array(keys.length),keys);
  const output:Part[]=[],local=new Uint32Array(layer.position.length/3);
  for (const {start,count,finish} of grouped.groups) {
    const material=paint(finish);
    if (!material) continue;
    const sourceUV=coords?.(finish) ?? layer.uv;
    const indices=new Uint32Array(count),used:number[]=[];
    for (let j=0;j<count;j++) {
      const source=grouped.indices[start+j];
      indices[j]=(local[source] ||= used.push(source))-1;
    }
    const position=new Float32Array(used.length*3),normal=new Float32Array(used.length*3),uv=new Float32Array(used.length*2);
    for (let i=0;i<used.length;i++) {
      const source=used[i];
      local[source]=0;
      for (let j=0;j<3;j++) {
        position[3*i+j]=layer.position[3*source+j];
        normal[3*i+j]=layer.normal[3*source+j];
      }
      uv[2*i]=sourceUV[2*source]; uv[2*i+1]=sourceUV[2*source+1];
    }
    const part:Part={position,normal,uv,indices,material};
    if (layer.grip) part.grip=grouped.grip.subarray(start/3,(start+count)/3);
    if (material.normalMap) part.tangent=tangents({position,indices,uv});
    output.push(part);
  }
  return output;
}

/** An authored section next to a pictured one uses Studio asphalt. Pure. */
export function picturedRoad(faces:RoadFaces,pictures:Paint[],asphalt:Paint,scans?:SectionScans,overrides:Paint[]=[]) {
  const palette=[asphalt,...pictures,...overrides];
  return parts(faces,pictureFinishes(faces,scans),key=>palette[key] ?? asphalt,
    key=>key && key<=pictures.length ? faces.picture!.uv : faces.uv);
}

/** Only use individual prints if their whole palette is present. AC paints its
 * standard stripes and brackets when the chosen paving supplies no pictures. Pure. */
export function gridPaint(faces?:RoadFaces,tile?:RoadTile) {
  return !!faces?.prints?.length && faces.prints.every(p=>tile?.pictures?.[p.material-1]);
}

/** Movement, width and banking move the whole layer. Changing only the markings
 * leaves the other applied finishes in place. Pure. */
export function streetDetails(faces?:RoadFaces,tile?:RoadTile,gone?:readonly boolean[],own?:readonly (SectionLook|undefined)[]) {
  const layer=faces?.picture?.paint,paints=tile?.pictures;
  if (!paints) return [];
  const grid:Part[]=gridPaint(faces,tile) ? faces!.prints!.flatMap(({section,material,position,normal,uv,indices})=>
    gone?.[section] ? [] : [{position,normal,uv,indices,material:paints[material-1]}]) : [];
  if (!layer) return grid;
  let keys=layer.materials;
  if (own || gone?.some(Boolean)) {
    keys=keys.slice();
    let section=0;
    for (let i=0;i<keys.length;i++) {
      while (layer.indices[3*i]>=layer.ends[section]) section++;
      const selected=own?.[section];
      if (gone?.[section] || selected?.surface || selected?.lines && paints[keys[i]-1]?.marking) keys[i]=0;
    }
  }
  return parts(layer,keys,key=>{
    const material=paints[key-1];
    return tile.lines && material?.marking ? undefined : material;
  }).concat(grid);
}
