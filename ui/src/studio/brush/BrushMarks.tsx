import {memo, useMemo} from "react";
import type {Vec} from "../curves";
import type {EdgePoint} from "../roadEdges";
import type {Ribbon} from "../road";
import {edgeField, roadBoundary} from "../terrainField";
import {areasOf, shapesOf, type Area} from "./area";
import {layerOf} from "./layers";
import type {RailFit} from "./guardrails";
import type {Brush} from "./useBrush";
import type {Ghost} from "./useBrushGesture";
import styles from "./BrushMarks.module.css";

const draw = (loops: Vec[][], line: (points: Vec[]) => string) => loops.map(loop => { const at = line(loop); return at && "M"+at+"Z"; }).join("");
const flat = (points: Vec[]) => points.map(p => p.x.toFixed(2)+","+p.y.toFixed(2)).join(" ");

/** The painted ground of a layout in the plan. */
export const PaintedAreas = memo(function PaintedAreas({areas}: {areas: Area[]}) {
  return <g className={styles.areas}>{areas.map(({layer, fill, drape = false, loops}) => <path key={layer+fill+drape} data-testid="studio-painted" data-fill={fill} d={draw(loops, flat)}
    fill={"#"+layerOf(layer).fills.find(f => f.id === fill)!.colour.toString(16).padStart(6, "0")} fillRule="evenodd"/>)}</g>;
});

/** The rim of the texture brush on the land. trail: as for BrushMarks. */
export function BrushRing({at, size, land, trail}: {at: Vec; size: number; land?: (p: Vec) => number | null; trail: (points: EdgePoint[]) => string}) {
  const points = Array.from({length: 40}, (_, i): EdgePoint => {
    const a = i*Math.PI/20, x = at.x+Math.cos(a)*size/2, y = at.y+Math.sin(a)*size/2;
    return {x, y, h: land?.({x, y}) ?? 0};
  }), line = trail(points);
  return line && <path data-testid="studio-brush-ring" d={"M"+line+"Z"} className={styles.ring} vectorEffect="non-scaling-stroke"/>;
}

