import {useState} from "react";
import {Seg} from "../components/Seg";
import {notes} from "./brush/BrushControls";
import {layerOf, widthLimits} from "./brush/layers";
import {BRUSH_SIZE} from "./brush/size";
import {GROUND_LIMITS} from "./ground/strokes";
import {bySpeed, SCULPT_LIMITS} from "./sculpt/sculpt";
import {GROUP} from "./objects/useGroupBrush";
import {RAISE, SCALE} from "./objects/objects";
import {some} from "./objects/ObjectControls";
import {UNCHANGED, type Look} from "./objects/stamp";
import {GroundLook} from "./ground/GroundLook";
import {NumberBox, Slider} from "./StudioFields";
import styles from "./BrushSettings.module.css";
import panel from "./StudioPanel.module.css";
import type {Studio, Tool} from "./useStudio";

/** The tools of Design that work with a brush. */
type Held = "sculpt" | "brush" | "texture" | "group" | "remove";
const brushes: readonly Tool[] = ["sculpt", "brush", "texture", "group", "remove"] satisfies Held[];
interface Field {label: string; name: string; value: number; limits: readonly [number, number]; step: number; suffix: string;
  /** The ends of the slider, where a number may go far beyond what is of use. */
  slide?: readonly [number, number]; title?: string; set?: (value: number, live?: boolean) => void}

/** The seven common settings of a paint brush, or the offset of a rail. A setting without `set` does not apply. Pure. */
export function brushFields({ground, sculpt, brush, objects}: Pick<Studio, "ground" | "sculpt" | "brush"> & {objects: Pick<Studio["objects"], "group" | "radius" | "setRadius" | "brush" | "share" | "setShare">}, held: Held): Field[] {
  const share = (value: number) => Math.round(100*value), percent = ([low, high]: readonly [number, number]) => [100*low, 100*high] as const;
  const {look} = sculpt, coat = ground.look, moves = bySpeed(look.kind), of = {sculpt: "Terrain", texture: "Texture", brush: layerOf(brush.layer).title, group: "Group", remove: "Delete"}[held];
  const {group} = objects;
  if (held === "brush" && brush.layer === "guardrail") return brush.kind === "free" ? [] : [
    {label: "Offset", name: "Barrier offset", suffix: "m", title: "Distance from the outside of the shoulder",
      value: brush.width, limits: widthLimits(brush.layer, brush.kind, brush.look.fill), step: .25, set: brush.setWidth}];
  const size: Pick<Field, "value" | "limits" | "step" | "title" | "set"> = held === "sculpt" ? {value: look.size, limits: SCULPT_LIMITS.size, step: 1, set: v => sculpt.setSize(v)}
    : held === "texture" ? {value: coat.size, limits: GROUND_LIMITS.size, step: .5, set: (v: number) => ground.setLook({size: v})}
    : held === "group" ? {value: 2*group.size.radius, limits: BRUSH_SIZE, step: 1, title: "Shift with the wheel", set: v => group.set("radius", v/2)}
    : held === "remove" ? {value: 2*objects.radius, limits: BRUSH_SIZE, step: 1, title: "Ctrl with the wheel", set: v => objects.setRadius(v/2)}
    : {value: brush.width, limits: widthLimits(brush.layer, brush.kind), step: .5, set: brush.setWidth};
  const part = (key: "strength" | "soft", label: string, whole: number): Field => ({label, name: of+" "+label.toLowerCase(), step: 1, suffix: "%", ...held === "remove" && key === "strength" && objects.brush ? {value: share(objects.share), limits: [1, 100], title: "How many of the objects under the brush a stroke deletes", set: v => objects.setShare(v/100)}
    : held === "brush" || held === "group" || held === "remove" ? {value: whole, limits: [0, 100]}
    : held === "texture" ? {value: share(coat[key]), limits: percent(GROUND_LIMITS[key]), set: v => ground.setLook({[key]: v/100})}
    : {value: share(look[key]), limits: percent(SCULPT_LIMITS[key]), set: key === "strength" && moves ? undefined : v => sculpt.setLook({[key]: v/100})}});
  return [
    // Along the road it is how far the ground reaches from the road, not across the brush.
    {label: held === "brush" && brush.kind === "along" ? "Width" : "Size", name: of+(held === "brush" && brush.kind === "along" ? " width" : " brush size"), suffix: "m", ...size},
    part("strength", "Strength", 100), part("soft", "Soft edge", 0),
    {label: "Speed", name: "Terrain speed", value: look.speed, limits: SCULPT_LIMITS.speed, step: .2, suffix: "m/s", set: held === "sculpt" && moves ? v => sculpt.setLook({speed: v}) : undefined},
    {label: "Patch size", name: "Texture patch size", value: coat.patch, limits: GROUND_LIMITS.patch, step: .5, suffix: "m", set: held === "texture" && coat.mix ? v => ground.setLook({patch: v}) : undefined},
    {label: "Density", name: "Group density", value: group.size.density, limits: [GROUP.density[0], GROUP.density[1]], step: GROUP.density[2], slide: [GROUP.density[0], 100], suffix: "/100 m²",
      title: "Objects asked for on 100 square metres (Ctrl with the wheel)", set: held === "group" ? v => group.set("density", v) : undefined},
    {label: "Spacing", name: "Group spacing", value: group.size.spacing, limits: [GROUP.spacing[0], GROUP.spacing[1]], step: GROUP.spacing[2], slide: [GROUP.spacing[0], 20], suffix: "m",
      title: "Least distance to other objects (Alt with the wheel)", set: held === "group" ? v => group.set("spacing", v) : undefined},
  ];
}

