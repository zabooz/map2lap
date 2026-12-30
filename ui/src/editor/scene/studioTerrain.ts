import * as THREE from "three";
import {MeshBVH} from "three-mesh-bvh";
import type {Shell} from "../../studio/designShells";
import {terrainWorker} from "../../studio/terrainStart";
import {visibleLayers,type LayerMask} from "../../studio/sceneryBatches";
import {hasSidewalk} from "../../studio/dress";
import {EDGE_LAYERS,type DesignLayer,type FastDesign} from "../../studio/fastDesign";
import type {TerrainOptions} from "../../studio/landscape";
import type {HeightMap} from "../../studio/measured/map";
import type {Resources} from "../../studio/files/resources";
import {groundLayers,photoMaterials,refinedGroups} from "./studioPhotos";
import {studioPaving,PAVING_SHADER} from "./studioPaving";
import {studioDetail,viewBox} from "./studioDetail";
import {applyHeights,uploadBrush} from "./studioSculpt";
import {grains,ROCK_SHADER,SIDE} from "../../studio/rockEdge";
import {partGeometry,roadFinish} from "./studioMaterials";
import {roadMarkings,sameScans,type RoadAppearance,type SectionScans} from "../../studio/roadSections";
import {visibleLines} from "../../studio/roadLook";
import type {MostLanes} from "../../studio/layout";
import type {Paving} from "../../studio/streetPaving";
import {courseFaces,courseFinishes,courseGuide} from "./studioSurface";
import {terrainGuide,type RoadGuide} from "../../studio/road";
import type {ReportRoad} from "../../studio/edgeState";
import type {RoadTile} from "../../studio/terrainSkin";
import type {CancelTerrain,NetJob,ObjectJob,PaintJob,StrewnObjects,TerrainJob,TerrainMesh,TerrainResult,Sown,Wild} from "../../studio/terrain.worker";
import {guestKey,type Guest} from "../../studio/objects/glbModel";
import {fetchGuests} from "../../studio/objects/modelStore";
import type {Picked} from "../../studio/objects/generated";
import type {Gone} from "../../studio/objects/generated";
import {studioPicker} from "./studioPicker";
import {settled,type ModelRef,type Objects} from "../../studio/objects/objects";
import type {Pace} from "./studioPace";
import {studioObjects,type OwnObjects} from "./studioObjects";
import type {ScatterOptions} from "../tools/scatter";
import type {Vec} from "../../studio/curves";
import {requests} from "../../studio/objects/requests";
import type {Strewn} from "../../studio/objects/useGroupBrush";
import {worlds} from "../../designCatalog";
import {brightness,landColours,PLANET_DETAIL,rimColours} from "../../studio/terrainPalette";
import {studioReveal} from "./studioReveal";
import {studioShells} from "./studioShells";
import {studioScenery} from "./studioScenery";
import {studioRoadLights} from "./studioRoadLights";
import {coat,PAINT_SHADER,studioGroundPaint} from "./studioGroundPaint";
import {SEASON_SHADER,seasonedGround} from "./studioSeason";
import {seasonNumber} from "./seasons";
import type {StudioSeason} from "../../studio/season";
import type {GroundStroke} from "../../studio/ground/strokes";
import {painter,relight,type Sculpted} from "../../studio/sculpt/painter";
import type {Relief} from "../../studio/sculpt/relief";
import {since,type SculptStroke} from "../../studio/sculpt/sculpt";
import {dampness} from "../../studio/songRules.json";
import {solid} from "../../studio/scenery";


