import {worlds,type SongDesign} from "../../designCatalog";
import {panorama} from "../terrainPalette";
import {besidePit,roadAt} from "../designCourse";
import {modelLayers} from "../designLayers";
import {placementRandom} from "../scenerySites";
import {coasts,dampness} from "../songRules.json";
import {decodeBytes,type Mesh,type Scene} from "./scene";
import {glints,reflectionLights} from "../glints";
import {maskPng} from "./mask";

interface Recipe {config:string;assets:Record<string,string>;surfaces:string}
export interface Effects {assets:Record<string,string>;worlds:Partial<Record<SongDesign,Recipe>>}
type Add=(path:string,data:string|Uint8Array)=>void;

/** Inward-facing shell, using the Song aquarium's 96 by 48 cells. The moon script needs the
 * exact static name and bounds of the shell. Leave 750 m beyond the last landscape tile. Pure. */
export function backdrop({plan,bounds,meshes}:Scene):Mesh|undefined {
  const tile=panorama(plan.fastDesign?.world);
  if (!tile || tile==="alpine_sky") return;
  const ocean=tile==="ocean_water",u=96,v=48;
  const {x0,x1,z0,z1}=bounds,cx=(x0+x1)/2,cz=(z0+z1)/2;
  let low=Infinity,high=-Infinity;
  for (const {position:p} of meshes[1].parts) for (let k=1;k<p.length;k+=3) {
    low=Math.min(low,p[k]); high=Math.max(high,p[k]);
  }
  const cy=(low+high)/2;
  let r=Math.hypot((x1-x0)/2+750,(z1-z0)/2+750,(high-low)/2+750);
  // The orbit can extend kilometres beyond the edge of the deck. Include the
  // outermost visibility sphere and leave room for the chords of the sky mesh.
  if (plan.fastDesign?.world==="space") {
    for (const {cells} of meshes) for (const c of cells ?? []) {
      r=Math.max(r,1.01*(Math.hypot(c.x-cx,c.h-cy,c.z-cz)+c.radius));
    }
  }
  const position:number[]=[],normal:number[]=[],uv:number[]=[],indices:number[]=[];
  for (let i=0;i<=v;i++) for (let j=0;j<=u;j++) {
    const phi=Math.PI*i/v,theta=Math.PI*2*j/u,idx=i*(u+1)+j,next=idx+u+1;
    const x=Math.sin(phi)*Math.cos(theta),y=Math.cos(phi),z=Math.sin(phi)*Math.sin(theta);
    position.push(cx+r*x,cy+r*y,cz+r*z);
    normal.push(-x,-y,-z);
    uv.push(j/u,i/v);
    if (i<v && j<u) {
      if (i) indices.push(idx,next,idx+1);
      if (i<v-1) indices.push(idx+1,next,next+1);
    }
  }
  return {name:ocean ? "nocol_aquarium_water" : "nocol_music_sky",parts:[{
    position:new Float32Array(position),normal:new Float32Array(normal),uv:new Float32Array(uv),indices:new Uint32Array(indices),
    material:{texture:tile,name:tile,emissive:ocean ? [.67,.82,.93] : [.55,.61,.8]},
  }]};
}

