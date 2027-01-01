import {useEffect,useState} from "react";
import type {Vec} from "../curves";
import {Icon} from "../StudioIcons";
import {metres,notice,type Studio} from "../useStudio";
import {geographic,heading,streetEmbed,streetUrl,type Geo} from "./geo";
import styles from "./ReferenceDock.module.css";

function smallWindow(url:string) {
  const left=window.screenX+window.outerWidth-604, top=window.screenY+80;
  window.open(url,"_blank","popup,noopener,noreferrer,width=560,height=420,left="+left+",top="+top);
}

/** Wait for the marker to settle instead of navigating the frame for every step of a drag. */
function Panorama({url}:{url:string}) {
  const [src,setSrc]=useState(url);
  useEffect(()=>{
    if (url===src) return;
    const timer=setTimeout(()=>setSrc(url),450);
    return ()=>clearTimeout(timer);
  },[url,src]);
  return <iframe className={styles.panorama} title="Google Street View" src={src} allowFullScreen
    referrerPolicy="strict-origin-when-cross-origin"/>;
}

const EMBED_KEY="map2lap.mapsEmbedKey";

/** Storage can be blocked even in the app's own browser profile. */
function savedKey() {
  try { return localStorage.getItem(EMBED_KEY)?.trim() || ""; }
  catch { return ""; }
}

/** Only explicit Remember and Forget actions change this browser's copy. */
function storeKey(key:string|null) {
  try {
    if (key===null) localStorage.removeItem(EMBED_KEY);
    else localStorage.setItem(EMBED_KEY,key);
    return true;
  } catch {
    if (key===null) notice("Could not forget key","Allow storage for this site and try again.");
    else notice("Could not remember key","The key will only be used for this panorama.");
    return false;
  }
}

/** Cancelling or closing the form discards both the draft and the opt-in. */
function KeySetup({show}:{show:(key:string,remember:boolean)=>void}) {
  const [draft,setDraft]=useState(""), [remember,setRemember]=useState(false);
  const value=draft.trim();
  return <form className={styles.setup} autoComplete="off" onSubmit={e=>{ e.preventDefault(); if (value) show(value,remember); }}>
    <label>Maps Embed API key
      <input type="password" autoComplete="off" spellCheck={false} required value={draft} onChange={e=>setDraft(e.currentTarget.value)}/>
    </label>
    <label className={styles.remember}>
      <input type="checkbox" checked={remember} onChange={e=>setRemember(e.currentTarget.checked)}/>
      Remember key in this browser
    </label>
    <span>Use a key restricted to the Maps Embed API. Google receives the key, marker position and direction while the panorama is open.</span>
    <a href="https://developers.google.com/maps/documentation/embed/get-api-key" target="_blank" rel="noopener noreferrer">
      Get a key<Icon name="external" size={13}/></a>
    <button type="submit" disabled={!value}>Show panorama</button>
  </form>;
}

/** A saved key never starts a panorama by itself. Only In Studio may reuse it. */
function StreetView({position,direction}:{position:Geo;direction:Vec}) {
  const [hasKey,setHasKey]=useState(()=>!!savedKey());
  const [view,setView]=useState<"setup"|{key:string;saved:boolean}|null>(null);
  const maps=streetUrl(position,direction);
  useEffect(()=>{
    // Forgetting or replacing the key in another window also stops this frame following the marker.
    const changed=(e:StorageEvent)=>{
      if (e.key!==EMBED_KEY && e.key!==null) return;
      const key=savedKey();
      setHasKey(!!key);
      setView(v=>v && v!=="setup" && v.saved && v.key!==key ? null : v);
    };
    window.addEventListener("storage",changed);
    return ()=>window.removeEventListener("storage",changed);
  },[]);
  const open=()=>{
    const key=savedKey();
    setHasKey(!!key);
    setView(key ? {key,saved:true} : "setup");
  };
  const show=(key:string,remember:boolean)=>{
    const saved=remember && storeKey(key);
    if (saved) setHasKey(true);
    setView({key,saved});
  };
  const forget=()=>{
    setView(null);
    if (storeKey(null)) setHasKey(false);
  };
  return <>
    <div className={styles.coord}>
      <span>{position.map(v=>v.toFixed(6)).join(", ")}</span>
      <a href={maps} target="_blank" rel="noopener noreferrer" aria-label="Open in Google Maps"
        title="Open this location and direction in Google Maps">Maps<Icon name="external" size={13}/></a>
    </div>
    <div className={styles.actions}>
      <button type="button" aria-label="Open Street View in a small window" title="Open Google Maps here in a small window. No key required."
        onClick={()=>smallWindow(maps)}><Icon name="external" size={14}/>Small window</button>
      {view ? <button type="button" onClick={()=>setView(null)}>{view==="setup" ? "Cancel" : "Close panorama"}</button> :
        <button type="button" aria-label="Show Street View in Studio" onClick={open} title={hasKey ?
          "Show Street View with the saved key at this position and heading" : "Embed a panorama with your Google Maps Embed API key"}>In Studio</button>}
    </div>
    {hasKey && view!=="setup" && <div className={styles.saved}>
      <span>Key saved locally</span>
      <button type="button" title="Close the panorama and remove this browser's copy of the key" onClick={forget}>Forget key</button>
    </div>}
    {view==="setup" ? <KeySetup show={show}/> : view && <Panorama url={streetEmbed(position,direction,view.key)}/>}
  </>;
}

/** Both references follow the same station. Showing the marker alone makes no external request. */
export function ReferenceDock({model}:{model:Studio}) {
  const {target,s,setAt,view,update}=model.references;
  const {geo}=model.plan, street=view.street && geo;
  if (!model.road.length || !view.car && !street) return null;
  const position=street && target && geographic(street,target.centre);
  return <div role="group" aria-label="Road references" className={styles.dock}>
    {view.car && <div className={styles.row}>
      <Icon name="car"/><strong>4.5 × 1.8 m</strong>
      <button type="button" className={styles.side} title="Move car to other side" aria-label="Move car to other side"
        onClick={()=>update({left:!view.left})}><Icon name="flip" size={15}/>{view.left ? "Left" : "Right"}</button>
      <button type="button" aria-label="Hide reference car" onClick={()=>update({car:false})}>×</button>
    </div>}
    {street && <div className={styles.row}>
      <Icon name="street"/><strong>Street View</strong>
      {target && <span>{heading(target.direction)}°</span>}
      <button type="button" aria-label="Hide Street View" onClick={()=>update({street:false})}>×</button>
    </div>}
    <div className={styles.row}>
      <input type="range" min={0} max={model.road.length} step={.5} value={s} aria-label="Reference position" aria-valuetext={metres(s)}
        onChange={e=>setAt(e.currentTarget.valueAsNumber)}/>
      <output>{metres(s)}</output>
      <button type="button" title="Centre on reference" aria-label="Centre on reference" onClick={()=>model.focusAt(s,26,true)}><Icon name="location" size={16}/></button>
    </div>
    {!target ? <span>Move the marker onto the road.</span> : model.active && position &&
      <StreetView key={model.layout} position={position} direction={target.direction}/>}
  </div>;
}
