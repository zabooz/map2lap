import {validGround, withIds} from "./ground/strokes";
import {fromStrokes} from "./sculpt/convert";
import {packRelief, unpackRelief, validRelief} from "./sculpt/relief";
import {validResources} from "./files/resources";
import {validLink} from "./import/reference";
import {validHeightMap,widthLimit} from "./measured/map";
import type {SculptStroke} from "./sculpt/sculpt";
import {validBand} from "./band";
import {distance, project, type ArcFit, type Curve, type Vec} from "./curves";
import {BANK, count, next, STRUCTURES, validLanes, WIDTH, type Layout} from "./layout";
import {validLook,validSectionLook} from "./roadLook";
import {validSeason} from "./season";
import {TERRAIN_LIMITS,validCliff,validCover,worldLimits,type GeneratedTerrain,type TerrainOptions} from "./landscape";
import {worlds} from "../designCatalog";
import {validEdges} from "./edges";
import {CLEARS} from "./bridges";
import {GRADE} from "./grades";
import {validEdgesOf} from "./dress";
import {DESIGN_LIMITS,EDGE_LAYERS,LAYER_NAMES,SCENERY_NAMES,type FastDesign} from "./fastDesign";
import {designKey, SONG_DESIGNS} from "../musicSettings";
import {validStrokes} from "./brush/strokes";
import {validLooks} from "./looks";
import {validCleared,validObjects} from "./objects/objects";
import {validGrid, validPit} from "./startPit";

export const STORAGE_KEY = "map2lap.studio.layout.v1";
// The local draft holds a compact editing recipe. Cap imported point counts before building any sampled arrays.
export const MAX_NODES = 2048;
export const MAX_LEVELS = 4096;
/** Bytes of a layout file. Studio must open whatever it saves: 4000 tiles of shaped land take 110 MB at worst and 2000 strokes of the texture brush
 * 90 MB. Usual files have a few megabytes. It only keeps a wrong file, such as a video, from filling the memory. */
export const MAX_FILE = 256*1024*1024;
export {BANK};
// Inside edge in metres: from a yard entrance to a wide bend, where an arc is the better tool.
export const CORNER = [2, 50] as const;

/** Iterative Ramer-Douglas-Peucker. Tolerance is converted from screen pixels to metres by the drawing tool. Pure. */
export function simplify(stroke: Vec[], tolerance: number): Vec[] {
  if (stroke.length < 2) return stroke.slice();
  const keep = new Set([0, stroke.length-1]);
  const todo = [[0, stroke.length-1]];
  while (todo.length) {
    const [from, to] = todo.pop()!;
    let at = -1, max = tolerance;
    for (let i=from+1; i<to; i++) {
      const error = project(stroke[i], stroke[from], stroke[to]).distance;
      if (error > max) { at = i; max = error; }
    }
    if (at >= 0) {
      keep.add(at);
      todo.push([from, at], [at, to]);
    }
  }
  const result: Vec[] = [];
  stroke.forEach((p,i)=>{
    if (keep.has(i) && (!result.length || distance(result.at(-1)!,p)>0)) result.push(p);
  });
  return result;
}

const valid = (v: number, min: number, max: number) => Number.isFinite(v) && v >= min && v <= max;
const vec = (p: Vec) => p && valid(p.x, -1e7, 1e7) && valid(p.y, -1e7, 1e7);

/** Latitude and longitude of the origin in degrees, including the equator and antimeridian. Pure. */
export const validGeo = (value: unknown): value is NonNullable<Layout["geo"]> =>
  Array.isArray(value) && value.length === 2 && valid(value[0], -90, 90) && valid(value[1], -180, 180);

/** The AC card takes plain text. Model notices stay in their own text file, including line breaks. Pure. */
function validMetadata({geo,city,country,credits}: Layout) {
  const plain = (s?:string) => s===undefined || typeof s==="string" && !/[<>\r\n]/.test(s) && !s.includes("\0");
  if (geo!==undefined && !validGeo(geo) || !plain(city) || !plain(country)) return false;
  if (credits===undefined) return true;
  if (!credits || typeof credits!=="object" || Array.isArray(credits) || !plain(credits.map) ||
      Object.keys(credits).some(key=>key!=="map" && key!=="licenses")) return false;
  const {licenses}=credits;
  return licenses===undefined || Array.isArray(licenses) && licenses.length>0 &&
    licenses.every(text=>typeof text==="string" && text.length>0 && !text.includes("\0"));
}

