import {useEffect, useId, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {get} from "../api";
import {coresOf} from "../cores";
import {fmtBytes} from "../format";
import type {Settings} from "../types";
import {OptionSwitch} from "../components/OptionSwitch";
import {Seg} from "../components/Seg";
import {BRIEF_TOAST_MS, toasts} from "../components/toastStore";
import {useStored} from "../hooks/useStored";
import {designKey, SONG_DESIGNS} from "../musicSettings";
import {fetchGuests} from "./objects/modelStore";
import type {Guest} from "./objects/glbModel";
import type {ExportJob, ExportMessage, GuestJob} from "./export.worker";
import type {Layout} from "./layout";
import {pitOf} from "./startPit";
import {seasonNames,seasonOf} from "./season";
import {studioWorker} from "./offline";
import {Icon} from "./StudioIcons";
import type {Shelf} from "./files/kept";
import {readShelf, saveFile} from "./files/useFiles";
import {blueprintFile, extension, fileName} from "./files/blueprint";
import {requireResources,resourceSize,withoutGroundPictures} from "./files/resources";
import {needsModels, shippedModels} from "./files/blueprintModels";
import type {Studio} from "./useStudio";
import {groundScan} from "./ground/library";
import {paletteOf} from "./ground/strokes";
import styles from "./ExportDialog.module.css";

const ways=[["replace","Replace installed track"],["new","Add as new track"]] as const;
declare const STUDIO_EXPORT_WORKER:string, STUDIO_HELPER_WORKER:string;
const id="studio-export", label="Install directly in Assetto Corsa";

/** Where an export goes in Assetto Corsa. replace: the folder of the track whose place it takes, null for a new one. done: gets its folder and its name in the game. */
interface Target {replace:string|null; done:(track:string,title:string)=>void}

async function install(file:Blob,name:string,target:Target,onInstalled:()=>void,warning?:string) {
  toasts.post({id,tone:"info",title:"Installing track",message:target.replace ? "Replacing the track in Assetto Corsa" : "Adding a new track to Assetto Corsa",
    progress:{value:null,label:"Install track"},dismissible:false});
  try {
    const response=await fetch("/api/studio/install"+(target.replace ? "?replace="+encodeURIComponent(target.replace) : ""),{method:"POST",body:file});
    const result=await response.json();
    if (!response.ok || !result.name) throw new Error(result.error || "Could not install this track.");
    toasts.post({id,tone:"success",title:"Track installed",message:result.title+(target.replace ? " has this version now." : " is now in My tracks."),detail:warning,duration:BRIEF_TOAST_MS});
    target.done(result.name,result.title);
    onInstalled();
  } catch (error) {
    const message=error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError)
      ? error.message : "Reconnect to Map2Lap or download the ZIP to install it manually.";
    toasts.post({id,tone:"error",title:"Could not install track",message,action:{label:"Download ZIP",
      run:()=>{ saveFile(file,name); toasts.remove(id); }}});
  }
}