function sources({plan,meshes,surface,course,bounds}:Scene,add:Add) {
  const design=plan.fastDesign!;
  const rows=course?.guide ?? surface.parts.flatMap(({rows},i)=>i ? rows.slice(1) : rows);
  const length=rows.at(-1)!.s;
  function positions(pattern:RegExp,write:(x:number,h:number,z:number)=>void) {
    for (const {name,matrices:m} of meshes) if (m && pattern.test(name)) {
      for (let i=0;i<m.length;i+=16) write(m[i+12],m[i+13],m[i+14]);
    }
  }
  const csv=(...p:number[])=>p.map(x=>x.toFixed(4)).join(",");
  const lines:string[]=[];
  const {source,fireflies}=worlds[design.world].effects;
  if (!source) return;
  const path="extension/"+source;
  if (fireflies) {
    const groups=modelLayers(design.world),pit=course?.pit,roll=placementRandom(design.seed);
    const plants=meshes.some(({name,matrices})=>matrices?.length && groups.get(name)==="vegetation");
    // Match songjungle.fireflies. One swarm per side in a 60 m view, with room for 2 m drift.
    for (let s=0;plants && s<length;s+=fireflies.spacing) {
      const side=roll()<.5 ? -1 : 1;
      if (besidePit(pit,s)) continue;
      const f=roadAt(rows,s),p=f.at(side*f.half),[x,,z]=f.right;
      const step=side*fireflies.offset/(Math.hypot(x,z)||1);
      lines.push(csv(p.x+step*x,p.h,p.z+step*z));
    }
    add(path,lines.join("\n"));
  } else if (source==="map2lap_norwaysky.json") {
    // The original sky reads the same datum as the water. With hand-shaped
    // terrain there is no fjord, so anchor the haze below the lowest lane.
    const {x0,x1,z0,z1}=bounds,{fathoms,freeboard}=coasts.norway;
    const level=meshes.find(m=>m.name==="norway_sea")?.parts[0].position[1];
    const sea=level ?? rows.reduce((low,r)=>Math.min(low,r.h-Math.abs(r.rise)),Infinity)-freeboard;
    add(path,JSON.stringify({bounds:[x0,z0,x1,z1],sea,fathoms}));
  } else if (source==="map2lap_drips.json") {
    // At irregular seals, use the actual road normal to slope the splash ring.
    const drops:number[][]=[];
    for (let s=12;course?.covered && s<length;s+=27) {
      const f=roadAt(rows,s),p=f.at((drops.length%2 ? 1 : -1)*f.half*.83);
      if (!f.up[1]) continue;
      const phase=(design.seed+s)*.37;
      drops.push([p.x,p.h,p.z,7.4,4+Math.sin(phase),phase,-f.up[0]/f.up[1],-f.up[2]/f.up[1]]);
    }
    add(path,JSON.stringify(drops));
  } else if (source==="map2lap_desert.csv") {
    positions(/^wasteland:flare$/,(x,h,z)=>lines.push("flare,"+lines.length+","+csv(x,h+20,z)));
    positions(/^wasteland:scree$/,(x,h,z)=>lines.push("sand,"+lines.length+","+csv(x,h,z)));
    add(path,lines.join("\n"));
  } else if (source==="map2lap_boundary.csv") {
    // Separate actual collider segments. Joining runs would flash across gaps and pit mouths.
    for (const {matrices:m,parts,barrier} of meshes) if (m && barrier) {
      let half=0;
      for (const {position:p} of parts) for (let k=0;k<p.length;k+=3) half=Math.max(half,Math.abs(p[k]));
      for (let k=0;k<m.length;k+=16) {
        const end=(d:number)=>csv(m[k+12]+d*m[k],m[k+13]+d*m[k+1],m[k+14]+d*m[k+2]);
        lines.push(end(-half)+"\n"+end(half));
      }
    }
    add(path,lines.join("\n\n"));
  }
}

/** Only trusted scripts and textures from the build. Positions come from this layout, not a song. base, last: settings of the track before
 * and after those of the design. */
export function worldFiles(scene:Scene,effects:Effects|undefined,base:string,add:Add,defaultSurfaces:string,last="") {
  const world=scene.plan.fastDesign?.world;
  const recipe=world && effects?.worlds[world];
  add("data/surfaces.ini",recipe && effects ? decodeBytes(effects.assets[recipe.surfaces]) : defaultSurfaces);
  if (recipe && effects) {
    for (const [file,key] of Object.entries(recipe.assets)) add("extension/"+file,decodeBytes(effects.assets[key]));
    sources(scene,add);
    if (world && worlds[world].road.wet) {
      const {grid,size,pixels,rows}=glints(reflectionLights(scene.meshes,scene.course));
      const spec={grid,size,width:scene.plan.width,tile:scene.tile,dampness:world==="favelas" ? dampness : 1};
      add("extension/map2lap_glints.json",JSON.stringify(spec));
      add("extension/map2lap_glints.png",maskPng(2048,rows,pixels,3));
    }
  }
  if (base || recipe || last) add("extension/ext_config.ini",base+(recipe?.config ?? "")+last);
}
