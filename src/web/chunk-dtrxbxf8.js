import{nj as w,tj as L}from"./chunk-26edyt1k.js";import{Hj as M,Ij as Y,Kj as Z}from"./chunk-qa2985g0.js";import{$k as u,Em as K,Fm as X,Yk as f,Zk as p,dm as T,kl as D,vl as F}from"./chunk-7b3c8689.js";var E=1,P=4,_=2,G=2,N=0,Se=1,He=4;function S(e,t){let o=t.getBoundingClientRect();return new p((e.clientX-o.left)/o.width*2-1,-(e.clientY-o.top)/o.height*2+1)}function z(e){let t=[0];for(let o=1;o<e.length;o++)t.push(t[o-1]+Math.hypot(e[o][0]-e[o-1][0],e[o][1]-e[o-1][1]));return t}function g(e,t,o){let r=0,n=t.length-1;if(o<=0)return e[0];if(o>=t[n])return e[n];while(n-r>1){let a=r+n>>1;if(t[a]<=o)r=a;else n=a}let i=(o-t[r])/(t[n]-t[r]||1);return e[r].map((a,c)=>a+(e[n][c]-a)*i)}var Q=300000,O=45,v=22,J=/^nocol_far/,A=1.5,ee=0.004,I=0.02,te=10,oe=200,x=1000,re=0.15,ne=100,ie=3,U=3,b=1,ae=5,se=0.1,le=0.002,H=1000,me=80000,ce=2,ue=24,he=6000,B=30,de=0.6,pe=0.12,fe=0.15,ge=0.05,ve=0.000001,Ee=0.01,xe=100,W=0.3;function be(e,t){let o=t===1?ie:t===2?1:ne;return f.clamp(e/o,-U,U)}class Me{camera;groundAlong;changed;picker=new K;settings=Z;data=null;height=0;clearance=v;highest=H;area=w([]);lastGround=0;zoomLeft=0;zoomAim=new u;flying=new Set;ride=null;rideSpeed=0;rideHeight=0;rideTold=0;onRideMoving=()=>{};onRideMetre=()=>{};constructor(e,t,o){this.camera=e;this.groundAlong=t;this.changed=o}glideZoom(e){if(this.zoomLeft>0&&this.height>=this.highest){this.zoomLeft=0;return}let t=this.zoomLeft*(1-Math.exp(-e/se));if(Math.abs(this.zoomLeft-t)<le)t=this.zoomLeft;this.zoomLeft-=t;let o=this.camera.position,r=o.distanceTo(this.zoomAim);if(!r)return;let i=Math.max(Math.min(r,b),r*(1-re)**-t)/r,a=o.y-this.zoomAim.y;if(a){let c=(i-1)*a,h=f.clamp(c,Math.min(0,A-this.height),Math.max(0,this.highest-this.height));if(c!==h)i=1+h/a}o.lerpVectors(this.zoomAim,o,i),this.settle(),this.clearance=this.height,this.moved()}fly(e){let t=this.camera.position,o=this.camera.getWorldDirection(new u).setY(0).normalize(),r=new u().crossVectors(o,this.camera.up).normalize(),n=new u;if(this.flying.has("KeyW"))n.add(o);if(this.flying.has("KeyS"))n.sub(o);if(this.flying.has("KeyD"))n.add(r);if(this.flying.has("KeyA"))n.sub(r);if(!n.lengthSq())return;let i=Math.min(he,Math.max(ue,this.height*ce));t.add(n.normalize().multiplyScalar(i*this.settings.fly/M*e)),this.keepInArea();let a=this.groundBelow();if(a!==null)t.y+=(a+this.clearance-t.y)*(1-Math.exp(-e/W));this.settle(a),this.moved()}turn(e,t,o,r){let n=this.camera.getWorldDirection(new u),i=new X().setFromVector3(n);i.theta+=o,i.phi=f.clamp(i.phi-r,Math.PI/2+I,Math.PI-I),n.setFromSpherical(i);let a=this.camera.position;a.copy(e).addScaledVector(n,-t),this.keepHeight(this.groundBelow()),this.clearance=this.height,this.camera.lookAt(a.clone().add(n)),this.moved()}groundBelow(){let e=this.camera.position;return this.groundAlong(new u(e.x,e.y+Q,e.z),new u(0,-1,0))?.point.y??null}wayDown(e){return Math.max(this.camera.position.y-this.lastGround,0)/-e.y}reachOfLook(){return Math.max(oe,this.height*te)}intoArea(e){let{minX:t,maxX:o,minZ:r,maxZ:n}=this.area;e.x=f.clamp(e.x,t-x,o+x),e.z=f.clamp(e.z,r-x,n+x)}keepInArea(){let e=this.camera.position,t=this.camera.getWorldDirection(new u),o=e.clone().addScaledVector(t,Math.min(this.wayDown(t),this.reachOfLook())),r=o.clone();this.intoArea(r),e.x+=r.x-o.x,e.z+=r.z-o.z}settle(e){this.keepInArea(),this.keepHeight(e===void 0?this.groundBelow():e)}keepHeight(e){if(e!==null)this.lastGround=e;let t=this.camera.position;t.y=f.clamp(t.y,this.lastGround+A,this.lastGround+this.highest),this.height=t.y-this.lastGround}home(){if(!this.data)return;this.ride=null,this.onRideMoving(!1),this.placeCamera(this.data),this.moved(),this.tellRideMetre()}setRide(e,t){this.rideSpeed=e,this.rideHeight=t}setRideWatch(e,t){this.onRideMoving=e,this.onRideMetre=t}tellRideMetre(){let e=this.camera.position;this.onRideMetre(L(this.data?.route??[],e.x,e.z)?.metre??null)}rideLook(e,t){let o=this.data.route,[r,n]=g(o,t,e),[i,a]=g(o,t,e+B),[c,h]=g(o,t,e-B);return(i!==r||a!==n?new u(i-r,0,a-n):new u(r-c,0,n-h)).normalize().setY(-pe).normalize()}onRoute(e){if(this.ride&&e===void 0)return this.ride;let t=this.data?.route??[],o=this.camera.position,r=this.ride?.metres??z(t),n=e===void 0?L(t,o.x,o.z)?.metre:f.clamp(e,0,r[r.length-1]);if(n===void 0||!r[r.length-1])return null;if(this.ride?.moving)this.onRideMoving(!1);this.flying.clear(),this.zoomLeft=0,this.ride={metre:n,metres:r,left:0,moving:!1};let i=g(t,r,n);[o.x,o.z]=i;let a=i[2]??this.groundBelow();if(a!==null)this.lastGround=a;return o.y=this.lastGround+this.rideHeight,this.keepHeight(a),this.camera.lookAt(o.clone().add(this.rideLook(n,r))),this.moved(),this.onRideMetre(n),this.ride}seekRide(e){this.onRoute(e)}rideBy(e){let t=this.onRoute();if(t)t.left+=e;return!!t}toggleRide(){let e=this.onRoute();if(!e)return!1;if(!e.moving&&e.metre>=e.metres[e.metres.length-1])e.metre=0;return e.moving=!e.moving,this.onRideMoving(e.moving),!0}stopRide(){if(!this.ride)return;this.ride=null,this.clearance=this.height,this.onRideMoving(!1),this.tellRideMetre()}rideOn(e){let t=this.ride,{metres:o}=t,r=o[o.length-1],n=this.camera.position,i=performance.now(),a=Math.abs(t.left)<ge?t.left:t.left*(1-Math.exp(-e/fe)),c=t.metre;if(t.left-=a,t.metre=f.clamp(c+a+(t.moving?this.rideSpeed*e:0),0,r),t.metre<=0||t.metre>=r)t.left=0;if(t.moving&&t.metre>=r)t.moving=!1,this.onRideMoving(!1);let h=this.camera.getWorldDirection(new u),d=this.rideLook(t.metre,o),l=t.metre!==c,m=h.distanceToSquared(d)>ve,s=Math.abs(n.y-this.lastGround-this.rideHeight)>Ee;if(!l&&!m&&!s)return;if(l||s){let V=g(this.data.route,o,t.metre);[n.x,n.z]=V;let R=V[2]??this.groundBelow();if(R!==null)n.y+=(R+this.rideHeight-n.y)*(1-Math.exp(-e/W));this.keepHeight(R)}if(this.camera.lookAt(n.clone().add(h.lerp(d,1-Math.exp(-e/de)))),this.moved(),i-this.rideTold>=xe||!t.left&&!t.moving)this.rideTold=i,this.onRideMetre(t.metre)}showStretch(e,t){this.stopRide(),this.zoomLeft=0,this.camera.position.copy(e).addScaledVector(t.setY(0).normalize(),-O),this.camera.position.y+=v,this.camera.lookAt(e),this.clearance=this.height=v,this.lastGround=e.y,this.moved()}placeCamera(e){this.data=e;let t=new u,o=new u(0,0,1);if(e.start)t.set(...e.start.pos),o.set(...e.start.forward).normalize();else if(e.route.length>1&&e.route[0].length===3){let[[r,n,i],a]=e.route;t.set(r,i,n),o.set(a[0]-r,0,a[1]-n).normalize()}else if(e.meshes.length){for(let r of e.meshes)t.add(new u(...r.center));t.divideScalar(e.meshes.length)}this.camera.position.copy(t).addScaledVector(o,-O).add(new u(0,v,0)),this.camera.lookAt(t),this.camera.updateMatrixWorld(),this.clearance=this.height=v,this.lastGround=t.y,this.zoomLeft=0,this.setArea(e.meshes)}setArea(e){let t=e.filter((a)=>!J.test(a.name));this.area=w(t);let{minX:o,maxX:r,minZ:n,maxZ:i}=this.area;this.highest=t.length?Math.min(me,Math.max(H,r-o,i-n)):H}adopt(e=this.lastGround){this.zoomLeft=0,this.camera.updateMatrixWorld(),this.lastGround=this.groundBelow()??e,this.height=this.clearance=this.camera.position.y-this.lastGround,this.highest=Math.max(this.highest,this.height)}moved(){this.camera.updateMatrixWorld(),this.changed()}turnAround(e){let t=null,o=new u,r=0;e.addEventListener("mousedown",(n)=>{if(n.button===E)n.preventDefault()}),e.addEventListener("pointerdown",(n)=>{if(n.button!==E)return;this.zoomLeft=0,t={x:n.clientX,y:n.clientY};let i=this.camera.position,a=this.camera.getWorldDirection(new u);r=Math.max(b,Math.min(this.reachOfLook(),this.groundAlong(i,a)?.distance??this.wayDown(a))),o=i.clone().addScaledVector(a,r),this.intoArea(o)}),e.addEventListener("pointermove",(n)=>{if(!t)return;if(!(n.buttons&P)){t=null;return}let{look:i,invertLook:a}=this.settings,c=ee*i/M;this.turn(o,r,(t.x-n.clientX)*c,(t.y-n.clientY)*c*(a?-1:1)),t={x:n.clientX,y:n.clientY}}),e.addEventListener("pointerup",(n)=>{if(n.button===E)t=null})}grabGround(e){e.addEventListener("contextmenu",(i)=>i.preventDefault());let t=null,o=new u,r=new u;e.addEventListener("pointerdown",(i)=>{if(i.button!==_)return;this.zoomLeft=0,this.picker.setFromCamera(S(i,e),this.camera);let{ray:a}=this.picker,c=this.groundAlong(a.origin,a.direction)?.point.y??this.lastGround;if(t=new F(new u(0,1,0),-c),!a.intersectPlane(t,r))t=null});let n=(i,a)=>{if(this.picker.setFromCamera(S(i,e),this.camera),!this.picker.ray.intersectPlane(a,o)||o.distanceTo(this.camera.position)>2*this.highest)return;this.camera.position.x+=r.x-o.x,this.camera.position.z+=r.z-o.z,this.settle(),this.clearance=this.height,this.moved()};e.addEventListener("pointermove",(i)=>{if(!t)return;if(i.buttons&G)n(i,t);else t=null}),e.addEventListener("pointerup",(i)=>{if(i.button!==_)return;if(t)n(i,t);t=null})}flyKeys(e){e.tabIndex=0,e.addEventListener("pointerdown",(t)=>{if(e.focus({preventScroll:!0}),t.button!==N)this.stopRide()}),e.addEventListener("keydown",(t)=>{if(!Y.has(t.code)||t.ctrlKey||t.metaKey||t.altKey)return;t.preventDefault(),this.stopRide(),this.flying.add(t.code)}),e.addEventListener("keyup",(t)=>this.flying.delete(t.code)),e.addEventListener("blur",()=>this.flying.clear())}zoomAt(e,t,o){let r=this.camera.position,n=t||o.y<0?o:this.camera.getWorldDirection(new u),i=Math.min(t?.distance??this.wayDown(n),Math.max(this.height,b)*ae);this.zoomAim.copy(r).addScaledVector(n,Math.max(i,b)),this.zoomLeft+=be(e.deltaY,e.deltaMode)*this.settings.zoom/M}}function Te(e,t){return e*4*Math.PI/(t/2+1)}function $e(e,t){let o=Math.max(1,e.specular_exp??1),r=Te(e.specular??0,o);return new T({color:new D(t,t,t),specular:new D(r,r,r),shininess:o})}function k(e){return Math.min(1,Math.max(0,1-q(e)))}var q=(e)=>(e?.roughness_offset??0)+(e?.roughness??1);function Oe(e){if(!e)return[];if(e.splat?.ground)return[...new Set([e.splat.base.name,...e.splat.images.flatMap((t)=>t.detail?[t.name,t.detail.name]:[t.name]),...e.splat.ground.passes.filter((t)=>t.weight.size).map((t)=>t.weight.name)])];if(e.splat)return[...new Set([e.splat.base.name,e.splat.mask.name,...e.splat.images.flatMap((t)=>t.detail?[t.name,t.detail.name]:[t.name])])];return[...new Set([e.texture,e.dual_layer?.base,e.dual_layer?.mask].filter((t)=>!!t))]}function Ae(e,t,o,r,n=[]){let i=r.images.map((l,m)=>"rgb"[l.channel??m]),a=r.base_variation||r.images.some((l)=>l.variation),c=e instanceof T,h=r.base_variation?"m2lVary":"texture2D",d=r.base_scale?`${h}(map, (m2lTile + m2lMaskOrigin) * m2lBaseScale)`:"texture2D(map, vMapUv)";e.onBeforeCompile=(l)=>{if(a)l.uniforms.m2lNoiseFrequency={value:C},l.vertexShader=l.vertexShader.replace("#include <common>",`#include <common>
varying vec2 m2lWorldXZ;`).replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
m2lWorldXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`);Object.assign(l.uniforms,{m2lKeep:{value:t},m2lOrigin:{value:new p(...r.origin)}}),Object.assign(l.uniforms,{m2lMaskExtent:{value:new p(...r.mask_extent??[1,1])},m2lMaskOrigin:{value:new p(...r.mask_origin??[0,0])},m2lUVScale:{value:r.uv_scale??1},m2lBaseScale:{value:new p(...r.base_scale??[1,1])}});for(let m=0;m<o.length;m++)if(l.uniforms[`m2lPhoto${m}`]={value:o[m]},l.uniforms[`m2lScale${m}`]={value:new p(...r.images[m].scale)},n[m]){l.uniforms[`m2lData${m}`]={value:n[m]};let s=r.images[m].properties??{normal_scale:1,roughness:1};l.uniforms[`m2lProperties${m}`]={value:new u(s.normal_scale,s.roughness,s.roughness_offset??0)}}if(l.fragmentShader=l.fragmentShader.replace("#include <map_pars_fragment>",`
      #include <map_pars_fragment>
      uniform sampler2D m2lKeep;
      uniform vec2 m2lOrigin;
      uniform vec2 m2lMaskExtent;
      uniform vec2 m2lMaskOrigin;
      uniform float m2lUVScale;
      uniform vec2 m2lBaseScale;
      ${a?ye:""}
      ${o.map((m,s)=>`uniform sampler2D m2lPhoto${s}; uniform vec2 m2lScale${s};`).join(`
`)}
      ${n.map((m,s)=>m?`uniform sampler2D m2lData${s}; uniform vec3 m2lProperties${s};`:"").join(`
`)}
      ${c?Re:""}
      ${c?"vec3 m2lNormal = vec3(0.0, 0.0, 1.0); float m2lGloss = 1.0;    // (without a map yet: the tile image's)":""}
    `).replace("#include <map_fragment>",`
      #ifdef USE_MAP
        // The original tile keeps its mesh UV; masks and photos take the whole tile's (kn5 v is negated).
        vec2 m2lTile = vMapUv / m2lUVScale;
        vec4 m2lWeights = texture2D(m2lKeep, (m2lTile + m2lMaskOrigin) / m2lMaskExtent);
        vec3 m2lColour = ${d}.rgb * m2lWeights.a;
        ${c?`m2lNormal = vec3(0.0, 0.0, m2lWeights.a);
        m2lGloss = m2lWeights.a;`:""}
        ${o.map((m,s)=>`m2lColour += ${r.images[s].variation?"m2lVary":"texture2D"}(m2lPhoto${s}, (m2lTile + m2lOrigin) * m2lScale${s}).rgb * m2lWeights.${i[s]};`).join(`
`)}
        ${c?o.map((m,s)=>n[s]?`
          vec4 m2lPacked${s} = ${r.images[s].variation?`m2lVaryData(m2lPhoto${s}, m2lData${s},`:`texture2D(m2lData${s},`} (m2lTile + m2lOrigin) * m2lScale${s});
          vec3 m2lNormal${s} = m2lPacked${s}.xyz * 2.0 - 1.0;
          m2lNormal${s}.xy *= m2lProperties${s}.x;
          m2lNormal += normalize(m2lNormal${s}) * m2lWeights.${i[s]};
          m2lGloss += (1.0 - clamp(m2lProperties${s}.z + m2lPacked${s}.a * m2lProperties${s}.y, 0.0, 1.0)) * m2lWeights.${i[s]};
        `:`
          m2lNormal += vec3(0.0, 0.0, m2lWeights.${i[s]});
          m2lGloss += ${k(r.images[s].properties).toFixed(8)} * m2lWeights.${i[s]};
        `).join(`
`):""}
        diffuseColor *= vec4(m2lColour, 1.0);
      #endif
    `),c)l.fragmentShader=l.fragmentShader.replace("#include <specularmap_fragment>","float specularStrength = m2lGloss;").replace("#include <normal_fragment_maps>",`mat3 m2lFrame = m2lTangentFrame(-vViewPosition, normal, vMapUv);
          normal = normalize(m2lFrame * normalize(m2lNormal));`)},e.customProgramCacheKey=()=>"map2lap-splat-8-"+Number(c)+Number(!!r.base_scale)+Number(!!r.base_variation)+i.map((l,m)=>l+Number(!!r.images[m].variation)+Number(!!n[m])+(c&&!n[m]?k(r.images[m].properties).toFixed(8):"")).join(""),e.needsUpdate=!0}var Re=`
  mat3 m2lTangentFrame(vec3 eye, vec3 normal, vec2 uv) {
    vec3 dx = dFdx(eye), dy = dFdy(eye);
    vec2 sx = dFdx(uv), sy = dFdy(uv);
    vec3 py = cross(dy, normal), px = cross(normal, dx);
    vec3 t = py * sx.x + px * sy.x, b = py * sx.y + px * sy.y;
    float length2 = max(dot(t, t), dot(b, b));
    float scale = length2 > 0.0 ? inversesqrt(length2) : 0.0;
    return mat3(t * scale, b * scale, normal);
  }
`,j=`
  float m2lHash(vec2 p) { return fract(sin(dot(p, vec2(0.317, 0.819))) * 43758.5453); }
  float m2lNoise(vec2 p) {
    vec2 cell = floor(p), f = fract(p);
    return mix(mix(m2lHash(cell), m2lHash(cell + vec2(1.0, 0.0)), f.x),
               mix(m2lHash(cell + vec2(0.0, 1.0)), m2lHash(cell + vec2(1.0)), f.x), f.y);
  }
`,C=1.6,ye=`
  varying vec2 m2lWorldXZ;
  uniform float m2lNoiseFrequency;
  ${j}
  vec4 m2lVary(sampler2D photo, vec2 uv) {
    float l = m2lNoise(m2lWorldXZ * m2lNoiseFrequency) * 8.0;
    float i = floor(l), f = fract(l);
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    vec4 a = textureGrad(photo, uv + sin(vec2(3.0, 7.0) * i), dx, dy);
    vec4 b = textureGrad(photo, uv + sin(vec2(3.0, 7.0) * (i + 1.0)), dx, dy);
    return mix(a, b, smoothstep(0.2, 0.8, f - 0.1 * dot(a - b, vec4(1.0))));
  }
  vec4 m2lVaryData(sampler2D photo, sampler2D dataMap, vec2 uv) {
    float l = m2lNoise(m2lWorldXZ * m2lNoiseFrequency) * 8.0;
    float i = floor(l), f = fract(l);
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    vec2 a = uv + sin(vec2(3.0, 7.0) * i), b = uv + sin(vec2(3.0, 7.0) * (i + 1.0));
    vec4 ca = textureGrad(photo, a, dx, dy), cb = textureGrad(photo, b, dx, dy);
    float weight = smoothstep(0.2, 0.8, f - 0.1 * dot(ca - cb, vec4(1.0)));
    return mix(textureGrad(dataMap, a, dx, dy), textureGrad(dataMap, b, dx, dy), weight);
  }
`,Ie=`
  ${j}
  void m2lVaryPair(sampler2D photo, sampler2D normals, vec2 at, vec2 uv, vec2 dx, vec2 dy, out vec3 colour, out vec2 normal) {
    float l = m2lNoise(at * ${C.toFixed(4)}) * 8.0;
    float i = floor(l), f = fract(l);
    vec2 a = uv + sin(vec2(3.0, 7.0) * i), b = uv + sin(vec2(3.0, 7.0) * (i + 1.0));
    vec4 ca = textureGrad(photo, a, dx, dy), cb = textureGrad(photo, b, dx, dy);
    float weight = smoothstep(0.2, 0.8, f - 0.1 * dot(ca - cb, vec4(1.0)));
    colour = mix(ca, cb, weight).rgb;
    normal = mix(textureGrad(normals, a, dx, dy).rg, textureGrad(normals, b, dx, dy).rg, weight);
  }
  void m2lVaryStacked(sampler2DArray photos, sampler2DArray normals, vec2 at, vec3 uv, vec2 dx, vec2 dy, out vec3 colour, out vec2 normal) {
    float l = m2lNoise(at * ${C.toFixed(4)}) * 8.0;
    float i = floor(l), f = fract(l);
    vec3 a = uv + vec3(sin(vec2(3.0, 7.0) * i), 0.0), b = uv + vec3(sin(vec2(3.0, 7.0) * (i + 1.0)), 0.0);
    vec4 ca = textureGrad(photos, a, dx, dy), cb = textureGrad(photos, b, dx, dy);
    float weight = smoothstep(0.2, 0.8, f - 0.1 * dot(ca - cb, vec4(1.0)));
    colour = mix(ca, cb, weight).rgb;
    normal = mix(textureGrad(normals, a, dx, dy).rg, textureGrad(normals, b, dx, dy).rg, weight);
  }
`;function Ue(e,t,o,r){e.onBeforeCompile=(n)=>{Object.assign(n.uniforms,{m2lBase:{value:t},m2lKeep:{value:o},m2lScale:{value:r}}),n.fragmentShader=n.fragmentShader.replace("#include <map_pars_fragment>",`
      #include <map_pars_fragment>
      uniform sampler2D m2lBase;
      uniform sampler2D m2lKeep;
      uniform float m2lScale;
    `).replace("#include <map_fragment>",`
      #ifdef USE_MAP
        vec4 m2lDetail = texture2D(map, vMapUv * m2lScale);
        vec4 m2lOriginal = texture2D(m2lBase, vMapUv);
        float m2lWeight = texture2D(m2lKeep, vMapUv).r;
        diffuseColor *= vec4(mix(m2lDetail.rgb, m2lOriginal.rgb, m2lWeight), 1.0);
      #endif
    `)},e.customProgramCacheKey=()=>"map2lap-colour-blend-1",e.needsUpdate=!0}function Be(e,t){e.onBeforeCompile=(o)=>{o.uniforms.m2lScale={value:new p(...t)},o.vertexShader=o.vertexShader.replace("#include <common>",`#include <common>
varying vec3 m2lPosition;`).replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
m2lPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`),o.fragmentShader=o.fragmentShader.replace("#include <common>",`#include <common>
varying vec3 m2lPosition;
uniform vec2 m2lScale;`).replace("#include <map_fragment>",`
        #ifdef USE_MAP
          diffuseColor *= texture2D(map, m2lPosition.xz * m2lScale);
        #endif
      `)},e.customProgramCacheKey=()=>"map2lap-world-colour-1",e.needsUpdate=!0}var Fe=256;function Ke(e,t){return`${Math.floor(e/256)},${Math.floor(t/256)}`}var Ye=(e)=>/^(?:rsl|rsh|rme|rfl|fbc|veg|pol|sol|tha|rgl|grv|bit|rtl|cop)_\d{2}_[0-2]$/.test(e),Ze=(e)=>e==="autumn"?2:e==="winter"?3:1;function _e(e,t,o=!1,r=!1,n=!1,i=!1){let a=e.userData.m2lSeason;if(a?.hook===e.onBeforeCompile){if(a.state!==t)a.state=t,e.needsUpdate=!0;return}let c=e.onBeforeCompile,h=e.customProgramCacheKey(),d={state:t,tree:o,deciduous:r,golden:n,roof:i,hook:c};e.onBeforeCompile=(l,m)=>{c.call(e,l,m),l.uniforms.m2lSeason=d.state,l.fragmentShader=l.fragmentShader.replace("#include <common>",`#include <common>
uniform float m2lSeason;`),l.fragmentShader=l.fragmentShader.replace("#include <alphatest_fragment>",`#include <alphatest_fragment>
      float m2lWood = ${o?"1.0":"0.0"};
      ${o?`#ifdef USE_MAP
        m2lWood = step(0.5, vMapUv.x) * step(0.5, vMapUv.y);
      #endif`:""}
      ${o&&r?"if (m2lSeason > 2.5 && m2lWood < 0.5) discard;":""}
      if (${i?"false":"true"} && m2lSeason > 1.5 && m2lSeason < 2.5) {
        float m2lGreen = smoothstep(0.01, 0.13, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
        float m2lBrightness = sqrt(max(0.01, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));
        vec3 m2lWarm = ${n?"vec3(0.68, 0.34, 0.025)":"vec3(0.55, 0.13, 0.02)"} * m2lBrightness;
        diffuseColor.rgb = mix(diffuseColor.rgb, m2lWarm, ${o?r?"1.0 - m2lWood":"0.0":"m2lGreen * 0.5"});
      }
    `),l.fragmentShader=l.fragmentShader.replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
      if (m2lSeason > 2.5) {
        float m2lUp = inverseTransformDirection(normal, viewMatrix).y;
        // Roof cover fades towards steep slopes; vertical edges and downward-facing undersides stay clear.
        float m2lSnow = smoothstep(${i?"0.1, 0.7":"-0.05, 0.6"}, m2lUp) * ${o?"0.85":"0.9"};
        ${!o&&!i?"m2lSnow *= smoothstep(0.015, 0.16, diffuseColor.g - min(diffuseColor.r, diffuseColor.b)) * 0.85 + 0.15;":""}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.94), m2lSnow);
      }
    `),l.fragmentShader=l.fragmentShader.replace("outgoingLight = m2lLinear;",`
      outgoingLight = m2lLinear;
      float m2lLevel = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
      float m2lVegetation = smoothstep(0.04, 0.3, (outgoingLight.g - min(outgoingLight.r, outgoingLight.b)) / max(m2lLevel, 0.0001));
      if (m2lSeason > 1.5 && m2lSeason < 2.5)
        outgoingLight = mix(outgoingLight, vec3(0.55, 0.13, 0.02) * sqrt(m2lLevel), m2lVegetation * 0.5);
      if (m2lSeason > 2.5) {
        float m2lCover = smoothstep(-0.05, 0.6, inverseTransformDirection(normal, viewMatrix).y) * (0.15 + m2lVegetation * 0.8);
        outgoingLight = mix(outgoingLight, vec3(0.86, 0.9, 0.94) * min(1.0, m2lLevel * 2.5), m2lCover);
      }
    `)},d.hook=e.onBeforeCompile,e.userData.m2lSeason=d,e.customProgramCacheKey=()=>h+`|m2l-season-2-${o}-${r}-${n}-${i}`,e.needsUpdate=!0}function qe(e,t){let o=e.userData.m2lSeason;return!!(o?.tree&&o.deciduous&&o.state.value>2.5&&t&&(t.x<0.5||t.y<0.5))}function je(e){let t=e.userData.m2lSeason;if(t)_e(e,t.state,t.tree,t.deciduous,t.golden,t.roof)}
export{N as Ei,Se as Fi,He as Gi,S as Hi,Q as Ii,be as Ji,Me as Ki,Fe as Li,Ke as Mi,Ye as Ni,Ze as Oi,_e as Pi,qe as Qi,je as Ri,$e as Si,k as Ti,Oe as Ui,Ae as Vi,Re as Wi,ye as Xi,Ie as Yi,Ue as Zi,Be as _i};
