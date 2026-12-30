import * as THREE from "three";
import type {PavingUpload} from "../../studio/ground/pavingUpload";

/** Reconstruct the measured edge in world metres. The ordinary texture brush goes on
 * above this base layer, so erasing paint reveals the original street again. */
export const PAVING_SHADER=`
  uniform highp sampler2DArray pavingMask;
  uniform vec4 pavingBox,pavingSlot;
  uniform ivec2 pavingLayout;
  /** How much of the last place is a measured street. */
  float paved=0.;
  int indexByte(int k,int width) {
    ivec3 cell=ivec3(k%width,(k/width)%width,k/(width*width));
    return int(texelFetch(pavingMask,cell,0).r*255.+.5);
  }
  void pave(vec2 at,inout vec3 colour,inout vec3 relief) {
    if (pavingSlot.w==0.) return;
    vec2 pos=(at-pavingBox.xy)/256.,dx=dFdx(at),dy=dFdy(at);
    if (any(lessThan(pos,vec2(0.))) || any(greaterThanEqual(pos,pavingBox.zw))) return;
    int width=textureSize(pavingMask,0).x;
    int k=2*(int(pos.x)+int(pavingBox.z)*int(pos.y));
    int n=indexByte(k,width)+256*indexByte(k+1,width)-1;
    if (n<0) return;
    int size=pavingLayout.x,side=width/size;
    vec2 tile=vec2(n%side,(n/side)%side);
    // The sample at +1 is the tile origin. The last sample also has a neighbour.
    vec2 uv=(tile*float(size)+fract(pos)*float(size-3)+1.5)/float(width);
    float edge=textureLod(pavingMask,vec3(uv,float(pavingLayout.y+n/(side*side))),0.).r*255.;
    // 96 levels per metre. Soften over one pixel, never wider than the signed field.
    float span=clamp(48.*max(length(dx),length(dy)),6.,127.);
    float coverage=smoothstep(128.-span,128.+span,edge);
    if (coverage<=0.) return;
    vec3 surface;
    vec2 bump;
    m2lVaryStacked(paintMaps,paintNormals,at,vec3(at/pavingSlot.xy,pavingSlot.z),dx/pavingSlot.xy,dy/pavingSlot.xy,surface,bump);
    paved=coverage;
    colour=mix(colour,surface,coverage);
    relief=mix(relief,vec3(2.*bump.r-1.,0.,1.-2.*bump.g),coverage);
  }`;

/** A new road or a brush stroke leaves this texture intact. */
export function studioPaving() {
  const empty=new THREE.DataArrayTexture(new Uint8Array(1),1,1,1);
  empty.format=THREE.RedFormat;
  empty.needsUpdate=true;
  const pavingMask={value:empty},pavingBox={value:new THREE.Vector4()},pavingLayout={value:new THREE.Vector2()};
  return {
    uniforms:{pavingMask,pavingBox,pavingLayout},
    update(data:PavingUpload|null) {
      if (pavingMask.value!==empty) pavingMask.value.dispose();
      if (!data) { pavingMask.value=empty; return; }
      const {pixels,width,depth,left,top,across,down,size,header}=data;
      const texture=new THREE.DataArrayTexture(pixels,width,width,depth);
      texture.format=THREE.RedFormat;
      texture.magFilter=texture.minFilter=THREE.LinearFilter;
      texture.needsUpdate=true;
      pavingMask.value=texture;
      pavingBox.value.set(left,top,across,down);
      pavingLayout.value.set(size,header);
    },
    dispose() {
      if (pavingMask.value!==empty) pavingMask.value.dispose();
      empty.dispose();
    },
  };
}
