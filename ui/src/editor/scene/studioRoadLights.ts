import * as THREE from "three";
import {glints} from "../../studio/glints";

// Use the very same byte table as the AC export. This keeps every road split
// lit, including in the overview where individual Three lights are culled.
const reflections=`
  uniform sampler2D lampTable;
  uniform vec4 lampGrid, lampSize;
  uniform bool afterDark;
  uniform float wetness;
  varying vec3 streetPoint;
  vec3 bytesAt(int i) {
    return round(texelFetch(lampTable,ivec2(i%2048,i/2048),0).rgb*255.);
  }
  int offsetAt(int i) { return int(dot(bytesAt(i),vec3(1.,256.,65536.))); }
  vec3 lamps(vec3 p,vec3 n,vec3 diffuse) {
    vec3 view=normalize(p-cameraPosition),ray=reflect(view,n);
    float reach=lampSize.y,stepM=lampSize.x;
    vec2 samplePoint=p.xz+25.*ray.xz;
    vec2 cell=floor((samplePoint-lampGrid.xy)/stepM);
    if (any(lessThan(cell,vec2(0.))) || any(greaterThanEqual(cell,lampGrid.zw))) return vec3(0.);
    int key=int(cell.x+cell.y*lampGrid.z);
    int first=offsetAt(key),end=offsetAt(key+1);
    vec2 corner=lampGrid.xy+cell*stepM-reach;
    vec3 origin=vec3(corner.x,lampSize.z,corner.y);
    float width=stepM+2.*reach;
    vec3 scale=vec3(width,lampSize.w,width)/65535.;
    vec3 result=vec3(0.);
    float grazing=1.-abs(dot(n,view));
    float fresnel=.12+.88*pow(max(0.,grazing),4.);
    for (int i=first;i<end;i+=3) {
      vec3 delta=origin+(bytesAt(i)+256.*bytesAt(i+1))*scale-p;
      float d=max(.01,dot(delta,delta));
      vec3 light=delta*inversesqrt(d);
      vec3 colour=bytesAt(i+2)/255.;
      vec2 gap=delta.xz-25.*ray.xz;
      float weight=1.-smoothstep(.44,1.,dot(gap,gap)/(reach*reach));
      vec3 miss=light-ray;
      float vertical=dot(miss,n);
      float spec=.016/(.016+max(0.,dot(miss,miss)-.78*vertical*vertical));
      result+=colour*(weight*spec*spec*fresnel*wetness/(1.+.0016*d));
      if (afterDark) {
        float pool=max(0.,dot(light,n))*(1.-smoothstep(80.,490.,d))/(1.+.012*d);
        result+=colour*pool*diffuse*1.35;
      }
    }
    return result;
  }`;

/** Road illumination and small, depth-tested lamp halos share one set of light positions. */
export function studioRoadLights() {
  const selected=new Int32Array(2);
  const uniforms={
    selectedVertices:{value:selected},
    lampTable:{value:new THREE.DataTexture()},lampGrid:{value:new THREE.Vector4()},
    lampSize:{value:new THREE.Vector4()},afterDark:{value:false},wetness:{value:0},
  };
  const bulbs=new THREE.Points(new THREE.BufferGeometry(),new THREE.ShaderMaterial({
    depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec3 tint;
      varying vec3 glow;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        glow=tint;
        // Keep the core visible in the overview while the halo shrinks with distance.
        gl_PointSize=clamp(6500./max(1.,-p.z),5.,56.);
        p.z+=.16;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 glow;
      void main() {
        vec2 d=gl_PointCoord*2.-1.;
        float r=dot(d,d);
        gl_FragColor=vec4(glow*(exp(-r*48.)+.36*exp(-r*5.)),1.);
        #include <colorspace_fragment>
      }`,
  }));
  bulbs.frustumCulled=false;
  bulbs.visible=false;
  /** pool: the material shows only the light of the lamps, to lie over a road that is drawn already. */
  function bind(road:THREE.MeshPhongMaterial,pool=false) {
    road.customProgramCacheKey=()=>pool ? "studioLampPools" : "studioLamps";
    road.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader="varying vec3 streetPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        streetPoint=position;`);
      // Keep the asphalt texture and the light below Layout's selection colour, including red bend warnings.
      if (!pool) {
        shader.vertexShader="uniform ivec2 selectedVertices; attribute vec3 color; varying vec4 roadTint;\n"+shader.vertexShader.replace(
          "#include <begin_vertex>",`
          #include <begin_vertex>
          bool picked=gl_VertexID>=selectedVertices.x && gl_VertexID<selectedVertices.y;
          roadTint=vec4(color,picked ? .65 : 0.);`);
        shader.fragmentShader="varying vec4 roadTint;\n"+shader.fragmentShader;
      }
      // The finished asphalt can stand a few centimetres above the drawn road. The pool counts as that much nearer to the eye.
      if (pool) shader.vertexShader=shader.vertexShader.replace("#include <logdepthbuf_vertex>",`
        #include <logdepthbuf_vertex>
        #ifdef USE_LOGARITHMIC_DEPTH_BUFFER
          vFragDepth=max(1.,vFragDepth-1.);
        #endif`);
      shader.fragmentShader=reflections+"\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
        ${pool ? "outgoingLight=vec3(0.);" : ""}
        if (lampGrid.z>0. && (afterDark || wetness>0.))
          outgoingLight+=lamps(streetPoint,transformDirectionByInverseViewMatrix(normal,viewMatrix),diffuseColor.rgb);
        ${pool ? "" : "outgoingLight=mix(outgoingLight,roadTint.rgb,roadTint.a);"}
        #include <opaque_fragment>`);
    };
  }
  function update(lights:number[][],wet:number) {
    uniforms.lampTable.value.dispose();
    uniforms.wetness.value=wet;
    bulbs.geometry.dispose();
    bulbs.geometry=new THREE.BufferGeometry();
    bulbs.visible=uniforms.afterDark.value && lights.length>0;
    if (!lights.length) {
      uniforms.lampTable.value=new THREE.DataTexture();
      uniforms.lampGrid.value.set(0,0,0,0);
      return;
    }
    const {grid,size,pixels,rows}=glints(lights);
    const table=new THREE.DataTexture(pixels,2048,rows,THREE.RGBFormat);
    // TexStorage2D needs a sized RGB format. The three bytes are indices,
    // so the normal sRGB conversion of a photograph would corrupt them.
    table.internalFormat="RGB8";
    table.needsUpdate=true;
    uniforms.lampTable.value=table;
    uniforms.lampGrid.value.fromArray(grid);
    uniforms.lampSize.value.fromArray(size);
    const p=new Float32Array(3*lights.length),rgb=new Float32Array(p.length);
    lights.forEach((v,i)=>{ p.set(v.slice(0,3),3*i); rgb.set(v.slice(3),3*i); });
    bulbs.geometry.setAttribute("position",new THREE.BufferAttribute(p,3));
    bulbs.geometry.setAttribute("tint",new THREE.BufferAttribute(rgb,3));
  }
  return {bulbs,bind,update,selected,
    night(value:boolean) {
      uniforms.afterDark.value=value;
      bulbs.visible=value && !!bulbs.geometry.attributes.position;
    },
    dispose() {
      uniforms.lampTable.value.dispose();
      bulbs.geometry.dispose();
      bulbs.material.dispose();
    },
  };
}
