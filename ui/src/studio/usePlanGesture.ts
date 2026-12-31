import {useEffect, useEffectEvent, useRef, useState, type MouseEvent, type PointerEvent} from "react";
import {curveAt, distance, dot, handlePair, minus, mul, nearest, plus, point, right, sectionAt, station, type Route, type Section, type Vec} from "./curves";
import {drawFrom, drawStroke, type Camera} from "./drawing";
import {pull} from "./bends";
import {erasePoint} from "./cut";
import {boundaryAt,boundaryRange,slideBoundary} from "./sectionBoundary";
import {add, blank, closable, crossSection, dragHandle, movePoint, translate, type Layout} from "./layout";
import {resizeRoad} from "./references/reference";
import {besideRoad} from "./brush/strokes";
import type {Side} from "./edges";
import {edgeShoulder, setShoulder} from "./roadEdges";
import {useBrushGesture, type BrushPress} from "./brush/useBrushGesture";
import {useGroundGesture, type GroundPress} from "./ground/useGround";
import {useSculptGesture, type SculptPress} from "./sculpt/useSculpt";
import {addVia, bendWay, closeCircuit, drawPit, dropPiece, dropVia, movePit, onWay, pitOf, type PitEnd, type PitPart, type PitShape} from "./startPit";
import {useObjectGesture, type ObjectPress} from "./objects/useObjectGesture";
import {historyKey, type Studio, type Tool} from "./useStudio";

type Place = {clientX: number; clientY: number};
type Tapped = {point: number} | {section: number; t: number} | {stroke: number} | null;
type Action =
  | {kind:"pan"; origin: Camera}
  | {kind:"add"}
  | {kind:"tap"; at: Tapped}
  | {kind:"cut" | "line"; section: number; t: number}
  | {kind:"start"}
  | {kind:"lane"; end: PitEnd; reach: number}
  | {kind:"pit"; part: PitPart; road: Route; reach: number; from: Vec; shape: PitShape}
  | {kind:"way"; end: PitEnd; piece: number; t: number; linked: boolean; shape: PitShape}
  | {kind:"sketch"; stroke: Vec[]; zoom: number; end?: PitEnd}
  | {kind:"point"; index: number}
  | {kind:"slide"; index:number; road:Route}
  | {kind:"bend" | "move"; index: number; t: number; linked: boolean; part: Section}
  | {kind:"edge"; index: number; side: Side; part: Section}
  | {kind:"width"; index:number; normal:Vec; width:number}
  | {kind:"reference"}
  | {kind:"brush"; press: BrushPress}
  | {kind:"object"; press: ObjectPress}
  | {kind:"texture"; press: GroundPress}
  | {kind:"sculpt"; press: SculptPress}
  | {kind:"handle"; index: number; side: "out" | "in"; linked: boolean; part: Section};
// The height of the level plane that the pointer moves on. The plan ignores it.
type Gesture = Action & {id: number; plan: Layout; start: Vec; screen: Vec; h: number; moved: boolean};
/** Kinds that only need a click. Where a drag turns the camera they leave it alone. */
const CLICKS = new Set<Gesture["kind"]>(["add","tap","cut","line","start","lane"]);

/** How one view turns pixels into metres. */
export interface Space {
  world: (e: Place, h: number) => Vec | null;
  scale: (p: Vec, h: number) => number; // pixels per metre there
  plan?: {camera: Camera; move: (v: Camera) => void}; // a drag of the ground moves the drawing
  land?: (e: Place) => Vec & {h: number} | null | undefined; // the terrain under the pointer, null beside it and undefined without one
  height?: (p: Vec) => number | null; // the terrain at a place of the plan, for a view that looks straight down
  level?: (p: Vec) => number | null; // height of the terrain at a place
  station?: (e: Place) => number | null; // the road under the pointer, where it is no SVG of its own
  rim?: (e: Place, index: number, side: Side) => number; // height of the strip under the pointer
}
type PlanEvent = PointerEvent<Element>;

