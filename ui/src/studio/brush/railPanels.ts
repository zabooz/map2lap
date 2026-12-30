import {distance, minus, mix, right, unit, type Vec} from "../curves";
import {barrierModel} from "../dress";
import type {Barrier, Side} from "../edges";
import {landOf, type Ground, type Placement} from "../scenery";
import type {ModelSizes} from "../sceneryCatalog";
import {panel, type GuardLink} from "../streetEquipment";
import type {TerrainSites} from "../terrain";
import {atRow, type VergeRow} from "../vergePlan";
import type {RailFit} from "./guardrails";

interface Point extends Vec {h?: number}
function between(a: Point, b: Point, t: number): Point {
  const pos = mix(a,b,t);
  return a.h === undefined || b.h === undefined ? pos : {...pos,h:a.h+(b.h-a.h)*t};
}

/** Put a post at each freehand corner. A road has many more samples than posts, so space those by distance along the curve. Pure. */
function posts(path: Point[], side: Side | undefined, pitch: number, budget: number): Point[] {
  const points = [path[0]];
  let first = 0, length = 0;
  for (let i = 1; i < path.length; i++) {
    length += distance(path[i-1], path[i]);
    if (side && i < path.length-1) continue;
    // Ignore pointer jitter shorter than the thickness of a post.
    if (length < .1) continue;
    const count = Math.max(1, Math.round(length/pitch));
    if (points.length+count > budget+1) return [];
    let k = first, at = 0;
    for (let j = 1; j < count; j++) {
      const s = j*length/count;
      while (k < i-1 && at+distance(path[k], path[k+1]) < s) {
        at += distance(path[k], path[k+1]);
        k++;
      }
      points.push(between(path[k], path[k+1], (s-at)/(distance(path[k], path[k+1]) || 1)));
    }
    points.push(path[i]);
    length = 0;
    first = i;
  }
  return points;
}

type Floor = ReturnType<typeof landOf>;
/** A section ends at its own last row. The next one may have no barrier, or one with a different footprint. */
function sectionLines(rows: VergeRow[], models: ModelSizes, ground: Floor,
  put: (path: Point[], type: Barrier, side: Side, deck: boolean) => void) {
  for (const k of [0,1]) {
    let path: Point[] = [], active: Barrier | undefined, bridge = false;
    const flush = () => {
      if (active && path.length>1) put(path, active, k ? "right" : "left", bridge);
      path = [];
    };
    for (let i=k;i<rows.length;i+=2) {
      const r=rows[i], type=!r.tunnel ? r.own?.barrierType : undefined;
      // The centre of a barrier follows the outer edge, half its depth inside the strip.
      // Beside painted runoff keep its back on the ground, 15 cm clear of the paint.
      const foot=(kind:Barrier):Point|undefined=>{
        const model=models[barrierModel(kind)];
        if (!model || !Number.isFinite(r.beyond)) return;
        const half=model.size[2]/2;
        const by=Math.max(.55+half,r.rim-half-.05,r.beyond ? r.beyond+half+.15 : 0);
        if (by+half>r.room) return;
        const q=atRow(r,by);
        const h=bridge || by<=r.rim ? q.h : ground(q.x,q.z);
        if (h!==null) return {x:q.x,y:q.z,h};
      };
      if (active && (type!==active || r.bridge!==bridge)) {
        const end=foot(active);
        if (end) path.push(end);
        flush();
      }
      active=type;
      bridge=r.bridge;
      if (!active) continue;
      const p=foot(active);
      if (p) path.push(p);
      else flush();
    }
    flush();
  }
}

/** Seat one chosen model along a section or a line. Both the view and the AC contact wall use the very same joints. Pure. */
export function railPanels(sites: TerrainSites, mesh: Ground, models: ModelSizes) {
  const items: Placement[] = [], fits = new Map<number, RailFit>(), sections: Vec[][] = [];
  const rows = (sites.verges ?? sites.sockets)?.rows;
  const entered = rows?.some(r => r.own?.barrierType);
  if (!sites.rails?.length && !entered) return {items, fits, sections};
  const ground = landOf(mesh);
  // Bound work on malformed files with points kilometres outside the land. A 4 m panel gives 200 km of drawn rails.
  let remaining = 50000;
  const lay = (path: Point[], type: Barrier, side: Side | undefined, fit: RailFit, deck = false) => {
    const key = barrierModel(type), model = models[key];
    if (!model || path.length < 2) { fit.gaps = true; return; }
    const {size: [pitch, height, depth], bottom, origin} = model, lift = origin?.[1] ?? 0;
    // Reserve half a metre to the nearest traffic lane, including pit entries. On a bridge the
    // road below has no bearing on the post, which stands on the deck itself.
    const floor = ({x, y, h}: Point) => !deck && sites.road(x, y).d < depth/2+.5 ? null : h ?? ground(x, y);
    const points = posts(path, side, pitch, remaining);
    if (points.length < 2) { fit.gaps = true; return; }
    remaining -= points.length-1;
    let a: GuardLink["a"] | undefined;
    let run: Vec[] | undefined;
    points.forEach((p, i) => {
      const h = floor(p);
      if (h === null) { a = undefined; run = undefined; fit.gaps = true; return; }
      const before = points[i-1] ?? p, after = points[i+1] ?? p;
      const across = right(unit(minus(after, before)));
      const b = {x: p.x, h: h-.02, z: p.y, up: [0, 1, 0], across: [across.x, 0, across.y], rise: 1, half: depth/2, height: height+bottom+lift};
      // Sample at most two metres apart. The eight-metre concrete wall can cross a narrow lane well before its midpoint.
      const span=distance(before,p);
      let clear=span>=.1;
      for (let j=1, n=Math.max(2,Math.ceil(span/2));clear && j<n;j++) clear=floor(between(before,p,j/n))!==null;
      if (a && clear) {
        items.push(panel(key, a, b, side === "left" ? 0 : 1, pitch, lift));
        if (!run) fit.runs.push(run = [before]);
        run.push(p);
        fit.panels++;
        fit.length += Math.hypot(p.x-a.x, p.y-a.z, b.h-a.h);
      } else if (a) {
        fit.gaps = true;
        run = undefined;
      }
      a = b;
    });
  };
  if (entered) sectionLines(rows!, models, ground, (path, type, side, deck) =>
    lay(path, type, side, {runs: sections, length: 0, panels: 0, gaps: false}, deck));
  for (const {index, path, type, ground, follow} of sites.rails ?? []) {
    const fit: RailFit = {runs: [], length: 0, panels: 0, gaps: !!ground};
    if (follow && path.length) fit.ends = [path[0], path.at(-1)!];
    for (const points of ground ?? [path]) lay(points, type, follow?.side, fit);
    fits.set(index, fit);
  }
  return {items, fits, sections};
}
