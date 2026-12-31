import {useEffect, useEffectEvent, useImperativeHandle, useMemo, useRef, useState, type PointerEvent, type ReactNode, type Ref, type RefObject} from "react";
import {roadAppearance} from "./roadSections";
import {flushSync} from "react-dom";
import {studioPreview, type ProjectedHeights} from "../editor/scene/studioPreview";
import {distance, sectionAt, type Vec} from "./curves";
import type {Camera} from "./drawing";
import {measuredTerrain} from "./landscape";
import {seasonOf} from "./season";
import {EdgeGrips} from "./EdgeBands";
import {DetectedEdges,StreetDirection} from "./references/ReferenceMarks";
import {PreviewHeights} from "./PlanHeights";
import {BankMark, Handles, Points, Sketch, StartMarks, type Placing} from "./PlanMarks";
import {ObjectRing, SelectFrame} from "./objects/ObjectMarks";
import {BrushMarks, BrushRing} from "./brush/BrushMarks";
import {useCameraKeys} from "./useCameraKeys";
import {gripping, pixel, usePlanGesture} from "./usePlanGesture";
import {notice, type Studio, type Tool} from "./useStudio";
import styles from "./StudioPreview.module.css";

type View = ReturnType<typeof studioPreview>;
const camera = "Hold the wheel to turn · Right-drag or WASD to move · Wheel to zoom";
const hints: Partial<Record<Tool,string>> = {
  start:"Click the ground to lay the start, or the road to move the start line · "+camera,
  points:"Click the ground to add a point · "+camera,
  freehand:"Drag to sketch the road · "+camera,
  brush:"Drag to paint · "+camera,
  insert:"Click the ground to place it · "+camera,
  copy:"Click an object, then where to place its copy · "+camera,
  remove:"Click an object to delete it · "+camera,
  group:"Click to plant the group, or drag to paint it · "+camera,
  texture:"Drag to paint · "+camera,
};

/** Screen position of a place at a height, or null behind the camera and far outside the view. Pure. */
export function project({matrix:m,width,height}: ProjectedHeights, {x,y}: Vec, h: number): Vec | null {
  const w = m[3]*x+m[7]*h+m[11]*y+m[15];
  if (w <= 0) return null;
  const u = (m[0]*x+m[4]*h+m[8]*y+m[12])/w, v = (m[1]*x+m[5]*h+m[9]*y+m[13])/w;
  return Math.abs(u) > 4 || Math.abs(v) > 4 ? null : {x:(1+u)*width/2,y:(1-v)*height/2};
}

/** The tools of the plan over the 3D view. Points, handles and road edges are drawn at their height, and the road is found under
 * the pointer. The held wheel, the right button and the plain wheel belong to the camera. */