/** The values of the objects that are selected or in the hand. Without any they cannot be set. Pure. */
export function objectFields({values, set}: Pick<Studio["objects"], "values" | "set">): Field[] {
  const now = values ?? UNCHANGED, to = (key: keyof Look, factor = 1) => values ? (v: number, live?: boolean) => set(key, v/factor, live) : undefined;
  return [
    {label: "Turn", name: "Object turn", value: now.turn, limits: [-180, 180], step: 5, suffix: "°", title: "Shift with the wheel", set: to("turn")},
    {label: "Tilt", name: "Object tilt", value: now.tilt ?? 0, limits: [-180, 180], step: 5, suffix: "°", title: "Tips forwards, or backwards below zero (Ctrl and Alt with the wheel)", set: to("tilt")},
    {label: "Lean", name: "Object lean", value: now.lean ?? 0, limits: [-180, 180], step: 5, suffix: "°", title: "Tips to its right side, or to its left below zero", set: to("lean")},
    {label: "Raise", name: "Object raise", value: now.raise, limits: [-RAISE, RAISE], step: .1, slide: [-20, 20], suffix: "m", title: "Ctrl with the wheel", set: to("raise")},
    {label: "Size", name: "Object size", value: 100*now.scale, limits: [100*SCALE[0], 100*SCALE[1]], step: 5, slide: [100*SCALE[0], 300], suffix: "%", title: "Alt with the wheel", set: to("scale", 100)},
  ];
}

const names = {sculpt: "Shape terrain", texture: "Ground textures", group: "Groups", remove: "Delete objects"};

/** What to do with the brush in hand, or what its last stroke did. */
function hint({tool, brush, ground: {look}, objects: {group, brush: wiping, share}, showTerrain}: Studio, held: Held) {
  switch (held) {
    case "brush":
      if (brush.layer === "guardrail") return brush.kind === "along" ? "Drag along a road edge. Pull either end or the barrier itself." :
        brush.stroke ? "Drag a point to move it. X deletes the barrier." : "Drag or click points. Enter finishes the barrier. Esc cancels.";
      return tool === "brush" || !brush.stroke ? notes[brush.mode] : brush.stretch ? "Pull an end or the outer edge to change it." : "Change its surface or size, or delete it with X.";
    case "sculpt": return "Hold on the land, longer for more. Press Esc when you are done.";
    case "group": return showTerrain ? group.note || "Click to plant, or drag to paint. Press Esc when you are done." : "Draw a road first. The brush paints on the land around it.";
    case "remove": return (!wiping ? "Click objects to delete them." : share < 1 ? "Drag over objects to thin them out. Every stroke takes some more." : "Drag over objects to delete them.")+" Press Esc when you are done.";
    case "texture": return look.mix && !look.erase && look.textures.length < 2 ? "Choose one or two more textures for the mix." : "Drag over the land. The grip stays. Press Esc when you are done.";
  }
}

/** What to do with the object tool in hand. */
function objectHint({tool, objects: {stamp, selected}}: Studio) {
  if (tool === "insert") return "Click to place it. Press Esc when you are done.";
  if (tool === "copy") return stamp ? "Click to place a copy. Press Esc when you are done." : "Click an object to copy it.";
  return selected.length ? "Drag to move, or delete with X." : "Click an object, or drag a rectangle around several.";
}

const heldOf = ({tool, brush}: Studio): Held | "object" => brush.stroke ? "brush" : brushes.includes(tool) ? tool as Held : "object";

/** What the block shows values for, as a text that changes with every tool taken up and every selection. Empty while there is nothing to set. Pure. */
export function inUse(model: Studio) {
  const held = heldOf(model), {brush, sculpt, ground, objects: {stamp, selected}} = model;
  if (held === "object") return stamp ? "stamp" : selected.length ? "objects "+selected.length+" "+selected[0] : "";
  return held+" "+{sculpt: sculpt.look.kind, brush: brush.layer+" "+brush.mode, texture: ground.look.erase, group: "", remove: ""}[held];
}