/** Tileable detail at three real-world scales. Keep the shading stable when a bend moves. */
function grassDetail() {
  const map=new THREE.DataTexture(grains,SIDE,SIDE,THREE.RedFormat);
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

/** Warm grass on sunlit slopes, and exposed rock on steep cuts. It reaches the road as it is: a strip of another colour would look like a shoulder, with the grip of grass. */
function groundMaterial(detail:THREE.DataTexture,shade:THREE.DataTexture,paint:ReturnType<typeof studioGroundPaint>["uniforms"] & ReturnType<typeof studioPaving>["uniforms"]) {
  return new THREE.ShaderMaterial({
    uniforms:{...paint,front:{value:Infinity},back:{value:0},edge:{value:1},ink:{value:new THREE.Color()},detail:{value:detail},heights:{value:new THREE.Vector2()},plan:{value:false},night:{value:false},m2lSeason:{value:1},
      palette:{value:landColours().map(()=>new THREE.Color())},pattern:{value:0},
      tileCount:{value:0},metres:{value:new THREE.Vector4(1,1,1,1)},wallMetres:{value:0},wallDye:{value:new THREE.Vector3()},wallMean:{value:0},baseDye:{value:new THREE.Vector3()},baseMean:{value:0},
      soilR:{value:detail},soilG:{value:detail},soilB:{value:detail},soilA:{value:detail},wall:{value:detail},
      normalR:{value:detail},normalG:{value:detail},normalB:{value:detail},normalA:{value:detail},normalWall:{value:detail},
      shade:{value:shade},bounds:{value:new THREE.Vector4()},photoUV:{value:new THREE.Vector4()}},
    vertexShader:`
      attribute float verge;
      attribute vec4 weights;
      varying vec4 layers;
      varying vec3 p;
      varying vec3 n;
      varying vec2 vergeDistance;
      void main() {
        p=position;
        n=normal;
        vergeDistance=vec2(max(0.,verge),min(0.,verge));
        #ifdef WEIGHTS
          layers=weights;
        #else
          layers=vec4(0.);
        #endif
        // Use the road material's operation order on shared edge vertices.
        gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
        // The underside needs a few extra depth units when the entire track spans kilometres.
        if (verge<0.) gl_Position.z+=gl_Position.w*.000002;
      }`,
    fragmentShader:`
      uniform float front,back,edge;
      uniform vec3 ink;
      uniform sampler2D detail;
      uniform sampler2D shade;
      uniform sampler2D soilR,soilG,soilB,soilA,wall;
      uniform sampler2D normalR,normalG,normalB,normalA,normalWall;
      uniform int tileCount;
      uniform vec4 photoUV;
      uniform vec4 metres;
      uniform float wallMetres,wallMean,baseMean;
      uniform vec3 wallDye,baseDye;
      varying vec4 layers;
      uniform vec4 bounds;
      uniform vec3 palette[4];
      uniform int pattern;
      uniform vec2 heights;
      uniform bool plan;
      uniform bool night;
      varying vec3 p;
      varying vec3 n;
      varying vec2 vergeDistance;
      ${PAINT_SHADER}
      ${PAVING_SHADER}
      ${SEASON_SHADER}
      ${ROCK_SHADER}
      /** A scan in another colour, or in its own without a mean. */
      vec3 dyed(vec3 scan,vec3 dye,float mean) {
        return mean>0. ? dye*dot(scan,vec3(${brightness([1,0,0])},${brightness([0,1,0])},${brightness([0,0,1])}))/mean : scan;
      }
      vec3 stone(vec2 uv) { return dyed(texture2D(wall,uv).rgb,wallDye,wallMean); }
      void main() {
        // A multisampled pixel can be shaded outside its triangle. Extrapolating
        // the distance past the asphalt must never select the untextured bed.
        // Its negative component is identically zero on every land triangle.
        float d=vergeDistance.y<0. ? vergeDistance.y : max(0.,vergeDistance.x);
        if (d>front || d>=0. && d<back) discard;
        vec3 up=normalize(n);
        float level=clamp((p.y-heights.x)/heights.y,0.,1.);
        float meadows=texture2D(detail,p.xz/9200.).r;
        float grain=texture2D(detail,p.xz/710.).r;
        float flecks=texture2D(detail,p.xz/54.).r;
        vec3 relief=vec3(0.);
        float rock=1.-smoothstep(.59,.89,up.y+.12*(grain-.5));
        vec3 grass=mix(palette[0],palette[1],.52*level+.48*meadows);
        // Without a design the scans of its one ground and its rock follow further down.
        bool rocky=tileCount==0 && wallMetres>0. && d>=0.;
        vec3 colour=mix(grass,palette[2]*(.66+.7*grain),rocky ? 0. : rock);
        colour*=.87+.16*grain+.10*flecks;
        if (pattern==1) {
          float seam=abs(meadows+.13*(grain-.5)-.49);
          colour+=vec3(1.,.185,.018)*(1.-smoothstep(.0,.055,seam));
          colour+=vec3(.35,.22,.02)*(1.-smoothstep(.0,.013,seam));
        } else if (pattern==2) {
          vec2 ripple=p.xz*.19+grain*.8;
          float wave=sin(ripple.x)+sin(ripple.y)+sin(dot(ripple,vec2(.8,-.4)));
          colour+=vec3(.07,.18,.16)*(1.-smoothstep(.0,.35,abs(wave)));
        } else if (pattern==3) {
          vec2 joint=abs(fract(p.xz/26.)-.5);
          colour*=.8+.2*smoothstep(.0,.055,min(joint.x,joint.y));
        } else if (pattern==4) {
          colour*=.95+.08*sin(.9*p.y+meadows*12.+.075*p.x);
        }
        // The underside is bare earth.
        if (d<0.) colour=palette[3]*(.8+.24*flecks);
        if (tileCount<0 && d>=0.) {
          colour=sRGBTransferOETF(texture2D(soilR,p.xz*photoUV.xy+photoUV.zw)).rgb;
        } else if (tileCount>0 && d>=0.) {
          vec3 soil=sRGBTransferOETF(texture2D(soilR,p.xz/metres.r)).rgb;
          if (tileCount==4) {
            soil=soil*layers.r+sRGBTransferOETF(texture2D(soilG,p.xz/metres.g)).rgb*layers.g
              +sRGBTransferOETF(texture2D(soilB,p.xz/metres.b)).rgb*layers.b
              +sRGBTransferOETF(texture2D(soilA,p.xz/metres.a)).rgb*layers.a;
            // DirectX scans encode +U to the right and -V upwards. Keep the same metre scale
            // and weights as the diffuse photos rather than varying the slope material choice.
            vec2 bumps=texture2D(normalR,p.xz/metres.r).rg*layers.r+texture2D(normalG,p.xz/metres.g).rg*layers.g
              +texture2D(normalB,p.xz/metres.b).rg*layers.b+texture2D(normalA,p.xz/metres.a).rg*layers.a;
            relief.xz=(bumps*2.-1.)*vec2(1.,-1.);
          } else if (layers.a>0.) {
            soil=layers.rgb*mix(vec3(1.),soil,${PLANET_DETAIL});
          }
          float light=.82+.14*level+.21*meadows+.12*(grain-.5);
          colour=soil*light;
        }
        if (wallMetres>0. && d>=0.) {
          vec2 uvX=vec2(p.x*sign(up.z),-p.y)/wallMetres;
          vec2 uvZ=vec2(-p.z*sign(up.x),-p.y)/wallMetres;
          float axis=smoothstep(-.18,.18,abs(up.x)-abs(up.z));
          float steep=1.-smoothstep(rocky ? .6 : .51,rocky ? .76 : .72,up.y);
          vec3 face=mix(stone(uvX),stone(uvZ),axis);
          vec2 dx=texture2D(normalWall,uvX).rg*2.-1.,dz=texture2D(normalWall,uvZ).rg*2.-1.;
          vec3 bumps=mix(vec3(dx.x*sign(up.z),dx.y,0.),vec3(0.,dz.y,-dz.x*sign(up.x)),axis);
          if (rocky) {
            // From above on slopes and from the side on walls.
            // The ground is shifted from place to place as CSP does it in AC (kn5.ts, tilingFix), so its repeats do not show. Rock has shapes of
            // many metres, which that would cut up.
            vec2 px=dFdx(p.xz),py=dFdy(p.xz),flatter=texture2D(normalWall,p.xz/wallMetres).rg,blades;
            vec3 soil;
            m2lVaryPair(soilR,normalR,p.xz,p.xz/metres.r,px/metres.r,py/metres.r,soil,blades);
            flatter=(flatter*2.-1.)*vec2(1.,-1.);
            blades=(blades*2.-1.)*vec2(1.,-1.);
            face=mix(stone(p.xz/wallMetres),face,steep);
            bumps=mix(vec3(flatter.x,0.,flatter.y),bumps,steep);
            float share=rockShare(layers.g,p.xz),light=.82+.14*level+.21*meadows+.12*(grain-.5);
            soil=dyed(sRGBTransferOETF(vec4(soil,1.)).rgb,baseDye,baseMean)*light;
            colour=mix(soil,face,share);
            relief=mix(vec3(blades.x,0.,blades.y),bumps,share);
          } else {
            relief=mix(relief,bumps,steep);
            colour=mix(colour,face,steep);
          }
        }
        if (d>=0.) pave(p.xz,colour,relief);
        // Over ground and walls alike, and as bright as on the runoff beside it.
        if (d>=0.) paint(p.xz,1.,colour,relief);
        vec3 lit=normalize(up+relief-up*dot(relief,up));
        // Streets stay clear, as in AC.
        if (d>=0.) colour=mix(seasoned(colour,lit.y),colour,paved*(1.-painted));
        colour*=daylight(lit);
        colour*=1.-texture2D(shade,(p.xz-bounds.xy)/bounds.zw).r;
        if (night) {
          vec3 moonlight=colour*vec3(.19,.27,.46);
          colour=pattern==1 ? mix(moonlight,colour,smoothstep(.22,.55,colour.r-colour.g)) : moonlight;
        }
        if (plan) {
          float contour=p.y/5.;
          float pixel=max(fwidth(contour),.0001);
          float line=1.-smoothstep(.0,1.1,abs(fract(contour+.5)-.5)/pixel);
          colour*=1.-.33*line*smoothstep(.002,.012,pixel)*(1.-smoothstep(.2,.6,pixel));
        }
        if (d>=0.) colour=mix(colour,ink,.85*max(exp(-(front-d)/edge),back>0. ? exp(-(d-back)/edge) : 0.));
        gl_FragColor=vec4(colour,1.);
      }`,
  });
}

/** Expose a cut edge down to a common base, without sharing normals with the grass. Pure. */
function soilGeometry({positions,rim,hull,tint}:Pick<TerrainMesh,"positions"|"rim"|"hull"|"tint">,bottom:number) {
  if (hull) {
    const geometry=new THREE.BufferGeometry(),colours=new Float32Array(hull.position.length);
    const colour=hull.material.colour!.slice(0,3);
    for (let i=0;i<colours.length;i+=3) colours.set(colour,i);
    geometry.setAttribute("position",new THREE.BufferAttribute(hull.position,3));
    geometry.setAttribute("normal",new THREE.BufferAttribute(hull.normal,3));
    geometry.setAttribute("color",new THREE.BufferAttribute(colours,3));
    geometry.setIndex(new THREE.BufferAttribute(hull.indices,1));
    return geometry;
  }
  const pos=new Float32Array(rim.length*9), colours=rimColours(rim,tint);
  const indices=new Uint32Array(rim.length*12);
  for (let i=0;i<rim.length;i++) {
    const j=rim[i]*3, x=positions[j], y=positions[j+1], z=positions[j+2];
    pos.set([x,y,z, x,y-1.6,z, x,bottom,z],i*9);
    const a=3*i,b=3*((i+1)%rim.length);
    indices.set([a,a+1,b,b,a+1,b+1, a+1,a+2,b+1,b+1,a+2,b+2],i*12);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.BufferAttribute(pos,3));
  geometry.setAttribute("color",new THREE.BufferAttribute(colours,3));
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  geometry.computeVertexNormals();
  return geometry;
}

/** One local worker. Keep only the latest waiting gesture so long drags cannot build a backlog. */
export function studioTerrain(canvas:HTMLCanvasElement,renderer:THREE.WebGLRenderer,pace:Pace,changed:()=>void,failed:()=>void,render:()=>void,worker=terrainWorker(),
                              reportRoad?:ReportRoad) {
  const group=new THREE.Group(), detail=grassDetail();
  const scenery=studioScenery(renderer,pace), own=studioObjects(renderer,pace), strewn=studioScenery(renderer,pace);
  let sky:THREE.Texture|null=null;
  const road=new THREE.MeshPhongMaterial({side:THREE.DoubleSide,polygonOffset:true,polygonOffsetUnits:1});
  const finishes=[road];
  const glows=studioRoadLights();
  glows.bind(road);
  const marks=new THREE.Group(), lines=new THREE.Group(), whites=new Map<string,THREE.MeshLambertMaterial>();
  let drawnLines:{geometry:THREE.BufferGeometry|null;look:string;sections?:RoadAppearance["sections"]}={geometry:null,look:""};
  let tile:RoadTile|undefined,roadSections:SectionScans|undefined;
  /** Bring the lines to the drawn road. */
  function draw(geometry:THREE.BufferGeometry) {
    const request=waiting ?? last,style=visibleLines(tile,request?.paving,request?.lanes);
    const key=(tile?.pictures ? "picture" : "")+(style ? JSON.stringify(style) : "");
    const sections=request?.paving?.sections;
    if (drawnLines.geometry===geometry && drawnLines.look===key && drawnLines.sections===sections) return;
    drawnLines={geometry,look:key,sections};
    for (const mesh of lines.children) (mesh as THREE.Mesh).geometry.dispose();
    lines.clear();
    const {lap,gone}=geometry.userData;
    if (!geometry.userData.stations) return;
    const {details,strips}=roadMarkings(courseGuide(geometry),tile,request?.paving,request?.lanes,lap,gone);
    for (const part of details) lines.add(new THREE.Mesh(partGeometry(part),scenery.paints.finish(part.material)));
    for (const part of strips) {
      const {name,colour}=part.material;
      if (!whites.has(name)) whites.set(name,new THREE.MeshLambertMaterial({color:new THREE.Color().fromArray(colour!),side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4}));
      lines.add(new THREE.Mesh(partGeometry(part),whites.get(name)));
    }
  }
  let sources:TerrainResult["sources"]=[];
  group.add(glows.bulbs);
  let streets:Paving[]|undefined,strips:Shell[]=[];
  const {scans}=scenery.paints;
  // Loading a finer texture alone never changes the frame that fits the course.
  const resolution=studioDetail(render,failed);
  const paint=studioGroundPaint(changed),sideRoads=studioPaving();
  const baseMaterial=groundMaterial(detail,new THREE.DataTexture(),{...paint.uniforms,...sideRoads.uniforms});
  const top=new THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial|THREE.ShaderMaterial[]>(new THREE.BufferGeometry(),baseMaterial);
  function releasePhotos() {
    if (Array.isArray(top.material)) for (const material of top.material) if (material!==baseMaterial) material.dispose();
  }
  const soil=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  const lane=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshPhongMaterial({side:THREE.DoubleSide}));
  const shells=studioShells(scenery.paints);
  const verges=studioShells(scenery.paints,material=>coat(material,paint.uniforms),material=>seasonedGround(material,baseMaterial.uniforms.m2lSeason));
  marks.add(lines);
  group.add(top,soil,lane,marks,scenery.group,own.group,strewn.group,shells.group,verges.group);
  group.visible=false;
  /** The first land of a view forms out of a net, and so does the one of another design and the other one between the author's land and that
   * of a design. Any other edit replaces the land in sight at once. */
  let reveal:ReturnType<typeof studioReveal>;
  let netTurn=0;
  const veil=new THREE.Group();
  // The veil follows the switch. The land below it also has to be current before it can be seen or picked.
  veil.visible=false;
  const details:Record<string,string>={};
  function describe(values:Record<string,string>) {
    Object.assign(details,values);
    if (veil.visible) Object.assign(canvas.dataset,values);
  }
  function hide() {
    group.visible=veil.visible=false;
    for (const key of Object.keys(details)) delete canvas.dataset[key];
    delete canvas.dataset.reveal;
  }
  type Request={surface:RoadGuide;settings:TerrainOptions;memoryGb:number;design?:FastDesign;sculpt?:Relief;paving?:RoadAppearance;lanes?:MostLanes;heightMap?:HeightMap;resources?:Resources};
  let last:Request|null=null, waiting:Request|null=null, busy=false, paused=false, ticket=0, displayed=0;
  let vegetation=true;
  let layers:LayerMask[]=[],shadowPixels:Uint8Array=new Uint8Array(0);
  // Only fitted structures change the terrain boundary or the road-attached meshes.
  const layout=(d?:FastDesign)=>d?.roadside ?
    [d.world,!!d.hidden?.includes("pits"),!!d.hidden?.includes("tunnels"),!!d.hidden?.includes("gates"),
      ...EDGE_LAYERS.map(l=>!!d.hidden?.includes(l)),
      // The room for a barrier before a sidewalk depends on whether there is one.
      hasSidewalk(d.world) && !!d.hidden?.includes("barriers"),JSON.stringify(d.edges)].join() : undefined;
  function samePlacement(next:Request,prior=last) {
    return prior && prior.surface===next.surface && prior.heightMap===next.heightMap && prior.resources===next.resources && prior.settings===next.settings && prior.memoryGb===next.memoryGb && prior.sculpt===next.sculpt &&
      sameScans(prior.paving,next.paving,!!next.design) &&
      prior.design?.world===next.design?.world && prior.design?.seed===next.design?.seed &&
      prior.design?.density===next.design?.density && prior.design?.densityBase===next.design?.densityBase &&
      prior.design?.layerDensity===next.design?.layerDensity && layout(prior.design)===layout(next.design);
  }
  function showLayers() {
    const hidden=last?.design?.hidden ?? [];
    const off:DesignLayer[]=vegetation ? hidden : [...hidden,"vegetation"];
    const {count,trees}=visibleLayers([...layers,...own.shadows(shadowPixels.length)],shadowPixels,off);
    baseMaterial.uniforms.shade.value.needsUpdate=true;
    scenery.hide(off);
    if (now) wild.show(now,off.length ? i=>off.includes(now!.layers[i]!) : undefined);
    verges.hide(hidden);
    const lights=sources.filter(s=>!s.layer || !hidden?.includes(s.layer)).flatMap(s=>s.lights);
    const design=last?.design;
    const wet=design && worlds[design.world].road.wet;
    glows.update(lights,wet ? design?.world==="favelas" ? dampness : 1 : 0);
    describe({roadLights:String(lights.length),instances:String(count),trees:String(trees)});
    changed();
  }
  function send(next:Request,afterSkip=false) {
    const {surface,settings,memoryGb,design,sculpt,paving,lanes,heightMap,resources}=next;
    // The design also selects soil masks and forest clearings with Roadside off.
    const reuse=!afterSkip && last && last.design?.world===design?.world && surface===last.surface && sculpt===last.sculpt && last.settings.width===settings.width &&
      last.heightMap===heightMap && last.resources?.scenery===resources?.scenery && ("widthEdited" in last.settings && last.settings.widthEdited)===("widthEdited" in settings && settings.widthEdited) &&
      ("enabled" in last.settings ? last.settings.form : null)===("enabled" in settings ? settings.form : null) &&
      (settings.form!=="favelas" || last.settings.seed===settings.seed) &&
      layout(last.design)===layout(design);
    const guide=reuse ? undefined : terrainGuide(surface);
    // A skipped or superseded result and a temporary subdivision have no common
    // vertex numbering with the view. Only a height edit can use its existing mesh.
    const stroke=!afterSkip && displayed===ticket && last && sculpted && last.sculpt!==sculpt &&
      samePlacement({...next,sculpt:last.sculpt}) ? Uint32Array.from(hand?.touched() ?? []) : undefined;
    worker.postMessage({ticket:++ticket,stroke,net:reveal?.waits ? {grid:reveal.grid,turn:netTurn} : undefined,
      heightMap:last?.heightMap===heightMap ? undefined : heightMap ?? null,resources,surface:guide,settings,memoryGb,design,sculpt,paving,lanes} satisfies TerrainJob);
    top.visible=soil.visible=true;
    last=next;
    busy=true;
  }
  /** The author's objects, as the view was last asked to show them. placed: hears which of them are hidden. */
  type Furnish={previewOf?:object;objects:Objects|undefined;gone:Gone|undefined;placed:(hidden:ReadonlySet<number>,missing:string[],landscape:number)=>void};
  let wanted:Furnish|null=null, sent:Furnish|null=null, asked=0, answered=0;
  const lent=new Map<string,Guest>();
  /** The models that the worker does not have yet. */
  async function lend(refs:readonly ModelRef[]=[]) {
    let guests:Guest[];
    try { guests=await fetchGuests({models:[...refs],rows:[]}); }
    catch { guests=refs.map(m=>lent.get(m.id) ?? {...m,metres:1,anchor:[0,0,0],solid:false,building:false}); }
    const fresh=guests.filter(g=>lent.get(g.id)!==g);
    for (const guest of fresh) lent.set(guest.id,guest);
    return fresh;
  }
  /** Ask for them once the last answer is in and all models are here, so a drag never builds up a queue. */
  async function furnish() {
    if (asked!==answered || !wanted) return;
    sent=wanted;
    const {objects,gone}=wanted, turn=++asked;
    describe({objects:"pending"});
    const fresh=await lend(objects?.models);
    if (closed) return;
    worker.postMessage({objects,gone,guests:fresh,turn} satisfies ObjectJob);
  }
  let closed=false;
  function endReveal() {
    reveal?.dispose();
    reveal=undefined;
    netTurn++;
    delete canvas.dataset.reveal;
  }
  function prepareNet({surface,settings}:Request,before?:TerrainOptions) {
    endReveal();
    reveal=studioReveal(canvas,surface,settings,before && group.visible ? {land:top.geometry,settings:before} : undefined);
    if (reveal) veil.add(reveal.mesh);
  }
  function cover() {
    if (!reveal?.waits) return;
    // A visible brush edit needed no net. Sample just that grid on the next visit.
    if (!reveal.shaped) worker.postMessage({grid:reveal.grid,turn:netTurn} satisfies NetJob);
    reveal.cover();
  }
  type Stroke={path:readonly Vec[];options:ScatterOptions;models:readonly ModelRef[]};
  const strokes=requests<Stroke,Strewn>((job,turn)=>{ void (async ()=>{
    const {path,options,models}=job, fresh=await lend(models);
    if (closed) return;
    worker.postMessage({strew:{path,options,off:last?.design?.hidden},guests:fresh,turn} satisfies PaintJob);
  })(); });
  const showStrewn=(on:boolean)=>{ strewn.group.visible=on; if (!on) describe({strewn:"0"}); changed(); };
  /** The plants of a stroke. Those of one that was dropped meanwhile stay out of view. */
  function sprouted({turn,objects,limited,packet,models,shapes,scans:pictures}:StrewnObjects) {
    strewn.load(models,pictures,undefined,shapes);
    const wantedStill=strokes.expects(turn);
    if (wantedStill) { strewn.place(packet); strewn.hide(vegetation ? [] : ["vegetation"]); describe({strewn:String(objects.rows.length)}); showStrewn(true); }
    strokes.answer(turn,{objects,limited,gone:objects.models.filter(m=>lent.get(m.id) && !lent.get(m.id)!.glb).map(m=>lent.get(m.id)!.name)});
    if (!objects.rows.length) strokes.release();
  }
  let report={hidden:new Set<number>() as ReadonlySet<number>,missing:[] as string[]};
  const tell=()=>wanted?.placed(vegetation ? report.hidden : new Set([...report.hidden,...own.plantIds]),report.missing,now?.turn ?? 0);
  /** What the design placed, for clicking. */
  let now:Wild|null=null, clearing:Sown|undefined;
  const wild=studioPicker();
  group.add(wild.lines);
  function sow({packet,layers:masks,shadows,sources:lit,wild:next}:Sown) {
    clearing=undefined;
    const {pixels,width,height}=shadows, {shade}=baseMaterial.uniforms;
    shade.value.dispose();
    const map=new THREE.DataTexture(pixels,width,height,THREE.RedFormat);
    map.magFilter=map.minFilter=THREE.LinearFilter;
    layers=masks; sources=lit; shadowPixels=pixels; shade.value=map;
    scenery.place(packet);
    const other=now?.turn!==next.turn;
    now=next;
    if (other) tell();
  }
  function furnished(data:OwnObjects) {
    // A terrain rebuild can answer an earlier turn again. Only the matching
    // answer frees the worker to take the latest edit.
    if (data.turn!==asked) { own.defer(data); return; }
    answered=asked;
    const pending=sent!==wanted;
    if (pending) {
      // Keep a drag moving even when the pointer outruns the worker. After
      // release or Undo its old positions must never replace the hit targets.
      const moving=!!sent?.previewOf;
      void furnish();
      if (!moving) { own.defer(data); return; }
    }
    if (clearing) sow(clearing);
    own.show(data);
    // Only now the plants of the last stroke are drawn as the author's.
    if (strokes.resting && !pending) { showStrewn(false); strokes.release(); }
    if (shadowPixels.length) showLayers();
    const hidden=new Set([...data.ids].filter((_,i)=>data.hidden[i]));
    report={hidden,missing:[...lent.values()].filter(g=>!g.glb && data.names.includes(guestKey(g.id))).map(g=>g.name)};
    tell();
    if (!pending) describe({objects:String(own.count)});
    changed();
  }
  worker.onmessage=({data}:MessageEvent<TerrainResult|{skipped:true}|{risen:Float32Array;turn:number}|{own:OwnObjects}|{sown:Sown}|{strewn:StrewnObjects}|null>)=>{
    if (!data) { failed(); return; }
    if ("skipped" in data) {
      // The first drag may still be in progress. Keep last for its height map,
      // but require a new cut even if Escape restores exactly the same road.
      if (!waiting) { busy=false; return; }
      const next=waiting;
      waiting=null;
      paused=false;
      send(next,true);
      return;
    }
    if ("risen" in data) { if (data.turn===netTurn) { reveal?.rise(data.risen); changed(); } return; }
    if ("own" in data) { furnished(data.own); return; }
    if ("strewn" in data) { sprouted(data.strewn); return; }
    // A clearing arrives just before its placement. Keep them together even
    // when the next edit needs the same clearing and the worker omits it.
    if ("sown" in data) { if (!busy) clearing=data.sown; return; }
    paused=false;
    // The worker sends each model once. Retain the assets even when a newer edit supersedes this frame.
    if (data.reset) {
      resolution.clear();
      shells.clear();
      verges.clear();
      scenery.reset();
    }
    scenery.load(data.models,data.scans,data.sky,data.shapes);
    resolution.load(scans,data.levels);
    if (data.sideRoads!==undefined) {
      sideRoads.update(data.sideRoads?.mask ?? null);
      paint.pavement(data.sideRoads?.scan ?? null)?.catch(failed);
    }
    wild.learn(data.shapes,data.models);
    if (data.verges) {
      verges.update(data.verges);
      strips=data.verges.filter(v=>v.paintable || solid(v));
      describe({verges:String(data.verges.length)});
    }
    // A queued density edit can reuse this exact shell even if this landscape is superseded.
    if (data.shells) {
      shells.update(data.shells);
      describe({shells:String(data.shells.filter(s=>s.collision).length)});
    }
    if (waiting) {
      const next=waiting;
      waiting=null;
      if (!samePlacement(next)) { send(next); return; }
      last=next;
    }
    // Another dab may have split the visible triangles while this job was running.
    if ("patch" in data && displayed!==ticket-1) { send(last!,true); return; }
    if (data.report && last) reportRoad?.(last.surface,data.report);
    sky=data.sky ? scans.get(data.sky) ?? null : null;
    describe({sky:data.sky ?? "daylight"});
    roadFinish(road,scans,data.road);
    tile=data.road;
    roadSections=data.roadSections;
    streets=data.road?.variants ? data.streets : undefined;
    const variants:RoadTile[]=data.road?.pictures?.map(p=>({texture:p.texture ?? "",metres:1,normal:p.normalMap})) ??
      ((streets || roadSections) && data.road?.variants || []).map(t=>({...t,span:data.road?.span,wet:data.road?.wet}));
    const photos=data.road?.pictures?.length ?? 0;
    variants.push(...roadSections?.tiles ?? []);
    while (finishes.length>1+variants.length) {
      const old=finishes.pop()!;
      roadFinish(old,new Map());
      old.dispose();
    }
    variants.forEach((tile,i)=>{
      const material=finishes[i+1] ??= new THREE.MeshPhongMaterial({side:THREE.DoubleSide,polygonOffset:true,polygonOffsetUnits:1});
      glows.bind(material);
      roadFinish(material,scans,tile,i<photos);
    });
    lane.visible=!!data.lane;
    lane.geometry.dispose();
    lane.geometry=new THREE.BufferGeometry();
    if (data.lane) {
      const {position,normal,uv,indices}=data.lane;
      lane.geometry.setAttribute("position",new THREE.BufferAttribute(position,3));
      lane.geometry.setAttribute("uv",new THREE.BufferAttribute(uv,2));
      lane.geometry.setAttribute("normal",new THREE.BufferAttribute(normal,3));
      lane.geometry.setIndex(new THREE.BufferAttribute(indices,1));
      const pit=data.road?.pit ?? "pit";
      lane.material.map=scans.get(pit)!;
      lane.material.map.colorSpace=THREE.SRGBColorSpace;
      lane.material.normalMap=scans.get(pit+"_nm") ?? null;
      lane.material.normalScale.set(1,-1);
    }
    const world=last?.design?.world ?? "plain";
    const under=live && hand?.relief();
    let geometry=top.geometry;
    if ("patch" in data) {
      if (under) redraw(hand!.show(drawn));
      applyHeights(geometry,data.patch);
    } else {
      geometry=new THREE.BufferGeometry();
      geometry.setAttribute("position",new THREE.BufferAttribute(data.positions,3));
      geometry.setAttribute("verge",new THREE.BufferAttribute(data.distances,1));
      const layers=groundLayers(baseMaterial,data.weights,data.tint);
      if (layers) geometry.setAttribute("weights",layers);
      geometry.setIndex(new THREE.BufferAttribute(data.triangles,1));
      geometry.setAttribute("normal",new THREE.BufferAttribute(data.normal,3));
      releasePhotos();
      top.material=photoMaterials(baseMaterial,scans,geometry,data.photos,data.tileEnds);
      top.geometry.dispose();
      top.geometry=geometry;
      ({sculpted}=data);
    }
    geometry.boundingBox=viewBox(data.box);
    geometry.boundingSphere=geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
    const {min,max}=geometry.boundingBox;
    const uniforms=baseMaterial.uniforms;
    const {base}=data.skin ?? {},tiles=base ? [base] : data.skin?.layers ?? [];
    uniforms.tileCount.value=base ? 0 : tiles.length;
    const normalMaps=[uniforms.normalR,uniforms.normalG,uniforms.normalB,uniforms.normalA];
    [uniforms.soilR,uniforms.soilG,uniforms.soilB,uniforms.soilA].forEach((sampler,i)=>{
      normalMaps[i].value=scans.get(tiles[i]?.normal ?? "") ?? detail;
      // The runoff shares the exact same diffuse scan. Sample it in linear
      // space for both materials, then match the terrain palette's display RGB.
      sampler.value=scans.get(tiles[i]?.texture) ?? detail;
      if (sampler.value!==detail) sampler.value.colorSpace=THREE.SRGBColorSpace;
      uniforms.metres.value.setComponent(i,tiles[i]?.metres ?? 1);
    });
    uniforms.normalWall.value=scans.get(data.skin?.cliff?.normal ?? "") ?? detail;
    uniforms.wallMetres.value=data.skin?.cliff?.metres ?? 0;
    uniforms.wall.value=data.skin?.cliff ? scans.get(data.skin.cliff.texture)! : detail;
    uniforms.heights.value.set(min.y,Math.max(15,max.y-min.y));
    const settings=last?.settings;
    for (const [dye,colour,mean] of [[data.skin?.cliff?.dye,uniforms.wallDye,uniforms.wallMean],[base?.dye,uniforms.baseDye,uniforms.baseMean]] as const) {
      if (dye) colour.value.fromArray(dye.colour).divideScalar(255);
      mean.value=dye ? dye.mean/255 : 0;
    }
    landColours(last?.design?.world,settings && !("enabled" in settings) ? settings : undefined).forEach((colour,i)=>uniforms.palette.value[i].setHex(colour,THREE.LinearSRGBColorSpace));
    const pattern=world==="plain" ? undefined : worlds[world].terrain.pattern;
    uniforms.pattern.value=pattern ? {lava:1,ocean:2,city:3,desert:4}[pattern] : 0;
    uniforms.bounds.value.set(min.x,min.z,max.x-min.x,max.z-min.z);
    sow(data);
    resolution.terrain(geometry,top.material,data.photoBounds);
    displayed=ticket;
    // A stroke that is still under the mouse goes on over the new land.
    hand=undefined;
    light=undefined;
    drawn=last?.sculpt ?? untouched;
    if (under) redraw(brush()?.show(under));
    // Finished land has no cut edge. A drawn rim follows its new minimum height.
    if (!("patch" in data) || data.rim.length) {
      soil.geometry.dispose();
      const {position,weights}=geometry.attributes;
      soil.geometry=soilGeometry("patch" in data ? {positions:position.array as Float32Array,rim:data.rim,hull:undefined,
        tint:weights?.normalized ? weights.array as Uint8Array<ArrayBuffer> : undefined} : data,min.y-6);
    }
    group.visible=veil.visible;
    cover();
    busy=false;
    describe({terrain:"ready",design:world,memoryGb:String(last!.memoryGb)});
    showLayers();
  };
  worker.onerror=failed;
  /** The brush works on the land in sight. The worker returns the same land with more vertices where it needs them, and sets the trees on it. drawn: the
   * map that this land came with. laid: how much of the growing stroke is in it. */
  const untouched:Relief={tiles:{}};
  let sculpted:Sculpted|undefined, drawn=untouched, live:SculptStroke["path"]|null=null, laid={dabs:0,seconds:0};
  let hand:ReturnType<typeof painter>|undefined, light:ReturnType<typeof relight>|undefined;
  function brush() {
    const {position,normal}=top.geometry.attributes;
    if (!hand && position && sculpted) {
      const index=top.geometry.getIndex()!.array;
      hand=painter(sculpted,position.array as Float32Array,index,drawn);
      light=relight(position.array as Float32Array,normal.array as Float32Array,index,hand.adjacent);
    }
    return hand;
  }
  /** Take over the finer land under the brush. What a vertex holds besides its place is the mean of both ends of the edge that it halves. */
  function refine(finer?:ReturnType<NonNullable<typeof hand>["refine"]>) {
    if (!finer) return;
    displayed=-1;
    const old=top.geometry,geometry=new THREE.BufferGeometry(),{positions,triangles,parents}=finer,total=positions.length/3,start=total-parents.length/2;
    geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
    geometry.setIndex(new THREE.BufferAttribute(triangles,1));
    refinedGroups(old,geometry,finer.sources);
    for (const [name,{array,itemSize:n,normalized}] of Object.entries(old.attributes as Record<string,THREE.BufferAttribute>)) if (name!=="position") {
      const next=new (array.constructor as new(length:number)=>typeof array)(total*n);
      next.set(array);
      for (let i=start;i<total;i++) for (let c=0;c<n;c++) next[n*i+c]=(next[n*parents[2*(i-start)]+c]+next[n*parents[2*(i-start)+1]+c])/2;
      geometry.setAttribute(name,new THREE.BufferAttribute(next,n,normalized));
    }
    geometry.boundingBox=old.boundingBox;
    geometry.boundingSphere=old.boundingSphere;
    old.dispose();
    top.geometry=geometry;
    light=relight(positions,geometry.attributes.normal.array as Float32Array,triangles,hand?.adjacent);
    redraw(new Set([...parents,...Array.from({length:total-start},(_,i)=>start+i)]));
  }
  function redraw(moved?:Set<number>) {
    if (!moved?.size || !light) return;
    uploadBrush(top.geometry,moved,light(moved));
    resolution.sculpt(top.geometry,moved);
  }
  /** What rays meet besides the land that a brush can shape: the strips beside the road, under which there is no land, and in space the deck.
   * Built when it is first asked for. */
  let picked:{key:unknown;tree:MeshBVH|null}|undefined;
  function pick(ray:THREE.Ray) {
    if (!group.visible) return null;
    const under=brush(), key=under ? strips : top.geometry;
    if (picked?.key!==key) {
      const parts:{position:ArrayLike<number>;indices:ArrayLike<number>}[]=strips.flatMap(shell=>shell.parts);
      if (!under) parts.push({position:top.geometry.getAttribute("position").array,indices:top.geometry.getIndex()!.array});
      const position=new Float32Array(parts.reduce((n,p)=>n+p.position.length,0)),triangles=new Uint32Array(parts.reduce((n,p)=>n+p.indices.length,0));
      let vertex=0,corner=0;
      for (const part of parts) {
        position.set(part.position,vertex);
        for (let i=0;i<part.indices.length;i++) triangles[corner++]=part.indices[i]+vertex/3;
        vertex+=part.position.length;
      }
      const geometry=new THREE.BufferGeometry().setAttribute("position",new THREE.BufferAttribute(position,3));
      geometry.setIndex(new THREE.BufferAttribute(triangles,1));
      picked={key,tree:corner ? new MeshBVH(geometry) : null};
    }
    const far=under?.cast(ray.origin.toArray(),ray.direction.toArray()) ?? Infinity, other=picked!.tree?.raycastFirst(ray,THREE.DoubleSide);
    if (other && other.distance<far) return other.point;
    return far<Infinity ? ray.at(far,new THREE.Vector3()) : null;
  }
  /** Water and the cut edge span the whole land and have no distance to the road. They come last. */
  function conceal(on:boolean) {
    soil.visible=!on;
    for (const mesh of verges.group.children as THREE.Mesh[]) if ((mesh.material as THREE.Material).name.endsWith("_water"))
      mesh.visible=!on && !last?.design?.hidden?.includes(mesh.userData.layer);
  }
  return {
    group,top,pick,own,wild,veil,
    get shown() { return veil.visible; },
    show(on:boolean) {
      if (!on) { hide(); return; }
      if (veil.visible) return;
      veil.visible=true;
      group.visible=!busy;
      Object.assign(canvas.dataset,details);
      if (!reveal && last) prepareNet(waiting ?? last);
      if (reveal) {
        reveal.restart();
        if (!busy) cover();
        canvas.dataset.reveal=reveal.stage;
      }
    },
    vegetation(show:boolean) {
      if (vegetation===show) return;
      vegetation=show;
      own.vegetation(show);
      strewn.hide(show ? [] : ["vegetation"]);
      if (details.objects && details.objects!=="pending") describe({objects:String(own.count)});
      if (shadowPixels.length) showLayers();
      tell();
    },
    withoutVegetation(ids:readonly number[]) {
      const keep=new Set(ids);
      for (const id of own.plantIds) keep.delete(id);
      if (now && ids.some(id=>id<0)) now.layers.forEach((l,i)=>{ if (l==="vegetation") keep.delete(now!.ids[i]); });
      return [...keep];
    },
    /** The net while it stands in for the land, to fit the camera to. */
    get net() { return veil.visible && reveal?.waits ? reveal.geometry : undefined; },
    /** One frame of the land coming into sight. False once it is all there. */
    reveal(now:number,ready=true) {
      if (!veil.visible || !reveal?.mesh.visible) return false;
      const {front,back,edge,ink}=baseMaterial.uniforms, on=reveal.step(now,ready), {shown,bare}=reveal;
      front.value=on ? shown.to : Infinity;
      back.value=on ? shown.from : 0;
      edge.value=reveal.edge;
      ink.value.copy(reveal.ink);
      scenery.bare(on ? bare : undefined);
      own.bare(on ? bare : undefined);
      conceal(on);
      if (on) canvas.dataset.reveal=reveal.stage;
      else { reveal.mesh.visible=false; delete canvas.dataset.reveal; }
      return on;
    },
    /** What the author would take up: the models of generated objects and how they stand. Those of an earlier landscape are left out. */
    picked(ids:readonly number[]):(Picked & {number:number})[] {
      return ids.flatMap(number=>{
        const i=now?.ids.indexOf(number) ?? -1;
        if (i<0) return [];
        const [x,,y,yaw,scale]=now!.poses.subarray(5*i,5*i+5);
        return [{number,id:now!.models[i],pose:settled({x,y,turn:yaw*180/Math.PI,raise:now!.raise[i],scale,panel:now!.panels?.get(i)})}];
      });
    },
    /** The generated objects at a place that a test accepts, but those of a layer that is switched off. */
    wildAt(inside:(p:{x:number;y:number})=>boolean) {
      const off=last?.design?.hidden;
      return now ? [...now.ids].filter((_,i)=>(vegetation || now!.layers[i]!=="vegetation") && !off?.includes(now!.layers[i]!) && inside({x:now!.poses[5*i],y:now!.poses[5*i+2]})) : [];
    },
    objects(objects:Objects|undefined,gone:Gone|undefined,placed:Furnish["placed"],previewOf?:object) {
      if (wanted?.objects===objects && wanted?.gone===gone) {
        if (wanted) { wanted.placed=placed; wanted.previewOf=previewOf; }
        else wanted={objects,gone,placed,previewOf};
        return;
      }
      // Escape can be followed by another drag from the same saved layout.
      if (sent?.previewOf!==previewOf) sent=null;
      wanted={objects,gone,placed,previewOf};
      void furnish();
    },
    strew(stroke:Stroke,keep:boolean) { return strokes.ask(stroke,keep); },
    /** Take the plants of the brush out of view, but for those of a finished stroke that the author's objects do not show yet. all: those as well. */
    unstrew(all=false) {
      const open=strokes.unfinished;
      strokes.drop(all);
      if (all || !strokes.resting && !strokes.unfinished) showStrewn(false);
      if (all) strokes.release();
      return open;
    },
    follow(camera:THREE.PerspectiveCamera|THREE.OrthographicCamera,time?:number) {
      pace.short=false;
      resolution.follow(camera,renderer.domElement.height);
      const moving=scenery.follow(camera,time);
      const swaying=strewn.group.visible && strewn.follow(camera,time);
      return own.follow(camera,time) || swaying || moving;
    },
    rename:scenery.paints.rename,
    night(value:boolean) {
      baseMaterial.uniforms.night.value=value;
      paint.uniforms.paintDay.value=!value;
      scenery.night(value);
      own.night(value);
      strewn.night(value);
      glows.night(value);
    },
    season(value:StudioSeason) {
      const season=baseMaterial.uniforms.m2lSeason.value=seasonNumber(value);
      for (const plants of [scenery,own,strewn]) plants.season(season);
    },
    get sky() { return sky; },
    /** The painted lines of a road that has no design's picture. */
    lines,
    road(geometry:THREE.BufferGeometry) {
      const meta=geometry.userData;
      glows.selected.set(meta.selectedVertices ?? [0,0]);
      draw(geometry);
      const pictures=tile?.pictures && courseFaces(geometry)?.picture ? tile.pictures : undefined;
      if (meta.streets!==streets || meta.pictured!==!!pictures || meta.roadSections!==roadSections) {
        geometry.clearGroups();
        if ((streets || pictures || roadSections) && meta.stations) for (const {start,count,finish} of courseFinishes(geometry,streets ?? [],pictures,roadSections)) {
          geometry.addGroup(start,count,finish);
        }
        meta.streets=streets;
        meta.roadSections=roadSections;
        meta.pictured=!!pictures;
      }
      if (pictures) resolution.course(geometry,finishes);
      describe({paving:String(new Set(geometry.groups.map(g=>g.materialIndex)).size || 1)});
      return streets || pictures || roadSections ? finishes : road.map ? road : null;
    },
    /** Place and colour of each lamp that the design shows. */
    /** Show the strokes of the texture brush. */
    paint(strokes:readonly GroundStroke[]) { if (paint.update(strokes)) changed(); },
    /** Lay what is new of a growing stroke. With null the land goes back to the map of the layout, which also shows an undo at once. The caller draws. */
    sculpt(stroke:SculptStroke|null) {
      if (stroke) {
        if (live!==stroke.path) { live=stroke.path; laid={dabs:0,seconds:0}; }
        const next={...stroke,path:since(stroke.path,laid)},under=brush();
        refine(under?.refine(next));
        redraw(under?.lay(next));
        return;
      }
      live=null;
      const map=(waiting ?? last)?.sculpt ?? untouched;
      if (sculpted && (hand?.relief() ?? drawn)!==map) redraw(brush()?.show(map));
    },
    /** The map with all that was laid. */
    shaped:()=>sculpted ? hand?.relief() ?? drawn : null,
    plan(value:boolean) { baseMaterial.uniforms.plan.value=value; shells.group.visible=marks.visible=!value; },
    /** Stop only a first cut hidden by Layout. A click leaves the road intact. */
    moving(surface:RoadGuide) {
      if (displayed || !busy || paused || waiting || last?.surface===surface) return;
      paused=true;
      worker.postMessage({cancelTerrain:ticket} satisfies CancelTerrain);
    },
    update(surface:RoadGuide,settings:TerrainOptions,memoryGb:number,design?:FastDesign,sculpt?:Relief,paving?:RoadAppearance,lanes?:MostLanes,heightMap?:HeightMap,resources?:Resources) {
      const next={surface,settings,memoryGb,design,sculpt,paving,lanes,heightMap,resources};
      const prior=waiting ?? last, before=prior?.settings;
      if (!paused && samePlacement(next,prior)) {
        if (waiting) waiting=next;
        else {
          last=next;
          if (!busy && (prior!.design?.hidden!==design?.hidden || prior!.paving!==paving)) showLayers();
        }
        return;
      }
      if (!veil.visible || !before || "enabled" in before!=="enabled" in settings || prior!.design?.world!==design?.world)
        prepareNet(next,before);
      else if (!reveal?.mesh.visible) endReveal();
      describe({terrain:"pending"});
      if (busy) {
        if (!waiting && !paused && !veil.visible) worker.postMessage({cancelTerrain:ticket} satisfies CancelTerrain);
        waiting=next;
      } else {
        send(next,paused);
        paused=false;
      }
    },
    dispose() {
      closed=true;
      endReveal();
      hide();
      veil.removeFromParent();
      own.dispose();
      strewn.dispose();
      strokes.drop(true);
      wild.dispose();
      worker.onmessage=worker.onerror=null;
      worker.terminate();
      glows.dispose();
      paint.dispose();
      sideRoads.dispose();
      group.removeFromParent();
      detail.dispose();
      baseMaterial.uniforms.shade.value.dispose();
      shells.clear();
      verges.clear();
      resolution.clear();
      scenery.dispose();
      top.geometry.dispose();
      releasePhotos();
      baseMaterial.dispose();
      lane.geometry.dispose();
      lane.material.dispose();
      for (const material of finishes) { roadFinish(material,new Map()); material.dispose(); }
      for (const mesh of lines.children) (mesh as THREE.Mesh).geometry.dispose();
      for (const material of whites.values()) material.dispose();
      soil.geometry.dispose();
      soil.material.dispose();
    },
  };
}
