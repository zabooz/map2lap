import type {FastDesign} from "./fastDesign";
import {count,patch,type Knot,type Layout,type MostLanes} from "./layout";
import {streetDetails} from "./measured/roadParts";
import type {Kit} from "./model";
import {linesOf,lineStrips,roadTile,visibleLines,type RoadLines,type RoadLook,type SectionLook} from "./roadLook";
import type {RoadTile} from "./terrainSkin";

/** Only appearance travels with a colour change. The sampled road can stay in the terrain worker. */
export interface RoadAppearance extends RoadLook {sections?:(SectionLook|undefined)[]}
/** The current track defaults and the appearance of the outgoing sections in drawing order. Pure. */
export function roadAppearance(plan:Pick<Layout,"paving"|"nodes"|"closed">):RoadAppearance|undefined {
  const {paving,nodes}=plan;
  if (!nodes.some(k=>k.paving)) return paving;
  return {...paving,sections:nodes.slice(0,count(plan)).map(k=>k.gap ? undefined : k.paving)};
}

// A local colour drag creates new saved knots but shares the same geometry, fitted edges and terrain.
// Any other edit that replaces the nodes gets a new identity automatically, including on Undo.
const shapes=new WeakMap<Knot[],Knot[]>();
export const geometryNodes=(nodes:Knot[])=>shapes.get(nodes) ?? nodes;

/** Repaint a section without making its shape and all the terrain depend on its paint. Pure. */
export function repaint(plan:Layout,section:number,paving?:SectionLook) {
  const next=patch(plan,section,{paving});
  shapes.set(next.nodes,geometryNodes(plan.nodes));
  return next;
}

/** Only changes that need new texture data or different material groups go to the terrain worker. Pure. */
export function sameScans(a?:RoadAppearance,b?:RoadAppearance,designed=false) {
  if (a?.surface!==b?.surface || a?.colour!==b?.colour) return false;
  const before=a?.sections,after=b?.sections;
  if (before===after) return true;
  for (let i=0;i<Math.max(before?.length ?? 0,after?.length ?? 0);i++) {
    const p=before?.[i],q=after?.[i];
    if (p?.surface!==q?.surface || p?.colour!==q?.colour) return false;
    if (designed && !a?.surface && !p?.surface && !!p?.lines!==!!q?.lines) return false;
  }
  return true;
}

/** The surface and its tint belong together. Markings inherit separately, including when a surface changes. Pure. */
export function sectionLook(track?:RoadLook,own?:SectionLook):SectionLook {
  const {surface,colour}=own?.surface ? own : track ?? {};
  return {surface,colour,lines:own?.lines ?? track?.lines};
}

/** Local scans follow the original road and its picture or design variants in the material list. */
export interface SectionScans {
  tiles:RoadTile[];
  first:number;
  slots:number[];
}

/** Pick the same scan for the preview and both exports. A design has an unmarked version
 * for custom lines. Keep the lighting of the material, including the enamel panels at night. Pure. */
export function sectionScans(kit:Kit,base:RoadTile|undefined,design?:FastDesign,look?:RoadAppearance,lanes?:MostLanes) {
  if (!look?.sections) return;
  const first=1+(base?.pictures?.length ?? base?.variants?.length ?? 0);
  const tiles:RoadTile[]=[],used=new Map<string,number>();
  const slots=look.sections.map(paving=>{
    if (!paving) return 0;
    const bare=design && !look.surface && !paving.surface && paving.lines ? design.world : undefined;
    if (!paving.surface && !bare) return 0;
    const key=bare ? "bare" : paving.surface+":"+(paving.colour ?? "");
    const existing=used.get(key);
    if (existing!==undefined) return existing;
    const source=bare && kit.roads?.[bare]?.bare;
    const tile:RoadTile|undefined=source ? {...source,span:lanes && !lanes.plain ? [1,2] : undefined,wet:base?.wet,emissive:base?.emissive} :
      roadTile(kit,design,bare ? {surface:"asphalt"} : paving,lanes);
    if (!tile) return 0;
    const slot=tiles.length+first;
    used.set(key,slot);
    tiles.push(tile);
    for (const piece of tile.variants ?? []) tiles.push({...piece,span:tile.span,wet:tile.wet});
    return slot;
  });
  if (tiles.length) return {tiles,first,slots} satisfies SectionScans;
}

/** Scale of each section for the export's UVs. Pure. */
export const sectionTiles=(scans?:SectionScans)=>scans?.slots.map(slot=>slot ? scans.tiles[slot-scans.first] : undefined);

/** Keep dash phase across section seams. Each distinct style visits only the sections that use it,
 * with the same station distances and normals as a single finish over the whole road. Pure. */
export function roadMarkings(deck:Parameters<typeof lineStrips>[0],tile:RoadTile|undefined,
  look?:RoadAppearance,lanes?:MostLanes,lap=false,gone?:readonly boolean[]) {
  const standard=visibleLines(tile,look,lanes);
  const own=look?.sections;
  const details=streetDetails(deck.facets,tile && {...tile,lines:standard},gone,own);
  if (!own) return {strips:standard ? lineStrips(deck,standard,lap,gone) : [],details};
  const styles=new Map<string,{lines:RoadLines;skip:boolean[]}>();
  own.forEach((value,i)=>{
    if (gone?.[i]) return;
    const lines=value?.lines ?? (value?.surface ? linesOf(sectionLook(look,value)) : standard);
    if (!lines || lines.edge==="none" && lines.centre==="none") return;
    const key=JSON.stringify(lines);
    if (!styles.has(key)) styles.set(key,{lines,skip:new Array(own.length).fill(true)});
    styles.get(key)!.skip[i]=false;
  });
  return {strips:[...styles.values()].flatMap(({lines,skip})=>lineStrips(deck,lines,lap,skip)),details};
}
