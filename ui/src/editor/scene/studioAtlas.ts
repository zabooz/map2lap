import * as THREE from "three";

/** Shared lighting for the main camera and the off-screen views of the original models. */
export function lighting(night=false) {
  const sun=new THREE.DirectionalLight(night ? 0x9fadff : 0xfff8ec,night ? .34 : 2.1);
  sun.position.set(-2,4,3);
  return [sun,night ? new THREE.HemisphereLight(0xa6c1ff,0x6a7893,.35) : new THREE.HemisphereLight(0xe4f6ff,0xd4dedb,2.1)];
}

// Eight directions around the object at 0, 30, 60 and 90 degrees above the horizon.
// Each cached view has at least three texels per screen pixel at the transition.
const TILE=128,COLUMNS=8,ROWS=4;
const YAW_STEP=2*Math.PI/COLUMNS,TILT_STEP=Math.PI/2/(ROWS-1);
export const CACHE_PIXELS=TILE/3;

/** Height of a cached view in units of TILE. Zero keeps the original mesh. */
export function atlasScale(mesh:THREE.InstancedMesh) {
  // Rendering a full turn costs COLUMNS * ROWS copies. Keep simpler groups and transparent
  // objects (which need the correct depth order) on the normal instanced geometry path.
  const copies=mesh.instanceMatrix.count;
  const materials=Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  if (copies<=COLUMNS*ROWS || (mesh.geometry.index?.count ?? 0)*copies<=3*60000 ||
      materials.some(m=>m.transparent)) return 0;
  // A 64 × 256 portrait costs as much as a 128 × 128 square. Tilting a view leaves
  // its horizontal axis in XZ, so a quarter-radius cylinder fits at every angle.
  // Check the vertices, since a bounding box includes empty corners around a crown.
  const g=mesh.geometry,points=g.getAttribute("position");
  if (!g.boundingSphere) g.computeBoundingSphere();
  const {center,radius}=g.boundingSphere!,limit=(radius/4)**2;
  for (let i=0;i<points.count;i++) {
    if ((points.getX(i)-center.x)**2+(points.getZ(i)-center.z)**2>limit) return 1;
  }
  return 2;
}

/** Render the full indexed asset into a view atlas once. Preserve the pivot, so a change of
 * view never moves a trunk or the foundation of a house relative to its neighbours. */
export function studioAtlas(renderer:THREE.WebGLRenderer,source:THREE.InstancedMesh,night:boolean,scale:number) {
  const width=TILE/scale,height=TILE*scale,aspect=width/height;
  const target=new THREE.WebGLRenderTarget(width*COLUMNS,height*ROWS,{
    minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,
  });
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-COLUMNS*aspect/2,COLUMNS*aspect/2,ROWS/2,-ROWS/2,.1,3);
  camera.position.z=1.5;
  const mesh=new THREE.InstancedMesh(source.geometry,source.material,COLUMNS*ROWS);
  mesh.frustumCulled=false;
  scene.add(mesh,...lighting(night));
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const {center,radius}=mesh.geometry.boundingSphere!;
  const span=radius*2.15; // Leave an empty border for filtered texture samples.
  const unit=new THREE.Matrix4().makeScale(1/span,1/span,1/span)
    .multiply(new THREE.Matrix4().makeTranslation(-center.x,-center.y,-center.z));
  const transform=new THREE.Matrix4(),yaw=new THREE.Matrix4(),field=new THREE.Matrix4();
  for (let j=0;j<ROWS;j++) for (let i=0;i<COLUMNS;i++) {
    transform.makeRotationX(j*TILT_STEP).multiply(yaw.makeRotationY(-i*YAW_STEP))
      .multiply(unit).premultiply(field.makeTranslation((i+.5-COLUMNS/2)*aspect,j+.5-ROWS/2,0));
    mesh.setMatrixAt(j*COLUMNS+i,transform);
  }
  const previous=renderer.getRenderTarget();
  const colour=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha();
  try {
    renderer.setClearColor(0,0);
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
  } finally {
    renderer.setRenderTarget(previous);
    renderer.setClearColor(colour,alpha);
    mesh.dispose();
  }
  const geometry=new THREE.PlaneGeometry(aspect,1);
  const material=new THREE.ShaderMaterial({
    uniforms:{atlas:{value:target.texture},centre:{value:center},span:{value:span}},
    vertexShader:`
      uniform vec3 centre;
      uniform float span;
      varying vec2 sampleUV;
      void main() {
        vec3 base=(instanceMatrix*vec4(centre,1.)).xyz;
        vec3 eye=isOrthographic ? vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z) : cameraPosition-base;
        vec3 dir=normalize(eye*mat3(instanceMatrix));
        float column=floor(atan(dir.x,dir.z+1.e-7)/${YAW_STEP}+.5);
        float row=floor(asin(clamp(dir.y,0.,1.))/${TILT_STEP}+.5);
        float yaw=column*${YAW_STEP},tilt=row*${TILT_STEP};
        vec3 right=vec3(cos(yaw),0.,-sin(yaw));
        vec3 up=vec3(-sin(yaw)*sin(tilt),cos(tilt),-cos(yaw)*sin(tilt));
        vec3 local=centre+span*(position.x*right+position.y*up);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(local,1.);
        sampleUV=(vec2(mod(column,${COLUMNS}.),row)+uv)/vec2(${COLUMNS}.,${ROWS}.);
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      varying vec2 sampleUV;
      void main() {
        // Keep at least eight texels across each cell to avoid filtering into the next view.
        vec2 delta=fwidth(sampleUV)*vec2(${width*COLUMNS}.,${height*ROWS}.);
        vec4 pixel=textureLod(atlas,sampleUV,clamp(log2(max(delta.x,delta.y)),0.,${Math.log2(width/8)}.));
        if (pixel.a<.22) discard;
        gl_FragColor=vec4(pixel.rgb/pixel.a,1.);
        #include <colorspace_fragment>
      }`,
  });
  return {geometry,material,dispose(){ geometry.dispose(); material.dispose(); target.dispose(); }};
}