function useExport(onInstalled:()=>void) {
  const running=useRef<Pick<Worker,"terminate">|null>(null);
  const [busy,setBusy]=useState(false);
  useEffect(()=>()=>{ running.current?.terminate(); toasts.remove(id); },[]);
  function stop() {
    running.current?.terminate();
    running.current=null;
    setBusy(false);
    toasts.remove(id);
  }
  const fail=(message:string,title="Could not export track")=>{ stop(); toasts.post({id,tone:"error",title,message}); };
  const progress=(message:string,value:number|null)=>toasts.post({id,tone:"info",title:"Exporting track",message,
    progress:{label:"Export track",value},action:{label:"Cancel",run:stop},dismissible:false});
  async function deliver(file:Blob,name:string,target?:Target,count=0,warning?:string) {
    if (target) await install(file,name,target,onInstalled,warning);
    else {
      saveFile(file,name);
      const title=/\.m2l\.(json|zip)$/.test(name) ? "Blueprint exported" : "Track exported";
      const details=[file.size<1024**2 ? (file.size/1024).toFixed(1)+" KB" : (file.size/1024**2).toFixed(1)+" MB"];
      if (count) details.push(count.toLocaleString()+" scenery objects");
      if (warning) details.push(warning);
      toasts.post({id,tone:"success",title,message:name,detail:details.join(" · "),duration:BRIEF_TOAST_MS});
    }
    setBusy(false);
  }
  async function start(job:ExportJob,target?:Target) {
    setBusy(true);
    progress("Preparing "+(job.plan.name.trim() || "Untitled track"),null);
    let guests:Guest[];
    const controller=new AbortController(), {signal}=controller;
    // Until the worker runs, Cancel only has to end the wait.
    running.current={terminate:()=>controller.abort()};
    try { await requireResources(job.plan.resources,signal); }
    catch (error) { if (!signal.aborted) fail((error as Error).message); return; }
    if (signal.aborted) return;
    try { guests=await fetchGuests(job.plan.objects); }
    catch { if (!signal.aborted) fail("The object library could not be read. Check that Map2Lap is still running and try again."); return; }
    if (signal.aborted) return;
    try {
      const worker=studioWorker("export",typeof STUDIO_EXPORT_WORKER==="undefined" ? undefined : STUDIO_EXPORT_WORKER);
      running.current=worker;
      worker.onerror=()=>fail("The export worker stopped. Check the memory setting or try a shorter track.");
      worker.onmessage=async ({data}:MessageEvent<ExportMessage>)=>{
        if (worker!==running.current) return;
        if ("error" in data) return fail(data.error);
        if ("label" in data) return progress(data.label,data.value);
        worker.terminate();
        running.current=null;
        await deliver(data.file,data.name,target,data.count,data.warning);
      };
      // Blender gets the land without paint.
      const used=job.format==="ac" ? paletteOf(job.plan.ground ?? []) : [];
      // One that cannot be read is left out. The worker stops if it still shows, and only the worker knows that.
      const painted=Object.fromEntries((await Promise.allSettled(used.map(async id=>[id,await groundScan(id)] as const))).flatMap(r=>r.status==="fulfilled" ? [r.value] : []));
      // The CPU usage of the settings, or its default while Map2Lap cannot be reached.
      const settings=await get<Partial<Settings>>("/api/settings"), cores=coresOf(settings?.threads ?? (navigator.hardwareConcurrency || 2),settings?.cores ?? 75);
      if (worker!==running.current) return;
      if (guests.length) worker.postMessage({guests} satisfies GuestJob);
      worker.postMessage({...job,painted,cores,helper:typeof STUDIO_HELPER_WORKER==="undefined" ? undefined : STUDIO_HELPER_WORKER} satisfies ExportJob);
    } catch { fail("Could not start the export worker. Reload Track Studio and try again."); }
  }
  /** Download the editable blueprint in the same format as Save. */
  async function hand(plan:Layout) {
    const controller=new AbortController();
    running.current={terminate:()=>controller.abort()};
    setBusy(true);
    if (extension(plan)===".m2l.zip") toasts.post({id,tone:"info",title:"Exporting blueprint",message:"Packing project files",
      progress:{label:"Export blueprint",value:null},action:{label:"Cancel",run:stop},dismissible:false});
    try {
      const file=await blueprintFile(plan,controller.signal);
      if (controller.signal.aborted) return;
      running.current=null;
      await deliver(file,fileName(plan,file));
    } catch (error) {
      if (!controller.signal.aborted) fail((error as Error).message,"Could not export blueprint");
    }
  }
  return {start,hand,busy};
}

export interface Installation {acReady:boolean; onInstalled:()=>void}

function PictureChoice({resource,checked,onToggle}:{resource:string; checked:boolean; onToggle:()=>void}) {
  const [size,setSize]=useState<number>();
  const label="Include ground pictures";
  useEffect(()=>{
    const request=new AbortController();
    resourceSize(resource,request.signal).then(setSize).catch(()=>{});
    return ()=>request.abort();
  },[resource]);
  return <>
    <div className={styles.toggle}>{label}
      <OptionSwitch label={label} checked={checked} onToggle={onToggle}/>
    </div>
    {size && <p>{size<1e6 ? Math.ceil(size/1000)+" KB" : fmtBytes(size)} before compression</p>}
    {!checked && <p>This copy uses Studio ground and may need standard asphalt. Remove cannot restore the omitted pictures.</p>}
  </>;
}

