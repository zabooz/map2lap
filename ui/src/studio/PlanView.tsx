import {memo, useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties} from "react";
import {ErrorBoundary} from "../components/ErrorBoundary";
import {StudioPreview,type LandHeight} from "./StudioPreview";
import {curveAt, minus, mul, plus, point, right, sectionAt, unit, type Vec} from "./curves";
import {css} from "./BaseGround";
import {fitCamera, planCoords as coords, repairCamera, samePlanSection, tickStep, toWorld, zoomAt, type PlanSection, type Size} from "./drawing";
import {EdgeBands, EdgeGrips} from "./EdgeBands";
import {HeightBands, HeightLabels} from "./PlanHeights";
import {BankMark, Handles, Points, Sketch, StartMarks, type Placing} from "./PlanMarks";
import {seams,type LaneLine} from "./lanes";
import {linesOf, MARKING, roadColour, type RoadLines} from "./roadLook";
import {sectionLook} from "./roadSections";
import {ObjectRing, ObjectWheel, SelectFrame} from "./objects/ObjectMarks";
import {BrushMarks, BrushRing, PaintedAreas} from "./brush/BrushMarks";
import {Icon} from "./StudioIcons";
import {warningEdges} from "./warnings";
import {NORMAL_SPEED} from "../editor/scene/controls";
import {useCameraKeys} from "./useCameraKeys";
import {AerialLayer} from "./references/AerialLayer";
import {DetectedEdges,ReferenceMarks,WidthGrips} from "./references/ReferenceMarks";
import {gripping, pixel, usePlanGesture} from "./usePlanGesture";
import {metres, useSize, type Studio} from "./useStudio";
import styles from "./PlanView.module.css";

const place = (p: Vec, zoom: number) => "translate("+p.x+" "+p.y+") scale("+1/zoom+")";

const dash = ([on,period]: readonly [number,number]) => on+" "+(period-on);
/** One side of a double line, displaced along the normal of the lane divider. Pure. */
function parallel(points:Vec[], offset:number) {
  return points.map((p,j)=>{
    const along=minus(points[j+1] ?? p,points[j-1] ?? p);
    return coords(plus(p,mul(right(unit(along)),offset)));
  }).join(" ");
}

/** Keep the gap between a pair of lines visible even at one pixel per stroke. */
function RoadInk({paint, lanes, rows, zoom}: {paint:RoadLines; lanes:LaneLine[]; rows:PlanSection["strip"]["rows"]; zoom:number}) {
  const {edge,edgeColour,centre,centreColour}=paint;
  const inset=Math.max(MARKING.edge,1.5/zoom), shift=Math.max(MARKING.double,1/zoom);
  const inside = (side:"left"|"right") => rows.map(row=>{
    const opposite=row[side==="left" ? "right" : "left"];
    return coords(plus(row[side],mul(unit(minus(opposite,row[side])),inset)));
  }).join(" ");
  return <g data-testid="studio-road-ink" fill="none" strokeWidth={Math.max(MARKING.width,1/zoom)}>
    {edge!=="none" && (["left","right"] as const).map(side=>
      <polyline key={side} data-mark="edge" stroke={edgeColour} strokeDasharray={edge==="dashed" ? dash(MARKING.dash.edge) : undefined}
        points={inside(side)}/>)}
    {centre!=="none" && lanes.map(({points,centre:divider},i)=>divider && centre==="double" ?
      [-shift,shift].map(off=><polyline key={i+"_"+off} data-mark="double" stroke={centreColour} points={parallel(points,off)}/>) :
      <polyline key={i} data-mark={divider ? centre : "lane"} stroke={divider ? centreColour : edgeColour}
        strokeDasharray={!divider ? dash(MARKING.dash.lane) : centre==="dashed" ? dash(MARKING.dash.centre) : undefined}
        points={points.map(coords).join(" ")}/>)}
  </g>;
}

