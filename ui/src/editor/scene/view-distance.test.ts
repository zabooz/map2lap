import {expect, test} from "bun:test";
import * as THREE from "three";
import {TrackView} from "./view";

test("the overview keeps terrain, bridges and water beyond AC's draw distance, while grid paint with no LOD limit stays visible and finite prop ranges are respected", () => {
  const names = ["1ROAD_ground_0_0", "1GRASS_ground_0_0", "1GRAVEL_ground_0_0", "nocol_far_0_0",
    "1ROAD_deck_0", "nocol_water_0", "nocol_ground_m2l_region_1068_0_0",
    "nocol_1ROAD_deck_asphalt_0_finish_" + "a".repeat(64), "nocol_1GRASS_ground_0_unpainted", "nocol_grid_0", "nocol_props_0"];
  const meshes = names.map(name => {
    const geometry = new THREE.BufferGeometry();
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(9000, 0, 0), 100);
    const mesh = new THREE.Mesh(geometry);
    mesh.name = name; mesh.userData = {lodIn: 0, lodOut: name === "nocol_grid_0" ? 0 : 6000};
    return mesh;
  });
  const camera = new THREE.PerspectiveCamera(); camera.position.set(0, 8000, 0);
  const nothing = () => {};
  const view = Object.create(TrackView.prototype) as {frame: () => void};
  Object.assign(view, {shown: true, dirty: true, lastFrame: performance.now(), camera, meshes,
    navigation: {flying: new Set(), height: 8000}, ghost: {follow: nothing}, cullModels: nothing,
    brush: {goneNow: null}, treesGone: null, treeFx: {follow: nothing}, flushModels: nothing,
    nightSky: {follow: nothing}, modelDraw: {setNight: nothing}, lampCones: {update: nothing}, nightGlow: {on: false},
    sunShadows: {draw: nothing}, textures: {render: nothing}, renderer: {render: nothing}, selection: {follow: nothing},
    kerbHighlight: {follow: nothing}});
  view.frame();
  expect(meshes.filter(mesh => !mesh.visible).map(mesh => mesh.name)).toEqual(["nocol_props_0"]);
  for (const mesh of meshes) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }
});
