import L from "leaflet";
import {useEffect, useEffectEvent, useRef, useState, useMemo} from "react";
import {post} from "../api";
import {BRIEF_TOAST_MS, toasts} from "../components/toastStore";
import {shortName, slug} from "../format";
import {halfway, MAX_MARKS, onRoute, stillOn, WIDTH_M, type MarkTool, type RoadMark, type WidthMark, type RailMark, type Side, withFound, without, changedRail, noSidewalks, movedMark, type Editing} from "../roadMarks";
import type {Box, BuildOptions, CodeContent, LatLon, Mode, Place} from "../types";

export const MAX_KM = 500;
const TILE_M = 256;
const CODE_WAIT_MS = 300;       // (a code is made after typing in the name or moving the slider stops)
export const WIDTH_RANGE = [30, 400, 10] as const;

export interface Point {
  id: number;
  lat: number;
  lon: number;
  label: string | null;         // the place picked in its field, or found for a pin; null: its coordinates
}

export type Selection =
  | {kind: "msg"; text: string; bad?: boolean; ok: false}
  | {kind: "route"; km: number; ok: boolean; openCircuit?: boolean}
  | {kind: "area"; w: number; h: number; tiles: number; ok: boolean};

/** How the map should move once. */
export type MapMove =
  | {kind: "fit"; bounds: L.LatLngBoundsExpression; maxZoom?: number; padding: number}
  | {kind: "fitCircuit"; coords: LatLon[]; pins?: LatLon[]; padding: number; maxZoom?: number}
  | {kind: "pin"; at: LatLon}
  | {kind: "view"; at: LatLon; zoom: number};

interface RouteResult {
  coords?: LatLon[];
  length_m?: number;
  error?: string;
}

interface CircuitClosure {
  key: string;
  fit?: boolean;
  result?: RouteResult;
}

/** The box two corners span, on the real earth though drawn on a copy of it. Pure. */
export function boxOf(a: L.LatLng, b: L.LatLng): Box {
  const turns = 360 * Math.round((a.lng + b.lng) / 720);
  return [Math.min(a.lat, b.lat), Math.min(a.lng, b.lng) - turns, Math.max(a.lat, b.lat), Math.max(a.lng, b.lng) - turns];
}

/** A box's size in m and its tiles, counted from the middle. Pure. */
export function boxSize([s, w, n, e]: Box) {
  const wm = L.latLng((s + n) / 2, w).distanceTo([(s + n) / 2, e]);
  const hm = L.latLng(s, (w + e) / 2).distanceTo([n, (w + e) / 2]);
  return {w: wm, h: hm, tiles: 4 * Math.ceil(wm / (2 * TILE_M)) * Math.ceil(hm / (2 * TILE_M))};
}

/** A move showing the points (none: no move). Pure. */
function moveTo(points: Point[], circuit: boolean): MapMove | null {
  if (points.length > 1) {
    const coords: LatLon[] = points.map(p => [p.lat, p.lon]);
    return circuit ? {kind: "fitCircuit", coords, padding: 60} : {kind: "fit", bounds: coords, padding: 60};
  }
  return points.length ? {kind: "pin", at: [points[0].lat, points[0].lon]} : null;
}

/** The track being set up on "New track": its route, circuit or area, name, corridor and track code. The line, the track code
    and the place names are asked from the server as these change. onTouch: the selection changed. onShowNew: a track code
    was applied. onMove: the map should move. */