export function ExportDialog({model,acReady,onInstalled}:{model:Studio} & Installation) {
  const {plan,road,surface,closed,controls,missing,start:places}=model;
  // Without a way out the cars could not leave their boxes, so the export puts them on the grid.
  const shut=!!pitOf(plan) && !places?.ground?.open;
  const dialog=useRef<HTMLDialogElement>(null), title=useId();
  const [format,setFormat]=useState<ExportJob["format"]|"layout">("ac");
  const [mode,setMode]=useStored("map2lap.studio.install","on",["on","off"] as const);
  const {start,hand,busy}=useExport(onInstalled);
  const ac=format==="ac",direct=ac && acReady && mode==="on";
  // The track that an earlier version of this drawing was installed as, if a new one may take its place.
  const [shelf,setShelf]=useState<Shelf|null>(null), [place,setPlace]=useState<"replace"|"new">("replace");
  const track=model.files.trackOf(plan), there=shelf?.installed.find(c=>c.track===track), earlier=there?.replaceable ? there : undefined;
  const replacing=direct && !!earlier && place==="replace";
  const [shipped,setShipped]=useState<Set<string>>();
  const [includePictures,setIncludePictures]=useState(true);
  const download=includePictures ? plan : withoutGroundPictures(plan), suffix=extension(download,shipped);
  const open=()=>{
    setShelf(null);
    setPlace("replace");
    setIncludePictures(true);
    if (!withoutGroundPictures(plan).resources && !shipped && needsModels(plan)) void shippedModels().then(setShipped).catch(()=>{});
    dialog.current?.showModal();
    // Without the list a new track is still possible.
    readShelf(new AbortController().signal).then(setShelf).catch(()=>setShelf({saved:[],installed:[]}));
  };
  const season=seasonOf(plan);
  const world=SONG_DESIGNS.find(name=>designKey(name)===plan.fastDesign?.world);
  const action=direct ? replacing ? "Replace track" : "Install track" : ac ? "Download ZIP" : format==="glb" ? "Download GLB" : "Download blueprint";
  return <>
    <button className={styles.trigger} type="button" aria-haspopup="dialog" disabled={!road.length || !!missing.length || busy}
      title={!road.length ? "Draw a road to enable export" : missing.length ? "Close the gap in the road with Merge to enable export" :
        "Build the track and install it in Assetto Corsa, or save it as a file"} onClick={open}>
      <Icon name="export"/>Export & install
    </button>
    {createPortal(<dialog ref={dialog} className={styles.dialog} aria-labelledby={title} closedby="any">
      <div className={styles.heading}>
        <h2 id={title}>Export track</h2>
        <button className={styles.close} type="button" aria-label="Close export" onClick={()=>dialog.current?.close()}>×</button>
      </div>
      <div className={styles.summary}>
        <strong>{plan.name.trim() || "Untitled track"}</strong>
        <span>{closed ? "Circuit" : "Route"} · {(surface.length/1000).toFixed(2)} km · Terrain{world && " · "+world}{season!=="summer" && " · "+seasonNames[season]}</span>
      </div>
      <div className={styles.choices}>
        <button type="button" aria-pressed={ac} onClick={()=>setFormat("ac")}>
          <Icon name="wheel" size={27}/><span>Assetto Corsa<small>KN5 track</small></span>
        </button>
        <button type="button" aria-pressed={format==="glb"} onClick={()=>setFormat("glb")}>
          <Icon name="cube" size={27}/><span>Blender<small>GLB scene</small></span>
        </button>
        <button type="button" aria-pressed={format==="layout"} onClick={()=>setFormat("layout")}>
          <Icon name="points" size={27}/><span>Blueprint<small>{suffix}</small></span>
        </button>
      </div>
      <div className={styles.settings}>
        {ac ? <>
          <div className={styles.toggle}>{label}
            <OptionSwitch label={label} disabled={!acReady} checked={direct} onToggle={()=>setMode(direct ? "off" : "on")}/>
          </div>
          <Seg choices={ways} value={direct && earlier ? place : direct ? "new" : null} disabled={!direct || !earlier} onChoose={setPlace} className={styles.places}/>
          <p>{!acReady ? "Set the AC folder in Settings to enable direct installation." : direct
            ? (replacing ? `“${earlier.name}” gets this version.` : "Existing tracks are kept.")+" Close the game before installing." : "Open the ZIP in Content Manager to install the track."}
            {" "}Requires Custom Shaders Patch.</p>
          {shut && <p className={styles.warning}>{places?.ground ? "The pit lane is not connected to the road" : "The pit boxes do not fit"}, so all cars start on the grid.</p>}
        </> : format==="layout" ? <>
          {plan.resources?.ground && <PictureChoice key={plan.resources.ground} resource={plan.resources.ground} checked={includePictures}
            onToggle={()=>setIncludePictures(!includePictures)}/>}
          <p>{suffix===".m2l.zip" ? "The ZIP includes the blueprint and its project files." : "Keep an editable copy of your track."}
            {" "}To reopen it, choose Open blueprint, then Open file.</p>
        </>
          : <p>Road and terrain are separate meshes in metres. {world
          ? "Fast Design models include textures and individually movable objects with shared mesh data."
          : "Add a Fast Design to include its scenery and textures."}{season!=="summer" && " The season is only in Assetto Corsa."}</p>}
      </div>
      <div className={styles.footer}>
        <button type="button" className={styles.cancel} onClick={()=>dialog.current?.close()}>Cancel</button>
        <button type="button" className={styles.action} disabled={!road.length || busy || direct && !shelf} onClick={()=>{
          dialog.current?.close();
          const before=model.files.cleanOf(plan), target=direct ? {replace:replacing ? track : null,
            done:(name:string,title:string)=>model.files.installed(plan,before,name,!!there && !replacing,title)} : undefined;
          if (format==="layout") void hand(download);
          else void start({plan,format,memoryGb:controls.memoryGb},target);
        }}><Icon name={direct ? "export" : "download"}/>{action}</button>
      </div>
    </dialog>,document.body)}
  </>;
}
