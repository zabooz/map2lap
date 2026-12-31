import {useEffect,useState} from "react";
import type {Vec} from "../curves";
import {Icon} from "../StudioIcons";
import {metres,type Studio} from "../useStudio";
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

/** The key lives only in this component. Closing Street View unmounts it. */
function StreetView({position,direction}:{position:Geo;direction:Vec}) {
  const [draft,setDraft]=useState<string|null>(null), [key,setKey]=useState("");
  const maps=streetUrl(position,direction);
  return <>
    <div className={styles.coord}>
      <span>{position.map(v=>v.toFixed(6)).join(", ")}</span>
      <a href={maps} target="_blank" rel="noopener noreferrer" aria-label="Open in Google Maps"
        title="Open this location and direction in Google Maps">Maps<Icon name="external" size={13}/></a>
    </div>
    <div className={styles.actions}>
      <button type="button" aria-label="Open Street View in a small window" title="Open Google Maps here in a small window. No key required."
        onClick={()=>smallWindow(maps)}><Icon name="external" size={14}/>Small window</button>
      {draft!==null || key ? <button type="button" onClick={()=>{setKey("");setDraft(null);}}>{key ? "Close panorama" : "Cancel"}</button> :
        <button type="button" aria-label="Show Street View in Studio" title="Embed a panorama with your Google Maps Embed API key"
          onClick={()=>setDraft("")}>In Studio</button>}
    </div>
    {key ? <Panorama url={streetEmbed(position,direction,key)}/> : draft!==null &&
      <form className={styles.setup} autoComplete="off" onSubmit={e=>{ e.preventDefault(); setKey(draft.trim()); setDraft(null); }}>
        <label>Maps Embed API key
          <input type="password" autoComplete="off" spellCheck={false} required value={draft} onChange={e=>setDraft(e.currentTarget.value)}/>
        </label>
        <span>Google receives your key and the marker position as you move it. Closing the panorama clears the key.</span>
        <a href="https://developers.google.com/maps/documentation/embed/get-api-key" target="_blank" rel="noopener noreferrer">
          Get a key<Icon name="external" size={13}/></a>
        <button type="submit" disabled={!draft.trim()}>Show panorama</button>
      </form>}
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