function Tools({model,on,scene,canvas,screen,children}: {model:Studio; on:boolean; scene:RefObject<View|null>; canvas:RefObject<HTMLCanvasElement|null>;
  screen:ProjectedHeights|null; children:ReactNode}) {
  const {plan,elevation,road,tool,design,section,strips} = model;
  const shown = (p:Vec,h:number) => screen && project(screen,p,h);
  const text = (points:(Vec|null)[]) => points.flatMap(p=>p ? [p.x.toFixed(1)+","+p.y.toFixed(1)] : []).join(" ");
  const height = (_p:Vec,s?:number) => s===undefined || !road.length ? 0 : elevation.at(s).height;
  const view: Placing = {
    place:(p,s) => {
      const at = shown(p,height(p,s));
      return at ? "translate("+at.x.toFixed(1)+" "+at.y.toFixed(1)+")" : undefined;
    },
    trail:(points,s) => { const h = s===undefined ? null : height(points[0],s); return text(points.map(p=>shown(p,h ?? height(p)))); },
    path:points => text(points.map(p=>shown(p,p.h))),
    pin:p => { const at = shown(p,p.h); return at ? "translate("+at.x.toFixed(1)+" "+at.y.toFixed(1)+")" : undefined; },
  };
  const own = strips.filter(strip=>strip.section===section);
  const gestures = usePlanGesture(model,{
    world:(e,h)=>scene.current?.place(e,h) ?? null,
    scale:(p,h)=>scene.current?.scale(p,h) ?? 1,
    station:e=>scene.current?.station(e) ?? null,
    land:e=>design ? scene.current?.land(e) : undefined,
    level:p=>scene.current?.landHeight(p) ?? null,
    rim:(e,i,side)=>{
      // Pull at the height of the strip, not of the ground far behind it.
      const at = pixel(e,canvas.current!);
      let near = Infinity, h = 0;
      for (const strip of strips) if (strip.section===i && strip.side===side) for (const p of [...strip.outer,...strip.shoulder]) {
        const q = shown(p,p.h), gap = q ? distance(q,at) : Infinity;
        if (gap<near) { near = gap; h = p.h; }
      }
      return h;
    },
  });
  // The camera listens around the canvas and the marks. Take what belongs to a tool before it gets there.
  const begin = (e: PointerEvent) => {
    if (gestures.begin(e)) {
      scene.current?.hold();
      e.stopPropagation();
    } else if (["add","start","lane"].includes(gestures.current.current?.kind ?? "")) scene.current?.hold();
  };
  return <div className={styles.tools} data-tool={tool} onPointerDownCapture={begin} {...gestures.events}>
    {children}
    {on && model.references.view.street && <svg className={styles.marks}>
      <StreetDirection model={model} project={shown}/>
    </svg>}
    {on && !design && <svg className={styles.marks} data-testid="studio-marks">
      <DetectedEdges model={model} project={shown}/>
      {gripping(tool) && <EdgeGrips strips={own} width={12} trail={points=>text(points.map(p=>shown(p,p.h)))}/>}
      {gestures.ink && <Sketch plan={gestures.ink.plan ?? plan} ink={gestures.ink} smoothing={model.smoothing} view={view}/>}
      {model.start && <StartMarks shape={model.start} pen={model.pen} lane={model.lane} view={view} named={!model.closed}/>}
      <Handles model={model} view={view}/>
      <Points model={model} view={view}/>
      <BankMark model={model} view={view}/>
    </svg>}
    {on && design && <svg className={styles.marks}>
      {gestures.ring && <BrushRing {...gestures.ring} land={p=>scene.current?.landHeight(p) ?? null} trail={points=>text(points.map(p=>shown(p,p.h)))}/>}
      <BrushMarks land={p=>scene.current?.landHeight(p) ?? null} surface={model.surface} brush={model.brush} ghost={gestures.ghost} railPoints={model.railPoints} fittedRails={model.fittedRails} trail={points=>text(points.map(p=>shown(p,p.h)))}
        pin={p=>{ const at = shown(p,p.h); return at ? "translate("+at.x.toFixed(1)+" "+at.y.toFixed(1)+")" : undefined; }}/>
      <ObjectRing marks={gestures.marks} trail={points=>text(points.map(p=>shown(p,p.h)))}/>
    </svg>}
    <SelectFrame frame={gestures.marks.frame}/>
  </div>;
}