function validLand(land:TerrainOptions,limits:Record<Exclude<keyof TerrainOptions,"form">,readonly [number,number]>) {
  return Number.isInteger(land.seed) && valid(land.seed,...limits.seed) && valid(land.width,...limits.width)
    && valid(land.relief,...limits.relief) && valid(land.scale,...limits.scale) && valid(land.blend,...limits.blend);
}

function validGenerated(land:GeneratedTerrain) {
  return land && typeof land.form==="string" && Object.hasOwn(worlds,land.form) &&
    typeof land.enabled==="boolean" && validLand(land,worldLimits(land.form));
}

/** Ratio and unit directions of an arc that follows its neighbours. Pure. */
function validFit(fit: ArcFit) {
  return fit && valid(fit.ratio, 1e-6, 1e6) && (fit.pulled === undefined || fit.pulled === true) && (fit.ends === undefined || Array.isArray(fit.ends) && fit.ends.length === 2
    && fit.ends.every(p => vec(p) && Math.abs(Math.hypot(p.x, p.y)-1) < 1e-6));
}

function validShape(shape: Curve) {
  switch (shape?.kind) {
    case "auto": case "line": return true;
    case "bezier": return vec(shape.out) && vec(shape.in);
    case "band": return validBand(shape) && (shape.bend===undefined || !!shape.bend && vec(shape.bend.out) && vec(shape.bend.in));
    case "corner": return vec(shape.at) && valid(shape.radius, ...CORNER);
    case "arc": case "spiral":
      return valid(Math.abs(shape.sweep), 1e-8, 330) && Number.isFinite(shape.sweep)
        && (shape.kind === "arc" ? shape.fit === undefined || validFit(shape.fit) : valid(shape.ratio, 1/3, 3));
    default: return false;
  }
}

