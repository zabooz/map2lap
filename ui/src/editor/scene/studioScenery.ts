import {studioSingles} from "./studioSingles";
import * as THREE from "three";
import type {Scans} from "../../studio/pictures";
import {animate,effect,lampPlaces,socketPoint,type Effect,type Light} from "../../studio/designEffects";
import type {InstanceBatch,InstanceCell,SceneryPacket} from "../../studio/sceneryBatches";
import type {DesignLayer} from "../../studio/fastDesign";
import {fittedKey,type ModelBank,type Part} from "../../studio/model";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {atlasScale,CACHE_PIXELS,studioAtlas} from "./studioAtlas";
import {partGeometry,studioMaterials} from "./studioMaterials";
import {freely,MOST} from "./studioPace";
import {foliageOf} from "../../studio/season";
import {bindSeason,type SeasonValue} from "./seasons";

type Camera=THREE.PerspectiveCamera|THREE.OrthographicCamera;
type Batch=InstanceBatch & {fx?:Effect;flow:boolean;detail:Uint8Array;pixels:Float32Array;near:THREE.InstancedMesh;cached?:THREE.InstancedMesh;scale:number;hidden?:boolean};

// Sizes in pixels below which models can become pictures. Few steps, since every change copies the places of whole cells.
const SIZES=[3,5,8,12,18,25,33,CACHE_PIXELS];

/** Below which size models become pictures: none while all of them can be drawn, else the smallest ones first. triangles: of the models
 * between each size and the one before. total: of everything in view. now: the size so far, which only falls with some room to spare.
 * room: the triangles that a picture may have. Pure. */
export function pictureSize(triangles:number[],total:number,now=0,room=MOST) {
  let left=total;
  for (const [i,size] of [0,...SIZES].entries()) {
    if (i) left-=triangles[i-1];
    if (left<=(size<now ? .8 : 1)*room) return size;
  }
  return CACHE_PIXELS;
}

/** One transform buffer per asset, including buildings with multiple textured material groups. plant: its species, whose leaves follow the season. */
function original(key:string,parts:Part[],paints:ReturnType<typeof studioMaterials>,season:SeasonValue,plant?:string) {
  const foliage=plant && foliageOf(plant);
  const materials=parts.map(p=>foliage ? paints.finish(p.material,foliage,m=>bindSeason(m as THREE.MeshLambertMaterial,season,true,foliage!=="evergreen",foliage==="golden"))
    : paints.finish(p.material));
  let geometry:THREE.BufferGeometry|undefined;
  return {parts,materials,fx:effect(key,parts),flow:parts.some(p=>!!p.material.flow),
    get draw() {
      geometry ??= parts.length===1 ? partGeometry(parts[0]) : mergeGeometries(parts.map(partGeometry),true);
      return {geometry,material:materials.length===1 ? materials[0] : materials};
    },
    dispose() { geometry?.dispose(); },
  };
}

