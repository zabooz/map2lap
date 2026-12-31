import {useState} from "react";
import {Icon} from "../StudioIcons";
import {crossSection} from "../layout";
import type {Studio} from "../useStudio";
import {Credit} from "./AerialLayer";
import styles from "./WidthControls.module.css";

/** Review photo readings before changing a single road sample. The current section narrows a whole-track result. */
export function WidthControls({model}:{model:Studio}) {
  const {reason,start,busy,review,options,setOptions,credits,discard,apply,scope:section}=model.references.detection;
  const {selection,road}=model;
  const [picked,pick]=useState<{selection:Studio["selection"];index:number}>();
  const scope=section===undefined ? "Whole track" : "Section "+(section+1);
  if (busy) return <button type="button" className={styles.button} onClick={discard}>Cancel detection</button>;
  if (!review) return <button type="button" className={styles.button} disabled={!!reason}
    title={reason || scope+" · Estimate widths from regional aerial photos and review the edges before applying"}
    onClick={()=>{ pick(undefined); void start(); }}><Icon name="measure" size={16}/>Detect road width</button>;
  const {items}=review;
  const station=selection && "section" in selection ? selection.t*road.sections[selection.section].length : 0;
  const nearest=items.findIndex(item=>item.end>=station);
  const index=Math.min(picked?.selection===selection ? picked.index : nearest<0 ? items.length-1 : nearest,items.length-1);
  const entry=items[index];
  const move=(n:number)=>{
    const i=(n+items.length)%items.length, here=items[i];
    pick({selection,index:i});
    model.setPreview3D(false);
    model.focusAt(road.sections[here.section].s+(here.start+here.end)/2,Math.max(38,(here.end-here.start)*2));
  };
  const check=(key:"edges"|"protect"|"includeUncertain",label:string)=><label className={styles.choice}>
    <input type="checkbox" checked={options[key]} onChange={e=>{
      const choices=new Map(options.choices);
      if (key==="includeUncertain") for (const r of items) if (r.low) choices.delete(r.piece);
      setOptions({...options,[key]:e.currentTarget.checked,choices});
    }}/>{label}</label>;
  const original=entry && crossSection(model.plan,entry.section,(entry.start+entry.end)/(2*model.road.sections[entry.section].length)).width;
  return <div className={styles.review} role="group" aria-label="Detected road widths">
    <div className={styles.summary}><strong>{scope}</strong><span>{review.accepted} to apply</span></div>
    {entry ? <div className={styles.row}>
      <button type="button" disabled={items.length<2} onClick={()=>move(index-1)} aria-label="Previous width"><Icon name="left" size={15}/></button>
      <button type="button" onClick={()=>move(index)} title="Centre this width in the plan" data-warn={entry.low || undefined}>
        <Icon name={entry.locked ? "lock" : "location"} size={14}/>{index+1}/{items.length} · {original.toFixed(1)} → {entry.reading.width.toFixed(1)} m</button>
      <button type="button" disabled={items.length<2} onClick={()=>move(index+1)} aria-label="Next width"><Icon name="right" size={15}/></button>
    </div> : <span>No readings here. Clear the selection to see all results.</span>}
    {entry && <label className={styles.choice}>
      <input type="checkbox" aria-label="Use this width" disabled={entry.locked} checked={entry.accept}
        onChange={e=>setOptions({...options,choices:new Map(options.choices).set(entry.piece,e.currentTarget.checked)})}/>
      Use this width {entry.locked ? "· Protected" : entry.low ? "· Uncertain" : ""}
    </label>}
    {check("edges","Show detected edges")}
    {check("protect","Protect manual edits")}
    {review.uncertain>0 && <div className={styles.warn}>{check("includeUncertain","Include uncertain widths")}
      <button aria-label="Find next uncertain width" type="button" onClick={()=>{
        const found=items.findIndex((r,i)=>i>index && r.low && !r.locked);
        move(found<0 ? items.findIndex(r=>r.low && !r.locked) : found);
      }}>{review.uncertain}<Icon name="location" size={14}/></button></div>}
    {(!!review.protected || !!review.missing) && <span className={styles.note}>
      {[review.protected && review.protected+" protected",review.missing && review.missing+" unreadable"].filter(Boolean).join(" · ")}</span>}
    <div className={styles.row}>
      <button type="button" className={styles.apply} disabled={!review.accepted || !!reason} title={reason || "Apply the proposed widths in one undo step"} onClick={apply}>Apply</button>
      <button type="button" onClick={discard}>Discard</button>
    </div>
    {(!model.references.view.aerial || model.preview3D) && credits?.map(c=><small key={c} className={styles.note}><Credit text={c}/></small>)}
  </div>;
}
