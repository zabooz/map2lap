import {startTransition, use, useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useReducer, useRef, useState, type RefObject} from "react";
import {BRIEF_TOAST_MS, toasts} from "../components/toastStore";
import type {Controls} from "../editor/scene/controls";
import {settle} from "./arcs";
import {distance, sectionAt, type Vec} from "./curves";
import {useReferences} from "./references/useReferences";
import {cut, drop, erasePoint, gaps, merge, mergeable} from "./cut";
import type {EdgeGroup, Sides} from "./edges";
import type {RoadReport} from "./edgeState";
import type {RoadGuide} from "./road";
import {edgeStrips} from "./roadEdges";
import {geometryNodes} from "./roadSections";
import {holdLevel, over} from "./grades";
import {crossings, type Crossing} from "./bridges";
import {buildStructure, carry, setDeck, setTube} from "./decks";
import {problems,type Problem} from "./joints";
import {problemView} from "./drawing";
import {markProblems} from "./warnings";
import {blank, cornerOf, count, isLap, next, STUB, trace, type Layout, type Level, type Structure} from "./layout";
import {courseSurface} from "./courseSurface";
import {terrainStart} from "./terrainStart";
import {openInstalled} from "./import/open";
import {checkBandBuffers} from "./roadBuffers";
import {reanchor} from "./brush/strokes";
import {useBrush, type BrushMode} from "./brush/useBrush";
import type {LayerId} from "./brush/layers";
import {useGround} from "./ground/useGround";
import {useSculpt} from "./sculpt/useSculpt";
import {dropPiece, growStart, layStart, pitOf, reanchorPit, setLine, startShape, type PitEnd} from "./startPit";
import {replanned} from "./objects/generated";
import {useObjects} from "./objects/useObjects";
import {useStored} from "../hooks/useStored";
import {heightRange} from "./heightMap";
import {terrainFor} from "./landscape";
import {dropLevel, profile, setLevel} from "./profile";
import {decodeFile} from "./files/read";
import {edit, history, MAX_LEVELS, MAX_NODES, validate} from "./project";
import {openBlueprint} from "./files/blueprint";
import {localBlueprint} from "./files/resources";
import {entitled, Kept, shelve, type Card, type Origin} from "./files/kept";
import {openDraft} from "./files/draftStore";
import {readSaved, readShelf, useFiles} from "./files/useFiles";

/** A held gesture must stop before the Studio moves through history. Pure. */
export function historyKey(event: KeyboardEvent) {
  if (!event.ctrlKey && !event.metaKey) return null;
  const key = event.key.toLowerCase();
  return key === "z" ? event.shiftKey ? "redo" : "undo" : key === "y" ? "redo" : null;
}

export type Selection = {point: number; split?: true} | {section: number; t: number} | {level: Level} | {stroke: number} | {lane: PitEnd; piece: number} | {objects: number[]} | null;
export type Tool = "select" | "move" | "points" | "freehand" | "start" | "pan" | "split" | "brush" | "insert" | "copy" | "remove" | "group" | "texture" | "sculpt";
/** An empty plan starts with its start straight. An existing road is only changed on purpose. */
const restingTool = (plan: Layout): Tool => plan.nodes.length ? "select" : "start";
export const metres = (length: number) => length < 1000 ? Math.round(length)+" m" : (length/1000).toFixed(2)+" km";
export function notice(title: string, message: string) {
  toasts.post({id:"studio", title, message, tone:"warning", duration:BRIEF_TOAST_MS});
}
const missingPictures=()=>notice("Ground pictures missing",
  "Studio uses its standard ground and may substitute asphalt. Remove cannot restore missing pictures. Open the full Blueprint ZIP to get them back.");

