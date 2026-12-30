import type {RailFit} from "./brush/guardrails";
import type {Vec} from "./curves";
import type {RoadLines} from "./roadLook";
import type {Side} from "./edges";
import type {ImportedEdges} from "./objects/roadside";
import type {RoadGuide} from "./road";
import type {TerrainSites} from "./terrain";

/** What a section has along at least part of each side. The imported shapes stay in the terrain worker. */
export type SectionEdges = Record<Side, {sidewalk: boolean; kerb: boolean; barrier: boolean; tight: boolean}>;

/** Only the fitted widths and rail runs come back to the drawing tools, never the imported meshes. */
export interface RoadReport {edges: SectionEdges[]; rails: Map<number, RailFit>; barriers: Vec[][]; designLines?: RoadLines; room?: Float32Array}
export type ReportRoad = (surface: RoadGuide, report: RoadReport) => void;

/** Summarise the same rows the worker fitted. Two consecutive sections share one end row. Pure. */
export function sectionEdges(surface: RoadGuide, {verges}: TerrainSites, original?: ImportedEdges): SectionEdges[] {
  const rows = verges?.rows;
  if (!rows && !original) return [];
  let first = 0;
  return surface.parts.map(part => {
    const last = first+2*(part.rows.length-1);
    const read = (side: number) => {
      let sidewalk = false, kerb = false, barrier = false, tight = false;
      for (let k = first+side; k < last; k += 2) {
        const r = rows?.[k];
        sidewalk ||= !!original?.sidewalk[k] || !!r?.paved && r.outer > r.rim;
        kerb ||= !!r?.kerb && !!rows?.[k+2]?.kerb;
        barrier ||= !!original?.barrier[k] || !!r?.concrete;
        tight ||= !!r?.tight;
      }
      return {sidewalk, kerb, barrier, tight};
    };
    const result = {left: read(0), right: read(1)};
    first = last;
    return result;
  });
}