/** What the brush is laying, and the selected stroke with what can be pulled: both ends and the outside. */
export function BrushMarks({surface, brush, ghost, trail, pin, land, railPoints, fittedRails}: {surface: Ribbon; brush: Brush; ghost: Ghost | null; railPoints: Vec[]; fittedRails?: Map<number, RailFit>;
  trail: (points: EdgePoint[]) => string; pin: (p: EdgePoint) => string | undefined; land?: (p: Vec) => number | null}) {
  const {stroke, stretch} = brush;
  const height = useMemo(() => { const {edges} = roadBoundary(surface); return edges.length ? edgeField(edges) : null; }, [surface]);
  const chosen = useMemo(() => {
    const [shape] = stroke?.layer === "runoff" ? shapesOf(surface, [stroke]) : [];
    return shape && {loops: areasOf([shape])[0]?.loops ?? [], shape};
  }, [surface, stroke]);
  // The land in sight, or the level of the road where there is none.
  const raised = (p: Vec): EdgePoint => ({x: p.x, y: p.y, h: land?.(p) ?? height?.(p.x, p.y, true).h ?? 0});
  const line = (points: Vec[]) => trail(points.map(raised));
  const ends = chosen && stretch && stroke?.kind === "along" ? (["from", "to"] as const).map(name => {
    // A lap can pass its seam. An open route ends at its last row.
    const s = stretch[name] > surface.road.length ? stretch[name]-surface.road.length : stretch[name];
    const {rows} = surface.parts.find(({rows}) => rows.at(-1)!.s >= s-1e-6)!;
    const j = Math.max(1, rows.findIndex(r => r.s >= s-1e-6)), a = rows[j-1], b = rows[j], t = Math.max(0, Math.min(1, (s-a.s)/(b.s-a.s || 1)));
    const at = (r: typeof a) => { const p = r[stroke.side], half = Math.hypot(p.x-r.x, p.y-r.y), by = stroke.width/2; return {x: p.x+(p.x-r.x)/half*by, y: p.y+(p.y-r.y)/half*by, h: r.h}; };
    const p = at(a), q = at(b);
    return [name, {x: p.x+(q.x-p.x)*t, y: p.y+(q.y-p.y)*t, h: p.h+(q.h-p.h)*t}] as const;
  }) : [];
  const outline = chosen && (!ghost || ghost.hover) ? draw(chosen.loops, line) : "";
  const rail = surface.rails.find(r => r.index === brush.selected);
  const railFit = rail && fittedRails?.get(rail.index);
  const selected = rail && (!ghost || ghost.hover) ? (railFit?.runs.length ? railFit.runs : [rail.path])
    .map(line).filter(Boolean).map(d => "M"+d).join("") : "";
  const draft = [...railPoints, ...ghost?.rail ?? []];
  const guide = draft.length > 1 && line(draft);
  const handles = selected && rail ? rail.follow ? [["from", railFit?.ends?.[0] ?? rail.path[0]], ["to", railFit?.ends?.[1] ?? rail.path.at(-1)!]] as const
    : rail.path.map((p, i) => ["spot/"+i, p] as const) : outline ? ends : [];
  return <>
    {surface.rails.map(({index, path}) => {
      const runs = fittedRails?.get(index)?.runs;
      if (land && (!runs || runs.length)) return null;
      // An entirely rejected stroke is still drawn as a guide so the author can pick and move it.
      if (!runs?.length) {
        const d = land ? line(path) : flat(path);
        return d && <g key={index}>
          <path d={"M"+d} className={styles.beam+" "+(runs ? styles.empty : styles.guide)} vectorEffect="non-scaling-stroke"/>
          {runs && <path d={"M"+d} data-empty-rail={index} className={styles.pick} vectorEffect="non-scaling-stroke"/>}
        </g>;
      }
      return runs.map((points, i) => <g key={index+"/"+i} data-testid="studio-rail">
        <path d={"M"+flat(points)} className={styles.halo} vectorEffect="non-scaling-stroke"/>
        <path d={"M"+flat(points)} className={styles.beam} vectorEffect="non-scaling-stroke"/>
      </g>);
    })}
    {selected && <g>
      {!!railFit?.panels && <path d={selected} className={styles.halo} vectorEffect="non-scaling-stroke"/>}
      <path data-testid="studio-stroke-selected" d={selected} className={styles.beam+" "+(!railFit ? styles.guide : railFit.panels ? styles.active : styles.empty)} vectorEffect="non-scaling-stroke"/>
      {rail?.follow && <path data-testid="studio-stroke-rim" data-pull="rim" d={selected} className={styles.rim} vectorEffect="non-scaling-stroke"/>}
    </g>}
    {guide && <path data-testid="studio-rail-ghost" d={"M"+guide} className={styles.beam+" "+styles.guide} vectorEffect="non-scaling-stroke"/>}
    {draft.map((p, i) => {
      const at = pin(raised(p));
      return at && (i < railPoints.length || i === draft.length-1) && <circle key={i} className={styles.post} transform={at} r={4}/>;
    })}
    {outline && <g>
      <path d={outline} className={styles.halo} vectorEffect="non-scaling-stroke"/>
      <path data-testid="studio-stroke-selected" d={outline} className={styles.chosen} fillRule="evenodd" vectorEffect="non-scaling-stroke"/>
      {stroke!.kind === "along" && <path data-testid="studio-stroke-rim" data-pull="rim" d={outline} className={styles.rim} vectorEffect="non-scaling-stroke"/>}
    </g>}
    {ghost && ghost.areas.map(({loops, fill}) => <path key={fill} data-testid="studio-brush-ghost" data-erase={ghost.erase || undefined} d={draw(loops, line)}
      fill={ghost.erase ? undefined : "#"+layerOf(brush.layer).fills.find(f => f.id === brush.look.fill)!.colour.toString(16).padStart(6, "0")} className={styles.ghost} fillRule="evenodd" vectorEffect="non-scaling-stroke"/>)}
    {handles.map(([name, p]) => {
      const at = pin(raised(p));
      return at && <g key={name} transform={at} className={styles.end}>
        <rect x={-6} y={-6} width={12} height={12} rx={3}/>
        <circle r={12} data-testid={name.startsWith("spot/") ? "studio-rail-point" : "studio-stroke-"+name} data-pull={name}/>
      </g>;
    })}
  </>;
}
