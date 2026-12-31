import {clamp, minus, mul, plus, sectionAt, type Vec} from "./curves";
import {dressRow} from "./band";
import {cornerOf, crossSection, LANES, lanesOf, mostLanes, next, parted, patchPoint, patchSection, sectionAtPoint, setRoadWidth, splitAt, USUAL_LANES, WIDTH, type Knot, type Layout} from "./layout";
import type {Ribbon} from "./road";
import type {RoadLook} from "./roadLook";

export {lanesOf, mostLanes, splitAt};
/** The whole track without a place. */
export type Place = {point: number} | {section: number};

/** The narrowest and widest lane that so many of them can have. Pure. */
export const laneLimits = (lanes: number) => [WIDTH[0]/lanes, WIDTH[1]/lanes] as const;
const metres = (width: number) => clamp(Number(width.toFixed(6)), ...WIDTH);
/** The points whose values make up a place. A corner is one point to the author. */
const pointsOf = (plan: Layout, place: Place) => "point" in place ? [cornerOf(plan, place.point) < 0 ? place.point : cornerOf(plan, place.point)] : [place.section, next(plan, place.section)];
/** Where a place is read: a section in its middle, as its width. */
const spot = (plan: Layout, place: Place): [number, number] => {
  if ("section" in place) return [place.section, .5];
  const last = plan.nodes.length-1;
  return place.point === last && next(plan, last) >= plan.nodes.length ? [last-1, 1] : [place.point, 0];
};
/** All lanes at a point, also at the end of a route. Pure. */
function countAt(plan: Layout, i: number) {
  const {lanes} = plan.nodes[i];
  return lanes === undefined ? lanesOf(plan) : typeof lanes === "number" ? lanes : lanes[1];
}

/** The lanes and the width of each, of the track or at a place. Pure. */
export function laneAt(plan: Layout, place?: Place) {
  if (!place) return {lanes: lanesOf(plan), width: plan.width/lanesOf(plan)};
  if ("point" in place) return {lanes: Math.round(countAt(plan, place.point)), width: sectionAtPoint(plan, place.point).width/countAt(plan, place.point)};
  const [i, t] = spot(plan, place), all = splitAt(plan, i, t)[1];
  return {lanes: Math.round(all), width: crossSection(plan, i, t).width/all};
}
export const lanesAt = (plan: Layout, place?: Place) => laneAt(plan, place).lanes;

/** Another number of lanes, for the track or for a place. Each stays as wide as it is, so the road grows or shrinks. undefined: back to those of the track.
 * The usual number for the track is left out of the file, because a design then shows its own picture of the road. Pure. */
export function setLanes(plan: Layout, lanes: number | undefined, place?: Place): Layout {
  if (place) return pointsOf(plan, place).reduce((value, i) => {
    const {width} = plan.nodes[i], share = (lanes ?? lanesOf(plan))/countAt(plan, i);
    return patchPoint(value, i, {lanes, width: width === undefined ? undefined : metres(width*share)});
  }, plan);
  const count = lanes ?? USUAL_LANES, share = count/lanesOf(plan), wide = (width: number) => metres(width*share);
  const look: RoadLook = {...plan.paving, lanes: count};
  if (count === USUAL_LANES) delete look.lanes;
  // A point with lanes of its own keeps them and their width.
  const grown = (p: Knot): Knot => {
    if (p.lanes !== undefined) return p;
    const {curve, width, span} = p;
    return {...p, ...width !== undefined && {width: wide(width)}, ...span?.width !== undefined && {span: {...span, width: wide(span.width)}},
      ...curve.kind === "band" && curve.rows[0][4] !== undefined && {curve: {...curve, rows: curve.rows.map(r => r[4]===undefined ? r : dressRow(r,wide(r[4])))}}};
  };
  const result: Layout = {...plan, width: wide(plan.width), ...plan.geo && share!==1 && {roadWidthEdited:true}, nodes: plan.nodes.map(grown), paving: look};
  if (!Object.keys(look).length) delete result.paving;
  return result;
}

/** The width of each lane, of the track or at a place. undefined: back to that of the track. Pure. */
export function setLaneWidth(plan: Layout, width: number | undefined, place?: Place): Layout {
  if (!place) return width === undefined ? plan : setRoadWidth(plan, metres(width*lanesOf(plan)));
  // The whole of a band has one width.
  if ("section" in place && plan.nodes[place.section].curve.kind === "band") return patchSection(plan, place.section, {width: width === undefined ? undefined : metres(width*lanesAt(plan, place))});
  return pointsOf(plan, place).reduce((value, i) => patchPoint(value, i, {width: width === undefined ? undefined : metres(width*countAt(plan, i))}), plan);
}

export interface LaneLine {points:Vec[]; centre:boolean}

/** Separate opposing directions from lanes going the same way. On a two-lane road the route itself is the only seam. Pure. */
export function seams({plan, road, parts}: Pick<Ribbon, "plan" | "road" | "parts">): LaneLine[][] | undefined {
  const {wide, plain} = mostLanes(plan);
  if (plain) return;
  return parts.map(({rows}, i) => {
    const lines: LaneLine[] = [];
    const splits = rows.map((row, j) => splitAt(plan, i, !j ? 0 : j === rows.length-1 ? 1 : sectionAt(road, row.s).t));
    for (let k = -LANES[1]; k <= wide; k++) {
      let line: Vec[] = [];
      rows.forEach(({left, right}, j) => {
        const place = (splits[j][0]+k)/splits[j][1];
        // Close to the edge it would run into the line there.
        if (place > .02 && place < .98 && (k || parted(splits[j]))) line.push(plus(left, mul(minus(right, left), place)));
        else { if (line.length > 1) lines.push({points:line,centre:k===0}); line = []; }
      });
      if (line.length > 1) lines.push({points:line,centre:k===0});
    }
    return lines;
  });
}
