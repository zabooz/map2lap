import * as THREE from "three";
import type {Shell} from "../../studio/designShells";
import type {DesignLayer} from "../../studio/fastDesign";
import {partGeometry,type studioMaterials} from "./studioMaterials";

type Dress=(material:THREE.Material)=>void;
/** Fitted walls have unique vertices, but share the same finishes as the instanced models. coat: lays the texture brush over a material of the runoff.
 * season: gives a material the season of the land. */
export function studioShells(paints:ReturnType<typeof studioMaterials>,coat?:Dress,season?:Dress) {
  const group=new THREE.Group();
  function clear() {
    for (const mesh of group.children) (mesh as THREE.Mesh).geometry.dispose();
    group.clear();
  }
  function update(shells:Shell[]) {
    clear();
    for (const {name,parts,layer,paintable,fringe,surface} of shells) for (const part of parts) {
      // The same strips as in AC (GROUND_MESHES in src/app/seasons.py).
      const land=surface==="grass" || surface==="gravel" || /^fringe_gra/.test(name);
      const dress=[(paintable || fringe) && coat,land && season];
      const mesh=new THREE.Mesh(partGeometry(part),paints.finish(part.material,dress.map(d=>d ? "x" : "").join(),material=>{ for (const d of dress) if (d) d(material); }));
      mesh.name=name;
      mesh.userData.layer=layer;
      group.add(mesh);
    }
  }
  function hide(hidden?:DesignLayer[]) {
    for (const mesh of group.children) mesh.visible=!hidden?.includes(mesh.userData.layer);
  }
  return {group,update,clear,hide};
}
