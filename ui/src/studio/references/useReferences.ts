import {useEffect,useMemo,useRef,useState} from "react";
import {BRIEF_TOAST_MS,toasts} from "../../components/toastStore";
import {clamp,station,type Route} from "../curves";
import type {Layout} from "../layout";
import type {Elevation} from "../profile";
import type {Selection} from "../useStudio";
import {pose} from "./reference";
import {batches,measurable,propose,type Piece} from "./widths";
import {detect} from "./request";

const id="studio-widths";
interface Survey {
  base:Layout;
  section?:number;
  readings?:Awaited<ReturnType<typeof detect>>;
}
interface Context {
  layout:number; active:boolean; plan:Layout; saved:Layout; road:Route; elevation:Elevation; selection:Selection;
  showPlan:()=>void; change:(plan:Layout)=>boolean;
}
const defaults={protect:true,includeUncertain:false,edges:true,choices:new Map<Piece,boolean>()};

/** A survey belongs to one committed blueprint. A changed or replaced drawing invalidates even a late server response. */
function useDetection({plan,saved,active,road,selection,change}:Context,reveal:()=>void) {
  const [survey,setSurvey]=useState<Survey|null>(null);
  const [options,setOptions]=useState(defaults);
  const running=useRef<AbortController|null>(null);
  const section=selection && "section" in selection ? selection.section : undefined;
  if (survey && (survey.base!==saved || !active)) setSurvey(null);
  // During a drag, even the number and order of sections can differ from the measured drawing.
  const data=survey?.base===saved && plan===saved ? survey.readings : undefined;
  const review=useMemo(()=>data && propose(saved,road,data.pieces,{...options,section}),[saved,road,options,section,data]);
  useEffect(()=>()=>{
    running.current?.abort();
    running.current=null;
    toasts.remove(id);
  },[active,saved]);
  const discard=()=>{
    running.current?.abort();
    running.current=null;
    setSurvey(null);
    toasts.remove(id);
  };
  const supported=section===undefined ? road.sections.some((_,i)=>measurable(plan,road,i)) : measurable(plan,road,section);
  const reason=!plan.geo ? "Open a track with a geographic anchor to measure road widths." :
    selection && section===undefined ? "Select a road section or clear the selection." :
    !supported ? "Choose an imported surface road at least 9 m long without a custom lane transition." :
    plan!==saved ? "Finish editing the road first." : "";
  const start=async()=>{
    if (reason || running.current) return;
    const windows=batches(plan,road,section), controller=new AbortController(), {signal}=controller;
    running.current=controller;
    setSurvey({base:plan,section});
    setOptions(defaults);
    reveal();
    const progress=(value:number)=>toasts.post({id,tone:"info",title:"Detect road width",
      message:"Measuring the road on aerial photos",progress:{value,label:"Detect road width"},action:{label:"Cancel",run:discard},dismissible:false});
    progress(0);
    try {
      const readings=await detect(plan,road,windows,signal,progress);
      if (signal.aborted) return;
      if (!readings.pieces.some(p=>p.reading)) {
        setSurvey(null);
        toasts.post({id,tone:"warning",title:"No readable road edges",message:readings.credits.length ?
          "The aerial photos did not show both edges consistently. Try a shorter section or set the width manually." :
          "No regional aerial photos were available here. Check coverage and your connection.",duration:BRIEF_TOAST_MS});
      } else {
        setSurvey({base:plan,section,readings});
        toasts.remove(id);
      }
    } catch (error) {
      if (signal.aborted) return;
      setSurvey(null);
      toasts.post({id,tone:"error",title:"Could not detect road width",message:error instanceof Error ? error.message : "The widths are unchanged.",duration:BRIEF_TOAST_MS});
    } finally {
      if (running.current===controller) running.current=null;
    }
  };
  const apply=()=>{
    if (reason || !review?.accepted || review.plan===plan || !change(review.plan)) return;
    discard();
  };
  return {reason,start,busy:!!survey && !survey.readings,scope:section ?? survey?.section,options,setOptions,review,credits:data?.credits,apply,discard};
}

const off={aerial:false,street:false,car:false,left:false,opacity:85};
/** View aids live outside the blueprint and the undo stack. One position serves the car and the panorama. */
export function useReferences(context:Context) {
  const {plan,road,elevation,selection,layout,showPlan}=context;
  const [view,setView]=useState(off);
  const [seen,setSeen]=useState(layout);
  const [at,setAt]=useState(0);
  const [picked,setPicked]=useState(selection);
  const update=(patch:Partial<typeof off>)=>setView(old=>({...old,...patch}));
  if (seen!==layout) {
    setSeen(layout);
    setAt(0);
    setView(off);
  }
  if (picked!==selection) {
    setPicked(selection);
    if (selection && "section" in selection && road.sections[selection.section]) setAt(station(road.sections[selection.section],selection.t));
    if (selection && "point" in selection) setAt(road.sections[selection.point]?.s ?? road.length);
  }
  const s=clamp(at,0,road.length);
  const target=useMemo(()=>view.car || view.street ? pose(plan,road,elevation,s,view.car ? view.left : null) : null,
    [plan,road,elevation,s,view.left,view.car,view.street]);
  const detection=useDetection(context,()=>{ showPlan(); update({aerial:true}); });
  return {view,update,target,s,setAt,detection};
}
