import {useEffect,useEffectEvent,useMemo,useState} from "react";
import {BRIEF_TOAST_MS,toasts} from "../../components/toastStore";
import type {Camera,Size} from "../drawing";
import {Icon} from "../StudioIcons";
import {tileCorners,tilesInView,type Geo,type Tile} from "./geo";
import {picture,type Photo} from "./request";
import styles from "./AerialLayer.module.css";

const toast="studio-photos";
const key=(tile:Tile)=>tile.join("/");

/** Load just the visible layer. Debounce a moving camera and keep a couple of previous views for small pans. */
function usePhotos(tiles:Tile[]) {
  const [images,setImages]=useState<Map<string,Photo|null>>(()=>new Map());
  const fingerprint=JSON.stringify(tiles);
  const load=useEffectEvent(async (wanted:Tile[],signal:AbortSignal)=>{
    const remaining=wanted.filter(tile=>!images.has(key(tile)));
    let found=wanted.some(tile=>images.get(key(tile))), failed=false;
    const worker=async()=>{
      while (remaining.length && !signal.aborted) {
        const tile=remaining.shift()!;
        try {
          const photo=await picture(tile,signal);
          if (signal.aborted) return;
          if (photo) found=true;
          setImages(old=>{
            const copy=new Map(old);
            copy.set(key(tile),photo);
            if (copy.size>192) {
              const keep=new Set(wanted.map(key));
              for (const k of copy.keys()) if (!keep.has(k)) { copy.delete(k); break; }
            }
            return copy;
          });
        } catch { failed=true; }
      }
    };
    await Promise.all(Array.from({length:4},worker));
    if (signal.aborted) return;
    if (found) toasts.remove(toast);
    else toasts.post({id:toast,tone:"warning",duration:BRIEF_TOAST_MS,title:"Aerial photo unavailable",
      message:!wanted.length ? "Zoom in on the road to see aerial photos." : failed ? "Check your connection and try again." :
        "No regional imagery was available in this view."});
  });
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>void load(JSON.parse(fingerprint),controller.signal),150);
    return ()=>{ clearTimeout(timer); controller.abort(); };
  },[fingerprint]);
  useEffect(()=>()=>toasts.remove(toast),[]);
  return images;
}

/** Attribution travels with the tiles being shown. */
export function Credit({text}:{text:string}) {
  return text.includes("basemap.at") ? <>Datenquelle: <a href="https://basemap.at/" target="_blank" rel="noopener noreferrer">basemap.at</a>
    {" · "}<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></> : text;
}

/** A photograph under the SVG tools, drawn in the same east/south coordinate system as the road. */
export function AerialLayer({anchor,camera,size,opacity,setOpacity}:{anchor:Geo;camera:Camera;size:Size;opacity:number;setOpacity:(v:number)=>void}) {
  const tiles=useMemo(()=>tilesInView(anchor,camera,size),[anchor,camera,size]);
  const images=usePhotos(tiles);
  const {zoom,x,y}=camera;
  const credits=new Set<string>();
  const layer=tiles.map(tile=>{
    const photo=images.get(key(tile));
    if (!photo) return null;
    credits.add(photo.credit);
    const [a,b,c]=tileCorners(anchor,tile);
    const matrix=[b.x-a.x,b.y-a.y,c.x-a.x,c.y-a.y,a.x,a.y].join(" ");
    // Cover the antialiased boundary of adjacent SVG images by half a screen pixel.
    const extra=.5/(zoom*Math.hypot(b.x-a.x,b.y-a.y));
    return <image key={key(tile)} data-testid="studio-photo-tile" transform={"matrix("+matrix+")"}
      href={"data:image/jpeg;base64,"+photo.photo} width={1+extra} height={1+extra} preserveAspectRatio="none"/>;
  });
  return <>
    <svg aria-hidden="true" className={styles.photo} style={{opacity:opacity/100}}>
      <g transform={"translate("+(size.width/2-x*zoom)+" "+(size.height/2-y*zoom)+") scale("+zoom+")"}>{layer}</g>
    </svg>
    <div className={styles.info}>
      <label className={styles.slider} title="Aerial opacity"><Icon name="aerial" size={15}/>
        <input aria-label="Aerial opacity" type="range" min={0} max={100} value={opacity} onChange={e=>setOpacity(e.currentTarget.valueAsNumber)}/>
        <span>{opacity}%</span></label>
      {[...credits].map(text=><div key={text}><Credit text={text}/></div>)}
    </div>
  </>;
}
