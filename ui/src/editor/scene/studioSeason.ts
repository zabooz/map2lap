import type * as THREE from "three";
import type {SeasonValue} from "./seasons";

/** What a season does to ground of a colour, in display colours, which are those of its picture in AC. m2lSeason: seasonNumber.
 * Winter is CSP's own season with the brighter snow of assets/weather/snow_cover.lua: grass is covered, bare ground half on the level, and walls keep
 * their rock. Autumn is close to CSP's: it browns what is green. */
export const SEASON_SHADER=`
  uniform float m2lSeason;
  vec3 seasoned(vec3 colour,float up) {
    if (m2lSeason>2.5) {
      float cover=clamp(.5*clamp(up,0.,1.)+20.*(2.*colour.g-colour.r-colour.b),0.,1.);
      vec3 snow=min(vec3(1.),dot(colour,vec3(.2125,.7154,.0721))*vec3(1.,1.1,1.2)*1.36);
      return mix(colour,min(vec3(1.),1.5*snow),cover);
    }
    if (m2lSeason>1.5) {
      vec3 light=sRGBTransferEOTF(vec4(colour,1.)).rgb;
      float green=smoothstep(.01,.13,light.g-max(light.r,light.b));
      vec3 warm=vec3(.55,.13,.02)*sqrt(max(.01,max(light.r,max(light.g,light.b))));
      return sRGBTransferOETF(vec4(mix(light,warm,.5*green),1.)).rgb;
    }
    return colour;
  }`;

/** Give a lit material the season of the land beside it, after the paint of the brush (coat) and before its light. */
export function seasonedGround(material:THREE.Material,state:SeasonValue) {
  const before=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    before.call(material,shader,renderer);
    shader.uniforms.m2lSeason=state;
    // Painted ground has the light of the land, which is mixed in later.
    const painted=shader.fragmentShader.includes("paintOnly");
    shader.fragmentShader=shader.fragmentShader.replace("#include <common>","#include <common>\n"+SEASON_SHADER)
      .replace(/#include <lights_(lambert|phong)_fragment>/,`
        float seasonUp=inverseTransformDirection(normal,viewMatrix).y;
        diffuseColor.rgb=sRGBTransferEOTF(vec4(seasoned(sRGBTransferOETF(vec4(diffuseColor.rgb,1.)).rgb,seasonUp),1.)).rgb;
        ${painted ? "paintOnly=seasoned(paintOnly,seasonUp);" : ""}
        $&`);
  };
  material.customProgramCacheKey=()=>key+"|season";
}
