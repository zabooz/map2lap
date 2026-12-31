import {folded, roundOff} from "./bends";
import {clamp, curveAt, distance, minus, mul, plus, point, station, type Route, type Section, type Vec} from "./curves";
import type {MarkedPart} from "./warnings";
import {add, crossSections, without, type Layout} from "./layout";
import type {Elevation} from "./profile";
import type {LaneLine} from "./lanes";
import type {SectionLook} from "./roadLook";
import type {Problem} from "./joints";
import type {Ribbon} from "./road";
import {closeCircuit} from "./startPit";
import {simplify} from "./project";

export interface Camera extends Vec {zoom: number}
export interface Size {width: number; height: number}
const limitZoom = (zoom: number) => clamp(zoom,.00001,32);

/** The centre of a repair and how many metres to show across the shorter side of the view. */
export interface Repair extends Vec {h:number; span:number; drive?:{direction:Vec; grade:number}}

/** The place named in the list and visited in the graph and both road views. Pure. */
export function problemPlace(road:Route,issue:Problem) {
  const section=issue.kind==="kink" ? issue.point : issue.section;
  const t=issue.kind==="kink" ? 0 : "t" in issue ? issue.t : .5;
  return {section,t,s:station(road.sections[section],t)};
}

/** Frame the place that failed the check. A bend can fold far from the middle of its section. Pure. */
export function problemView({plan,road}:Ribbon,elevation:Elevation,issue:Problem) {
  const {section,t,s}=problemPlace(road,issue), part=road.sections[section];
  const width=crossSections(plan)(section,t).width;
  // Five road widths on each side show the approach and exit. Leave both ends of a longer gap in reach.
  const span=Math.max(10*width,issue.kind==="gap" ? part.length+4*width : 0);
  const spot:Repair={...point(part,t),h:elevation.at(s).height,span};
  return {spot,s,issue,select:issue.kind==="kink" ? {point:issue.point} : {section,t}};
}

/** A repair remains centred when the height panel opens or the view changes size. Pure. */
export function repairCamera({x,y,span}:Repair,size:Size):Camera {
  return {x,y,zoom:limitZoom(Math.min(size.width,size.height)/span)};
}

/** Match toFixed(3) without formatting and parsing every value twice. Scaling can round a number onto
 * the half-millimetre boundary, where the original value decides the tie. Pure. */
function millimetres(value:number) {
  const scaled=value*1000, mm=Math.round(scaled);
  return mm-scaled===.5 ? Number(value.toFixed(3)) : mm/1000;
}
/** Compact SVG coordinates shared by the road and its height overlay. Pure. */
export const planCoords = (p: Vec) => millimetres(p.x)+","+millimetres(p.y);

export interface PlanSection {
  part: Section; strip: MarkedPart; index: number; active: boolean; zoom: number; width:number; lines?: LaneLine[];
  paving?:SectionLook; own?:SectionLook;
}
const samePoint=(a:Vec,b:Vec)=>a.x===b.x && a.y===b.y;
const sameLine=(a:Vec[],b:Vec[])=>a===b || a.length===b.length && a.every((p,i)=>samePoint(p,b[i]));

/** Only the plan projection matters to a section's SVG. A hill changes the height overlay, and dragging
 * another section changes the distances to the start, without redrawing these same edges. Pure. */
export function samePlanSection(a:PlanSection,b:PlanSection) {
  if (a.index!==b.index || a.active!==b.active || a.zoom!==b.zoom || a.width!==b.width) return false;
  if (a.own!==b.own || a.paving!==b.paving) return false;
  const {strip:x,part:p}=a, {strip:y,part:q}=b;
  if (x.warnings!==y.warnings) return false;
  if (x.gap!==y.gap || x.tunnel!==y.tunnel || x.bridge!==y.bridge || x.tooTight!==y.tooTight) return false;
  if (p!==q && (p.length!==q.length || !sameLine(p.samples,q.samples) || !samePoint(point(p,.5),point(q,.5)) ||
    !samePoint(curveAt(p,.5).direction,curveAt(q,.5).direction))) return false;
  if (x!==y && (x.rows.length!==y.rows.length || x.rows.some(({left,right},i)=>
    !samePoint(left,y.rows[i].left) || !samePoint(right,y.rows[i].right)))) return false;
  const {lines}=b;
  return a.lines===lines || !!a.lines && !!lines && a.lines.length===lines.length &&
    a.lines.every((line,i)=>line.centre===lines[i].centre && sameLine(line.points,lines[i].points));
}