export function useNewTrack(onTouch: () => void, onShowNew: () => void, onMove: (move: MapMove) => void) {
  const [mode, setModeState] = useState<Mode>("route");
  const [title, setTitleState] = useState("My Route");
  const [width, setWidthState] = useState(100);
  const [options, setOptionsState] = useState<BuildOptions>({infer_sidewalks: true, terrain_cell_m: 2, parked_cars: true, tree_spacing_m: 2, ground_quality: "sd", auto_stitch: false, generate_ai_line: true, asphalt: "standard"});
  const [points, setPoints] = useState<Point[]>([]);
  const [area, setArea] = useState<Box | null>(null);
  const [marks, setMarks] = useState<RoadMark[]>([]);
  const [editing, setEditingState] = useState<Editing>("route");
  const [railSide, setRailSide] = useState<Side>("both");
  const [walkSide, setWalkSide] = useState<Side>("both");
  const markTool = useMemo((): MarkTool | null => editing === "rails" ? {kind: "rail", side: railSide} : editing === "walks" ? {kind: "walk", side: walkSide} : editing === "stages" ? {kind: "layout"} : null,
    [editing, railSide, walkSide]);
  const [markStart, setMarkStart] = useState<LatLon | null>(null);
  const [selected, setSelected] = useState<number | null>(null);      // (the width stretch shown in full)
  const [measure, setMeasure] = useState<{busy: boolean; error?: string; photo?: string; tiles?: string}>({busy: false});
  const [aerial, setAerial] = useState(false);
  const [past, setPast] = useState<RoadMark[][]>([]);       // (the marks before each change, for Undo)
  const remember = () => setPast(old => [...old.slice(-49), marks]);
  const undo = () => {
    const before = past.at(-1);
    if (!before) return;
    onTouch();
    setSelected(null);
    setMarks(before);
    setPast(past.slice(0, -1));
  };
  const [draft, setDraft] = useState<Box | null>(null);     // the box while drawn or resized
  const [answer, setAnswer] = useState<{key: string; result: RouteResult} | null>(null);
  const [closure, setClosure] = useState<CircuitClosure | null>(null);
  const [madeCode, setMadeCode] = useState<{key: string; code: string} | null>(null);
  const [message, setMessage] = useState<string | null>(null);     // (a pasted code's fault)
  const nextId = useRef(1);
  const titleAuto = useRef(true);       // the name comes from the places until a name is typed; emptied it does again
  const nameAsk = useRef(0);
  const askedPlace = useRef(new Set<string>());
  // (a changed route ends the marking: its switch may be gone with the route, and the map's clicks are pins again)
  const touch = () => { setClosure(null); setMessage(null); setEditingState("route"); setMarkStart(null); onTouch(); };

  async function askName(body: {points?: LatLon[]; area?: Box}) {
    if (!titleAuto.current) return;
    const k = ++nameAsk.current;
    const r = await post<{title: string}>("/api/name", body);
    if (k === nameAsk.current && titleAuto.current && r.title) setTitleState(r.title);
  }

  // --- the route or lap through the points ---
  const circuit = mode === "circuit";
  const positions: LatLon[] = points.map(p => [p.lat, p.lon]);
  const pinBody = {points: positions, ...(circuit ? {kind: mode} : {})};
  const routeKey = JSON.stringify({points: positions});
  const openRoute = mode !== "area" && answer?.key === routeKey ? answer.result : null;
  const activeClosure = circuit && closure?.key === routeKey ? closure : null;
  const lap = activeClosure?.result?.coords?.length ? activeClosure.result : null;
  const route = lap ?? openRoute;
  const latest = useRef({marks, route: ""});
  useEffect(() => { latest.current = {marks, route: JSON.stringify(route?.coords ?? null)}; });
  const routeKm = route?.length_m !== undefined ? route.length_m / 1000 : undefined;
  const openReady = Boolean(openRoute?.coords?.length);
  const closing = activeClosure !== null && !activeClosure.result && !openRoute?.error;

  const routeCame = useEffectEvent((key: string, asked: LatLon[], result: RouteResult) => {
    onTouch();
    setAnswer({key, result});
    const {coords} = result;
    if (coords?.length && mode === "route") { setSelected(null); setMarks(old => old.filter(m => stillOn(coords, m))); }
    if (!result.error) void askName({points: asked});
  });

  useEffect(() => {
    const asked: {points: LatLon[]} = JSON.parse(routeKey);
    if (mode === "area" || asked.points.length < 2) return;
    let alive = true;
    post<RouteResult>("/api/route", mode === "circuit" ? {...asked, circuit_draft: true} : asked).then(r => {
      if (alive) routeCame(routeKey, asked.points, r);
    });
    return () => { alive = false; };
  }, [mode, routeKey]);

  const closedCourseCame = useEffectEvent((request: CircuitClosure, pins: LatLon[], result: RouteResult) => {
    if (closure !== request) return;
    setClosure({...request, result});
    const {coords} = result;
    if (coords?.length) { setSelected(null); setMarks(old => old.filter(m => stillOn(coords, m))); }
    if (request.fit && result.coords?.length) onMove({kind: "fitCircuit", coords: result.coords, pins, padding: 60});
  });

  useEffect(() => {
    if (!openReady || !activeClosure || activeClosure.result) return;
    const {points}: {points: LatLon[]} = JSON.parse(activeClosure.key);
    let alive = true;
    post<RouteResult>("/api/route", {points, kind: "circuit"}).then(result => {
      if (alive) closedCourseCame(activeClosure, points, result);
    });
    return () => { alive = false; };
  }, [activeClosure, openReady]);

  const closeCircuit = () => {
    setMessage(null);
    onTouch();
    setClosure({key: routeKey});
  };

  // --- a pin set on the map: its place instead of the coordinates, once known ---
  useEffect(() => {
    for (const p of points) {
      const asking = `${p.id}:${p.lat},${p.lon}`;
      if (p.label || askedPlace.current.has(asking)) continue;
      askedPlace.current.add(asking);
      post<{name: string | null}>("/api/place", {lat: p.lat, lon: p.lon}).then(r => {
        const name = r.name;
        if (!name) return;
        setPoints(ps => ps.map(q => (q.id === p.id && q.lat === p.lat && q.lon === p.lon ? {...q, label: name} : q)));
      });
    }
  }, [points]);

  // --- its track code (made by the server: trackcode.py) ---
  const makes = mode === "area" ? area && {title: title.trim(), area, ...options}
    : (circuit ? lap : openRoute)?.coords && positions.length >= 2 ? {title: title.trim(), width, ...pinBody, ...options, ...(marks.length ? {marks} : {})} : null;
  const makesKey = makes ? JSON.stringify(makes) : "";
  const code = madeCode?.key === makesKey ? madeCode.code : "";

  useEffect(() => {
    if (!makesKey) return;
    let alive = true;
    const timer = setTimeout(() => {
      post<{code: string}>("/api/code", {make: JSON.parse(makesKey)}).then(r => {
        if (alive) setMadeCode({key: makesKey, code: r.code ?? ""});
      });
    }, CODE_WAIT_MS);
    return () => { alive = false; clearTimeout(timer); };
  }, [makesKey]);

  // --- what is selected, for the status card and the Build button ---
  const shownBox = draft ?? area;
  let selection: Selection | null = null;
  if (message) selection = {kind: "msg", text: message, bad: true, ok: false};
  else if (mode === "area") {
    if (shownBox) selection = {kind: "area", ...boxSize(shownBox), ok: !draft && Boolean(area)};
  } else if (points.length === 1) selection = {kind: "msg", text: circuit ? "Now click the next pin." : "Now click the finish.", ok: false};
  else if (points.length > 1) {
    const error = activeClosure?.result?.error ?? (closing ? undefined : route?.error);
    if (error) selection = {kind: "msg", text: `${circuit ? "Circuit" : "Route"}: ${error}`, bad: true, ok: false};
    else if (closing) selection = {kind: "msg", text: "Closing circuit …", ok: false};
    else if (routeKm !== undefined) {
      const openCircuit = circuit && !lap;
      selection = {kind: "route", km: routeKm, ok: !openCircuit && routeKm <= MAX_KM, openCircuit};
    } else selection = {kind: "msg", text: "Calculating route …", ok: false};
  }

  // --- changes ---
  const newPoint = (lat: number, lon: number, label: string | null): Point => {
    const at = L.latLng(lat, lon).wrap();
    return {id: nextId.current++, lat: at.lat, lon: at.lng, label};
  };

  const setEditing = (next: Editing) => {
    if (next !== editing) setMarkStart(null);
    if (next !== "widths") setSelected(null);
    setEditingState(next);
  };
  const setMarkTool = (tool: MarkTool | null) => {
    if (tool?.kind === "rail") setRailSide(tool.side);
    if (tool?.kind === "walk") setWalkSide(tool.side);
    setEditing(!tool ? "route" : tool.kind === "rail" ? "rails" : tool.kind === "walk" ? "walks" : "stages");
  };

  const removeMark = (index: number) => {
    onTouch();
    remember();
    setSelected(null);
    setMarks(old => without(old, index));
  };

  const setSide = (index: number, side: Side) => {
    onTouch();
    remember();
    setMarks(old => changedRail(old, index, {side}));
  };

  /** The aerial photo under the map, on or off; at: the place looked at, which says whose photo it is. */
  const toggleAerial = async (at: LatLon) => {
    if (aerial) return setAerial(false);
    const got = await post<{tiles?: string; photo?: string; error?: string}>("/api/aerial", {at})
      .catch(() => ({error: "The server did not answer"}) as const);
    if (!("tiles" in got) || !got.tiles) return void toasts.post({id: "aerial", tone: "warning", title: "Aerial photo", message: got.error ?? "None here", duration: BRIEF_TOAST_MS * 2});
    setMeasure(old => ({...old, tiles: got.tiles, photo: got.photo}));
    setAerial(true);
  };

  /** The route with no sidewalks (but those added), or as the map has it. */
  const setNoSidewalks = (none: boolean) => {
    const coords = route?.coords;
    if (!coords) return;
    onTouch();
    remember();
    setMarks(old => none ? noSidewalks(old, coords[0], coords[coords.length - 1]) : old.filter(m => m.kind !== "walk"));
    if (!none && editing === "walks") setEditing("route");
  };

  const renameStage = (index: number, name: string) => {
    const next = name.trim().slice(0, 40);
    if (!next || (marks[index]?.kind === "layout" && marks[index].name === next)) return;
    onTouch();
    remember();
    setMarks(old => old.map((m, i) => i === index && m.kind === "layout" ? {...m, name: next} : m));
  };

  /** The whole route driven from its end back to its start: a downhill of an uphill. */
  const addWayBack = () => {
    const coords = route?.coords;
    if (!coords || marks.length >= MAX_MARKS) return;
    onTouch();
    remember();
    setMarks(old => [...old, {kind: "layout", name: "Way back", start: coords[coords.length - 1], end: coords[0]}]);
  };

  const [finding, setFinding] = useState<{busy: boolean; error?: string}>({busy: false});
  /** Proposes guard rails where the map data has them or the ground falls away beside the road. */
  const findRails = async () => {
    const coords = route?.coords;
    if (!coords) return;
    const asked = JSON.stringify(coords);
    setFinding({busy: true});
    const got = await post<{rails?: RailMark[]; error?: string}>("/api/rails", {route: coords})
      .catch(() => ({error: "The server did not answer"}) as const);
    if (latest.current.route !== asked) return setFinding({busy: false});
    if (!("rails" in got) || !got.rails) return setFinding({busy: false, error: got.error});
    onTouch();
    remember();
    setSelected(null);
    const found = got.rails;
    setMarks(old => withFound(old, found));
    setFinding({busy: false});
    toasts.post({id: "rails", tone: "success", title: "Guard rails", duration: BRIEF_TOAST_MS * 2,
      message: found.length ? `${found.length} proposed: check them, change their side or remove them` : "None proposed: no mapped rail and no fall beside the road"});
  };

  /** The widths read from aerial photos, one per stretch of about division m; those set by hand stay, ahead of them
      (the generator takes the first of two stretches over one place). */
  const measureWidths = async (division: number) => {
    const coords = route?.coords;
    if (!coords) return;
    const asked = JSON.stringify(coords);
    setEditing("widths");
    setMeasure(old => ({...old, busy: true, error: undefined}));
    const got = await post<{parts?: Omit<WidthMark, "kind">[]; photo?: string; tiles?: string; estimated?: boolean; error?: string}>(
      "/api/widths", {route: coords, division}).catch(() => ({error: "The server did not answer"}) as const);
    if (latest.current.route !== asked) return setMeasure(old => ({...old, busy: false}));      // (the route changed meanwhile)
    if (!("parts" in got) || !got.parts) return setMeasure(old => ({...old, busy: false, error: got.error}));
    const measured = got.parts.map(p => ({...p, kind: "width" as const}));
    onTouch();
    setSelected(null);
    const now = latest.current.marks;
    setPast(old => [...old.slice(-49), now]);
    setMarks(old => {
      const kept = old.filter(m => m.kind !== "width" || m.manual);
      return [...kept, ...measured].slice(0, MAX_MARKS);
    });
    setMeasure(old => ({busy: false, photo: got.photo ?? old.photo, tiles: got.tiles ?? old.tiles}));
    const unsure = measured.filter(p => (p.confidence ?? 1) < .4).length;
    const average = measured.reduce((sum, p) => sum + p.metres, 0) / measured.length;
    const estimated = "estimated" in got && !!got.estimated;
    toasts.post({id: "widths", tone: unsure || estimated ? "warning" : "success", title: estimated ? "Widths estimated" : "Widths measured", duration: BRIEF_TOAST_MS * 2,
      message: `${measured.length} stretches, ${average.toFixed(1)} m on average`
        + (estimated ? "; no aerial photo can be read here, these come from the map data: check them" : unsure ? `; ${unsure} unsure (red on the map), check them` : "")
        + (now.filter(m => m.kind !== "width" || m.manual).length + measured.length > MAX_MARKS ? ". Too many marks: the end of the route is left out, measure with longer stretches" : "")});
  };

  const setMetres = (index: number, metres: number) => {
    onTouch();
    remember();
    const clamped = Math.min(WIDTH_M[1], Math.max(WIDTH_M[0], metres));
    // (in front of the measured ones: it wins where stretches lie over each other)
    setMarks(old => {
      const next = {...old[index] as WidthMark, metres: clamped, manual: true, confidence: undefined};
      return [next, ...old.filter((_, i) => i !== index)];
    });
    setSelected(0);
  };

  /** Two stretches where there was one, to set them apart. */
  const splitMark = (index: number) => {
    const coords = route?.coords, mark = marks[index];
    if (!coords || mark?.kind !== "width" || marks.length >= MAX_MARKS) return;
    onTouch();
    remember();
    const middle = halfway(coords, mark.start, mark.end, circuit);
    setMarks(old => old.flatMap((m, i) => i === index ? [{...m, end: middle}, {...m, start: middle}] : [m]));
  };

  const movePin = (from: number, to: number) => {
    if (from === to) return;
    touch();
    setPoints(ps => {
      const next = [...ps];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  };

  /** The same road the other way (a downhill of an uphill); left and right of the marks change with it. */
  const reverse = () => {
    touch();
    setPast([]);        // (marks of the other direction)
    // (a lap keeps its start pin)
    setPoints(ps => circuit ? [...ps.slice(0, 1), ...ps.slice(1).reverse()] : [...ps].reverse());
    setMarks(old => old.map(m => m.kind === "layout" ? m : ({...m, start: m.end, end: m.start,
      ...(m.kind === "rail" || m.kind === "walk" ? {side: ({left: "right", right: "left", both: "both", none: "none"} as const)[m.side]} : {}),
      ...(m.kind === "rail" && (m.of === "left" || m.of === "right") ? {of: m.of === "left" ? "right" as const : "left" as const} : {})})));
  };

  /** A mark's start or end dragged: it stays on the route. */
  const moveMark = (index: number, end: "start" | "end", lat: number, lon: number) => {
    const coords = route?.coords;
    if (!coords) return;
    onTouch();
    remember();
    const at = onRoute(coords, [lat, L.latLng(lat, lon).wrap().lng]);
    setSelected(marks[index]?.kind === "width" ? 0 : index);
    setMarks(old => movedMark(old, index, end, at));
  };

  const addPoint = (lat: number, lon: number) => {
    if (editing === "widths") return;       // (a click beside the road: no new pin)
    if (markTool) {                         // (a mark's end, not a pin; no route yet: nothing)
      if (!route?.coords || marks.length >= MAX_MARKS) return;
      const at = onRoute(route.coords, [lat, L.latLng(lat, lon).wrap().lng]);
      if (!markStart) setMarkStart(at);
      else {
        onTouch();
        remember();
        setMarks(old => [...old, markTool.kind === "layout"
          ? {kind: "layout", name: `Stage ${old.filter(m => m.kind === "layout").length + 1}`, start: markStart, end: at}
          : {...markTool, start: markStart, end: at}]);
        setMarkStart(null);
      }
      return;
    }
    touch();
    setPoints(ps => [...ps, newPoint(lat, lon, null)]);
  };

  const addPlace = (p: Place) => {
    touch();
    const next = [...points, newPoint(p.lat, p.lon, shortName(p.name))];
    setPoints(next);
    const move = moveTo(next, circuit);
    if (move) onMove(move);
  };

  const movePlace = (id: number, p: Place) => {
    touch();
    const next = points.map(q => (q.id === id ? {...q, lat: p.lat, lon: p.lon, label: shortName(p.name)} : q));
    setPoints(next);
    const move = moveTo(next, circuit);
    if (move) onMove(move);
  };

  const dragPoint = (id: number, lat: number, lon: number) => {
    touch();
    const at = L.latLng(lat, lon).wrap();
    setPoints(ps => ps.map(q => (q.id === id ? {...q, lat: at.lat, lon: at.lng, label: null} : q)));
  };

  const removePoint = (id: number) => {
    touch();
    setPoints(ps => ps.filter(q => q.id !== id));
  };

  const clearSelection = () => {
    touch();
    setPoints([]);
    setArea(null);
    setMarks([]);
    setMarkStart(null);
    setSelected(null);
    setPast([]);
    setMeasure({busy: false});
    setAerial(false);
    setDraft(null);
    setMadeCode(null);
    nameAsk.current++;       // (a name still arriving for the cleared selection is no longer wanted)
  };

  const clear = () => {
    clearSelection();
    titleAuto.current = true;
    setTitleState("");
  };

  const setMode = (m: Mode) => {
    setModeState(m);
    clearSelection();
  };

  const setTitle = (value: string) => {
    titleAuto.current = !value.trim();
    setTitleState(value);
    if (titleAuto.current) {
      if (mode === "area" && area) void askName({area});
      else if (mode !== "area" && positions.length >= 2) void askName({points: positions});
    }
  };

  const setWidth = (value: number) => {
    setWidthState(value);
    onTouch();
  };

  const setOptions = (value: Partial<BuildOptions>) => {
    setOptionsState(old => ({...old, ...value}));
    onTouch();
  };

  /** The box goes from a to b; done: it is let go (a click without dragging draws none). */
  const showBox = (a: L.LatLng, b: L.LatLng, done: boolean) => {
    onTouch();
    const box = boxOf(a, b), size = boxSize(box);
    if (!done) {
      setDraft(box);
      return;
    }
    setDraft(null);
    if (size.w < 1 || size.h < 1) {
      setArea(null);
      return;
    }
    setArea(box);
    void askName({area: box});
  };

  /** A pasted track code: its pins and corridor or its area, and its name. */
  const applyCode = (c: CodeContent) => {
    onShowNew();
    clearSelection();
    setModeState(c.area ? "area" : c.kind === "circuit" ? "circuit" : "route");
    setOptionsState({infer_sidewalks: c.infer_sidewalks ?? true, terrain_cell_m: c.terrain_cell_m ?? 2, parked_cars: c.parked_cars ?? true, tree_spacing_m: c.tree_spacing_m ?? 0, ground_quality: c.ground_quality ?? "sd", asphalt: c.asphalt ?? "standard",
                     auto_stitch: c.auto_stitch ?? false, generate_ai_line: c.generate_ai_line ?? true});
    if (c.title) {
      setTitleState(c.title);
      titleAuto.current = false;
    }
    if (c.area) {
      setArea(c.area);
      const [s, w, n, e] = c.area;
      onMove({kind: "fit", bounds: [[s, w], [n, e]], padding: 60});
      return;
    }
    const [low, high, step] = WIDTH_RANGE;
    setWidthState(Math.min(high, Math.max(low, Math.round((c.width ?? 100) / step) * step)));
    setMarks(c.marks ?? []);
    const next = (c.points ?? []).map(([lat, lon]) => newPoint(lat, lon, null));
    setPoints(next);
    const isCircuit = c.kind === "circuit";
    if (isCircuit && next.length > 1) {
      const pins = next.map((p): LatLon => [p.lat, p.lon]);
      setClosure({key: JSON.stringify({points: pins}), fit: true});
    }
    const move = moveTo(next, isCircuit);
    if (move) onMove(move);
  };

  const pasteCode = async (text: string) => {
    const value = text.trim();
    if (!value || value === code) return;
    const got = await post<CodeContent>("/api/code", {code: value});
    if (got.error) {
      setMessage(`Track code: ${got.error}.`);
      onTouch();
      return;
    }
    applyCode(got);
  };

  /** The request that builds it. */
  const buildBody = () => {
    const name = title.trim() || (circuit ? "Circuit" : "Route");
    return {name: slug(name), title: name, ...options,
            ...(mode === "area" ? {area} : {...pinBody, width, ...(marks.length ? {marks} : {})})};
  };

  return {undo, canUndo: past.length > 0, selected, setSelected, measure, measureWidths, setMetres, splitMark, aerial, toggleAerial, moveMark, movePin, reverse, marks, editing, setEditing, markTool, markStart, setMarkTool, removeMark, setSide, setNoSidewalks, renameStage, addWayBack, finding, findRails, mode, title, width, options, setOptions, points, area, shownBox, routeCoords: route?.coords ?? null, routeKm, selection,
          closing, circuitClosed: lap !== null, canCloseCircuit: openReady && !closing && !lap, closeCircuit,
          code: makes ? code : "", setMode, setTitle, setWidth, addPoint, addPlace, movePlace, dragPoint, removePoint,
          clear, showBox, pasteCode, buildBody};
}

export type NewTrack = ReturnType<typeof useNewTrack>;