export function pixel(e: {clientX: number; clientY: number}, viewport: Element) {
  const box = viewport.getBoundingClientRect();
  return {x:e.clientX-box.left,y:e.clientY-box.top};
}

/** The tools that can pull a road edge. Pure. */
export const gripping = (tool: Tool) => tool === "select" || tool === "move" || tool === "points";

/** How far a place lies beside the road, measured outward on one side. Pure. */
function beside(part: Section, p: Vec, side: Side) {
  const t = nearest(part,p);
  return dot(minus(p,point(part,t)),right(curveAt(part,t).direction))*(side==="right" ? 1 : -1);
}

/** Apply the displacement to the original geometry each frame. Pure. */
function reshape(g: Gesture, delta: Vec) {
  switch (g.kind) {
    case "point": return movePoint(g.plan,g.index,plus(g.plan.nodes[g.index],delta));
    case "slide": return slideBoundary(g.plan,g.road,g.index,boundaryAt(g.road,g.index,plus(g.plan.nodes[g.index],delta)));
    case "pit": return movePit(g.plan,g.road,g.part,plus(g.from,delta),g.reach,g.shape);
    case "way": return bendWay(g.plan,g.shape,g.end,g.piece,g.t,delta,g.linked);
    case "move": return translate(g.plan,g.index,delta,g.part);
    case "bend": return pull(g.plan,g.index,g.t,delta,g.linked,g.part);
    case "width": return resizeRoad(g.plan,g.index,g.width,dot(delta,g.normal));
    case "edge": {
      // Half metres, as the wheel sets them. The road itself bends the direction of the pull.
      const pull = beside(g.part,plus(g.start,delta),g.side)-beside(g.part,g.start,g.side);
      return setShoulder(g.plan,g.index,g.side,Math.round(2*(edgeShoulder(g.plan,g.index,g.side)+pull))/2);
    }
    case "handle": {
      const start = handlePair(g.part)?.[g.side==="out" ? 0 : 1] ?? g.start;
      return dragHandle(g.plan,g.index,g.side,plus(start,delta),g.linked,g.part);
    }
    default: return g.plan;
  }
}

/** Every layout tool, for the plan and the 3D view alike. Points, handles and edges are SVG in both. A single captured pointer
 * owns each preview through release or cancellation. */
