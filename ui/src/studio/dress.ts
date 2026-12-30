import {worlds,type SongDesign} from "../designCatalog";
import {BARRIERS,EDGE_SURFACES,EDGE_WIDTH,PLAIN_WIDTH,SHOULDER_WIDTH,type Barrier,type Edge,type EdgeSurface} from "./edges";
import type {FastDesign} from "./fastDesign";
import rules from "./songRules.json";

export {BARRIERS,type Barrier} from "./edges";
/** What the author chose for the edges of the whole road. Whatever is missing follows the design. */
export interface DesignEdges {shoulder?:number; runoff?:number; surface?:EdgeSurface; barrier?:Barrier}

/** The edges of a whole road: what applies where a section has no value of its own, and what a design may add. */
export interface Dress {
  edge?:Edge;
  kerbs:boolean;
  sidewalk:boolean;
  wall:boolean;     // the design's own wall stands where a section says nothing about barriers
  ownWall:boolean;  // a barrier is that wall, not one of the kinds to choose from
  barrier:boolean;  // rails of a chosen kind stand where a section says nothing
  room:number;      // metres that such a rail takes from the edge of the road, before a sidewalk begins
  deep:number;      // metres that it needs behind the shoulder, where a thin one stands on the last of it
}

/** Metres from the edge of the road to the back of each barrier. Half a metre stays free, so a panel never cuts into the inside of a bend. */
export const BARRIER_ROOM:Record<Barrier,number>={rail:1.2,concrete:1.3,tyres:2.3,fence:1.2};

/** A tyre stack would fill the whole shoulder, so it has ground of its own behind it. */
const TYRES=1.75;

/** Pure. */
export const validEdgesOf=(edges:DesignEdges)=>{
  const within=(v:unknown,[min,max]:readonly number[])=>v===undefined || Number.isFinite(v) && (v as number)>=min && (v as number)<=max;
  return !!edges && typeof edges==="object" && !Array.isArray(edges) && within(edges.shoulder,SHOULDER_WIDTH) && within(edges.runoff,EDGE_WIDTH) &&
    (edges.surface===undefined || EDGE_SURFACES.includes(edges.surface)) && (edges.barrier===undefined || BARRIERS.some(([key])=>key===edges.barrier));
};

/** Pure. */
export const hasSidewalk=(world?:SongDesign)=>world==="favelas" || world==="morocco";

/** Pure. */
export function dressOf({world,hidden=[],edges={}}:FastDesign):Dress {
  const edge:Edge={},shown=(key:NonNullable<FastDesign["hidden"]>[number])=>!hidden.includes(key);
  if (!shown("shoulders")) edge.shoulder=0;
  else if (edges.shoulder!==undefined) edge.shoulder=edges.shoulder;
  if (!shown("runoff")) edge.width=0;
  else {
    if (edges.runoff!==undefined) edge.width=edges.runoff;
    if (edges.surface) edge.surface=edges.surface;
  }
  const {barrier}=edges,deep=barrier==="tyres" ? TYRES : 0;
  // The drain of Favelas is a third of a metre wide. Whatever is broader in its place is asphalt.
  if (world==="favelas" && !edge.surface && (edges.runoff!==undefined || deep)) edge.surface="asphalt";
  return {edge:Object.keys(edge).length ? edge : undefined,kerbs:shown("kerbs"),sidewalk:shown("sidewalk"),wall:!barrier && shown("barriers"),ownWall:!barrier,
    barrier:!!barrier && shown("barriers"),room:BARRIER_ROOM[barrier ?? "rail"],deep};
}

/** The values of one section over those of the whole road. A surface that was chosen for a section has its usual width where the road has no strip.
 * built: a bridge or a tunnel, which has a shoulder in any case and no runoff unless its own section asks for one. Pure. */
export function dressed(own:Edge|undefined,base:Edge|undefined,built=false,deck=1):Edge|undefined {
  if (!base) return own;
  const rest=built ? base.shoulder===undefined ? {} : {shoulder:base.shoulder || deck} : base;
  if (!own && !Object.keys(rest).length) return;
  const edge:Edge={...rest,...own};
  if (own?.surface && own.width===undefined && rest===base && !base.width && base.width!==undefined) edge.width=PLAIN_WIDTH;
  if (own?.shoulderSurface && own.shoulder===undefined && base.shoulder===0) edge.shoulder=rules.shoulder;
  return edge;
}

/** The model of a chosen barrier. A guard rail is that of the design where it has one. The street barriers of Favelas and Morocco are blocks of masonry. Pure. */
export function barrierModel(barrier:Barrier,world?:SongDesign) {
  const own=world && (worlds[world].roadsideRail ?? worlds[world].rail);
  return {rail:hasSidewalk(world) ? "grandprix:rail" : own ?? "rail_panel",concrete:"alpine_pitwall",tyres:"grandprix:tyres",fence:"grandprix:fence"}[barrier];
}
