import {dragScale,fitHeights,moveHeightsBy,zoomHeights,MIN_SPAN,MAX_SPAN,type HeightScale} from "./elevationScale";
import {heightText} from "./heightMap";
import {useEffect, useEffectEvent, useRef, useState, type KeyboardEvent as Key, type PointerEvent, useMemo, type CSSProperties} from "react";
import {clamp, sectionAt, type Vec} from "./curves";
import {tickStep} from "./drawing";
import {Seg} from "../components/Seg";
import {crossings} from "./bridges";
import {liftSection} from "./decks";
import {flatten, GRADE, GRADE_START, holdClimb, holdLevel, holdMove, isSteep, moveHeights, over, resetHeights, steepest} from "./grades";
import {pointNumber, type Layout} from "./layout";
import {dropLevel, setLevel, type HeightKey} from "./profile";
import {NumberBox} from "./StudioFields";
import {Icon} from "./StudioIcons";
import {pixel} from "./usePlanGesture";
import {historyKey, metres, notice, useSize, type Studio} from "./useStudio";
import styles from "./ElevationView.module.css";

type Drag = {id:number; base:Layout; road:Studio["road"]; start:Vec; key?:HeightKey; distance:number; section:number;
  perPixel:number; from:number; lift:number};
/** What a drag in the graph moves. */
type Scope = "point" | "section" | "whole";
const scopes = [["point","Point"],["section","Section"],["whole","Whole curve"]] as const;
// Pixels beside a selected section that still take it. A bridge can be narrower than the pointer.
const NEAR = 12;
/** Height of the strip with the sections, in pixels. */
const STRIP = 17;
/** At least this much road fills the graph, in metres. */
const CLOSEST = 50;
/** Limits of the graph's height in pixels. The view above keeps the rest of the window. */
const LOW = 90, tallest = () => Math.max(LOW,window.innerHeight*.6);
const HEIGHT_KEY = "map2lap.studio.elevationHeight";

/** What a section is called in the graph. Pure. */
const nameOf = ({plan,surface}:Studio,i:number) => surface.parts[i].gap ? "Gap" : plan.nodes[i].curve.kind==="corner" ? "Corner "+pointNumber(plan,i) :
  (surface.parts[i].bridge ? "Bridge " : surface.parts[i].tunnel ? "Tunnel " : "Section ")+(i+1);
type ChartEvent = PointerEvent<SVGSVGElement>;

/** The scale during a drag: that of its start, and wider as soon as the road leaves it. Pure. */
function widened(start:HeightScale,keys:HeightKey[]) {
  const room = (start.max-start.min)*.06, values = keys.map(k=>k.h);
  const min = Math.min(start.min,Math.min(...values)-room), max = Math.max(start.max,Math.max(...values)+room);
  return {min,max,step:min===start.min && max===start.max ? start.step : tickStep((max-min)/4)};
}

/** A problem can lie anywhere in the section. Keep its exact position while it is still selected. Pure. */
function cursorAt({location,fit,selection,issues,pointStation}:Studio) {
  return location ?? (fit.select===selection && fit.issue && issues.includes(fit.issue) ? fit.s : null) ?? pointStation;
}