/** Drawing area in CSS pixels. A hidden tab keeps its last non-zero size. */
export function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({width:0, height:0});
  useLayoutEffect(() => {
    const observer = new ResizeObserver(entries => {
      const {width, height} = entries[0].contentRect;
      if (width && height) setSize({width,height});
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** The tabs of the left panel. */
export type Workspace = "layout" | "design" | "fast";

/** Restore once with the Studio assets. Editing and undo never wait for draft writes. */
export function useStudio(active: boolean,controls:Controls) {
  const draft = use(openDraft());
  const [timeline, dispatch] = useReducer(edit, draft.plan, history);
  const [kept] = useState(() => { const all = new Kept(); all.start(draft.plan,draft.origin); return all; });
  const [selection, select] = useState<Selection>(null);
  const [tool, takeTool] = useState<Tool>(()=>restingTool(draft.plan));
  // The loose end of the pit lane that Points draws on from, in place of the end of the road.
  const [penAt, setPenAt] = useState<PitEnd | null>(null);
  const [railPoints, setRailPoints] = useState<Vec[]>([]);
  const setTool = (next: Tool) => { setPenAt(null); setRailPoints([]); takeTool(next); };
  // Which side of the road each group of fields changes.
  const [edgeSides, setEdgeSides] = useState<Record<EdgeGroup,Sides>>({shoulder:"both",sidewalk:"both",kerb:"both",barrier:"both"});
  const setEdgeSide = (group:EdgeGroup,side:Sides) => setEdgeSides(now=>({...now,[group]:side}));
  const [smoothing, setSmoothing] = useState(5);
  // The graph and the road share a height readout. Only the graph points back at the 3D road.
  const [pointer,setPointer] = useState<{s:number; overProfile:boolean} | null>(null);
  const cursor=pointer?.s ?? null, overProfile=!!pointer?.overProfile;
  const setCursor=useCallback((s:number|null,overProfile=false)=>setPointer(s===null ? null : {s,overProfile}),[]);
  const [heightMode, setHeightMode] = useStored("map2lap.studio.elevation","on",["on","off"] as const);
  const [gridMode, setGridMode] = useStored("map2lap.studio.heightGrid","on",["on","off"] as const);
  const [chosen,setWorkspace]=useState<Workspace>("layout");
  const [layoutView,setLayoutView]=useStored("map2lap.studio.view","3d",["3d","plan"] as const);
  const [design3D,setDesign3D]=useState(true);
  const [night,setNight]=useState(false);
  const [designHeights,setDesignHeights]=useState(false);
  // Below the view, Design shows the elevation graph or the values of the tool in hand.
  const [graph,setGraph]=useState(false);
  const [terrainVisible,setTerrainVisible]=useState(!!(draft.plan.terrain || draft.plan.fastDesign));
  const [fit,setFit] = useState<Partial<ReturnType<typeof problemView>>>({});
  // Fit view moves the camera but keeps our place in the problem list.
  const fitView=()=>setFit(now=>({...now,spot:undefined}));
  // Counts the layouts that took the place of another. Each one gets a view of its own.
  const [layout, renew] = useReducer((n: number) => n+1, 0);
  const [outline,setOutline]=useState<Layout|null>(null);
  const plan = outline ?? timeline.draft;
  // Terrain sliders and name edits leave the sampled road and its triangulation intact.
  const {nodes,levels,width,closed,datum,strokes}=plan,lanes=plan.paving?.lanes;
  const path=geometryNodes(nodes);
  const shape=useMemo(()=>({nodes:path,levels,width,closed,datum,strokes,...lanes && {paving:{lanes}}}),[path,levels,width,closed,datum,strokes,lanes]);
  const road = useMemo(() => trace(shape), [shape]);
  const elevation = useMemo(() => profile(shape, road), [shape, road]);
  const heightScale = useMemo(()=>heightRange(elevation.extremes),[elevation]);
  const {grid,pit}=plan, {gate,originalGate,pit:garage,stand}=plan.looks ?? {}, pits=pitOf(plan), pen=tool==="points" && penAt && pits && !pits[penAt].on ? penAt : null;
  // Not whether the grandstand is gone: that takes one object out of the finished landscape and must not plan it again.
  const looks = useMemo(() => gate || originalGate || garage || stand ? {gate, originalGate, pit: garage, stand} : undefined, [gate, originalGate, garage, stand]);
  const start = useMemo(() => shape.nodes.length ? startShape({...blank(),...shape,grid,pit},road,elevation) : null, [shape, road, elevation, grid, pit]);
  const railDesign = strokes?.some(s => s.layer === "guardrail" && s.kind === "along") ? plan.fastDesign : undefined;
  const surface = useMemo(() => courseSurface({...blank(),...shape,grid,pit,looks,fastDesign:railDesign}, road, elevation, start), [shape, road, elevation, start, grid, pit, looks, railDesign]);
  const issues = useMemo(() => [...problems(shape, road, surface), ...start?.problems ?? []], [shape, road, surface, start]);
  const drawing = useMemo(()=>markProblems(surface,issues),[surface,issues]);
  const visit=(issue:Problem)=>{
    const target=problemView(surface,elevation,issue);
    select(target.select);
    setFit(target);
  };
  const [measured,setMeasured] = useState<{surface:RoadGuide; report:RoadReport}>();
  const {edges:edgeState,room,rails:fittedRails,barriers,designLines} = measured?.surface===surface ? measured.report : {};
  const strips = useMemo(() => edgeStrips(surface, plan.fastDesign, room), [surface, plan.fastDesign, room]);
  // Design and Fast Design share one view of the finished land. Only Design paints on it.
  const workspace=chosen==="design" && !road.length ? "layout" : chosen, design=workspace!=="layout";
  const preview3D=design ? design3D : layoutView==="3d";
  const missing = useMemo(() => gaps(shape), [shape]);
  const setPreview3D=(on:boolean)=>design ? setDesign3D(on) : setLayoutView(on ? "3d" : "plan");
  const showTerrain=!!road.length && (design || terrainVisible);
  // Even a single hand-placed lamp can light the road. Keep the choice while the terrain is out of sight.
  const canPreviewNight=preview3D && showTerrain;
  const terrain=terrainFor(plan);
  const showHeights=design ? designHeights : heightMode==="on";
  const showGrid=gridMode==="on" && !showTerrain;
  const toggleHeights=()=>design ? setDesignHeights(!designHeights) : setHeightMode(showHeights ? "off" : "on");
  const toggleGrid=()=>setGridMode(showGrid ? "off" : "on");
  const switchMode=(next:Workspace)=>{
    setWorkspace(next);
    setCursor(null);
    if (design && next!=="layout") {
      setTool("select");
      select(s=>s && ("stroke" in s || "objects" in s) ? null : s);
    } else if (next!=="layout") {
      select(null);
      setTerrainVisible(true);
      setDesign3D(true);
      setTool("select");
    } else {
      // Back at the drawing: the grid takes the place of the ground that a design shows.
      if (design) { setTerrainVisible(false); setGridMode("on"); }
      setTool(restingTool(plan));
      select(s=>s && ("stroke" in s || "objects" in s) ? null : s);
    }
  };
  const stroke = selection && "stroke" in selection ? selection.stroke : -1;
  // A corner is one point to the author, whichever of its ends or its bend was picked.
  const picked = !selection ? -1 : "point" in selection ? selection.point :
    "section" in selection && plan.nodes[selection.section]?.curve.kind === "corner" ? selection.section : -1;
  const corner = picked < 0 ? -1 : cornerOf(plan,picked);
  const selectedNode = corner < 0 ? picked : corner;
  const section = selection && "section" in selection ? selection.section : Math.min(selectedNode, count(plan)-1);
  // Only a freshly inserted point starts a pair. Undo and any other selection end it.
  const inserted = selection && "point" in selection && selection.split ? selection.point : null;
  const splitStart = tool==="split" ? inserted : null;
  const highlightedSection = inserted!==null || tool==="split" && selectedNode>=0 ? -1 : section;
  // In a circuit the pen continues from a gap. Prefer the selected one when there are several.
  const drawGap = closed ? missing.find(i=>i===section || (i+1)%nodes.length===selectedNode) ?? missing[0] : undefined;
  const lane = selection && "lane" in selection && start?.pit?.pieces.some(p => p.end===selection.lane && p.piece===selection.piece) ? {end:selection.lane,piece:selection.piece} : null;
  const level = selection && "level" in selection ? selection.level : null;
  const levelStation = level ? elevation.keys.find(k => k.node===level.node && k.t===level.t)?.s : undefined;
  const location = cursor ?? levelStation ?? null;
  const pointStation = selectedNode>=0 ? road.sections[selectedNode]?.s ?? road.length : null;

  useEffect(() => {
    if (draft.failed) notice("Could not read the draft", "Open a saved blueprint to restore your work.");
    else if (draft.resourceError) notice("Could not load blueprint files",draft.resourceError);
    else if (draft.missingGround) missingPictures();
    return draft.listen();
  }, [draft]);
  useEffect(() => {
    draft.commit(timeline.saved,kept.note(timeline.saved));
  }, [timeline.saved,kept,draft]);

  const [sliderSession, stopSliders] = useReducer((n: number) => n+1, 0);
  const cancel = () => { stopSliders(); dispatch("cancel"); };
  const put = (value: Layout, preview: boolean) => {
    if (value.nodes.length > MAX_NODES || value.levels.length > MAX_LEVELS) {
      notice("Layout limit reached", "Remove some points or use more freehand smoothing.");
      cancel();
      return false;
    }
    if (!preview) {
      try { validate(value); }
      catch { cancel(); notice("That edit is outside the layout range", "Try a less extreme change."); return false; }
    }
    if (!preview) kept.follow(timeline.saved,value);
    dispatch(preview ? {preview:value} : {commit:value});
    return true;
  };
  // The one place every tool passes through, so no edit can leave a corner behind its legs.
  const change = (draft: Layout, preview = false) =>
    put(reanchorPit(timeline.saved,reanchor(timeline.saved,settle(replanned(timeline.saved,draft)))),preview);

  const [layer, setLayer] = useState<LayerId>("runoff");
  const session = {plan,road,change,selected:stroke,select:(index:number|null)=>select(index===null ? null : {stroke:index}),
    full:()=>notice("Brush limit reached","Delete some runoff or drawn barriers first.")};
  const runoff = useBrush("runoff",session), railBrush = useBrush("guardrail",session);
  const brush = layer==="guardrail" ? railBrush : runoff;
  const paintWith = (next:LayerId,mode:BrushMode) => {
    setTool(tool==="brush" && layer===next && brush.mode===mode ? "select" : "brush");
    setLayer(next);
    (next==="guardrail" ? railBrush : runoff).setMode(mode);
    select(null);
  };
  const pickStroke = (index:number) => {
    const s=plan.strokes![index];
    setLayer(s.layer);
    (s.layer==="guardrail" ? railBrush : runoff).pick(index);
  };
  const addRailPoint = (p:Vec) => {
    select(null);
    // The second click of a double click finishes the run without adding another post.
    setRailPoints(points=>points.length && distance(points.at(-1)!,p)<.1 ? points : [...points,p]);
  };
  const finishRail = (tail:Vec[]=[]) => {
    if (railBrush.free([...railPoints,...tail],-1,railPoints.length)) setRailPoints([]);
  };
  const objects = useObjects({plan,saved:timeline.saved,tool,selection,select,setTool,change,notice});
  const ground = useGround({plan,change,full:message=>notice("Brush limit reached",message)});
  const sculpt = useSculpt({plan,change,possible:terrain.form!=="space",full:()=>notice("Brush limit reached","The shaped land is too large. Shape a smaller part of it.")});
  const clearSelection = () => { select(null); setCursor(null); };
  // A file or My tracks can replace the layout.
  const [ahead]=useState(terrainStart);
  const pending=useRef<AbortController|null>(null);
  const [reading,setReading]=useState(false);
  const supersede=(keep?:Layout["heightMap"])=>{
    ahead.keep(keep);
    pending.current?.abort();
    pending.current=null;
    setOutline(null);
    setReading(false);
  };
  // Removing the progress toast updates the external store synchronously.
  // Leave the opening message in place until the editable drawing has committed.
  useEffect(()=>{
    if (!reading && !pending.current && toasts.toasts().some(t=>t.id==="studio-import" && t.progress))
      toasts.remove("studio-import");
  },[reading]);
  const begin=()=>{
    toasts.remove("studio-import");
    supersede();
    pending.current=new AbortController();
    setReading(true);
    return pending.current.signal;
  };
  const finish=(signal:AbortSignal)=>{
    if (pending.current?.signal===signal) {
      pending.current=null;
      setOutline(null);
      setReading(false);
    }
  };
  const travel = (by: "undo" | "redo") => {
    if (railPoints.length) { setRailPoints(points=>by==="undo" ? points.slice(0,-1) : []); return; }
    if (by === "undo" && objects.group.takeBack()) return;
    stopSliders();
    if (reading) supersede();
    // Keep editing the same line across a change of model. A deletion can put a different line at the same index.
    const next=by==="undo" ? timeline.past.at(-1) : timeline.future[0];
    const line=railBrush.stroke, restored=next?.strokes?.[stroke];
    const here=plan.nodes[section], there=next?.nodes[section];
    // Dropping the section after an undo would send the following colour change to the whole track.
    const sameRoad=selection && "section" in selection && here && there && here.id===there.id &&
      here.curve===there.curve && here.paving!==there.paving;
    if (next && line && restored?.layer==="guardrail" && line.fill!==restored.fill &&
      (line.kind==="free" ? restored.kind==="free" && line.spots===restored.spots :
        restored.kind==="along" && line.from===restored.from && line.to===restored.to)) railBrush.pick(stroke,next);
    else if (!sameRoad) clearSelection();
    dispatch(by);
  };
  /** Put another layout in place of the drawing. from: where it is kept already. */
  const replace = (value: Layout, from?: Origin, missingGround=false, previewed=false) => {
    try { checkBandBuffers(value,controls.memoryGb); }
    catch (error) { notice("Could not open blueprint",(error as Error).message); return; }
    const plan = settle(value);
    kept.start(plan,from);
    const publish=()=>{
      supersede(previewed ? plan.heightMap : undefined);
      clearSelection();
      setTool(restingTool(value));
      // The preview already chose Layout. Respect any switch to Design or
      // Terrain made while the rest of the same drawing was arriving.
      if (!previewed) {
        setWorkspace("layout");
        setTerrainVisible(!!(value.terrain || value.fastDesign));
      }
      // Another layout is no edit of this one: its own Fast Design must not count as a new one, which would empty its list of cleared places.
      put(plan,false);
      if (missingGround) missingPictures();
      renew();
      setFit({});
    };
    // While opening a file, let React yield between the road and its controls.
    // Local commands such as New still finish in the click that issued them.
    if (pending.current) startTransition(publish);
    else publish();
  };
  const remember = (plan:Layout) => draft.remember(plan,kept.note(plan));
  const files = useFiles({plan:timeline.saved,length:surface.length,kept,
    remember,
    rename:name=>{ const named = {...timeline.saved,name}; put(named,false); return named; },
    each:change=>dispatch({each:change})});
  const {save,guard} = files;
  const forget = (id:string) => { kept.deleted(id); remember(timeline.saved); };
  /** A new layout, or one that can be had again at any time. */
  const begins = (value:Layout,missingGround=false) => guard(()=>replace(value,{id:null,clean:true},missingGround));
  const open = async (file: File) => {
    const signal=begin();
    try {
      let missingGround=false;
      const plan=await openBlueprint(file,signal,()=>{ missingGround=true; });
      if (!signal.aborted) begins(plan,missingGround);
    } catch (error) {
      if (!signal.aborted) notice("Could not open blueprint",(error as Error).message+" Your draft is unchanged.");
    } finally { finish(signal); }
  };
  /** Open what Save keeps in Map2Lap. */
  const readLayout = async ({id,track}:Card) => {
    const signal=begin();
    try {
      const saved=await decodeFile(await readSaved(id!,signal),signal);
      let missingGround=false;
      const available=await localBlueprint(saved,signal,()=>{ missingGround=true; });
      if (!signal.aborted) replace(available,{id:id!,clean:true,track},missingGround);
    } catch (error) {
      if (!signal.aborted) notice("Could not open blueprint",(error as Error).message);
    } finally { finish(signal); }
  };
  const openSaved = (card:Card) => guard(()=>void readLayout(card));
  /** Opening replaces the drawing once. Only a drawing written by Studio can
   * point back at the installed folder for the next export. */
  const openTrack = (name:string) => guard(()=>void (async()=>{
    const id="studio-import", signal=begin(), shelf=await readShelf(signal).catch(()=>null);
    if (signal.aborted) return;
    const card=shelf && shelve(shelf).find(c=>c.id && c.inGame && c.track===name);
    if (card) return readLayout(card);
    const title=shelf?.installed.find(c=>c.track===name)?.name;
    toasts.post({id,tone:"info",title:"Opening track",message:title ?? "Reading the installed track",progress:{value:null,label:"Open track"},dismissible:false});
    try {
      let previewed=false;
      const {layout,installed,missingGround}=await openInstalled({name,title,memoryGb:controls.memoryGb},signal,preview=>{
        previewed=true;
        clearSelection();
        setWorkspace("layout");
        setTerrainVisible(false);
        setTool("select");
        setOutline(preview);
        setFit({});
      },ahead.prepare);
      if (signal.aborted) return;
      replace(title ? entitled(layout,title) : layout,{id:null,clean:true,track:installed ? name : null},missingGround,previewed);
    } catch (error) {
      if (!signal.aborted) toasts.post({id,tone:"error",title:"Could not open track",message:error instanceof Error ? error.message : "The track could not be read.",
        action:{label:"Try again",run:()=>openTrack(name)}});
    } finally {
      if (!signal.aborted) ahead.cancel();
      finish(signal);
    }
  })());
  useEffect(()=>()=>{ pending.current?.abort(); ahead.cancel(); },[ahead]);
  // Design only shows the selection. Nothing of the layout is deleted from there.
  const access = lane && pits ? pits[lane.end] : null;
  const erasable = !!level || !design && !!access && !!(access.on || access.at || access.via?.length) || brush.selected >= 0 || objects.selected.length > 0 || !design && (selectedNode >= 0 || section >= 0 && !plan.nodes[section].gap);
  const erase = () => {
    if (!erasable) return;
    if (objects.selected.length) objects.remove(objects.selected);
    else if (brush.selected >= 0) brush.remove();
    else if (level) change(dropLevel(plan,level));
    else if (lane) change(dropPiece(plan,start!.pit!,lane.end,lane.piece));
    else if (selectedNode>=0) change(erasePoint(plan,selectedNode));
    else {
      const next=drop(plan,section);
      if (change(next) && next.closed) {
        const gap=gaps(next).find(i=>next.nodes[(i+1)%next.nodes.length].id===plan.nodes[(section+1)%nodes.length].id);
        if (gap!==undefined) { select({section:gap,t:.5}); setCursor(null); return; }
      }
    }
    clearSelection();
  };
  /** Split either half again to select the section between the two new points, in either click order. */
  const divide = (index: number, t: number) => {
    const divided = cut(plan,index,t,road);
    if (!divided) {
      notice("Cannot split here",plan.nodes[index]?.gap ? "Merge the gap first." :
        "Leave at least "+STUB+" m of road on each side of the new point.");
      return;
    }
    if (!change(divided)) return;
    if (splitStart===index) select({section:index,t:.5});
    else if (splitStart===next(plan,index)) select({section:index+1,t:.5});
    else select({point:index+1,split:true});
  };
  const target = selectedNode >= 0 ? {point:selectedNode} : section >= 0 ? {section} : null;
  const canMerge = !design && !level && !!target && !!mergeable(plan,target);
  const join = () => {
    const done = canMerge && merge(plan,target!);
    if (done && change(done.plan)) select({section:done.section,t:.5});
  };

  /** The layout with a mark at this height, or as close to it as the locked grade allows. */
  const raise = (i: number, t: number, h: number) => {
    const key = elevation.knots.find(k => k.node === plan.nodes[i].id && k.t === t);
    const held = holdLevel(plan,road,plan.maxGrade,{i,t,h},key);
    if (Math.abs(held-h) > .001) notice("Held at "+Number(held.toFixed(1))+" m","Higher or lower would be steeper than "+plan.maxGrade+"%.");
    return setLevel(plan,i,t,held);
  };
  // Without a locked grade, ramps steeper than this in percent are worth a word. The road there has little room.
  const STEEP = 12;
  const short = () => notice("No room for ramps","The road passes too close by. Move it further away or give the other one a new height.");
  const reached = (grade:number) => {
    if (over(grade,plan.maxGrade ?? STEEP)) notice("Steep ramps of "+(grade*100).toFixed(0)+"%","There is little road between this place and the next crossing.");
  };
  /** Put a section on a bridge or in a tunnel, over or under the road that it crosses. */
  const build = (i:number, structure:Structure) => {
    const done = buildStructure(plan,crossings(surface),i,structure);
    if (!change(done.plan)) return;
    select({section:done.section,t:.5});
    if (done.tight) short(); else reached(done.grade);
  };
  /** Solve one crossing: the upper road goes over, or the lower one below. Where both are level it is the selected one. */
  const solve = (is:(crossing:Crossing)=>boolean, structure:Structure) => {
    const all = crossings(surface), found = all.find(is);
    if (!found) return;
    const {upper,lower,gap} = found, picked = gap<.5 ? [upper,lower].find(p=>p.section===section) : undefined;
    const done = carry(plan,all,picked ?? (structure==="bridge" ? upper : lower),structure);
    if (!done) return short();
    if (!change(done.plan)) return;
    select({section:done.section,t:.5});
    reached(done.grade);
  };
  /** Change the height, the slope or the ramps of the bridge or tunnel at a section. */
  const reshapeDeck = (i:number, value:Parameters<typeof setDeck>[3]) => {
    const done = setDeck(plan,crossings(surface),i,value);
    if (!done) return short();
    if (change(done.plan)) reached(value.ramps ? Math.min(done.grade,STEEP/100) : done.grade);
  };
  /** Change the free height of the tunnel at a section. It sinks where it would come too close to the road above. */
  const resizeTube = (i:number, clear:number) => {
    const done = setTube(plan,crossings(surface),i,clear);
    if (!change(done.plan)) return;
    if (done.tight) short(); else reached(done.grade);
  };
  /** Take the pen to a loose end of the pit lane. */
  const penTo = (end:PitEnd) => { takeTool("points"); setPenAt(end); select(null); };
  /** A click with the start tool on the ground lays the whole start area with its line there. The points go on from its end. */
  const placeStart = (p:Vec) => {
    const laid = layStart(plan,p);
    if (!laid || !change(laid)) return;
    setTool("points");
    select({point:laid.nodes.length-1});
  };
  /** The same tool on a road that is there: the start line goes to this place. */
  const placeLine = (i:number,t:number) => {
    const next = setLine(plan,i,t);
    if (!next || !change(growStart(next))) return;
    setTool("select");
    select(null);
  };
  /** Select the road at a distance from the start and point at the spot. */
  const show = (s: number) => {
    const {i,t} = sectionAt(road,s);
    select({section:i,t});
    setCursor(s);
  };

  const references=useReferences({plan,saved:timeline.saved,active,layout,selection,road,elevation,change,showPlan:()=>setPreview3D(false)});
  const focusAt=(s:number,span:number,reference=false)=>{
    const target=reference && references.target;
    if (target) setFit({spot:{...target.position,h:target.h,span,drive:{direction:target.direction,grade:target.grade}}});
    else if (road.length) setFit({spot:{...sectionAt(road,s).position,h:elevation.at(s).height,span}});
  };
  const saveAfterBlur = useEffectEvent(()=>save());
  const keyboard = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    // An open dialog owns the keys, also after a click on its text or when the button in focus goes. X would delete the road behind it.
    if (!active || event.defaultPrevented || document.querySelector("dialog[open]") || target.closest("[contenteditable=true]")) return;
    const mod = event.ctrlKey || event.metaKey, key = event.key.toLowerCase(), step = historyKey(event);
    const field = target.closest("input,textarea,select");
    if (field && !target.closest("[data-studio-controls]")) return;
    if (mod && key === "s" && field) {
      // Numeric fields and the name commit on blur. Let React publish that commit before saving.
      target.blur();
      requestAnimationFrame(()=>saveAfterBlur());
    } else if (field && !target.matches("input[type=range]")) return;
    else if (mod && key === "s") save();
    else if (step) travel(step);
    else if (railPoints.length && key==="enter") finishRail();
    else if (railPoints.length && key==="backspace") setRailPoints(points=>points.slice(0,-1));
    else if (event.key === "Escape") { cancel(); clearSelection(); setTool(restingTool(plan)); }
    else if (!mod && !event.altKey && (key === "x" || key === "delete" || key === "backspace") && selection) erase();
    else if (!mod && !event.altKey && key === "f") fitView();
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => keyboard(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
  return {reading, ahead, openTrack, brush, runoff, railBrush, paintWith, pickStroke, railPoints, addRailPoint, finishRail, edgeState, fittedRails, barriers, designLines, setMeasured,
    objects, ground, sculpt, plan, road, surface, issues, start, pit:pits, pen, penTo, lane, placeStart, placeLine, strips, edgeSides, setEdgeSide, elevation, heightScale, showHeights, toggleHeights, showGrid, toggleGrid, selection, select, selectedNode, section, highlightedSection, splitStart, level, tool, setTool, smoothing, setSmoothing,
    design, workspace, graph, setGraph, switchMode, showTerrain, setTerrainVisible, terrain, settled:plan===timeline.saved, active, controls, sliderSession,
    canPreviewNight, night:canPreviewNight && night, setNight, references, focusAt,
    cursor, setCursor, overProfile, location, pointStation, missing, drawGap, preview3D, setPreview3D, layout, fit, fitView, drawing, visit, change, cancel, travel, canUndo:!!timeline.past.length,
    canRedo:!!timeline.future.length, replace, files, guard, begins, forget, save, open, openSaved, erase, erasable, divide, join, canMerge, raise, build, solve, reshapeDeck, resizeTube, show, closed:isLap(plan)};
}
export type Studio = ReturnType<typeof useStudio>;