/** Check the whole editing recipe including cross references. Never swap in a partially readable project. Pure. */
export function validate(value: unknown): Layout {
  const plan = value as Layout, ids = new Set<number>();
  const invalid = new Error("Choose a valid Track Studio blueprint (.m2l.json).");
  if (!plan || plan.version !== 1 || typeof plan.name !== "string" || plan.name.length > 120 ||
      typeof plan.closed !== "boolean" || !valid(plan.width, ...WIDTH) || !Array.isArray(plan.nodes) ||
      plan.nodes.length > MAX_NODES || !Number.isSafeInteger(plan.nextId) || plan.nextId < 1 ||
      !Array.isArray(plan.levels) || plan.levels.length > MAX_LEVELS) throw invalid;
  if (!validMetadata(plan) || plan.roadWidthEdited!==undefined && plan.roadWidthEdited!==true) throw invalid;
  if (plan.maxGrade !== undefined && !valid(plan.maxGrade, ...GRADE)) throw invalid;
  const land = plan.terrain;
  const limits=land && plan.heightMap && land.width>TERRAIN_LIMITS.width[1]
    ? {...TERRAIN_LIMITS,width:[TERRAIN_LIMITS.width[0],widthLimit(plan.heightMap,plan.nodes[0])] as const} : TERRAIN_LIMITS;
  if (land !== undefined && (!land || !["flat","hills","ridges"].includes(land.form) ||
      land.widthEdited!==undefined && land.widthEdited!==true || land.cover!==undefined && !validCover(land.cover) ||
      land.cliff!==undefined && !validCliff(land.cliff) || !validLand(land,limits))) throw invalid;
  if (plan.paving !== undefined && !validLook(plan.paving) || !validSeason(plan.season)) throw invalid;
  if ("land" in plan && !validLink(plan.land)) throw invalid;
  const design=plan.fastDesign;
  if (design !== undefined && (!design || !SONG_DESIGNS.some(label=>designKey(label)===design.world) ||
      !Number.isInteger(design.seed) || !valid(design.seed,...DESIGN_LIMITS.seed) ||
      !valid(design.density,...DESIGN_LIMITS.density) || typeof design.roadside!=="boolean")) throw invalid;
  if (plan.looks !== undefined && !validLooks(plan.looks)) throw invalid;
  const overrides=design?.layerDensity;
  if (overrides!==undefined && (!overrides || typeof overrides!=="object" || Array.isArray(overrides) ||
      !Object.entries(overrides).every(([key,v])=>Object.hasOwn(SCENERY_NAMES,key) && valid(v,...DESIGN_LIMITS.density)))) throw invalid;
  const base=design?.densityBase;
  if (base!==undefined && (!valid(base,...DESIGN_LIMITS.density) || !base)) throw invalid;
  if (design?.edges!==undefined && !validEdgesOf(design.edges)) throw invalid;
  const generated=design?.generated;
  if (generated!==undefined && !validGenerated(generated)) throw invalid;
  const bank=design?.savedTerrains;
  if (bank!==undefined && (!bank || typeof bank!=="object" || Array.isArray(bank) ||
      !Object.entries(bank).every(([key,land])=>validGenerated(land) && land.form===key))) throw invalid;
  const hidden=design?.hidden;
  if (hidden!==undefined && (!Array.isArray(hidden) || hidden.length!==new Set(hidden).size ||
      !hidden.every(k=>typeof k==="string" && Object.hasOwn(LAYER_NAMES,k)))) throw invalid;
  for (const p of plan.nodes) {
    if (!vec(p) || !validShape(p.curve) || !Number.isSafeInteger(p.id) || ids.has(p.id) ||
        p.id < 1 || p.id >= plan.nextId || (p.drawnEnd !== undefined && p.drawnEnd !== true) || (p.width !== undefined && !valid(p.width, ...WIDTH)) ||
        (p.lanes !== undefined && !validLanes(p.lanes)) || (p.bank !== undefined && !valid(p.bank, -BANK, BANK)) || (p.edges !== undefined && !validEdges(p.edges)) ||
        (p.paving !== undefined && !validSectionLook(p.paving)) || (p.clear !== undefined && !valid(p.clear, ...CLEARS)) ||
        (p.span !== undefined && !(p.span && (p.span.width === undefined || valid(p.span.width, ...WIDTH)) && (p.span.bank === undefined || valid(p.span.bank, -BANK, BANK)))) ||
        (p.structure !== undefined && !STRUCTURES.includes(p.structure)) || (p.gap !== undefined && p.gap !== true)) throw invalid;
    // Both endpoints must remain distinct when the road is reversed.
    if (p.taper !== undefined && !(Array.isArray(p.taper) && p.taper.length === 2 && p.taper.every(t => valid(t, 0, 1))
      && p.taper[0] < p.taper[1] && 1-p.taper[0] > 1-p.taper[1])) throw invalid;
    ids.add(p.id);
  }
  for (let i=0; i<count(plan); i++) {
    if (plan.nodes[i].curve.kind !== "band" && !distance(plan.nodes[i],plan.nodes[next(plan,i)])) throw invalid;
  }
  if (plan.datum !== undefined && !ids.has(plan.datum)) throw invalid;
  if (plan.cleared !== undefined && !validCleared(plan.cleared)) throw invalid;
  if (plan.initialCleared !== undefined && !validCleared(plan.initialCleared)) throw invalid;
  if (plan.objects !== undefined && !validObjects(plan.objects,plan.nextId,ids)) throw invalid;
  if (plan.strokes !== undefined && !validStrokes(plan.strokes,ids)) throw invalid;
  if (plan.ground !== undefined && !validGround(plan.ground)) throw invalid;
  if (plan.sculpt !== undefined && !validRelief(plan.sculpt)) throw invalid;
  if (plan.resources !== undefined && !validResources(plan.resources)) throw invalid;
  if (plan.heightMap !== undefined && !validHeightMap(plan.heightMap)) throw invalid;
  if (plan.grid !== undefined && !validGrid(plan.grid,ids) || plan.pit !== undefined && !validPit(plan.pit,ids,validShape)) throw invalid;
  const seen = new Set<string>();
  for (const k of plan.levels) {
    if (!k || !ids.has(k.node) || !valid(k.t, 0, 1) || k.t >= 1 || !valid(k.h, -10000, 10000) || k.datum!==undefined && k.datum!==true) throw invalid;
    const id = k.node+"/"+k.t;
    if (seen.has(id)) throw invalid;
    seen.add(id);
  }
  return plan;
}

