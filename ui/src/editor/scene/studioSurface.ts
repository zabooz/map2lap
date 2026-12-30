import * as THREE from "three";
import type {SectionScans} from "../../studio/roadSections";
import {byMaterial,pictureFinishes,roadFinishes} from "../../studio/measured/finishes";
import type {Paint} from "../../studio/model";
import type {RoadFaces} from "../../studio/measured/roadMesh";
import type {PreviewRoad} from "../../studio/previewRoad";
import {roadGroups,type Paving} from "../../studio/streetPaving";

type Deck=PreviewRoad;
type Guide=Pick<Deck,"position"|"normal"|"stations"|"ends"|"split"> & {facets?:RoadFaces};
const measured=new WeakMap<THREE.BufferGeometry,{guide:Guide; faces:RoadFaces}>();

/** Install the same triangles that drive the car. Keep the regular samples for the
 * lines and tools, without uploading or displaying a second driving surface. */
export function bindSurface(geometry:THREE.BufferGeometry,deck:Deck,faces:RoadFaces) {
  const {position,normal,stations,ends,split}=deck;
  measured.set(geometry,{guide:{position,normal,stations,ends,split,facets:faces},faces});
  const attribute=(name:string,data:Float32Array,size:number)=>geometry.setAttribute(name,new THREE.BufferAttribute(data,size));
  attribute("position",faces.position,3); attribute("normal",faces.normal,3);
  attribute("uv",faces.uv,2);
  if (faces.picture) attribute("uv3",faces.picture.uv,2);
  geometry.setAttribute("color",new THREE.BufferAttribute(new Uint8Array(faces.position.length),3,true));
  geometry.setIndex(new THREE.BufferAttribute(faces.indices.slice(),1));
}

export const courseFaces=(geometry:THREE.BufferGeometry)=>measured.get(geometry)?.faces;

/** Points on the actual pavement at regular shares across the road. Pure. */
export function courseGuide(geometry:THREE.BufferGeometry):Guide {
  const entry=measured.get(geometry);
  if (entry) return entry.guide;
  const {stations,ends,split}=geometry.userData;
  const array=(name:string)=>geometry.getAttribute(name).array as Float32Array<ArrayBuffer>;
  return {position:array("position"),normal:array("normal"),stations,ends,split};
}

/** Apply the material order without changing the saved positions or contacts. */
export function courseFinishes(geometry:THREE.BufferGeometry,streets:Paving[],pictures?:Paint[],scans?:SectionScans) {
  const faces=courseFaces(geometry);
  if (!faces) return streets.length || scans ? roadGroups(geometry.userData.stations,geometry.userData.ends,streets,scans) : [];
  const photo=pictures && faces.picture;
  const {indices,groups}=photo ? byMaterial(faces.indices,faces.grip,pictureFinishes(faces,scans)) : roadFinishes(faces,streets,scans);
  geometry.index!.array.set(indices);
  geometry.index!.needsUpdate=true;
  return groups;
}