const RoadSection = memo(function RoadSection({part, strip, index, active, zoom, width, lines, paving, own}: PlanSection) {
  const centre = part.samples.map(coords).join(" ");
  const target = <polyline data-testid={strip.gap ? "studio-gap" : "studio-section"} data-section={index} points={centre} className={styles.target}
    strokeWidth={Math.max(20/zoom,width)}/>;
  // Merge would lay the road along this line.
  if (strip.gap) return <g className={styles.part} data-active={active || undefined}>
    <polyline points={centre} className={styles.gap} vectorEffect="non-scaling-stroke"/>{target}
  </g>;
  const left = strip.rows.map(row => coords(row.left)).join(" ");
  const edge = strip.rows.map(row => coords(row.right)).reverse().join(" ");
  const heading = curveAt(part,.5).direction;
  const angle = Math.atan2(heading.y,heading.x)*180/Math.PI;
  const look = own || paving?.surface || paving?.lines || paving?.colour ? sectionLook(paving,own) : undefined;
  const fill = look && (look.surface || look.colour) ? css(roadColour(look)) : undefined;
  return <g className={styles.part} data-active={active || undefined} data-buried={strip.tunnel || undefined}>
    {strip.bridge && <path data-testid="studio-bridge" d={"M"+left+"M"+edge} className={styles.deck} vectorEffect="non-scaling-stroke"/>}
    {strip.tunnel && <path data-testid="studio-tunnel" d={"M"+left+"M"+edge} className={styles.bore} vectorEffect="non-scaling-stroke"/>}
    <polygon points={left+" "+edge} data-section={index} className={styles.asphalt} style={fill ? {"--paving-color":fill} as CSSProperties : undefined}/>
    <path d={"M"+left+"M"+edge} className={styles.edges} vectorEffect="non-scaling-stroke"/>
    {look ? width*zoom>=6 && <RoadInk paint={linesOf(look)} rows={strip.rows} zoom={zoom} lanes={lines ?? [{points:part.samples,centre:true}]}/> :
      (lines?.map(line=>line.points.map(coords).join(" ")) ?? [centre]).map((points,k)=><polyline key={k} points={points} data-testid={lines && "studio-lane-line"} className={styles.centre} vectorEffect="non-scaling-stroke"/>)}
    {warningEdges(strip).map(([a,b],k)=><polygon key={k} className={styles.warning} data-testid="studio-road-warning"
      points={a.concat(b.reverse()).map(coords).join(" ")} vectorEffect="non-scaling-stroke"/>)}
    {part.length*zoom > 65 && <path transform={place(point(part,.5),zoom)+" rotate("+angle+")"}
      d="M-5 -4 5 0 -5 4 -3 0Z" className={styles.arrow}/>}
    {target}
  </g>;
},samePlanSection);

