import {useState} from "react";
import {sectionAt, type Vec} from "../curves";
import type {Side} from "../edges";
import {crossSection} from "../layout";
import type {Space} from "../usePlanGesture";
import type {Studio} from "../useStudio";
import {areaField, areasOf, freeShape, shapesOf, stretchShape, type Area} from "./area";
import {layerOf} from "./layers";
import {besideRoad, type Stretch} from "./strokes";

type Place = {clientX: number; clientY: number};
type Spot = NonNullable<ReturnType<typeof besideRoad>> & {p: Vec; h: number};
/** One press of the mouse with a brush in hand. */
export type BrushPress = {s: number; h: number} & (
  | {do: "along"; side: Side; from: number}
  | {do: "free"; path: Vec[]}
  | {do: "pull"; index: number; part: "from" | "to" | "rim"; was: Stretch & {width: number}; origin: number; off: number});
export interface Ghost {areas: Area[]; erase: boolean; hover: boolean}

/** Painting for the plan and the 3D view alike. It shows an outline while the mouse is down and changes the layout on release, since
 * the land under a design takes a moment to follow. */
export function useBrushGesture(model: Studio, space: Space) {
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const {plan, road, surface, elevation, brush} = model;
  const heights = elevation.keys.map(k => k.h), low = Math.min(0, ...heights), high = Math.max(0, ...heights);
  /** The place under the pointer on ground level with the road. A view in perspective has to know that height first, so try some and
   * correct them. */
  const spotAt = (e: Place, near?: number, level = false): Spot | null => {
    // In 3D the land in sight is what counts, also on a hill far above the road.
    const land = level ? undefined : space.land?.(e);
    if (land === null) return null;
    if (land) {
      const at = besideRoad(road, land, plan.closed, near === undefined ? near : (near%road.length+road.length)%road.length);
      return at && {...at, p: {x: land.x, y: land.y}, h: land.h};
    }
    const known = near === undefined ? undefined : (near%road.length+road.length)%road.length;
    const tries = known !== undefined ? [elevation.at(known).height] : space.plan ? [0] : [0, .25, .5, .75, 1].map(t => low+(high-low)*t);
    let best: Spot | null = null;
    for (let h of tries) for (let k = 0; k < 4; k++) {
      const p = space.world(e, h), at = p && besideRoad(road, p, plan.closed, known);
      if (!p || !at) break;
      const real = elevation.at(at.s).height;
      if (space.plan || Math.abs(real-h) < .1 || k === 3 && known !== undefined) { if (!best || at.off < best.off) best = {...at, p, h: real}; break; }
      h = real;
    }
    return best;
  };
  /** Metres from the centre line to where a stroke along the road begins. */
  const edge = (s: number, side: Side) => {
    const {i, t} = sectionAt(road, s);
    return crossSection(plan, i, t).width/2+(plan.nodes[i].edges?.[side]?.shoulder ?? 0);
  };
  const close = ({s, side, off}: Spot) => off <= edge(s, side)+brush.look.along+10;
  /** The next distance along the road, counted on past the start of a lap. */
  const onward = (before: number, s: number) => plan.closed ? before+((s-before)%road.length+1.5*road.length)%road.length-road.length/2 : s;
  const show = (shape: ReturnType<typeof stretchShape>, erase = false, hover = false) => setGhost(shape && {areas: areasOf([shape]), erase, hover});
  const look = {layer: brush.layer, fill: brush.look.fill};
  const showAlong = (at: Stretch, width = brush.look.along, ease = brush.look.ease, hover = false) => show(stretchShape(surface, {...look, width, ...ease && {ease: true}}, at), false, hover);
  const showFree = (path: Vec[], hover = false) => show(freeShape({...look, width: brush.look.free}, path), brush.mode === "erase", hover);
  /** The topmost stroke of this layer under a place, or -1. An eraser cannot be picked. */
  const strokeAt = (p: Vec) => {
    const {on} = areaField(surface.paint)(p.x, p.y);
    if (on < 0) return -1;
    const shapes = shapesOf(surface, plan.strokes ?? []);
    for (let i = shapes.length-1; i >= 0; i--) if (shapes[i]?.fill && shapes[i]!.layer === brush.layer && shapes[i]!.covers(p.x, p.y)) return i;
    return -1;
  };

  /** A press on one of the marks of the selected stroke. */
  const pull = (e: Place, part: "from" | "to" | "rim"): BrushPress | null => {
    const was = brush.stretch, spot = was && spotAt(e, part === "rim" ? undefined : was[part]);
    return spot && {do: "pull", index: brush.selected, part, was: {...was, width: brush.look.along}, s: part === "rim" ? spot.s : onward(was[part], spot.s),
      origin: part === "rim" ? spot.s : onward(was[part], spot.s), off: spot.off, h: spot.h};
  };
  /** A press with the brush. Null where it has nothing to paint, so the view can move instead. */
  const press = (e: Place): BrushPress | null => {
    const spot = spotAt(e);
    if (!spot) return null;
    if (brush.mode === "along") return close(spot) ? {do: "along", side: spot.side, from: spot.s, s: spot.s, h: spot.h} : null;
    showFree([spot.p]);
    return {do: "free", path: [spot.p], s: spot.s, h: spot.h};
  };
  const pulled = (g: Extract<BrushPress, {do: "pull"}>, off: number) => {
    const by = g.s-g.origin, {from, to, width} = g.was, [least, most] = layerOf(brush.layer).width;
    if (g.part === "rim") return {...g.was, width: Math.max(least, Math.min(most, Math.round(2*(width+off-g.off))/2))};
    return g.part === "from" ? {...g.was, from: Math.max(plan.closed ? to-road.length+1 : 0, Math.min(from+by, to-2))}
      : {...g.was, to: Math.min(plan.closed ? from+road.length-1 : road.length, Math.max(to+by, from+2))};
  };
  const move = (e: Place, g: BrushPress, moved: boolean, finish: boolean) => {
    if (g.do === "free") {
      const spot = spotAt(e, g.s) ?? spotAt(e), last = g.path.at(-1)!;
      if (spot) { g.s = spot.s; g.h = spot.h; }
      if (spot && Math.hypot(spot.p.x-last.x, spot.p.y-last.y) > (finish ? .05 : Math.max(.5, brush.look.free/10))) g.path.push(spot.p);
      if (!finish) return showFree(g.path);
      setGhost(null);
      return brush.free(g.path);
    }
    // An end can be pulled on past the land.
    const spot = spotAt(e, g.s) ?? spotAt(e, g.s, true);
    if (spot) g.s = onward(g.s, spot.s);
    if (g.do === "along") {
      const at = {side: g.side, from: Math.min(g.from, g.s), to: Math.max(g.from, g.s)};
      if (!finish) { if (moved) showAlong(at); return; }
      setGhost(null);
      if (moved) return brush.along(at);
      const index = spot ? strokeAt(spot.p) : -1;
      return index < 0 ? model.select(null) : brush.pick(index);
    }
    const {width, ...at} = pulled(g, spot?.off ?? g.off);
    if (!finish) { if (moved) showAlong(at, width); return; }
    setGhost(null);
    if (!moved) return;
    if (g.part === "rim") brush.setWidth(width);
    else brush.along(at, g.index);
  };
  /** Show what a press here would begin. */
  const hover = (e: Place | null) => {
    const spot = e && spotAt(e);
    if (!spot || brush.mode === "along" && !close(spot)) return setGhost(null);
    // A short piece shows on which side it lies and how wide it is.
    if (brush.mode === "along") showAlong({side: spot.side, from: Math.max(0, spot.s-1), to: Math.min(spot.s+1, plan.closed ? Infinity : road.length)}, undefined, false, true);
    else showFree([spot.p], true);
  };
  const tap = (e: Place, nearRoad: boolean) => {
    const spot = spotAt(e);
    // In the plan the wide click target reaches into the runoff. Only the asphalt itself covers the paint.
    if (!spot || (nearRoad && spot.off <= crossSection(plan, spot.i, spot.t).width/2)) return -1;
    return strokeAt(spot.p);
  };
  return {ghost, hide: () => setGhost(null), press, pull, move, hover, tap};
}