/** World position of a pixel relative to the plan viewport. Pure. */
export function toWorld(camera: Camera, pixel: Vec, size: Size) {
  return plus(camera,mul(minus(pixel,{x:size.width/2,y:size.height/2}),1/camera.zoom));
}

/** Anchor the zoom to a chosen screen pixel. Pure. */
export function zoomAt(camera: Camera, pixel: Vec, size: Size, factor: number) {
  const next = {...camera,zoom:limitZoom(camera.zoom*factor)};
  return {...plus(camera,minus(toWorld(camera,pixel,size),toWorld(next,pixel,size))),zoom:next.zoom};
}

/** Fit all samples, including large sweeps beyond the plan points. Allow for the controls at the edges
 * and keep the bar at the bottom clear of the road. Pure. */
export function fitCamera(route: Route, nodes: Vec[], size: Size): Camera {
  if (!route.sections.length) return {x:nodes[0]?.x ?? 0, y:nodes[0]?.y ?? 0, zoom:1};
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const {samples} of route.sections) {
    for (const p of samples) {
      minX = Math.min(minX,p.x); minY = Math.min(minY,p.y);
      maxX = Math.max(maxX,p.x); maxY = Math.max(maxY,p.y);
    }
  }
  const along = Math.max(size.width*.6,size.width-136)/Math.max(1,maxX-minX);
  const across = Math.max(size.height*.54,size.height-184)/Math.max(1,maxY-minY);
  const zoom = limitZoom(Math.min(along,across,5));
  return {x:(minX+maxX)/2, y:(minY+maxY)/2+18/zoom, zoom};
}

/** A freehand stroke joins the previous end and snaps within a marker's reach of the start. Pure. */
export function drawStroke(plan: Layout, stroke: Vec[], zoom: number, smoothing: number, finish = true): Layout {
  const draw = (tolerance: number) => {
    const last = plan.nodes.at(-1), points = simplify(stroke,tolerance);
    if (last && points.length && distance(points[0],last)*zoom < 12) points.shift();
    if (!points.length) return plan;
    const start = plan.nodes[0] ?? points[0];
    const close = plan.nodes.length+points.length >= 4 && distance(points.at(-1)!,start)*zoom <= 12;
    if (close) points.pop();
    return add(close ? {...plan,closed:true} : plan,points);
  };
  const fine = draw(smoothing/zoom), from = plan.nodes.length;
  // Rounding waits for the end of the stroke, because it is too slow for every move of the pointer.
  if (!finish) return fine;
  // A road cannot follow a tremor that is much smaller than its own width.
  const drawn = folded(fine).some(i => i >= from-1) ? roundOff(draw(Math.max(smoothing/zoom,plan.width/20)),from) : fine;
  // Closing can rotate the points and split the grid straight. Round the new points first.
  return drawn.closed && !plan.closed ? closeCircuit({...drawn,closed:false}) : drawn;
}

/** Readable ruler steps at any magnification. Pure. */
export function tickStep(span: number) {
  const base = 10 ** Math.floor(Math.log10(span || 1));
  return base * (span/base < 1.5 ? 1 : span/base < 3.5 ? 2 : span/base < 7.5 ? 5 : 10);
}

/** Let the pen work from the upstream end of a circuit gap like an ordinary
 * open road. Only the drawing order changes. The blueprint keeps its seam. Pure. */
export function drawFrom(plan:Layout,gap?:number) {
  if (gap===undefined || !plan.closed || !plan.nodes[gap]?.gap) return {plan,finish:(next:Layout)=>next};
  const nodes=[...plan.nodes.slice(gap+1),...plan.nodes.slice(0,gap),without(plan.nodes[gap],"gap")];
  const paper={...plan,nodes,closed:false,grid:undefined,pit:undefined};
  function finish(next:Layout):Layout {
    if (next===paper) return plan;
    const nodes=next.nodes.slice(),end=nodes.length-1;
    if (!next.closed) nodes[end]={...without(nodes[end],"drawnEnd"),gap:true};
    const i=nodes.findIndex(p=>p.id===plan.nodes[0].id);
    return {...plan,nodes:[...nodes.slice(i),...nodes.slice(0,i)],levels:next.levels,nextId:next.nextId};
  }
  return {plan:paper,finish};
}