/** Copy entire cell ranges only when crossing a visibility boundary. */
function refresh({cells,matrices,near,cached,detail}:Batch) {
  near.count=0;
  if (cached) cached.count=0;
  cells.forEach(({start,count},i)=>{
    if (!detail[i]) return;
    const target=detail[i]===1 ? near : cached!;
    target.instanceMatrix.array.set(matrices.subarray(16*start,16*(start+count)),16*target.count);
    target.count+=count;
  });
  for (const mesh of [near,cached]) if (mesh) {
    mesh.visible=mesh.count>0;
    mesh.instanceMatrix.clearUpdateRanges();
    if (mesh.visible) {
      mesh.instanceMatrix.addUpdateRange(0,16*mesh.count);
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
}

/** pace: how many triangles there is time for, shared by everything in the view. */
export function studioScenery(renderer?:THREE.WebGLRenderer,pace=freely()) {
  const atlases=new Map<string,ReturnType<typeof studioAtlas>>();
  const group=new THREE.Group(),paints=studioMaterials();
  const assets=new Map<string,ReturnType<typeof original>>();
  const temporary=new Set<string>();
  const singles=renderer?.extensions?.has("WEBGL_multi_draw") ? studioSingles(group) : undefined;
  const batches:Batch[]=[],lights:THREE.PointLight[]=[];
  const bulbs:{distance:number;spec:Light;point:number[]}[]=[];
  const frustum=new THREE.Frustum(),projection=new THREE.Matrix4(),sphere=new THREE.Sphere(),volume=new THREE.Box3();
  const weather:SeasonValue={value:1};
  let dark=false,small=0,bare:((cell:InstanceCell)=>boolean)|undefined;
  function night(value:boolean) {
    if (dark===value) return;
    dark=value;
    paints.night(value);
    redraw();
  }
  /** value: seasonNumber. */
  function season(value:number) {
    if (weather.value===value) return;
    weather.value=value;
    redraw();
  }
  /** Distant models bake their light and their leaves into a view atlas. Drop only these
   * views and rebuild lazily, keeping original geometry and matrices. */
  function redraw() {
    for (const batch of batches) if (batch.cached) {
      batch.cached.removeFromParent();
      batch.cached.dispose();
      batch.cached=undefined;
      batch.detail.fill(255);
    }
    for (const atlas of atlases.values()) atlas.dispose();
    atlases.clear();
  }
  const clear=()=>{
    for (const {near,cached} of batches) { near.dispose(); cached?.dispose(); }
    batches.length=0;
    for (const light of lights) light.dispose();
    lights.length=bulbs.length=0;
    group.clear();
  };
  function reset() {
    clear();
    singles?.dispose();
    for (const asset of assets.values()) asset.dispose();
    assets.clear(); temporary.clear();
    for (const atlas of atlases.values()) atlas.dispose();
    atlases.clear();
    paints.reset();
  }
  function instances(key:string,count:number,asset:Pick<THREE.Mesh,"geometry"|"material">=assets.get(key)!.draw) {
    const {geometry,material}=asset;
    const batch=new THREE.InstancedMesh(geometry,material,count);
    batch.name=key || "Foundation";
    batch.frustumCulled=false; // follow culls individual cells inside this shared batch
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(batch);
    return batch;
  }
  /** Update only visible, detailed instances. In plan view leave the model at its edit position. */
  function move({fx,cells,matrices,near,detail}:Batch,camera:Camera,time:number) {
    if (!fx || !near.count) return false;
    const plan=camera instanceof THREE.OrthographicCamera;
    let offset=0,moving=false;
    for (let i=0;i<cells.length;i++) if (detail[i]===1) {
      const {start,count}=cells[i];
      for (let j=start;j<start+count;j++,offset+=16) {
        const k=16*j;
        // Beyond the local light pool, a small spinning rotor covers only a few pixels.
        // Leave the overview idle, even when a large cell still intersects the camera.
        const distance=plan ? Infinity : Math.hypot(matrices[k+12]-camera.position.x,
          matrices[k+13]-camera.position.y,matrices[k+14]-camera.position.z);
        if (fx.motion) {
          const active=distance<120;
          animate(fx.motion,matrices,k,near.instanceMatrix.array as Float32Array,offset,active ? time : 0);
          moving ||= active;
        }
        if (fx.light && (!fx.night || dark) && distance<120) for (const place of lampPlaces(fx)) {
          const point=socketPoint(matrices,k,place),{x,y,z}=camera.position;
          bulbs.push({distance:Math.hypot(point[0]-x,point[1]-y,point[2]-z),spec:fx.light,point});
        }
      }
    }
    if (fx.motion) near.instanceMatrix.needsUpdate=true;
    return moving;
  }
  function illuminate() {
    bulbs.sort((a,b)=>a.distance-b.distance);
    lights.forEach((lamp,i)=>{
      const bulb=bulbs[i];
      if (!bulb) { lamp.intensity=0; return; }
      const {spec:[,r,g,b,range],point}=bulb;
      lamp.position.fromArray(point);
      lamp.color.setRGB(r,g,b);
      lamp.distance=range;
      lamp.intensity=22;
    });
  }
  function follow(camera:Camera,time=0) {
    if (!batches.length && !singles?.active.size) return false;
    let moving=false,bounded=false;
    bulbs.length=0;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const view=camera.matrixWorldInverse.elements;
    const pixels=(renderer?.domElement.height ?? 0)*camera.projectionMatrix.elements[5]*.5;
    const perspective=camera instanceof THREE.PerspectiveCamera;
    const triangles=SIZES.map(()=>0);
    function size(cell:InstanceCell) {
      const {x,h,z,radius,extent}=cell;
      sphere.center.set(x,h,z);
      sphere.radius=radius;
      if (bare?.(cell) || !frustum.intersectsSphere(sphere)) return 0;
      // Use the nearest possible depth in this cell, so no large visible model gets cached.
      const depth=perspective ? -(x*view[2]+h*view[6]+z*view[10]+view[14])-radius : 1;
      return renderer && depth>0 ? extent*pixels/depth : Infinity;
    }
    let total=singles?.follow(size) ?? 0;
    for (const {hidden,cells,pixels:sizes,scale,near} of batches) if (!hidden) cells.forEach((cell,i)=>{
      const {count}=cell;
      sizes[i]=size(cell);
      if (!sizes[i] || !renderer) return;
      // Hundreds of shells on an ocean verge can cost millions of triangles while covering
      // less than a pixel each. Keep dense stands in the atlas for their combined coverage.
      // Compare models by screen pixels per cached texel. Tall views have twice the resolution.
      if (scale) sizes[i]/=scale;
      else if (sizes[i]<1) sizes[i]=0;
      if (!sizes[i]) return;
      const drawn=count*(near.geometry.index?.count ?? 0)/3,step=scale ? SIZES.findIndex(size=>sizes[i]<size) : -1;
      total+=drawn;
      if (step>=0) triangles[step]+=drawn;
    });
    small=pictureSize(triangles,total,small,pace.room);
    if (small) pace.short=true;
    for (const batch of batches) {
      if (batch.hidden) continue;
      let changed=false;
      for (let i=0;i<batch.cells.length;i++) {
        const size=batch.pixels[i];
        let level=!size ? 0 : batch.scale && size<small ? 2 : 1;
        if (level===2 && !atlases.has(batch.key) && pace.ready && !pace.ready(batch.near.material)) level=0;
        if (level===2 && !batch.cached) {
          if (!atlases.has(batch.key)) atlases.set(batch.key,studioAtlas(renderer!,batch.near,dark,batch.scale));
          batch.cached=instances(batch.key,batch.matrices.length/16,atlases.get(batch.key));
        }
        if (batch.detail[i]!==level) { batch.detail[i]=level; changed=true; }
      }
      if (changed) refresh(batch);
      if (batch.flow && group.visible && batch.near.count && perspective) {
        // A camera above a large lake stays inside its culling sphere even when facing the sky.
        // Tighten that test only for water, reusing the box until its visible instances change.
        if (changed || !batch.near.boundingBox) batch.near.computeBoundingBox();
        if (!bounded) {
          volume.min.set(-1,-1,-1);
          volume.max.set(1,1,1);
          volume.applyMatrix4(projection.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse));
          bounded=true;
        }
        if (volume.intersectsBox(batch.near.boundingBox!) && frustum.intersectsBox(batch.near.boundingBox!)) {
          // Both rates repeat in 5,000 seconds. Keep enough precision after long editing sessions.
          paints.flowTime.value=time%5000;
          moving=true;
        }
      }
      if (move(batch,camera,time)) moving=true;
    }
    illuminate();
    return moving;
  }
  return {
    group,follow,paints,reset,night,season,
    materials:(key:string)=>assets.get(key)?.materials ?? [],
    /** Leave out the cells whose ground does not show yet. */
    bare(test?:(cell:InstanceCell)=>boolean) { bare=test; },
    load(models:ModelBank,sheets:Scans={},sky?:string,shapes:Record<string,unknown>=models) {
      paints.load(sheets,sky);
      // Shapes include the bounds of reused cuts. Keep the corresponding GPU buffers.
      for (const key of temporary) if (!shapes[key] || models[key]) {
        assets.get(key)?.dispose(); assets.delete(key); temporary.delete(key);
      }
      for (const [key,{parts,plant}] of Object.entries(models)) {
        if (fittedKey(key)) temporary.add(key);
        if (assets.has(key)) { singles?.dispose(); assets.get(key)!.dispose(); }
        assets.set(key,original(key,parts,paints,weather,plant));
      }
    },
    hide(hidden:DesignLayer[]=[]) {
      singles?.hide(hidden);
      for (const batch of batches) {
        batch.hidden=!!batch.layer && hidden.includes(batch.layer);
        batch.near.visible=!batch.hidden && batch.near.count>0;
        if (batch.cached) batch.cached.visible=!batch.hidden && batch.cached.count>0;
      }
    },
    place(packet:SceneryPacket) {
      clear();
      singles?.place(packet,assets);
      for (const batch of packet.batches) {
        if (singles?.active.has(batch.key)) continue;
        const near=instances(batch.key,batch.matrices.length/16);
        near.instanceMatrix.array.set(batch.matrices);
        const {fx,flow=false}=assets.get(batch.key) ?? {};
        const scale=renderer && !fx && !flow && batch.key && !fittedKey(batch.key) ? atlasScale(near) : 0;
        batches.push({...batch,fx,flow,detail:new Uint8Array(batch.cells.length).fill(1),pixels:new Float32Array(batch.cells.length),near,scale});
      }
      // A fixed small light pool avoids a shader rebuild at every street corner. Four are the street lamps around the camera.
      // A grandstand has up to twenty lamps of its own, and with twelve both of its wings are lit.
      const pool=Math.max(0,...batches.map(({fx})=>!fx?.light ? 0 : lampPlaces(fx).length>1 ? 12 : 4));
      for (let i=0;i<pool;i++) {
        const lamp=new THREE.PointLight(0xffffff,0);
        lights.push(lamp);
        group.add(lamp);
      }
    },
    dispose() {
      reset();
      group.removeFromParent();
    },
  };
}
