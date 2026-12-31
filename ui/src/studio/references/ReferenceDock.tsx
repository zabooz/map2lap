import {Icon} from "../StudioIcons";
import {metres,type Studio} from "../useStudio";
import {geographic,heading,streetUrl} from "./geo";
import styles from "./ReferenceDock.module.css";

/** Both references follow the same station. Only following the link shares a location with Google. */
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
    {!target ? <span>Move the marker onto the road.</span> : position && <>
      <div className={styles.coord}>{position.map(v=>v.toFixed(6)).join(", ")}</div>
      <a className={styles.link} href={streetUrl(position,target.direction)} target="_blank" rel="noopener noreferrer"
        title="Send this position and heading to Google Maps. Street View coverage varies.">Open in Google Maps<Icon name="external" size={15}/></a>
    </>}
  </div>;
}