/** Height of the land in sight at a place in the plan, null beside it. */
export type LandHeight=(p:Vec)=>number|null;
export function StudioPreview({model,planCamera,heights}: {model:Studio; planCamera:Camera|null; heights:Ref<LandHeight>}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof studioPreview> | null>(null);
  const [screen,setScreen] = useState<ProjectedHeights|null>(null);
  const {surface,drawing,highlightedSection,road,elevation,heightScale,showHeights,showGrid,terrain,showTerrain,strips,tool,overProfile} = model;
  useImperativeHandle(heights,()=>p=>scene.current?.landHeight(p) ?? null,[]);
  const {paving:defaults,nodes,closed}=model.plan;
  const paving=useMemo(()=>roadAppearance({paving:defaults,nodes,closed}),[defaults,nodes,closed]);
  const {fastDesign:design,sculpt,cleared}=model.plan,memoryGb=model.controls.memoryGb,noStand=model.plan.looks?.noStand;
  const gone=useMemo(()=>cleared || noStand ? {cleared,noStand} : undefined,[cleared,noStand]);
  const inPlan = !!planCamera, {objects} = model, own = objects.shown;
  useCameraKeys(model.active && !inPlan,(held,seconds)=>scene.current?.fly(held,seconds));
  const cursor = model.location ?? model.pointStation;
  const speeds=useEffectEvent(()=>model.controls), attach=useEffectEvent(objects.attach);
  const reportRoad=useEffectEvent(model.setMeasured);
  useEffect(()=>{
    const view = studioPreview(ref.current!,
      // In the same picture as the scene. A step later the marks would swim over the road while the camera turns.
      value=>flushSync(()=>setScreen(value)),
      ()=>notice("Terrain unavailable","Reopen the terrain preview to try again."),
      (surface,report)=>reportRoad({surface,report}));
    scene.current = view;
    attach(view);
    view.controls(speeds());
    return () => { view.dispose(); scene.current=null; attach(null); };
  },[]);
  useEffect(()=>{ scene.current?.controls(model.controls); },[model.controls]);
  useEffect(()=>{ scene.current?.rename(model.plan.name); },[model.plan.name]);
  useEffect(()=>{ scene.current?.plan(planCamera); },[planCamera]);
  // A new view fits itself. In 2D the plan has the camera.
  const fitted=useRef(model.fit);
  useEffect(()=>{ if (fitted.current!==model.fit) { fitted.current=model.fit; scene.current?.fit(model.fit.spot); } },[model.fit]);
  // Keep the landscape ready behind Layout. While it is hidden only a finished gesture needs a new one.
  const {plan,settled,ahead}=model;
  const heightMap=measuredTerrain(plan), resources=plan.resources;
  const stable=useRef<{plan:typeof plan; surface:typeof surface}|null>(null);
  useEffect(()=>{
    // Escape restores the saved plan. A cut that already finished belongs to
    // the same sampled road even if React rebuilt the ribbon during the drag.
    const first=!stable.current;
    const guide=settled && stable.current?.plan===plan ? stable.current.surface : surface;
    if (settled) stable.current={plan,surface:guide};
    const start=()=>scene.current?.terrain({show:showTerrain,settled,ahead},guide,road.length ? terrain : null,memoryGb,design,sculpt,paving,heightMap,resources);
    // Let the new layout paint before preparing its hidden terrain. Switching to
    // Design or editing before that frame cancels this job and uses the latest road.
    if (!first || showTerrain || !settled || !road.length) { start(); return; }
    let timer:number|undefined;
    const frame=requestAnimationFrame(()=>{ timer=window.setTimeout(start,0); });
    return ()=>{ cancelAnimationFrame(frame); clearTimeout(timer); };
  },[surface,road.length,terrain,showTerrain,plan,settled,ahead,memoryGb,design,sculpt,paving,heightMap,resources]);
  // After the terrain, so that the land keeps its shape under a finished stroke until the new one arrives.
  useEffect(()=>{ scene.current?.sculpt(null); },[sculpt]);
  const watch=useEffectEvent(model.sculpt.watch);
  useEffect(()=>{ watch({show:stroke=>scene.current?.sculpt(stroke),shaped:()=>scene.current?.shaped() ?? null}); return ()=>watch(null); },[]);
  const painted=model.plan.ground;
  useEffect(()=>{ scene.current?.paint(painted ?? []); },[painted]);
  const placed=useEffectEvent(objects.placed), previewOf=objects.previewOf;
  useEffect(()=>{ scene.current?.objects(own,gone,(hidden,missing,landscape)=>placed(hidden,missing,landscape),previewOf); },[own,gone,previewOf]);
  useEffect(()=>{ scene.current?.outline(objects.selected,objects.doomed); },[objects.selected,objects.doomed]);
  useEffect(()=>{ scene.current?.bands(strips,surface); },[strips,surface]);
  useEffect(()=>{ scene.current?.grid(showGrid); },[showGrid]);
  const reference=inPlan ? null : model.references.target, showCar=model.references.view.car;
  useEffect(()=>{ scene.current?.reference(reference,showCar); },[reference,showCar]);
  useEffect(()=>{ scene.current?.vegetation(objects.showVegetation); },[objects.showVegetation]);
  const night=model.night;
  useEffect(()=>{ scene.current?.night(night); },[night]);
  const season=seasonOf(plan);
  useEffect(()=>{ scene.current?.season(season); },[season]);
  useEffect(()=>{
    if (inPlan) return;
    const pin = ({s,h}:{s:number;h:number}) => ({...sectionAt(road,s).position,h});
    const range = showHeights && heightScale ? {low:pin(heightScale.low),high:pin(heightScale.high)} : null;
    scene.current?.update(drawing,highlightedSection,range);
  },[drawing,highlightedSection,road,heightScale,showHeights,inPlan]);
  useEffect(()=>{
    if (inPlan) return;
    scene.current?.mark(cursor===null || !road.length ? null : {...sectionAt(road,cursor).position,h:elevation.at(cursor).height},overProfile);
  },[cursor,overProfile,road,elevation,inPlan]);

  const hint = tool==="brush" && model.brush.layer==="guardrail" ?
    (model.brush.mode==="free" ? "Drag a barrier or click points · Enter to finish · " : "Drag beside the road to place a barrier · ")+camera : hints[tool];
  return <div data-testid="studio-preview" className={styles.preview} data-plan={inPlan} data-design={model.design}
    data-reference-car={reference && showCar || undefined} hidden={inPlan && !showTerrain}>
    <Tools model={model} on={!inPlan} scene={scene} canvas={ref} screen={screen}>
      <canvas ref={ref} aria-label={inPlan ? "Terrain plan" : "3D layout preview"}/>
    </Tools>
    {!inPlan && <>
    <PreviewHeights model={model} screen={screen}/>
    {tool!=="split" && (model.design || model.section<0 || hint) && <span>{hint ||
      (model.workspace==="design" ? "Click to select, or drag an object to move it · " : "Click to select · ")+camera}</span>}
    </>}
  </div>;
}
