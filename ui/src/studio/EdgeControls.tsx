import {useMemo} from "react";
import {Seg} from "../components/Seg";
import {chosenSides, edgeOf, setEdge, type Edge, type EdgeGroup} from "./edges";
import {edgeShoulder} from "./roadEdges";
import {Pick, Reset} from "./StudioPanel";
import type {Studio} from "./useStudio";
import styles from "./EdgeControls.module.css";

const sides = [["left","Left"],["right","Right"],["both","Both"]] as const;
const switches = [["on","On"],["off","Off"]] as const;
/** Read the same sides and sections that the next edit will touch. A gap and a route's final point have no outgoing road. */
export function useChosenEdge({plan,road,section:i,selectedNode,edgeSides,change,edgeState}: Studio, group:EdgeGroup, whole=false) {
  const side = edgeSides[group];
  const choice = useMemo(()=>{
    const picked = i>=0 && !!plan.nodes[i] && !plan.nodes[i].gap && (selectedNode<0 || plan.nodes[selectedNode].curve.kind==="corner");
    const usable = (k:number) => (group!=="sidewalk" && group!=="barrier") || plan.nodes[k].structure!=="tunnel";
    const sections = whole ? road.sections.flatMap((_,k)=>plan.nodes[k].gap || !usable(k) ? [] : [k]) : picked && usable(i) ? [i] : [];
    const on = sections.length>0, sides = chosenSides(side);
    const edge = on ? edgeOf(plan,sections[0],sides[0]) : {};
    const mixed = (key:keyof Edge) => sections.some(k=>sides.some(s=>plan.nodes[k].edges?.[s]?.[key]!==edge[key]));
    const entered = sections.some(k=>sides.some(s=>plan.nodes[k].edges?.[s]?.shoulder!==undefined));
    // Automatic widths may differ between the ground and a bridge even without any overrides.
    const first = on && group==="shoulder" ? edgeShoulder(plan,sections[0],sides[0]) : 0;
    const width = group==="shoulder" && (mixed("shoulder") || sections.some(k=>sides.some(s=>edgeShoulder(plan,k,s)!==first))) ? null : first;
    const changed = (key:keyof Edge) => edge[key]!==undefined || mixed(key);
    const tight=sections.some(k=>sides.some(s=>edgeState?.[k]?.[s].tight));
    const state=(key:"sidewalk"|"barrier"|"kerb",fallback:boolean|null)=>{
      if (!on) return null;
      const read=(k:number,s:typeof sides[number])=>{
        const value=plan.nodes[k].edges?.[s]?.[key];
        if (value!==undefined) return !!value;
        if (key==="barrier" && (plan.fastDesign || plan.nodes[k].structure==="bridge")) return fallback;
        return edgeState?.[k]?.[s][key] ?? fallback;
      };
      const first=read(sections[0],sides[0]);
      return sections.some(k=>sides.some(s=>read(k,s)!==first)) ? null : first;
    };
    return {sections,on,edge,mixed,entered,width,changed,state,tight};
  },[plan,road,i,selectedNode,side,whole,group,edgeState]);
  const set = (patch:Edge | ((edge: Edge) => Edge)) => change(setEdge(plan,choice.sections,side,patch));
  return {...choice,side,set};
}

export const SideChoice = ({model,group}: {model:Studio; group:EdgeGroup}) =>
  <div className={styles.thirds}>{sides.map(([value,name])=><Pick key={value} name={name} on={model.edgeSides[group]===value} onClick={()=>model.setEdgeSide(group,value)}/>)}</div>;
/** A missing override follows the original road. Mixed sides have no single pressed button. */
export function EdgeSwitch({name,hint,value,changed,set}: {name:string; hint:string; value:boolean|null; changed:boolean; set:(on?:boolean)=>void}) {
  return <div className={styles.row} role="group" aria-label={name} title={hint}>
    <span className={styles.name}>{name}</span>
    <Seg className={styles.switch} choices={switches} value={value===null ? null : value ? "on" : "off"} onChoose={v=>set(v==="on")}/>
    <Reset title={"Reset "+name.toLowerCase()+" to the original setting"} disabled={!changed} onClick={()=>set()}/>
  </div>;
}