/** A layout as the text of its file. Undone by decode. Pure. */
export const encode = <T extends Layout>(plan: T) => JSON.stringify(plan.sculpt ? {...plan, sculpt: packRelief(plan.sculpt)} : plan);

/** The same byte budget for files on disk and inside AC archives (studioinstall.MAX_PROJECT). Pure. */
export function checkProjectSize(file:number|string) {
  // A UTF-16 code unit needs at most three UTF-8 bytes, including either half of a pair.
  // Count the exact bytes only near the limit, without copying ordinary blueprints.
  const bytes=typeof file==="number" ? file : file.length>MAX_FILE/3 && file.length<=MAX_FILE ?
    new TextEncoder().encode(file).byteLength : file.length;
  if (!Number.isSafeInteger(bytes) || bytes<0 || bytes>MAX_FILE) throw new Error(`The blueprint exceeds ${MAX_FILE / 1024**2} MiB.`);
}

/** Encode the plan once before an AC export spends time building scenery and textures. Pure. */
export function projectFile<T extends Layout>(plan: T) {
  const bytes = new TextEncoder().encode(encode(plan));
  checkProjectSize(bytes.byteLength);
  return bytes;
}

/** One switch hid everything beside the road before each part had its own. Pure. */
function splitEdges(design: FastDesign): FastDesign {
  const hidden = design.hidden as string[]|undefined;
  return Array.isArray(hidden) && hidden.includes("edges") ? {...design, hidden: [...new Set(hidden.flatMap(k => k === "edges" ? EDGE_LAYERS : k))] as FastDesign["hidden"]} : design;
}

export function decode(text: string) {
  checkProjectSize(text);
  const {sculpt, ...plan} = JSON.parse(text) as Omit<Layout, "sculpt"> & {sculpt?: {tiles: Record<string, string>} | SculptStroke[]};
  const ground = Array.isArray(plan.ground) && plan.ground.every(s => s) ? {ground: withIds(plan.ground)} : {};
  const design = plan.fastDesign ? {fastDesign: splitEdges(plan.fastDesign)} : {};
  const layout = validate({...plan, ...ground, ...design}), shaped = Array.isArray(sculpt) ? sculpt.length ? fromStrokes(layout, sculpt) : undefined : sculpt && unpackRelief(sculpt);
  return shaped ? validate({...layout, sculpt: shaped}) : layout;
}

export interface Timeline {past: Layout[]; saved: Layout; draft: Layout; future: Layout[]}
/** each: every step becomes what it returns, which is no step of its own. */
export type Change = {preview: Layout} | {commit: Layout} | {each: (plan: Layout) => Layout} | "undo" | "redo" | "cancel";
export const history = (plan: Layout): Timeline => ({saved:plan, draft:plan, past:[], future:[]});

/** Only a completed gesture changes the autosaved project. Nodes outside an edit are shared across undo steps. Pure. */
export function edit(h: Timeline, action: Change): Timeline {
  if (action === "undo" && h.past.length) {
    return {...history(h.past.at(-1)!), past:h.past.slice(0,-1), future:[h.saved, ...h.future]};
  }
  if (action === "redo" && h.future.length) {
    return {...history(h.future[0]), past:[...h.past, h.saved], future:h.future.slice(1)};
  }
  if (typeof action === "string") return {...h, draft:h.saved};
  if ("preview" in action) return {...h, draft:action.preview};
  if ("each" in action) {
    const saved = action.each(h.saved);
    // A gesture in progress goes on with the new name, unless it is the name that is being typed.
    const draft = h.draft===h.saved ? saved : h.draft.name===h.saved.name ? {...h.draft,name:saved.name} : h.draft;
    return {past:h.past.map(action.each), saved, draft, future:h.future.map(action.each)};
  }
  if (action.commit === h.saved) return {...h, draft:h.saved};
  // Keep the most recent 100 complete edits, independent of how many pointer events each one produced.
  return {...history(action.commit), past:[...h.past, h.saved].slice(-100)};
}