export function usePlanGesture(model: Studio, space: Space) {
  const current = useRef<Gesture | null>(null);
  const [ink, setInk] = useState<{stroke: Vec[]; zoom: number; plan?: Layout} | null>(null);
  const {plan,road,elevation,tool,select,change,setCursor,design,drawGap} = model, painter = useBrushGesture(model,space), coat = useGroundGesture(model.ground,space), chisel = useSculptGesture(model.sculpt,space), objects = useObjectGesture(model,space);
  /** The brush in hand that works on the land. */
  const landBrush = !design ? null : tool === "texture" ? coat : tool === "sculpt" && model.sculpt.possible ? chisel : null;
  const lift = () => { painter.hide(); coat.hide(); chisel.hide(); objects.hide(); };
  /** The road under the pointer as a section and the place on it. */
  const onRoad = (e: PlanEvent | MouseEvent) => {
    const {section,node,handle,edge} = (e.target as SVGElement).dataset;
    if (section !== undefined) {
      const p = space.world(e,0);
      return p && {i:+section,t:nearest(road.sections[+section],p)};
    }
    if (node !== undefined || handle || edge || pitted(e) || !road.length) return null;
    const s = space.station?.(e);
    return s == null ? null : sectionAt(road,Math.min(s,road.length));
  };
  /** A part of the pits under the pointer. It keeps the place and height it was drawn at. */
  const pitted = (e: PlanEvent | MouseEvent) => {
    const {pit,way,piece,x,y,h} = (e.target as SVGElement).dataset;
    return pit || way ? {part:pit as PitPart | undefined,way:way as PitEnd | undefined,piece:Number(piece ?? 0),h:Number(h ?? 0),from:{x:Number(x ?? 0),y:Number(y ?? 0)}} : null;
  };
  const nodeHeight = (i: number) => road.length ? elevation.at(road.sections[i]?.s ?? road.length).height : 0;
  /** What a press starts, and the height it happens at. */
  const intent = (e: PlanEvent): {action: Action; h: number} | null => {
    const {node,handle,edge,strip} = (e.target as SVGElement).dataset, view = space.plan;
    if (view && (e.button === 1 || tool === "pan")) return {action:{kind:"pan",origin:view.camera},h:0};
    if (e.button) return null;
    const {reference,widthSide}=(e.target as SVGElement).dataset;
    if (view && reference) return {action:{kind:"reference"},h:0};
    if (view && widthSide && model.selection && "section" in model.selection) {
      const {section:index,t}=model.selection;
      const normal=mul(right(curveAt(road.sections[index],t).direction),+widthSide);
      return {action:{kind:"width",index,normal,width:crossSection(plan,index,t).width},h:0};
    }
    const hit = onRoad(e), h = hit ? elevation.at(station(road.sections[hit.i],hit.t)).height : node !== undefined ? nodeHeight(+node) : 0;
    const at: Tapped = node !== undefined ? {point:+node} : hit && {section:hit.i,t:hit.t};
    if (design && (tool === "texture" || tool === "sculpt")) {
      const paint = landBrush === coat ? coat.press(e) : null, dig = landBrush === chisel ? chisel.press(e) : null;
      if (paint) return {action:{kind:"texture",press:paint},h:paint.h};
      if (dig) return {action:{kind:"sculpt",press:dig},h:dig.h};
      return {action:view ? {kind:"pan",origin:view.camera} : {kind:"tap",at:null},h:0};
    }
    if (design) {
      const {pull,emptyRail} = (e.target as SVGElement).dataset;
      // When a whole stroke is on the asphalt, the dashed editing guide is its only hit target.
      if (tool === "select" && emptyRail !== undefined) return {action:{kind:"tap",at:{stroke:+emptyRail}},h};
      const press = pull ? painter.pull(e,pull) : tool === "brush" ? painter.press(e) : null;
      if (press) return {action:{kind:"brush",press},h:press.h};
      const tapped = (): Tapped => {
        if (model.workspace !== "design" || !model.surface.paint.length && !model.surface.rails.length || (at && !view)) return at;
        const stroke = painter.tap(e, !!at);
        return stroke < 0 ? at : {stroke};
      };
      const held = objects.press(e,()=>pick(tapped()));
      if (held) return {action:{kind:"object",press:held},h:0};
      const chosen = tapped();
      return {action:view && !chosen ? {kind:"pan",origin:view.camera} : {kind:"tap",at:chosen},h};
    }
    const mark = pitted(e), lane = model.start?.pit, {pen} = model;
    // Ten pixels are close enough to the road, however far away the view is.
    const reach = (p: Vec, height: number) => Math.max(3,10/space.scale(p,height));
    if (mark && lane && tool !== "start" && tool !== "cut") {
      const {part,way,piece,from} = mark, p = space.world(e,mark.h);
      if (!p) return null;
      if ((part === "entry" || part === "exit") && tool === "freehand" && !lane.ends[part].on) {
        return {action:{kind:"sketch",stroke:[from],zoom:space.scale(p,mark.h),end:part},h:mark.h};
      }
      if (part) return {action:{kind:"pit",part,road,from,reach:reach(p,mark.h),shape:lane},h:mark.h};
      return {action:{kind:"way",end:way!,piece,t:onWay(lane,way!,piece,p),linked:!e.altKey,shape:lane},h:mark.h};
    }
    if (pen) {
      const p = space.world(e,0);
      return p && {action:{kind:"lane",end:pen,reach:reach(p,h)},h};
    }
    if (tool === "start") {
      if (hit) return {action:{kind:"line",section:hit.i,t:hit.t},h};
      if (node !== undefined && road.length) {
        const last = +node === road.sections.length;
        return {action:{kind:"line",section:last ? +node-1 : +node,t:last ? 1 : 0},h};
      }
      if (!road.length) return {action:{kind:"start"},h:0};
    }
    if (tool === "cut" && at && !(hit && plan.nodes[hit.i].gap)) {
      // The last point of a route has no section of its own.
      const last = "point" in at && at.point === road.sections.length;
      return {action:{kind:"cut",...("point" in at ? {section:last ? at.point-1 : at.point,t:last ? 1 : 0} : at)},h};
    }
    if (tool === "freehand" && (node === undefined || +node === (drawGap ?? plan.nodes.length-1))) {
      const p = space.world(e,0);
      return p && {action:{kind:"sketch",stroke:[p],zoom:space.scale(p,0)},h:0};
    }
    if (handle === "out" || handle === "in") {
      const i = model.section, part = road.sections[i];
      return {action:{kind:"handle",side:handle,index:i,linked:!e.altKey,part},
        h:elevation.at(part.s+(handle === "out" ? 0 : part.length)).height};
    }
    if (edge === "left" || edge === "right") {
      const index = +strip!;
      return {action:{kind:"edge",index,side:edge,part:road.sections[index]},h:space.rim?.(e,index,edge) ?? 0};
    }
    if (node !== undefined) {
      if (e.shiftKey && boundaryRange(plan,road,+node)) return {action:{kind:"slide",index:+node,road},h};
      return {action:{kind:"point",index:+node},h};
    }
    if (hit) {
      if (plan.nodes[hit.i].gap) return {action:{kind:"tap",at},h};
      if (plan.nodes[hit.i].curve.kind === "corner") return {action:{kind:"point",index:hit.i},h};
      return {action:{kind:e.shiftKey || tool === "move" ? "move" : "bend",index:hit.i,t:hit.t,linked:!e.altKey,part:road.sections[hit.i]},h};
    }
    if (tool === "points") return {action:{kind:"add"},h:0};
    return {action:view ? {kind:"pan",origin:view.camera} : {kind:"tap",at:null},h:0};
  };
  /** True if the tool owns this pointer from now on. */
  const begin = (e: PlanEvent) => {
    if (current.current) return false;
    const wanted = intent(e);
    if (!wanted) return false;
    const {action,h} = wanted, drawn = action.kind === "add" || action.kind === "start" || action.kind === "lane" && !space.plan && !onRoad(e) || action.kind === "sketch", start = drawn ? space.world(e,0) : space.world(e,h);
    // Above the horizon there is only the camera to move.
    if (!start && action.kind !== "tap" && action.kind !== "object") return false;
    if (e.button === 1) e.preventDefault();
    if (action.kind === "point" || action.kind==="slide") select({point:action.index});
    if (action.kind === "bend" || action.kind === "move") select({section:action.index,t:action.t});
    if (action.kind === "way") select({lane:action.end,piece:action.piece});
    if (action.kind === "edge") {
      const {index,part,side} = action;
      select(plan.nodes[index].curve.kind === "corner" ? {point:index} : {section:index,t:nearest(part,start!)});
      model.setEdgeSide("shoulder",side);
    }
    const mine = !!space.plan || !CLICKS.has(action.kind);
    if (mine) e.currentTarget.setPointerCapture(e.pointerId);
    current.current = {...action,h,id:e.pointerId,plan,start:start ?? {x:0,y:0},screen:pixel(e,e.currentTarget),moved:false};
    setCursor(null);
    return mine;
  };

  const pick = (at: Tapped) => at && "stroke" in at ? model.pickStroke(at.stroke) : select(at);
  const publish = (pen:ReturnType<typeof drawFrom>, drawn:Layout) => {
    const next=pen.finish(drawn);
    if (!change(next)) return;
    if (!pen.plan.closed && drawn.closed) { select(null); model.setTool("select"); }
    else select({point:next===drawn ? drawn.nodes.length-1 : next.nodes.findIndex(p=>p.id===drawn.nodes.at(-1)!.id)});
  };
  const update = (e: PlanEvent, finish = false) => {
    const g = current.current;
    if (!g) {
      // While the camera turns, the road only passes under the pointer.
      if (e.buttons) return lift();
      for (const brush of [coat,chisel]) if (brush === landBrush) brush.hover(e); else if (brush.ring) brush.hide();
      if (design && objects.hovering) objects.hover(e);
      if (design && tool === "brush" && !(e.target as SVGElement).dataset.pull) painter.hover(e);
      else if (painter.ghost) painter.hide();
      // Design has no use for the mark of a station on the road. It would hide the land under a brush.
      if (design) return setCursor(null);
      const {node} = (e.target as SVGElement).dataset, hit = onRoad(e);
      setCursor(hit ? station(road.sections[hit.i],hit.t) : node !== undefined && road.length ? road.sections[+node]?.s ?? road.length : null);
      return;
    }
    if (g.id !== e.pointerId) return;
    if (finish) current.current = null;
    const screen = pixel(e,e.currentTarget), p = space.world(e,g.h);
    if (distance(g.screen,screen) >= 3) g.moved = true;
    if (g.kind === "pan") {
      if (finish && !g.moved && (tool === "select" || tool === "move" || tool === "brush")) select(null);
      else space.plan?.move({...minus(g.origin,mul(minus(screen,g.screen),1/g.origin.zoom)),zoom:g.origin.zoom});
    } else if (g.kind === "reference") {
      const hit=p && g.moved && besideRoad(road,p,model.closed);
      if (hit && !plan.nodes[hit.i].gap) model.references.setAt(hit.s);
    } else if (g.kind === "sketch") {
      if (p && distance(g.stroke.at(-1)!,p)*g.zoom >= (finish ? .01 : 2)) g.stroke.push(p);
      if (g.end) {
        const {end} = g, base = add(blank(),[g.stroke[0]]), reach = Math.max(3,10/g.zoom);
        if (!finish) return setInk({stroke:[...g.stroke],zoom:g.zoom,plan:base});
        setInk(null);
        // The suggested end that a stroke begins at is a point of the way now, like the start of any other stroke.
        const fresh = !model.pit?.[end].at, drawn = drawStroke(base,g.stroke,g.zoom,model.smoothing).nodes.slice(1);
        if (drawn.length) change([...fresh ? [g.stroke[0]] : [],...drawn].reduce((value:Layout,q) => pitOf(value)![end].on ? value : drawPit(value,road,end,q,reach),g.plan));
      } else {
        const pen=drawFrom(g.plan,drawGap);
        if (!finish) return setInk({stroke:[...g.stroke],zoom:g.zoom,plan:pen.plan});
        const draft=drawStroke(pen.plan,g.stroke,g.zoom,model.smoothing);
        if (draft!==pen.plan) publish(pen,draft);
        setInk(null);
      }
    } else if (g.kind === "texture") coat.move(e,g.press,finish);
    else if (g.kind === "sculpt") chisel.move(e,g.press,finish);
    else if (g.kind === "brush") painter.move(e,g.press,g.moved,finish);
    else if (g.kind === "object") objects.move(e,g.press,g.moved,finish);
    else if (CLICKS.has(g.kind)) {
      if (!finish || g.moved) return;
      if (g.kind === "add") {
        const pen=drawFrom(g.plan,drawGap),draft=add(pen.plan,[g.start]);
        publish(pen,draft);
      }
      if (g.kind === "cut") model.divide(g.section,g.t);
      if (g.kind === "line") model.placeLine(g.section,g.t);
      if (g.kind === "start") model.placeStart(g.start);
      if (g.kind === "lane") change(drawPit(plan,road,g.end,g.start,g.reach));
      if (g.kind === "tap") pick(g.at);
    } else if (g.moved) {
      // Past the horizon the last place holds.
      if (p) change(reshape(g,minus(p,g.start)),!finish);
      else if (finish) change(plan);
    } else if (finish && g.kind === "pit") {
      // A click on a loose end draws on from it, as from the end of the road.
      if ((g.part === "entry" || g.part === "exit") && !g.shape.ends[g.part].on) model.penTo(g.part);
    } else if (finish && (tool === "points" || tool === "freehand") && g.kind === "point") {
      // Click the opposite end to close a lap or to finish its replacement road.
      const pen=drawFrom(g.plan,drawGap);
      if (g.plan.nodes[g.index].id===pen.plan.nodes[0].id && closable(pen.plan)) {
        const draft=closeCircuit(pen.plan);
        publish(pen,draft);
      }
    }
  };

  const abort = () => {
    if (!current.current) return;
    current.current = null;
    setInk(null);
    lift();
    chisel.drop();
    model.cancel();
  };
  const hide = useEffectEvent(() => { lift(); chisel.drop(); });
  useEffect(() => {
    const interrupt = (e: KeyboardEvent) => {
      const history = historyKey(e);
      if (e.key !== "Escape" && !(history && current.current)) return;
      hide();
      const {current:held} = current;
      // Escape drops a stroke of the group brush and leaves the brush in the hand.
      if (!history && held?.kind === "object" && held.press.do === "strew") e.preventDefault();
      if (held) { current.current = null; setInk(null); }
    };
    // Before the Studio's own key, which puts the tool down.
    window.addEventListener("keydown",interrupt,true);
    return () => window.removeEventListener("keydown",interrupt,true);
  },[]);

  const doubleClick = (e: MouseEvent) => {
    if (design && model.railPoints.length > 1) return model.finishRail();
    if (design || tool !== "points" && tool !== "select" && tool !== "move") return;
    // The first click selected the section, which may have put another element under the pointer.
    const target = document.elementFromPoint(e.clientX,e.clientY);
    const way = (target as SVGElement | null)?.dataset.way as PitEnd | undefined, shape = model.start?.pit;
    if (way && shape) {
      const {h,piece} = (target as SVGElement).dataset, p = space.world(e,Number(h));
      if (p) change(addVia(plan,shape,way,Number(piece),onWay(shape,way,Number(piece),p)));
      return;
    }
    const hit = target && onRoad({target,clientX:e.clientX,clientY:e.clientY} as unknown as MouseEvent);
    if (hit) model.divide(hit.i,hit.t,true);
  };
  const contextMenu = (e: MouseEvent) => {
    e.preventDefault();
    const {node,pit} = (e.target as SVGElement).dataset;
    const lane=design ? null : model.start?.pit;
    if (lane && pit?.includes("/")) return void change(dropVia(plan,lane,pit as PitPart));
    if (lane && (pit==="entry" || pit==="exit")) return void change(dropPiece(plan,lane,pit,pit==="entry" ? 0 : lane.ways.exit.length-1));
    // In 3D a right drag beside the points moves the camera.
    if (node === undefined && !space.plan || design) return;
    if (node !== undefined) change(erasePoint(plan,+node));
    select(null);
    setCursor(null);
  };

  return {ink, ghost:painter.ghost, marks:objects.marks, ring:landBrush?.ring ?? null, current, begin, events:{onPointerMove:(e:PlanEvent)=>update(e),
    onPointerUp:(e:PlanEvent)=>update(e,true),onLostPointerCapture:abort,onPointerCancel:abort,
    onDoubleClick:doubleClick,onContextMenu:contextMenu,onPointerLeave:()=>{ setCursor(null); if (!current.current) lift(); }}};
}
