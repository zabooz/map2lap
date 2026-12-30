import {useState} from "react";
import {distance, type Route, type Vec} from "../curves";
import type {Layout} from "../layout";
import {widthLimits, type LayerId} from "./layers";
import {layAlong, MAX_STROKES, spotsOf, stretchOf, withoutStroke, type Stretch, type Stroke} from "./strokes";

/** Along follows the road by itself, free follows the mouse. */
export type BrushMode = "along" | "free" | "erase";
export interface BrushLook {fill: string; along: number; free: number; ease: boolean; drape: boolean}
interface Session {plan: Layout; road: Route; change: (draft: Layout, preview?: boolean) => boolean; selected: number; select: (stroke: number | null) => void; full: () => void}

/** What the brush paints with, and the strokes that it adds or changes. It paints on one layer and knows nothing of what that means. */
export function useBrush(layer: LayerId, {plan, road, change, selected, select, full}: Session) {
  const [mode, setMode] = useState<BrushMode>("along");
  const [own, setOwn] = useState<BrushLook>(() => ({fill: layer === "guardrail" ? "rail" : "gravel",
    along: layer === "guardrail" ? 1.5 : 10, free: layer === "guardrail" ? 1 : 8, ease: false, drape: false}));
  const entry = plan.strokes?.[selected], stroke = entry?.layer === layer ? entry : undefined;
  // The panel shows the selected stroke, and the next one is painted like it.
  const look: BrushLook = !stroke ? own : stroke.kind === "along" ? {...own, fill: stroke.fill, drape: !!stroke.drape, along: stroke.width, ease: !!stroke.ease}
    : {...own, fill: stroke.fill, drape: !!stroke.drape, free: stroke.width};
  const draped = look.drape && {drape: true as const};
  // The width of what is selected, or of the brush in hand.
  const kind = stroke?.kind ?? (mode === "along" ? "along" : "free");
  const room = () => {
    if ((plan.strokes?.length ?? 0) < MAX_STROKES) return true;
    full();
    return false;
  };
  const along = (at: Stretch, instead = -1) => {
    const done = (instead >= 0 || room()) && layAlong(plan, road, {layer, fill: look.fill, width: look.along, ...look.ease && {ease: true}, ...draped}, at, instead);
    if (done && change(done.plan)) pick(done.index, done.plan);
  };
  const free = (path: Vec[], instead = -1, fixed = 0) => {
    if (instead < 0 && !room()) return false;
    if (layer === "guardrail" && !path.some(p => distance(path[0], p) >= .1)) return false;
    const erase = mode === "erase", strokes = [...plan.strokes ?? []], index = instead < 0 ? strokes.length : instead;
    const spots = spotsOf(plan, road, path, look.free, instead >= 0 && layer === "guardrail" ? path.length : fixed);
    strokes[index] = {kind: "free", layer, fill: look.fill, width: look.free, spots,
      ...erase ? {erase: true} : draped};
    if (!change({...plan, strokes})) return false;
    if (erase) { setOwn(look); select(null); } else pick(index, {...plan, strokes});
    return true;
  };
  const fitted = (settings: BrushLook) => ({...settings, along: Math.max(settings.along, widthLimits(layer,"along",settings.fill)[0])});
  const pick = (index: number, from = plan) => {
    const s = from.strokes![index];
    setOwn(fitted({...look, fill: s.fill, drape: !!s.drape, ...s.kind === "along" ? {along: s.width, ease: !!s.ease} : {free: s.width}}));
    select(index);
  };
  /** Change the look of the selected stroke and of the next one. */
  const setLook = (patch: Partial<BrushLook>, preview = false) => {
    const next = fitted({...look, ...patch});
    setOwn(next);
    if (stroke) change({...plan, strokes: plan.strokes!.map((s, i): Stroke => {
      if (i !== selected) return s;
      const value = {...s, fill: next.fill, width: s.kind === "free" ? next.free : next.along};
      delete value.drape;
      if (value.kind === "along") delete value.ease;
      return {...value, ...value.kind === "along" && next.ease && {ease: true}, ...next.drape && {drape: true}} as Stroke;
    })}, preview);
  };
  /** The width that belongs to what is shown. */
  const setWidth = (width: number, preview = false) => setLook(kind === "along" ? {along: width} : {free: width}, preview);
  const stretch = stroke?.kind === "along" ? stretchOf(plan, road, stroke) : null;
  return {layer, mode, setMode, look, kind, width: look[kind], setWidth, setLook, selected: stroke ? selected : -1, stroke, stretch, along, free, pick,
    remove: () => change(withoutStroke(plan, selected))};
}
export type Brush = ReturnType<typeof useBrush>;
