import {acFolder, slug} from "./export/archive";
import {assetto, type AcFiles} from "./export/assetto";
import {glb} from "./export/glb";
import {trackScene, type Kit} from "./export/scene";
import {attachScene} from "./objects/initial";
import {attachPictures} from "./ground/pictures";
import {attachRoad} from "./measured/roadPictures";
import {compressed, leavesOf} from "./export/dds";
import {textures} from "./export/textures";
import {planted} from "./export/trees";
import {seasonal} from "./export/season";
import type {Layout} from "./layout";
import {projectFile} from "./project";
import {admit, type Guest} from "./objects/glbModel";
import {startWorker} from "./startWorker";
import type {Team} from "./team";
import {workerKit,type StudioPacks} from "./workerKit";

const library=workerKit<Kit & AcFiles>();
/** painted: the textures of the brush, which lie in the Library and not in the packs. helper: the built source of helper.worker.ts.
 * cores: how many of those may work at once. */
export interface ExportJob {plan:Layout; format:"ac"|"glb"; memoryGb:number; painted?:Kit["paints"]; helper?:string; cores?:number}
/** Models of the library that the author placed. They come before the job that needs them. */
export interface GuestJob {guests:Guest[]}
export type ExportMessage={label:string; value:number} | {error:string} | {file:Blob; name:string; count:number; warning?:string};

/** Export uses its own worker so it can be cancelled independently of the preview. */
async function build({plan,format,memoryGb,painted,helper,cores=1}:ExportJob) {
  const project=format==="ac" ? projectFile(plan) : null;
  const kit={...await library(),paints:painted};
  await Promise.all([attachScene(kit,plan.resources?.scenery),attachPictures(kit,plan.resources?.ground)]);
  await attachRoad(kit,plan.resources?.road,plan.fastDesign,plan.paving);
  const progress=(label:string,value:number)=>self.postMessage({label,value} satisfies ExportMessage);
  progress("Building road and landscape",.08);
  const team:Team={start:()=>startWorker("/src/studio/helper.worker.js",helper),cores};
  const scene=trackScene(plan,kit,memoryGb,format);
  progress("Preparing textures",.34);
  const plants=format==="ac" ? await planted(scene.meshes.filter(m=>m.matrices),kit.models) : undefined;
  const season=format==="ac" ? await seasonal(plan,plants?.list ?? "") : undefined;
  // TreeFX brings the pictures of its plants.
  const shown=plants ? {...scene,meshes:[...scene.meshes.filter(m=>!m.matrices),...plants.rest]} : scene;
  const drawn=await textures(shown,kit,format==="ac",done=>progress("Preparing textures",.34+.16*done),team);
  if (format==="ac") progress("Compressing textures",.5);
  const {images,warning}=format==="ac" ? await compressed(drawn,leavesOf(shown.meshes.flatMap(m=>m.parts))) : {images:drawn};
  progress(format==="ac" ? "Packing Assetto Corsa files" : "Writing Blender scene",.68);
  const name=format==="ac" ? acFolder(plan.name) : slug(plan.name);
  const file=project ? await assetto(scene,images,kit,name,project,team,plants,season) : glb(scene,images);
  self.postMessage({file,name:name+(format==="ac" ? ".zip" : ".glb"),count:scene.count,warning:[warning,plants?.warning].filter(Boolean).join(" ") || undefined} satisfies ExportMessage);
}

let ready:Promise<unknown>=Promise.resolve();
async function welcome(guests:Guest[]) {
  const kit=await library();
  for (const guest of guests) {
    try { await admit(kit,guest); } catch { throw new Error("The object "+guest.name+" could not be read. Import it again or delete it before exporting."); }
  }
}

self.onmessage=({data}:MessageEvent<ExportJob|GuestJob|StudioPacks>)=>{
  if ("models" in data) { library(data); return; }
  if ("guests" in data) { ready=welcome(data.guests); ready.catch(()=>{}); return; }
  ready.then(()=>build(data)).catch(e=>self.postMessage({error:e instanceof Error ? e.message : "Could not export this blueprint."}));
};
