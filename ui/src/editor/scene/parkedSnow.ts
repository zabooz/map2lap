import * as THREE from "three";

/** Cars and bales use the metre-rounded placement in app/seasons.py. Each bale part shares the whole bale's origin. */
export function bindParkedSnow(material: THREE.MeshStandardMaterial, winter: {value: number}, baleOrigin?: THREE.Vector3) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.m2lCarWinter = winter;
    if (baleOrigin) shader.uniforms.m2lBaleOrigin = {value: baleOrigin};
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
      uniform float m2lCarWinter;
      ${baleOrigin ? "uniform vec3 m2lBaleOrigin;" : ""}
      varying float m2lParkedCover;`).replace("#include <begin_vertex>", `#include <begin_vertex>
      m2lParkedCover = 0.0;
      if (m2lCarWinter > 0.5) {
        #ifdef USE_INSTANCING
          mat4 pose = instanceMatrix;
        #else
          mat4 pose = modelMatrix;
        #endif
        vec2 spot = ${baleOrigin ? "(pose * vec4(m2lBaleOrigin, 1.0)).xz" : "pose[3].xz"};
        vec2 cell = mod(floor(spot + 0.5), 251.0);
        float h = mod(dot(cell, vec2(31.0, 53.0)), 251.0);
        float draw = mod(h * h + dot(cell, vec2(11.0, 17.0)), 251.0);
        if (draw < 151.0) m2lParkedCover = ${baleOrigin ? "1.0" : "position.y > 0.45 && normal.y > 0.60 ? 1.0 : 0.0"};
      }`);
    const surface = baleOrigin ? "#include <normal_fragment_begin>" : "#include <metalnessmap_fragment>";
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying float m2lParkedCover;`).replace(surface, `${surface}
      if (m2lParkedCover > 0.5) {
        ${baleOrigin ? `float up = inverseTransformDirection(normal, viewMatrix).y;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7305, 0.7991, 0.8388), 0.45 * smoothstep(0.55, 0.95, up));`
        : `diffuseColor.rgb = vec3(0.7305, 0.7991, 0.8388);
        metalnessFactor = 0.0;
        roughnessFactor = 1.0;`}
      }`);
  };
  material.customProgramCacheKey = () => key + (baleOrigin ? "|m2l-bale-snow" : "|m2l-parked-snow");
  material.needsUpdate = true;
}

/** A stack's upper bale has its own node transform. Supply the placement origin in each mesh's local coordinates. */
export function bindBaleSnow(root: THREE.Group, winter: {value: number}) {
  root.updateMatrixWorld(true);
  const bound = new Set<THREE.Material>();
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const origin = new THREE.Vector3().applyMatrix4(node.matrixWorld.clone().invert());
    const bind = (source: THREE.Material) => {
      if (!(source instanceof THREE.MeshStandardMaterial)) return source;
      const material = origin.lengthSq() ? source.clone() : source;
      if (!bound.has(material)) { bindParkedSnow(material, winter, origin); bound.add(material); }
      return material;
    };
    node.material = Array.isArray(node.material) ? node.material.map(bind) : bind(node.material);
  });
}
