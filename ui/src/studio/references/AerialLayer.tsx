import {memo,useEffect,useMemo,useRef,useState} from "react";
import {BRIEF_TOAST_MS,toasts} from "../../components/toastStore";
import type {Route} from "../curves";
import type {Camera,Size} from "../drawing";
import {Icon} from "../StudioIcons";
import {aerialArea,tileKey,viewTiles} from "./aerial";
import {tileCorners,type Geo,type Tile} from "./geo";
import {photoQueue,type Photos} from "./photoQueue";
import {picture} from "./request";
import styles from "./AerialLayer.module.css";

const toast="studio-photos";
const empty:Tile[]=[];

/** The queue lives as long as this drawing, even when the author checks the results in 3D. */
function usePhotos(tiles:Tile[],enabled:boolean) {
  const [photos,setPhotos]=useState<Photos>({images:new Map(),busy:true,failed:false});
  const loader=useRef<ReturnType<typeof photoQueue>|null>(null);
  useEffect(()=>{
    const queue=photoQueue(picture,setPhotos);
    loader.current=queue;
    return ()=>{ queue.close(); loader.current=null; };
  },[]);
  const fingerprint=useMemo(()=>JSON.stringify(tiles),[tiles]);
  useEffect(()=>{
    const queue=loader.current!;
    if (!enabled) { queue.show([]); return; }
    // A quick pan should not request intermediate views. Zoom normally leaves the list unchanged.
    const timer=setTimeout(()=>queue.show(JSON.parse(fingerprint)),120);
    return ()=>clearTimeout(timer);
  },[enabled,fingerprint]);
  const {images,busy,failed}=photos;
  const found=tiles.some(t=>images.get(tileKey(t)));
  const loading=tiles.length>0 && (busy || !failed && tiles.some(t=>!images.has(tileKey(t))));
  useEffect(()=>{
    if (!enabled || loading || found) return;
    toasts.post({id:toast,tone:"warning",duration:BRIEF_TOAST_MS,title:"Aerial photo unavailable",
      message:!tiles.length ? "Zoom in on the road to see aerial photos." : failed ? "Check your connection and try again." :
        "No regional imagery was available in this view."});
    return ()=>toasts.remove(toast);
  },[enabled,loading,found,failed,tiles.length]);
  return {images,loading};
}

/** Attribution travels with the tiles being shown. */
export function Credit({text}:{text:string}) {
  return text.includes("basemap.at") ? <>Datenquelle: <a href="https://basemap.at/" target="_blank" rel="noopener noreferrer">basemap.at</a>
    {" · "}<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></> : text;
}

const ImageTile=memo(function ImageTile({transform,side,photo}:{transform:string;side:number;photo:string}) {
  return <image data-testid="studio-photo-tile" transform={transform} href={"data:image/jpeg;base64,"+photo}
    width={side} height={side} preserveAspectRatio="none"/>;
});

/** The same photo stays in world coordinates while the SVG camera moves over it. */
export function AerialLayer({anchor,road,enabled,camera,size,opacity,setOpacity}:{
  anchor:Geo;road:Route;enabled:boolean;camera:Camera;size:Size;opacity:number;setOpacity:(v:number)=>void;
}) {
  const area=useMemo(()=>enabled ? aerialArea(anchor,road,size) : null,[anchor,road,enabled,size]);
  const tiles=useMemo(()=>area ? viewTiles(anchor,camera,size,area) : empty,[anchor,camera,size,area]);
  const {images,loading}=usePhotos(tiles,enabled);
  const frames=useMemo(()=>tiles.map(tile=>{
    const [a,b,c]=tileCorners(anchor,tile);
    const transform="matrix("+[b.x-a.x,b.y-a.y,c.x-a.x,c.y-a.y,a.x,a.y].join(" ")+")";
    return {key:tileKey(tile),transform,centre:{x:(b.x+c.x)/2,y:(b.y+c.y)/2},width:Math.hypot(b.x-a.x,b.y-a.y)};
  }),[tiles,anchor]);
  if (!enabled) return null;
  const {zoom,x,y}=camera;
  const credits=new Set<string>();
  const layer=frames.map(({key,centre,width,transform})=>{
    const photo=images.get(key);
    // Keep off-screen detail compressed. The whole diagonal bounds a rotated tile.
    if (!photo || Math.abs(centre.x-x)>size.width/(2*zoom)+width || Math.abs(centre.y-y)>size.height/(2*zoom)+width) return null;
    credits.add(photo.credit);
    // Cover the antialiased boundary of adjacent SVG images by half a screen pixel.
    return <ImageTile key={key} transform={transform} photo={photo.photo} side={1+.5/(zoom*width)}/>;
  });
  return <>
    <svg data-testid="studio-photo-layer" aria-busy={loading} aria-hidden="true" className={styles.photo} style={{opacity:opacity/100}}>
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
