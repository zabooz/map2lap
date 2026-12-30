import {expect,test} from "bun:test";
import * as THREE from "three";
import type {Shell} from "../../studio/designShells";
import type {Part} from "../../studio/model";
import {coat,studioGroundPaint} from "./studioGroundPaint";
import {studioMaterials} from "./studioMaterials";
import {studioScenery} from "./studioScenery";
import {seasonedGround} from "./studioSeason";
import {studioShells} from "./studioShells";

const part=(name:string,texture?:string):Part=>({position:new Float32Array(9),normal:new Float32Array(9),uv:new Float32Array(6),indices:Uint32Array.of(0,1,2),
  material:{name,texture,...name==="leaves" && {cutout:true}}});
/** The fragment shader of a material as the graphics card gets it. */
function fragment(material:THREE.Material) {
  const {vertexShader,fragmentShader}=material instanceof THREE.MeshPhongMaterial ? THREE.ShaderLib.phong : THREE.ShaderLib.lambert;
  const shader={uniforms:{} as Record<string,{value:unknown}>,vertexShader,fragmentShader};
  material.onBeforeCompile(shader as never,null as never);
  return shader;
}

test("gravel and grass beside the road take the season, asphalt and kerbs do not",()=>{
  const state={value:3},paints=studioMaterials(),paint=studioGroundPaint(()=>{});
  const shells=studioShells(paints,m=>coat(m,paint.uniforms),m=>seasonedGround(m,state));
  const shell=(name:string,surface?:Shell["surface"],more:Partial<Shell>={})=>({name,surface,collision:false,parts:[part(name,"scan")],...more}) as Shell;
  shells.update([shell("runoff_left","gravel",{paintable:true}),shell("bridge_grass_left","grass"),shell("fringe_grass",undefined,{fringe:true}),
    shell("shoulder_left","road",{paintable:true}),shell("kerb_left","kerb"),shell("fringe_asphalt",undefined,{fringe:true})]);
  const seen=shells.group.children.map(mesh=>[mesh.name,fragment((mesh as THREE.Mesh).material as THREE.Material)] as const);
  expect(seen.flatMap(([name,{uniforms}])=>uniforms.m2lSeason===state ? [name] : [])).toEqual(["runoff_left","bridge_grass_left","fringe_grass"]);
  for (const [name,{fragmentShader}] of seen) {
    const at=fragmentShader.indexOf("diffuseColor.rgb=sRGBTransferEOTF(vec4(seasoned(");
    expect(at>=0,name).toBe(!/shoulder|kerb|asphalt/.test(name));
    // After the paint of the brush and before the light, which takes the colour over.
    if (at>=0) expect(at).toBeLessThan(fragmentShader.indexOf("#include <lights_lambert_fragment>"));
    if (name==="runoff_left") expect(at).toBeGreaterThan(fragmentShader.indexOf("paint(paintAt"));
  }
});

test("only plants take the season among the models, and only those that shed leaves lose them",()=>{
  const scenery=studioScenery(),bank={"tree/maple":{parts:[part("leaves","maple")],plant:"maple"},"project/tree/3":{parts:[part("leaves","birch")],plant:"forest_birch"},
    "tree/x":{parts:[part("leaves","maple")],plant:"forest_broadleaf"},fence:{parts:[part("leaves","maple")]}};
  scenery.load(bank);
  const shader=(key:keyof typeof bank)=>fragment(scenery.materials(key)[0]);
  const bare="if (m2lSeason > 2.5 && m2lWood < 0.5) discard;";
  expect(shader("fence").uniforms.m2lSeason).toBeUndefined();
  expect(shader("tree/maple").fragmentShader).toContain("m2lSeason");
  expect(shader("tree/maple").fragmentShader).not.toContain(bare);
  for (const key of ["project/tree/3","tree/x"] as const) expect(shader(key).fragmentShader).toContain(bare);
  // Birches turn golden and other leaves red.
  expect(shader("project/tree/3").fragmentShader).toContain("0.68, 0.34");
  expect(shader("tree/x").fragmentShader).toContain("0.55, 0.13");
  const state=shader("tree/maple").uniforms.m2lSeason;
  scenery.season(3);
  expect(state.value).toBe(3);
  expect(shader("tree/x").uniforms.m2lSeason).toBe(state);
});