/** The tabs below the view in Design. They and the tools in the left panel follow each other: Transform and Brush take up a tool,
 * and a tool taken up brings its tab. They stay in place while what is below them changes. */
export function DesignTabs({model, setOpen}: {model: Studio; setOpen: (open: boolean) => void}) {
  const {graph, setGraph, sculpt} = model, held = heldOf(model);
  const [last, setLast] = useState<Held>("sculpt");
  // Delete is no brush to come back to by accident.
  if (held !== "object" && held !== "remove" && held !== last) setLast(held);
  const choose = (tab: "transform" | "brush" | "elevation") => {
    setOpen(true);
    setGraph(tab === "elevation");
    if (tab === "transform" && held !== "object") { model.setTool("select"); if (model.brush.stroke) model.select(null); }
    if (tab === "brush" && held === "object") {
      // Runoff is the brush that every land takes.
      model.setTool(last === "sculpt" && !sculpt.possible ? "brush" : last);
      model.select(null);
    }
  };
  return <Seg choices={[["transform", "Transform"], ["brush", "Brush"], ["elevation", "Elevation"]] as const} value={graph ? "elevation" : held === "object" ? "transform" : "brush"}
    onChoose={choose} tabs={{label: "Below the view"}}/>;
}

/** Length and number of continuous runs of barriers on the land, excluding gaps in the drawn line. */
function RailFit({model: {railBrush: brush, railPoints, fittedRails}}: {model: Studio}) {
  const fit = fittedRails?.get(brush.selected), free = brush.kind === "free";
  const count = (n: number, label: string) => n+" "+label+(n === 1 ? "" : "s");
  return <div className={styles.fit} role="group" aria-label="Barrier fit">
    <div className={styles.stats}>
      {fit ? <><b>{fit.length.toFixed(1)} m</b><span>{count(fit.panels, "panel")}</span><span>{count(fit.runs.length, "run")}</span></> :
        <><b>{free ? "Freehand" : "Follow road"}</b>{free && <span>{count(railPoints.length, "point")}</span>}</>}
    </div>
    <p className={panel.note}>{fit && !fit.panels ? "No panels fit here. Move the line onto open ground." :
      fit?.gaps ? "Road crossings stay open. Only solid lines have panels." :
      free ? "Each point sets a post. Road crossings stay open." : "The offset starts at the outer edge of the shoulder. Drawn barriers stop at bridges and tunnels."}</p>
  </div>;
}

/** The values of the tool in hand, below the view, one place for all brushes and objects of Design. Each brush keeps its own.
 * away: the elevation graph is shown in its place. */
export function BrushSettings({model, open, away}: {model: Studio; open: boolean; away: boolean}) {
  const {brush, sculpt, objects} = model, {selected, stamp} = objects;
  const held = heldOf(model), object = held === "object", wiping = held === "remove", title = object ? "Transform" : "Brush";
  const off = held === "sculpt" && !sculpt.possible;
  const rail = held === "brush" && brush.layer === "guardrail";
  const name = object ? selected.length ? some(selected.length)+" selected" : stamp ? stamp.length === 1 ? stamp[0].ref.name : some(stamp.length) : "" : held === "brush" ? layerOf(brush.layer).title : names[held];
  return <section className={styles.dock} data-open={open} data-away={away || undefined} data-studio-controls="" aria-label={title}>
    <div className={styles.head}><span className={panel.metrics}>{name}</span>
      <p className={panel.note}>{object ? objectHint(model) : hint(model, held)}</p></div>
    <div className={styles.body} data-object={object} data-rail={rail ? brush.kind : undefined} hidden={!open}>
      <fieldset disabled={off} className={styles.fields}>
        {(object ? objectFields(objects) : brushFields(model, held)).map(({label, name, value, limits: [min, max], step, slide: [low, high] = [min, max], suffix, title, set}) => <fieldset key={name} className={styles.field} disabled={!set || wiping && !objects.brush} title={title}>
          <span>{label}</span><Slider label={"Adjust "+name.toLowerCase()} value={Math.min(high, Math.max(low, value))} min={low} max={high} step={step} set={(v, live) => set?.(v, live)}/>
          <NumberBox label={name} value={value} min={min} max={max} step={step} suffix={suffix} set={v => set?.(v)}/>
        </fieldset>)}
      </fieldset>
      {rail && <RailFit model={model}/>}
      <GroundLook model={model} shown={!object && !rail} off={held !== "texture" || off}/>
    </div>
  </section>;
}