function Chart({model,scope,setScope,hint}: {model: Studio; scope:Scope; setScope:(scope:Scope)=>void; hint:string}) {
  const host = useRef<HTMLDivElement>(null);
  const {width,height} = useSize(host);
  const {plan,road,elevation,surface,change,select,setCursor,level,section} = model;
  const cursor = cursorAt(model);
  const {keys} = elevation;
  const scale = model.showHeights ? model.heightScale : null;
  const drag = useRef<Drag | null>(null), lifted = useRef<ReturnType<typeof crossings>>([]);
  const [frozen,setFrozen]=useState<(HeightScale & {s:number; h:number})|null>(null);
  const [manual,setManual]=useState<HeightScale|null>(null);
  const sliding=useRef<{y:number;scale:HeightScale}|null>(null);
  const left = 54, top = STRIP+7;
  const w = Math.max(1,width-left-25), h = Math.max(1,height-top-26);
  // The part of the road in the graph: its start as a share of the length, and how many times larger than the whole road it is.
  const [view,setView] = useState({start:0,zoom:1});
  const most = Math.max(1,road.length/CLOSEST), zoom = Math.min(view.zoom,most), first = clamp(view.start,0,1-1/zoom);
  const from = first*road.length, to = Math.min(road.length,from+road.length/zoom), scaled = w*zoom/(road.length||1);
  const samples=useMemo(()=>{
    if (!road.length) return [];
    const steps=Math.ceil(w/3), distances=Array.from({length:steps+1},(_,i)=>from+(to-from)*i/steps);
    const peaks=elevation.extremes.filter(k=>k.node<0).map(k=>k.s);
    return [...distances,...[...elevation.stations,...peaks].filter(s=>s>from && s<to)].sort((a,b)=>a-b).map(s=>{
      const {height:h,grade}=elevation.at(s);
      return {s,h,grade};
    });
  },[road.length,elevation,from,to,w]);
  const automatic=useMemo(()=>zoom>1 ? fitHeights(samples,true) : fitHeights(elevation.extremes,false),[elevation,samples,zoom]);
  const axis=frozen ? manual || zoom>1 ? frozen : widened(frozen,elevation.extremes) : manual ?? automatic;
  const {min,max,step}=axis;
  const show = (start:number,by=zoom,anchor=.5) => {
    const next=clamp(by,1,most), left=clamp(start,0,1-1/next);
    // A manually magnified hill follows the road while scrolling along the pass.
    if (manual) {
      const along=(at:number)=>elevation.at(at*road.length).height;
      setManual(moveHeightsBy(manual,along(left+anchor/next)-along(first+anchor/zoom)));
    }
    setView({start:left,zoom:next});
  };
  const zoomHeight=(factor:number,at=.5)=>setManual(zoomHeights(axis,factor,at));
  /** Zoom around a place, which stays where it is. at: its share of the graph's width. */
  const zoomBy = (factor:number,at=.5) => { const next = clamp(zoom*factor,1,most); show(first+at/zoom-at/next,next,at); };
  // Two visits can centre different problems within the same section.
  const {fit}=model, [seen,setSeen] = useState({section,fit});
  if (seen.section!==section || seen.fit!==fit) {
    setSeen({section,fit});
    const part = road.sections[section];
    if (seen.fit!==fit && fit.spot && fit.s!==undefined && road.length) {
      setView({start:fit.s/road.length-.5/zoom,zoom});
      if (manual) setManual(moveHeightsBy(manual,fit.spot.h-(min+max)/2));
    } else if (seen.section!==section && part && (part.s+part.length<=from || part.s>=to)) show((part.s+part.length/2)/road.length-.5/zoom);
  }
  const x = (s:number) => left + (s-from)*scaled;
  const y = (v:number) => top + h*(max-v)/(max-min);
  const toS = (p:Vec) => clamp(from+(p.x-left)/scaled,from,to);
  const selected = (key:HeightKey) => key.node===level?.node && key.t===level.t;

  /** Raise the whole curve. The first or last point of a route gives all of it a steady climb, while the other end stays. */
  const pull = ({base,road,lift,key,section:i}:Drag, finish:boolean) => {
    const by = Math.round(lift*10)/10, end = model.closed ? null : key?.s===0 ? "start" : key?.s===road.length ? "end" : null;
    if (finish) { drag.current=null; setFrozen(null); }
    if (!by) { change(base,!finish); return; }
    if (scope==="section") {
      const all = lifted.current, move = (metres:number) => liftSection(base,all,i,metres)?.plan ?? null;
      const next = move(holdMove(base,road,0,by,move));
      if (next) change(next,!finish);
      else if (finish) { model.cancel(); notice("No room for ramps","The next bridge, tunnel or crossing is too close."); }
      return;
    }
    const held = end ? holdClimb(base,road,0,by,end==="start") : by;
    change(moveHeights(base,road,end==="end" ? 0 : held,end==="start" ? 0 : held),!finish);
  };
  const update = (e: ChartEvent, finish=false) => {
    if (!road.length) return;
    const g = drag.current, p = pixel(e,e.currentTarget);
    // Pointer capture keeps the drag going outside the chart, where the 3D marker must disappear.
    const inside=p.x>=left && p.x<=left+w && p.y>=0 && p.y<height;
    if (!g) { setCursor(toS(p),inside); return; }
    if (g.id!==e.pointerId) return;
    g.lift=(g.start.y-p.y)*g.perPixel;
    if (scope!=="point") { setCursor(g.distance,inside); pull(g,finish); return; }
    const {key,base,start,lift} = g;
    const fixed = key && (key.s===0 || key.s===road.length);
    const s = fixed ? key.s : clamp(g.distance + (p.x-start.x)/scaled,0,road.length);
    const v = (key?.h ?? g.from) + lift;
    const nextHeight = key && p.y===start.y ? key.h : clamp(Math.round(v*10)/10,-10000,10000);
    setCursor(s,inside);
    if (finish) { drag.current=null; setFrozen(null); }
    if (key && key.h===nextHeight && s===key.s) {
      change(base,!finish);
      select({level:key});
      return;
    }
    const {i,t} = key && s===key.s ? {i:base.nodes.findIndex(n=>n.id===key.node),t:key.t} : sectionAt(g.road,s);
    const held = holdLevel(base,g.road,base.maxGrade,{i,t,h:nextHeight},key);
    const draft = setLevel(key ? dropLevel(base,key) : base,i,t,held,key?.datum);
    if (change(draft,!finish)) select({level:draft.levels.at(-1)!});
  };
  const begin = (e: ChartEvent) => {
    if (e.button!==0 || !road.length || drag.current) return;
    const picked = (e.target as SVGElement).dataset.section;
    if (picked!==undefined) { select({section:Number(picked),t:.5}); return; }
    const start = pixel(e,e.currentTarget);
    const key = keys[Number((e.target as SVGElement).dataset.key)];
    const distance = key?.s ?? toS(start), part = road.sections[section];
    const own = part && start.x>=x(part.s)-NEAR && start.x<=x(part.s+part.length)+NEAR, i = own ? section : sectionAt(road,distance).i;
    if (scope==="section" && plan.nodes[i].gap) return;
    const perPixel=dragScale(axis,h,e.shiftKey), original=elevation.at(distance).height;
    // At overview scale even a one-pixel miss can put a new mark hundreds of metres off the road.
    // Within a mark's hit radius begin on the curve itself. A click away from it still sets an absolute height.
    const onLine=perPixel<(max-min)/h && Math.abs(y(original)-start.y)<=10;
    const value=onLine ? original : max-(start.y-top)*(max-min)/h;
    drag.current={id:e.pointerId,base:plan,road,start,key,distance,section:i,perPixel,from:value,lift:0};
    e.currentTarget.setPointerCapture(e.pointerId);
    setFrozen({min,max,step,s:distance,h:key?.h ?? original});
    if (scope==="whole") select(null);
    if (scope==="section") {
      lifted.current = crossings(surface);
      if (!own || model.selectedNode>=0) select({section:i,t:.5});
    }
    update(e);
  };
  const cancel = () => {
    if (!drag.current) return;
    drag.current=null;
    setFrozen(null);
    model.cancel();
    select(null);
  };
  useEffect(() => {
    const interrupt = (e:KeyboardEvent) => {
      if (drag.current && (e.key==="Escape" || historyKey(e))) { drag.current=null; setFrozen(null); }
    };
    window.addEventListener("keydown",interrupt);
    return () => window.removeEventListener("keydown",interrupt);
  },[]);

  const wheel = useEffectEvent((e:WheelEvent) => {
    if (!road.length) return;
    e.preventDefault();
    if (drag.current || sliding.current) return;
    const unit = e.deltaMode===WheelEvent.DOM_DELTA_LINE ? 16 : 1, sideways = e.shiftKey ? e.deltaY || e.deltaX : Math.abs(e.deltaX)>Math.abs(e.deltaY) ? e.deltaX : 0;
    const box=host.current!.getBoundingClientRect(), factor=Math.exp(-e.deltaY*unit*.0016);
    if (sideways) show(first+sideways*unit/w/zoom);
    else if (e.altKey || e.clientX-box.left<left) zoomHeight(factor,clamp((e.clientY-box.top-top)/h,0,1));
    else zoomBy(factor,clamp((e.clientX-box.left-left)/w,0,1));
  });
  useEffect(()=>{
    const area = host.current!, handler = (e:WheelEvent) => wheel(e);
    area.addEventListener("wheel",handler,{passive:false});
    return () => area.removeEventListener("wheel",handler);
  },[]);
  const bar = useRef<HTMLDivElement>(null), grip = useRef<{x:number; start:number}|null>(null);
  const scroll = (e:PointerEvent<HTMLDivElement>) => {
    if (grip.current) show(grip.current.start+(e.clientX-grip.current.x)/bar.current!.clientWidth);
  };
  const grab = (e:PointerEvent<HTMLDivElement>) => {
    if (e.button!==0 || zoom<=1) return;
    const box = bar.current!.getBoundingClientRect(), at = (e.clientX-box.left)/box.width, inside = at>=first && at<=first+1/zoom;
    // Beside the thumb a click brings it there.
    const start = inside ? first : clamp(at-.5/zoom,0,1-1/zoom);
    if (!inside) show(start);
    grip.current = {x:e.clientX,start};
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const line=samples.map(({s,h,grade})=>({at:x(s).toFixed(2)+","+y(h).toFixed(2),steep:over(grade,plan.maxGrade)}));
  const path = line.map(({at},i)=>(i ? "L" : "M")+at).join("");
  const tooSteep = line.map(({at,steep},i)=>i && (steep || line[i-1].steep) ? "M"+line[i-1].at+"L"+at : "").join("");
  const tick = tickStep((to-from)/Math.max(1,w/105));
  const lowest = Math.ceil(min/step-1e-6), rows = Array.from({length:Math.floor(max/step+1e-6)-lowest+1},(_,i)=>(lowest+i)*step);
  const startTick=Math.ceil(from/tick), columns=Array.from({length:Math.ceil(to/tick)-startTick},(_,i)=>(i+startTick)*tick);
  // The sections in sight, cut off at both sides.
  const shown = road.sections.flatMap(({s,length},i)=>s+length>from && s<to ? [{i,a:Math.max(left,x(s)),b:Math.min(left+w,x(s+length)),starts:s>from}] : []);
  const roomy = shown.length*7<w, hovered = model.cursor!==null && road.length ? sectionAt(road,model.cursor).i : -1;
  // The actual change includes the grade limit and tenth-metre rounding, even when it is less than a screen pixel.
  const station=frozen && scope==="point" && model.cursor!==null ? model.cursor : frozen?.s ?? 0;
  const mark=frozen && elevation.at(station).height, delta=mark===null ? 0 : Math.round((mark-frozen!.h)*10)/10;
  return <><div ref={host} className={styles.chart}>
    <svg data-testid="studio-elevation" aria-label="Elevation profile" className={styles.graph}
      data-enabled={!!road.length} data-whole={scope!=="point" || undefined} onPointerDown={begin} onPointerMove={e=>update(e)} onPointerUp={e=>update(e,true)}
      onLostPointerCapture={cancel} onPointerCancel={()=>{ setCursor(null); cancel(); }} onPointerLeave={()=>setCursor(null)}
      onContextMenu={e=>{
        e.preventDefault();
        const key = keys[Number((e.target as SVGElement).dataset.key)];
        if (key) {change(dropLevel(plan,key));select(null);}
      }}>
      <defs>
        <linearGradient id="studio-elevation-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity={.3}/>
          <stop offset="1" stopColor="var(--accent)" stopOpacity={.035}/>
        </linearGradient>
        <clipPath id="studio-elevation-area"><rect x={left-7} y={top-3} width={w+14} height={h+7}/></clipPath>
        {scale && <linearGradient id="studio-height-profile" gradientUnits="userSpaceOnUse"
          x1={0} x2={0} y1={y(scale.low.h)} y2={y(scale.high.h)}>
          <stop offset="0" stopColor="var(--height-low)"/>
          <stop offset=".5" stopColor="var(--height-mid)"/>
          <stop offset="1" stopColor="var(--height-high)"/>
        </linearGradient>}
      </defs>
      {shown.map(({i,a,b,starts})=>{
        const {bridge,tunnel,gap} = surface.parts[i], corner = plan.nodes[i].curve.kind==="corner", name = nameOf(model,i), room = b-a;
        return <g key={plan.nodes[i].id} className={styles.section} data-active={i===model.highlightedSection || undefined} data-hovered={i===hovered || undefined}
          data-kind={gap ? "gap" : bridge ? "bridge" : tunnel ? "tunnel" : i%2 ? "odd" : undefined}>
          <rect className={styles.back} data-testid={gap ? "studio-elevation-gap" : undefined} x={a} y={top} width={room} height={h}/>
          {starts && roomy && <line x1={a} x2={a} y1={4} y2={top+h}/>}
          <rect className={styles.tab} data-section={i} data-testid="studio-elevation-section" x={a+.5} y={4} width={Math.max(1,room-1)} height={STRIP} rx={3}><title>{name}</title></rect>
          {room>name.length*6.4+8 ? <text x={(a+b)/2} y={16.5} textAnchor="middle">{name}</text> :
            !corner && room>String(i+1).length*7+4 && <text x={(a+b)/2} y={16.5} textAnchor="middle">{i+1}</text>}
        </g>;
      })}
      {rows.map(v=><g key={v} className={styles.tick}>
        <line x1={left} y1={y(v)} x2={left+w} y2={y(v)} opacity={v===0 ? 1 : .46}/>
        <text x={left-12} y={y(v)+4} textAnchor="end">{Number(v.toFixed(2))}</text>
      </g>)}
      <rect x={0} y={top} width={left-10} height={h} className={styles.axis} data-testid="studio-height-axis"
        onPointerEnter={()=>setCursor(null)}
        onPointerDown={e=>{
          e.stopPropagation();
          if (!road.length || e.button!==0) return;
          sliding.current={y:e.clientY,scale:axis};
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e=>{
          e.stopPropagation();
          const grip=sliding.current;
          if (grip) setManual(moveHeightsBy(grip.scale,(e.clientY-grip.y)*(grip.scale.max-grip.scale.min)/h));
        }}
        onLostPointerCapture={()=>{ sliding.current=null; }} onDoubleClick={()=>setManual(null)}>
        <title>Wheel to zoom heights · Drag to pan · Double-click to fit</title>
      </rect>
      {columns.map(s=><g key={s} className={styles.tick}>
        <line x1={x(s)} y1={top} x2={x(s)} y2={top+h} opacity={.5}/>
        {x(s)<left+w-82 && <text x={x(s)} y={top+h+19} textAnchor="middle">{metres(s)}</text>}
      </g>)}
      {path && <>
        <text className={styles.end} x={left+w} y={top+h+19} textAnchor="end">{metres(to)}</text>
        <g clipPath="url(#studio-elevation-area)">
        <path d={path+"V"+(top+h)+"H"+left+"Z"} fill="url(#studio-elevation-fill)" className={styles.fill}/>
        <path d={path} className={styles.profile} style={scale ? {stroke:"url(#studio-height-profile)"} : undefined}/>
        {tooSteep && <path d={tooSteep} className={styles.steep} data-testid="studio-steep"/>}
        {keys.map((key,i)=>key.s<from-1e-6 || key.s>to+1e-6 ? null : <g key={i} transform={"translate("+x(key.s)+" "+y(key.h)+")"} className={styles.mark}>
          <circle r={selected(key) ? 6 : 4.5} className={styles.handle} data-selected={selected(key)}/>
          <circle r={10} data-key={i} data-testid="studio-height" fill="transparent"/>
        </g>)}
        {cursor!==null && cursor>=from && cursor<=to && <g className={styles.cursor} data-testid="studio-elevation-cursor">
          <line x1={x(cursor)} x2={x(cursor)} y1={top} y2={top+h}/>
          <circle cx={x(cursor)} cy={y(elevation.at(cursor).height)} r={4}/>
        </g>}
        </g>
        {mark!==null && <g className={styles.lift} transform={"translate("+clamp(x(station),left+38,left+w-38)+" "+clamp(y(mark)-22,top+9,top+h-9)+")"}>
          <rect x={-38} y={-10} width={76} height={20} rx={5}/>
          <text y={4} textAnchor="middle">{delta>0 ? "+" : ""}{delta.toFixed(1)} m</text>
        </g>}
      </>}
    </svg>
  </div>
  <div className={styles.scroll}>
    <div className={styles.scope} role="group" aria-label="Drag moves" title={hint}><Seg choices={scopes} value={scope} disabled={!road.length} onChoose={setScope}/></div>
    <div ref={bar} className={styles.bar} data-on={zoom>1} title={zoom>1 ? "Drag to move along the road" : "Zoom in with the wheel to scroll"}
      onPointerDown={grab} onPointerMove={scroll} onPointerUp={()=>{ grip.current=null; }} onLostPointerCapture={()=>{ grip.current=null; }}>
      <div className={styles.thumb} data-testid="studio-elevation-thumb" style={{left:first*100+"%",width:100/zoom+"%"}}/></div>
    <div role="group" aria-label="Height scale" className={styles.heights}>
      <button type="button" title="Fit heights to the visible road" aria-label="Fit visible heights" disabled={!manual} onClick={()=>setManual(null)}><Icon name="heights" size={15}/></button>
      <button type="button" title="Zoom out of heights (Alt + wheel)" aria-label="Zoom out of heights" disabled={!road.length || max-min>=MAX_SPAN} onClick={()=>zoomHeight(1/1.6)}><Icon name="minus" size={14}/></button>
      <button type="button" title="Zoom into heights (Alt + wheel)" aria-label="Zoom into heights" disabled={!road.length || max-min<=MIN_SPAN} onClick={()=>zoomHeight(1.6)}><Icon name="plus" size={14}/></button>
    </div>
    <button type="button" title="Zoom out (wheel)" aria-label="Zoom out of the graph" disabled={zoom<=1} onClick={()=>zoomBy(1/1.6)}><Icon name="minus" size={14}/></button>
    <button type="button" title="Zoom in (wheel)" aria-label="Zoom into the graph" disabled={!road.length || zoom>=most} onClick={()=>zoomBy(1.6)}><Icon name="plus" size={14}/></button>
    <button type="button" title="Show the whole track" aria-label="Show the whole graph" disabled={zoom<=1 && !manual} onClick={()=>{ show(0,1); setManual(null); }}><Icon name="fit" size={14}/></button>
  </div></>;
}

/** The upper edge of the panel. Dragging it changes the height of the graph, a double click brings back the automatic one. */
function Edge({tall,resize}: {tall:number|null; resize:(height:number|null)=>void}) {
  const grip = useRef<{y:number; height:number}|null>(null), edge = useRef<HTMLDivElement>(null);
  const now = () => tall ?? edge.current!.parentElement!.querySelector("svg[data-testid=studio-elevation]")!.getBoundingClientRect().height;
  const set = (height:number) => resize(Math.round(clamp(height,LOW,tallest())));
  return <div ref={edge} className={styles.edge} role="separator" aria-orientation="horizontal" aria-label="Height of the elevation graph" tabIndex={0}
    title="Drag to make the graph taller or lower. Double-click for the usual height"
    onPointerDown={e=>{ if (e.button!==0) return; e.preventDefault(); grip.current={y:e.clientY,height:now()}; e.currentTarget.setPointerCapture(e.pointerId); }}
    onPointerMove={e=>{ if (grip.current) set(grip.current.height+grip.current.y-e.clientY); }}
    onPointerUp={()=>{ grip.current=null; }} onLostPointerCapture={()=>{ grip.current=null; }} onDoubleClick={()=>resize(null)}
    onKeyDown={(e:Key)=>{ const by = e.key==="ArrowUp" ? 20 : e.key==="ArrowDown" ? -20 : 0; if (by) { e.preventDefault(); set(now()+by); } }}/>;
}

/** Layout and Design put tabs in place of the title. The graph keeps its size and zoom under the other tabs. */
export function ElevationView({model,open,setOpen,docked,away}: {model:Studio; open:boolean; setOpen:(open:boolean)=>void; docked:boolean; away:boolean}) {
  const [scope,setScope] = useState<Scope>("point");
  const [tall,setTall] = useState(()=>{ const kept = Number(localStorage.getItem(HEIGHT_KEY)); return kept>0 ? clamp(kept,LOW,tallest()) : null; });
  const resize = (height:number|null) => {
    setTall(height);
    try { if (height) localStorage.setItem(HEIGHT_KEY,String(height)); else localStorage.removeItem(HEIGHT_KEY); } catch { /* It lasts until the page closes. */ }
  };
  const {road,elevation,plan,level,setCursor} = model;
  const visible=open && !away && model.active;
  useEffect(()=>{
    if (!visible) return;
    // Hiding a tab need not send pointerleave to its graph.
    const leave=()=>setCursor(null);
    window.addEventListener("blur",leave);
    document.addEventListener("visibilitychange",leave);
    return ()=>{
      window.removeEventListener("blur",leave);
      document.removeEventListener("visibilitychange",leave);
      leave();
    };
  },[visible,setCursor]);
  const cursor = cursorAt(model);
  const at = cursor===null ? null : elevation.at(cursor);
  const reset = () => {
    if (model.change(resetHeights(plan)) && level) model.select({level:{...level,h:0}});
  };
  const hint = {point:"Click the graph to add height. Drag a mark to change it",
    section:"Drag a section in the graph to raise or lower it. The road beside it follows with ramps",
    whole:"Drag the graph to raise or lower the whole track."+(model.closed ? "" : " Drag its first or last point to give all of it a steady climb")}[scope]+" · Hold Shift when starting a drag for finer changes";
  const heights = model.surface.parts.flatMap(part=>part.gap ? [] : part.rows.map(row=>row.h));
  const top = useMemo(()=>steepest(model.surface),[model.surface]);
  const {maxGrade} = plan, locked = maxGrade!==undefined;
  // The number of an open lock is no part of the track.
  const [wanted,setWanted] = useState(GRADE_START);
  const limit = maxGrade ?? wanted;
  const lock = () => {
    if (locked) setWanted(maxGrade);
    model.change({...plan,maxGrade:locked ? undefined : limit});
  };
  const smooth = () => {
    if (model.change(flatten(plan,road,limit))) model.select(null);
  };
  return <section className={styles.panel} aria-label="Elevation" data-docked={docked || undefined} data-away={away || undefined}
    style={tall ? {"--tall":tall+"px"} as CSSProperties : undefined}>
    {open && <Edge tall={tall} resize={resize}/>}
    <div className={styles.head}>
      <div className={styles.readout}>
        {!docked && <button onClick={()=>setOpen(!open)} aria-expanded={open}>
          <Icon name={open ? "unfold" : "fold"} size={16}/>Elevation <span>(m)</span>
        </button>}
        {at && cursor!==null ? <span className={styles.live}>{metres(cursor)} · {at.height.toFixed(1)} m · {(at.grade*100).toFixed(1)}%</span>
          : <span className={styles.help} title={hint}>{!road.length ? (model.design ? "Create a track to see its elevation" : "Place two points to begin") :
            heightText(heights.length ? Math.min(...heights) : 0)+" to "+heightText(heights.length ? Math.max(...heights) : 0)+
            " · ↑ "+Math.round(elevation.ascent)+" ↓ "+Math.round(elevation.descent)+" m"}</span>}
        <fieldset className={styles.markBox} disabled={!level} title={level ? "The selected height mark" : "Click a mark in the graph to select it"}>
          <span className={styles.markName}>Mark</span>
          <NumberBox label="Elevation height" value={level?.h ?? 0} min={-10000} max={10000} suffix="m" set={h=>{
            const draft = model.raise(plan.nodes.findIndex(p=>p.id===level!.node),level!.t,h);
            if (model.change(draft)) model.select({level:draft.levels.at(-1)!});
          }}/>
          <button type="button" className={styles.reset} title="Remove height mark" aria-label="Remove height" onClick={model.erase}><Icon name="trash" size={14}/></button>
        </fieldset>
      </div>
      <button type="button" className={styles.reset} aria-label="Show the steepest place" title="Select the steepest place of the road" disabled={!top} onClick={()=>model.show(top!.s)}>
        <Icon name="location" size={14}/><span className={styles.wide}>Steepest </span>{(100*Math.abs(top?.grade ?? 0)).toFixed(1)}%
      </button>
      <div className={styles.limit} role="group" aria-label="Grade limit" data-on={locked}>
        <button type="button" aria-label="Lock the grade" aria-pressed={locked} onClick={lock}
          title={locked ? "Remove the grade limit" : "Do not let height marks make the road steeper than this"}>
          <Icon name={locked ? "lock" : "unlock"} size={15}/><span className={styles.wide}>Max grade</span></button>
        <NumberBox label="Maximum grade" value={limit} min={GRADE[0]} max={GRADE[1]} step={.5} suffix="%"
          set={v=>locked ? void model.change({...plan,maxGrade:v}) : setWanted(v)}/>
      </div>
      <button type="button" className={styles.reset} aria-label="Flatten" disabled={!locked || !isSteep(elevation,maxGrade)} onClick={smooth}
        title="Lower peaks and raise dips until no place is steeper than the limit">
        <Icon name="flatten" size={14}/><span className={styles.wide}>Flatten</span>
      </button>
      <button type="button" className={styles.reset} aria-label="Reset elevation to 0 m"
        title="Set all track heights to 0 m and keep the markers" onClick={reset} disabled={!elevation.hasRelief && !elevation.base(0) && !elevation.base(road.length) && !plan.levels.some(k=>k.h!==0)}>
        <Icon name="cycle" size={14}/><span className={styles.wide}>Reset to </span>0 m
      </button>
    </div>
    {open && <Chart key={model.layout} model={model} scope={scope} setScope={setScope} hint={hint}/>}
  </section>;
}