function Canvas({model,size}: {model: Studio; size: Size}) {
  const [camera,move] = useState(()=> fitCamera(model.road,model.plan.nodes,size));
  // The elevation panel can take its space after the first fit. A pan or zoom replaces the camera
  // and keeps that view through later resizes until the next Fit view.
  const [fitted,setFitted] = useState({fit:model.fit,size,camera});
  const resized = fitted.size.width!==size.width || fitted.size.height!==size.height;
  if (fitted.fit!==model.fit || resized && fitted.camera===camera) {
    const next = model.fit.spot ? repairCamera(model.fit.spot,size) : fitCamera(model.road,model.plan.nodes,size);
    setFitted({fit:model.fit,size,camera:next});
    move(next);
  }
  const svg = useRef<SVGSVGElement>(null);
  const {zoom} = camera, cx = size.width/2, cy = size.height/2;
  const tx = cx-camera.x*zoom, ty = cy-camera.y*zoom;
  const heights = useRef<LandHeight>(null);
  const gestures = usePlanGesture(model,{scale:()=>zoom,plan:{camera,move},
    height:p=>heights.current?.(p) ?? null,
    world:e=>toWorld(camera,pixel(e,svg.current!),size)});
  useCameraKeys(model.active && !model.preview3D,(held,seconds)=>{
    const x=Number(held.has("KeyD"))-Number(held.has("KeyA")), y=Number(held.has("KeyS"))-Number(held.has("KeyW"));
    if (gestures.current.current || !x && !y) return;
    // One viewport height per second at the default speed.
    const step=seconds*model.controls.fly/NORMAL_SPEED*size.height/Math.hypot(x,y);
    move(c=>({x:c.x+x*step/c.zoom,y:c.y+y*step/c.zoom,zoom:c.zoom}));
  });
  const wheel = useEffectEvent((e: WheelEvent) => {
    e.preventDefault();
    if (gestures.current.current) return;
    const dy = e.deltaY*(e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1);
    move(zoomAt(camera,pixel(e,svg.current!),size,Math.exp(-dy*.0016)));
  });
  useEffect(() => {
    const area = svg.current!;
    const handler = (e: WheelEvent) => wheel(e);
    area.addEventListener("wheel",handler,{passive:false});
    return () => area.removeEventListener("wheel",handler);
  },[]);

  const {plan,road,surface,tool,highlightedSection,location,heightScale,showHeights} = model;
  const {view,update}=model.references;
  const aerial=view.aerial && !model.preview3D && model.active && plan.geo;
  const lines = useMemo(()=>seams(surface),[surface]);
  const painted=model.design && !(showHeights && heightScale);
  const paving=painted && (!plan.fastDesign || plan.paving?.surface) ? plan.paving : undefined;
  const ruler = tickStep(95/zoom), spacing = ruler*zoom/5;
  const marker = location !== null && road.sections.length ? sectionAt(road,location).position : null;
  const marks: Placing = {place:p=>place(p,zoom),trail:points=>points.map(coords).join(" "),path:points=>points.map(coords).join(" "),pin:p=>place(p,zoom)};
  const zoomBy = (factor:number) => move(zoomAt(camera,{x:cx,y:cy},size,factor));
  return <>
    <ErrorBoundary message="Preview unavailable">
      <StudioPreview model={model} heights={heights} planCamera={model.preview3D ? null : camera}/>
    </ErrorBoundary>
    <div className={styles.overlay} hidden={model.preview3D}>
    {plan.geo && <AerialLayer anchor={plan.geo} enabled={!!aerial} road={road} camera={camera} size={size}
      opacity={view.opacity} setOpacity={opacity=>update({opacity})}/>}
    <svg ref={svg} className={styles.canvas} data-testid="studio-plan" data-tool={tool}
      data-photo={!!aerial || undefined}
      data-elevation={showHeights && !!heightScale} data-thin={plan.width*zoom<6}
      aria-label="Layout plan" onPointerDown={gestures.begin} {...gestures.events}>
      <defs>
        <pattern id="studio-dots" width={spacing} height={spacing} patternUnits="userSpaceOnUse" x={tx-spacing/2} y={ty-spacing/2}>
          <circle cx={spacing/2} cy={spacing/2} r={1} className={styles.dot}/>
        </pattern>
        <pattern id="studio-grid" width={spacing*5} height={spacing*5} patternUnits="userSpaceOnUse" x={tx} y={ty}>
          <path d={"M0 "+spacing*5+"V0H"+spacing*5} className={styles.grid}/>
        </pattern>
      </defs>
      {!aerial && <><rect width="100%" height="100%" fill="url(#studio-grid)"/>
      <rect width="100%" height="100%" fill="url(#studio-dots)"/>
      <path d="M-7 0H7 M0 -7V7" transform={"translate("+tx+" "+ty+")"} className={styles.origin}/></>}
      <g transform={"translate("+tx+" "+ty+") scale("+zoom+")"}>
        {!model.preview3D && showHeights && heightScale && <g opacity={aerial ? .25 : 1}><HeightBands surface={surface} range={heightScale}/></g>}
        {/* Layout shows the road alone. What Design adds beside it shows there. */}
        {model.design && <PaintedAreas areas={surface.paint}/>}
        <EdgeBands strips={model.strips} dressed={model.design} barriers={model.barriers}/>
        {/* A tunnel lies under the other road and a bridge over it. */}
        {[-1,0,1].flatMap(level => road.sections.map((part,i) => Number(surface.parts[i].bridge)-Number(surface.parts[i].tunnel)===level &&
          <RoadSection key={plan.nodes[i].id} part={part} strip={model.drawing.parts[i]} index={i} active={i===highlightedSection} zoom={zoom} width={plan.width}
            lines={lines?.[i]} paving={paving} own={painted ? plan.nodes[i].paving : undefined}/>))}
        <DetectedEdges model={model}/>
        {!model.design && gripping(tool) && <EdgeGrips strips={model.strips} width={12/zoom}/>}
        {gestures.ink && <Sketch plan={gestures.ink.plan ?? plan} ink={gestures.ink} smoothing={model.smoothing} view={marks}/>}
        {!model.design && model.start && <StartMarks shape={model.start} pen={model.pen} lane={model.lane} view={marks} named={!model.closed}/>}
        <Handles model={model} view={marks}/>
        <Points model={model} view={marks}/>
        {!model.design && <BankMark model={model} view={marks}/>}
        {!model.preview3D && <><WidthGrips model={model} zoom={zoom}/><ReferenceMarks model={model} zoom={zoom}/></>}
        {gestures.ring && <BrushRing {...gestures.ring} trail={points=>points.map(coords).join(" ")}/>}
        {model.design && <BrushMarks surface={surface} brush={model.brush} ghost={gestures.ghost} railPoints={model.railPoints} fittedRails={model.fittedRails}
          trail={points=>points.map(coords).join(" ")} pin={p=>place(p,zoom)}/>}
        <ObjectRing marks={gestures.marks} trail={points=>points.map(coords).join(" ")}/>
        {marker && <circle data-testid="studio-location" transform={place(marker,zoom)} className={styles.cursor} r={5}/>}
      </g>
      <HeightLabels model={model} camera={camera} size={size}/>
    </svg>
    <SelectFrame frame={gestures.marks.frame}/>
    {!model.design && !plan.nodes.length && !gestures.ink && <div className={styles.empty}>
      {tool === "start" ? "Click where the start line should be" : tool === "freehand" ? "Drag to sketch your track" : tool === "points" ? "Click to place the start" : "Choose Start line, Points or Freehand to draw"}
    </div>}
    <div className={styles.scale} style={{width:ruler*zoom}}>{metres(ruler)}</div>
    <div role="group" aria-label="Plan navigation" className={styles.controls}>
      <button title="Pan (WASD or middle drag)" aria-label="Pan" aria-pressed={tool==="pan"}
        onClick={()=>model.setTool(tool==="pan" ? "select" : "pan")}><Icon name="pan"/></button>
      <button title="Zoom out" aria-label="Zoom out" onClick={()=>zoomBy(1/1.35)}><Icon name="minus"/></button>
      <button title="Zoom in" aria-label="Zoom in" onClick={()=>zoomBy(1.35)}><Icon name="plus"/></button>
    </div>
    </div>
    {model.workspace==="design" && <ObjectWheel model={model}/>}
    {model.workspace==="fast" && !model.road.length && <div className={styles.empty}>
      Generate a layout here or draw your track in Layout
    </div>}
  </>;
}

export function PlanView({model}: {model:Studio}) {
  const host = useRef<HTMLDivElement>(null);
  const size = useSize(host);
  return <div ref={host} className={styles.view}>
    {size.width>0 && <Canvas key={model.layout} model={model} size={size}/>}
  </div>;
}
