import type {Knot, Layout} from "./layout";

export const EDGE_SURFACES = ["asphalt", "gravel", "grass"] as const;
export type EdgeSurface = typeof EDGE_SURFACES[number];
export const SIDEWALKS = [["concrete","Concrete"],["paving","Paving slabs"],["cobbles","Cobbles"],["stone","Stone"]] as const;
export type SidewalkStyle = typeof SIDEWALKS[number][0];
/** The same choices apply to Fast Design, an individual side and a line drawn by hand. */
export const BARRIERS = [["rail","Guard rail"],["concrete","Concrete wall"],["tyres","Tyre stacks"],["fence","Catch fence"]] as const;
export type Barrier = typeof BARRIERS[number][0];
/** What the author fixed beside one side of a section. Whatever is missing stays automatic. The asphalt shoulder starts at the
 * road, and the runoff with its surface and width starts behind the shoulder. */
export interface Edge {
  shoulder?: number; shoulderSurface?: EdgeSurface; surface?: EdgeSurface; width?: number; kerb?: boolean;
  barrier?: boolean; barrierType?: Barrier; sidewalk?: number; sidewalkStyle?: SidewalkStyle;
}
export interface Edges {left?: Edge; right?: Edge}
export type Side = keyof Edges;
export type Sides = Side | "both";
export const SIDES = ["left", "right"] as const;
/** Metres of asphalt before the runoff. A car that has broken down stands clear of the road on 3 m. */
export const SHOULDER_WIDTH = [0, 10] as const;
/** A narrow refuge up to a broad promenade, in metres. Zero switches the sidewalk off. */
export const SIDEWALK_WIDTH = [.5, 10] as const;
export const SIDEWALK = 2; // room for two people to walk abreast
/** Metres of runoff. 40 m is a wide circuit runoff. */
export const EDGE_WIDTH = [0, 40] as const;
/** Width of an entered surface where the design has no strip of its own. */
export const PLAIN_WIDTH = 6;

export const chosenSides = (sides: Sides) => sides === "both" ? SIDES : [sides];

/** The fields that choose their side of the road on their own. */
export type EdgeGroup = "shoulder" | "sidewalk" | "kerb" | "barrier";

/** Change one field or several on the chosen sides in a single edit. Undefined restores the automatic value. Pure. */
export function setEdge(plan: Layout, sections: number | readonly number[], sides: Sides, change: Edge | ((edge: Edge) => Edge)): Layout {
  const chosen = chosenSides(sides);
  let nodes: Knot[] | undefined;
  for (const i of typeof sections === "number" ? [sections] : sections) {
    const p = plan.nodes[i];
    const edges: Edges = {...p.edges};
    let edited = false;
    for (const side of chosen) {
      const old = edges[side] ?? {}, patch = typeof change === "function" ? change(old) : change;
      const next = {...old, ...patch};
      if (!next.barrier) delete next.barrierType;
      if (!next.sidewalk) delete next.sidewalkStyle;
      if ((Object.keys({...old,...next}) as (keyof Edge)[]).every(key => old[key] === next[key])) continue;
      edited = true;
      const entries = Object.entries(next).filter(([, value]) => value !== undefined);
      if (entries.length) edges[side] = Object.fromEntries(entries);
      else delete edges[side];
    }
    if (!edited) continue;
    nodes ??= plan.nodes.slice();
    nodes[i] = {...p, edges};
    if (!edges.left && !edges.right) delete nodes[i].edges;
  }
  return nodes ? {...plan, nodes} : plan;
}

/** The entered values of the chosen side, or those that both sides share. Pure. */
export function edgeOf(plan: Pick<Layout, "nodes">, i: number, sides: Sides): Edge {
  const {left = {}, right = {}} = plan.nodes[i].edges ?? {};
  if (sides !== "both") return sides === "left" ? left : right;
  return Object.fromEntries(Object.entries(left).filter(([key, value]) => right[key as keyof Edge] === value));
}

/** The same ground seen by a driver coming the other way. Pure. */
export const mirrored = (edges?: Edges): Edges | undefined =>
  edges && {...edges.right && {left: edges.right}, ...edges.left && {right: edges.left}};

const within = (v: unknown, [min, max]: readonly number[]) => v === undefined || Number.isFinite(v) && (v as number) >= min && (v as number) <= max;

/** Pure. */
export function validEdges(edges: Edges) {
  return !!edges && typeof edges === "object" && !Array.isArray(edges) && Object.entries(edges).every(([side, edge]: [string, Edge]) =>
    SIDES.includes(side as Side) && !!edge && typeof edge === "object" &&
    [edge.surface, edge.shoulderSurface].every(v => v === undefined || EDGE_SURFACES.includes(v)) &&
    within(edge.shoulder, SHOULDER_WIDTH) && within(edge.width, EDGE_WIDTH) &&
    (edge.sidewalk === 0 || within(edge.sidewalk, SIDEWALK_WIDTH)) &&
    (edge.sidewalkStyle === undefined || !!edge.sidewalk && SIDEWALKS.some(([id]) => id === edge.sidewalkStyle)) &&
    (edge.barrierType === undefined || edge.barrier === true && BARRIERS.some(([id]) => id === edge.barrierType)) &&
    [edge.kerb, edge.barrier].every(v => v === undefined || typeof v === "boolean"));
}
