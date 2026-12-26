import L from "leaflet";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";
import {Fragment, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore} from "react";
import {CircleMarker, MapContainer, Marker, Polyline, Rectangle, TileLayer, Tooltip, ZoomControl, useMap, useMapEvents} from "react-leaflet";
import {circuitLine, longitudeNear} from "../circuitLongitude";
import {beside, cutRoute, type RoadMark} from "../roadMarks";
import {MapStreetView} from "./MapStreetView";
import {MapCar} from "./MapCar";
import {EditBar} from "./EditBar";
import {WidthBands} from "./WidthBands";
import type {MapMove, NewTrack, Point} from "../hooks/useNewTrack";
import type {Box, LatLon, Tab, Track} from "../types";
import {arrowsAlong} from "./lapArrows";
import type {LiveCar, LiveTrail} from "./liveRace";
import styles from "./TrackMap.module.css";

const VIEW_KEY = "map2lap.view";
const FIRST_VIEW = {center: [48.5, 11] as LatLon, zoom: 5};     // first visit: central Europe; then where the map was left
const ROUTE_COLOR = "var(--map-route)";  // The map stays light in both appearances, so its route keeps a dark petrol.
const PIN_ZOOM = 13;
const ENDS_ZOOM = 15;      // farther out the guard rails' end dots heap up on the route
const EARTH_M = 40075016;
const BOX_STYLE = {color: ROUTE_COLOR, weight: 2, fillOpacity: 0.1};

const pinGeometry = {iconSize: [25, 41], iconAnchor: [12, 41], tooltipAnchor: [16, -28]} satisfies L.BaseIconOptions;
const pin = L.icon({iconUrl, iconRetinaUrl, shadowUrl, ...pinGeometry, shadowSize: [41, 41]});
const handle = L.divIcon({className: styles.handle, iconSize: [14, 14]});
const markEnd = L.divIcon({className: styles.markEnd, iconSize: [12, 12]});

/** A stage's start (S) or finish (F) with its number. */
const stageFlag = (number: number, end: "start" | "end") => L.divIcon({className: end === "start" ? styles.stageStart : styles.stageFinish,
  iconSize: [24, 18], html: `${end === "start" ? "S" : "F"}${number}`});

/** Shows the aerial photo of the ground under the route, to check widths and rails against. */
function AerialButton({track}: {track: NewTrack}) {
  const map = useMap();
  return <button type="button" aria-pressed={track.aerial}
                 onClick={() => { const {lat, lng} = map.getCenter().wrap(); void track.toggleAerial([lat, lng]); }}>
    {track.aerial ? "Hide aerial photo" : "Aerial photo"}</button>;
}

/** A mark's number among those of its kind, as the sidebar lists them. Pure. */
const numberOf = (marks: RoadMark[], at: number) => marks.slice(0, at + 1).filter(m => m.kind === marks[at].kind).length;

const SIDE_TAG = {left: "L", right: "R", both: "L+R", none: "none"} as const;
const RAIL_OFF_M = 5;       // m beside the route a rail is drawn, on its own side

/** The guard rails, each on its side of the route (left and right as you drive) with its number in the sidebar's list. */
function Rails({track, coords, shownAt}: {track: NewTrack; coords: LatLon[]; shownAt: (p: LatLon) => LatLon}) {
  return <>{track.marks.map((m, i) => {
    if (m.kind !== "rail") return null;
    const line = cutRoute(coords, shownAt(m.start), shownAt(m.end), track.circuitClosed);
    if (line.length < 2) return null;
    const sides = m.side === "both" ? [RAIL_OFF_M, -RAIL_OFF_M] : [m.side === "left" ? RAIL_OFF_M : m.side === "right" ? -RAIL_OFF_M : 0];
    const drawn = sides.map(off => off ? beside(line, off) : line);
    const number = numberOf(track.marks, i);
    return <Fragment key={i}>
      {drawn.map((positions, k) => <Polyline key={k} positions={positions} interactive={false}
        pathOptions={m.side === "none" ? {color: "#555", weight: 4, dashArray: "4 8"} : {color: "#c0392b", weight: 5, opacity: 0.85}} />)}
      <Marker position={drawn[0][Math.floor(drawn[0].length / 2)]} interactive={false} keyboard={false}
              icon={L.divIcon({className: styles.railTag, iconSize: [46, 18], html: `${number} ${SIDE_TAG[m.side]}`})} />
    </Fragment>;
  })}</>;
}

function savedView() {
  try {
    const v = JSON.parse(localStorage.getItem(VIEW_KEY) ?? "null");
    if (v?.c && v.z) return {center: L.latLng(v.c).wrap(), zoom: v.z as number};
  } catch { /* (blocked or broken: the first view) */ }
  return FIRST_VIEW;
}

const boxBounds = ([s, w, n, e]: Box): L.LatLngBoundsLiteral => [[s, w], [n, e]];

/** Keeps the view for the next visit, and makes the moves asked for. */
function View({move}: {move: MapMove | null}) {
  const map = useMapEvents({
    moveend() {
      try {
        localStorage.setItem(VIEW_KEY, JSON.stringify({c: map.getCenter(), z: map.getZoom()}));
      } catch { /* (blocked: the view stays for this visit) */ }
    },
  });

  useEffect(() => {
    const resize = new ResizeObserver(() => map.invalidateSize({debounceMoveend: true}));
    resize.observe(map.getContainer());
    return () => resize.disconnect();
  }, [map]);

  useEffect(() => {
    if (move?.kind === "fit") map.fitBounds(move.bounds, {padding: [move.padding, move.padding], maxZoom: move.maxZoom});
    else if (move?.kind === "fitCircuit") {
      const coords = circuitLine(move.coords, map.getCenter().lng);
      const pins = move.pins?.map(([lat, lon]): LatLon => [lat, longitudeNear(lon, coords[0][1])]) ?? [];
      map.fitBounds([...coords, ...pins], {padding: [move.padding, move.padding], maxZoom: move.maxZoom});
    } else if (move?.kind === "pin") map.setView(move.at, Math.max(map.getZoom(), PIN_ZOOM));
    else if (move?.kind === "view") map.setView(move.at, move.zoom);
  }, [map, move]);

  return null;
}

/** The first lap longitude in the visible world copy, updated when Leaflet jumps between copies. */
function useDisplayedLongitude(lon: number | undefined) {
  const map = useMap();
  const subscribe = useCallback((changed: () => void) => {
    map.on("move", changed);
    return () => { map.off("move", changed); };
  }, [map]);
  return useSyncExternalStore(subscribe, () => lon === undefined ? undefined : longitudeNear(lon, map.getCenter().lng));
}

/** The corridor, as a wide line: its pixel width from metres at the map's zoom. */
function Corridor({coords, width}: {coords: LatLon[]; width: number}) {
  const map = useMap();
  const [metresPerPixel, setMetresPerPixel] = useState(0);

  useEffect(() => {
    const measure = () => setMetresPerPixel(
      EARTH_M * Math.cos(map.getCenter().lat * Math.PI / 180) / (256 * 2 ** map.getZoom()));
    measure();
    map.on("zoomend", measure);
    return () => { map.off("zoomend", measure); };
  }, [map]);

  return <Polyline positions={coords} pathOptions={{color: ROUTE_COLOR, opacity: 0.22,
                                                    weight: metresPerPixel ? Math.max(2, 2 * width / metresPerPixel) : 1}} />;
}

/** One pin. Its position stays the same object between renders: a new one puts a pin being dragged back at once. */
function PointMarker({track, point: p, label, lon}: {track: NewTrack; point: Point; label: string; lon: number}) {
  const position = useMemo<LatLon>(() => [p.lat, lon], [p.lat, lon]);
  const circuit = track.mode === "circuit";
  const icon = useMemo(() => circuit ? L.divIcon({
    ...pinGeometry, className: styles.circuitPin,
    html: `<img src="${iconRetinaUrl}" width="25" height="41" alt=""><span>${label}</span>`,
  }) : pin, [circuit, label]);
  return (
    <Marker position={position} icon={icon} draggable eventHandlers={{
      dragend: e => { const at = (e.target as L.Marker).getLatLng(); track.dragPoint(p.id, at.lat, at.lng); },
      contextmenu: () => track.removePoint(p.id),
    }}>
      <Tooltip key={label}>{label}</Tooltip>
    </Marker>
  );
}

/** Small direction markers above the line and below the draggable pins. */
function LapArrows({coords, lengthM}: {coords: LatLon[]; lengthM: number}) {
  // Leave 250 m between arrows on short laps, and spread them across longer laps.
  const arrows = useMemo(() => arrowsAlong(coords, Math.max(250, lengthM / 12), 12).map(({at, deg}) => ({
    at, icon: L.divIcon({className: styles.lapArrow, iconSize: [12, 12],
                       html: `<span data-testid="lap-arrow" aria-hidden="true" style="--bearing: ${deg}deg"></span>`}),
  })), [coords, lengthM]);
  return arrows.map(({at, icon}, i) => (
    <Marker key={i} position={at} icon={icon} pane="shadowPane" interactive={false} keyboard={false} />
  ));
}

/** The route or circuit: click adds a pin, drag moves it, right-click removes it. */
function Route({track}: {track: NewTrack}) {
  useMapEvents({click: e => track.addPoint(e.latlng.lat, e.latlng.lng)});
  const n = track.points.length;
  const circuit = track.mode === "circuit";
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({zoomend: () => setZoom(map.getZoom())});
  const {routeCoords, routeKm} = track;
  const ref = useDisplayedLongitude(circuit ? routeCoords?.[0]?.[1] ?? track.points[0]?.lon : undefined);
  const coords = useMemo(() => routeCoords && ref !== undefined ? circuitLine(routeCoords, ref) : routeCoords, [routeCoords, ref]);
  const shownAt = ([lat, lon]: LatLon): LatLon => [lat, ref === undefined ? lon : longitudeNear(lon, ref)];
  return (
    <>
      {coords && <Corridor coords={coords} width={track.width} />}
      {coords && <Polyline positions={coords} pathOptions={{color: ROUTE_COLOR, weight: 4}} />}
      {coords && <WidthBands track={track} coords={coords} shownAt={shownAt} />}
      {coords && <Rails track={track} coords={coords} shownAt={shownAt} />}
      {coords && track.marks.flatMap((m, i) => m.kind === "walk" && m.side !== "none"
        ? (m.side === "both" ? [8, -8] : [m.side === "left" ? 8 : -8]).map(off =>
          <Polyline key={`${i} ${off}`} positions={beside(cutRoute(coords, shownAt(m.start), shownAt(m.end), track.circuitClosed), off)}
                    interactive={false} pathOptions={{color: "#8d6e63", weight: 5}} />) : [])}
      {coords && track.marks.flatMap((m, i) => m.kind === "layout" || (m.kind === "walk" && m.side !== "none" && zoom >= ENDS_ZOOM) || (m.kind === "rail" && zoom >= ENDS_ZOOM) || i === track.selected ? (["start", "end"] as const).map(end =>
        <Marker key={`${i} ${end}`} position={shownAt(m[end])} draggable
                icon={m.kind === "layout" ? stageFlag(numberOf(track.marks, i), end) : markEnd}
                title={m.kind === "rail" ? `Guard rail ${numberOf(track.marks, i)}: drag its ${end}` : m.kind === "layout" ? `${m.name}: drag its ${end === "start" ? "start" : "finish"}` : m.kind === "walk" ? `Sidewalk: drag its ${end}` : `Width stretch: drag its ${end}`}
                eventHandlers={{dragend: e => { const p = (e.target as L.Marker).getLatLng(); track.moveMark(i, end, p.lat, p.lng); }}} />) : [])}
      {track.markStart && <CircleMarker center={shownAt(track.markStart)} radius={6} interactive={false} />}
      {track.circuitClosed && coords && routeKm !== undefined && <LapArrows coords={coords} lengthM={routeKm * 1000} />}
      {track.points.map((p, i) => (
        <PointMarker key={p.id} track={track} point={p} lon={ref === undefined ? p.lon : longitudeNear(p.lon, ref)}
                     label={circuit ? (i === 0 ? "S" : String(i + 1)) : i === 0 ? "Start" : i === n - 1 ? "Finish" : String(i)} />
      ))}
    </>
  );
}

const corner = (box: Box, k: number) => L.latLng(k & 1 ? box[2] : box[0], k & 2 ? box[3] : box[1]);

/** The area: while there is none, press and drag draws instead of moving the map; then its corners resize it (the
    opposite one stays). Corner k: bit 0 north, bit 1 east. */
function Area({track}: {track: NewTrack}) {
  const map = useMap();
  const from = useRef<L.LatLng | null>(null), to = useRef<L.LatLng | null>(null);
  const {area, shownBox} = track;

  useEffect(() => {
    if (area) map.dragging.enable(); else map.dragging.disable();
    return () => { map.dragging.enable(); };
  }, [map, area]);

  useMapEvents({
    mousedown(e) {
      if (area) return;
      e.originalEvent.preventDefault();         // (no text selection while drawing)
      from.current = to.current = e.latlng;
    },
    mousemove(e) {
      if (!from.current) return;
      to.current = e.latlng;
      track.showBox(from.current, e.latlng, false);
    },
  });

  const letGo = useEffectEvent(() => {
    if (!from.current || !to.current) return;
    const a = from.current;
    from.current = null;
    track.showBox(a, to.current, true);
  });

  useEffect(() => {
    const up = () => letGo();
    document.addEventListener("mouseup", up);
    return () => document.removeEventListener("mouseup", up);
  }, []);

  // (the same objects between renders: a new position puts a corner being dragged back at once)
  const corners = useMemo(() => (area ? [0, 1, 2, 3].map(k => corner(area, k)) : []), [area]);
  return (
    <>
      {shownBox && <Rectangle bounds={boxBounds(shownBox)} interactive={false} pathOptions={BOX_STYLE} />}
      {area && corners.map((at, k) => (
        <Marker key={k} position={at} icon={handle} draggable eventHandlers={{
          drag: e => track.showBox(corner(area, 3 - k), (e as L.LeafletMouseEvent).latlng, false),
          dragend: e => track.showBox(corner(area, 3 - k), (e.target as L.Marker).getLatLng(), true),
        }} />
      ))}
    </>
  );
}

/** The picked track on the map. */
function Picked({track: t}: {track: Track}) {
  const map = useMap();
  const line = t.line ?? t.points;
  const ref = useDisplayedLongitude(!t.area && t.kind === "circuit" ? line[0]?.[1] : undefined);
  const coords = useMemo(() => ref === undefined ? line : circuitLine(line, ref), [line, ref]);
  const fit = useEffectEvent(() => {
    const bounds = t.area ? boxBounds(t.area) : coords;
    if (bounds.length) map.fitBounds(bounds, {padding: [40, 40], maxZoom: 16});
  });
  // Selection changes fit once; metadata refreshes must not undo a user's pan or zoom.
  useEffect(() => { fit(); }, [t.name]);
  if (t.area) return <Rectangle bounds={boxBounds(t.area)} interactive={false} pathOptions={BOX_STYLE} />;
  return <Polyline positions={coords} interactive={false} pathOptions={{color: ROUTE_COLOR, weight: 4}} />;
}

/** A car of the live race: its place in a dot, the player's in the route colour, the AI's grey. Pure. */
const carIcon = (place: number, kind: LiveCar["kind"]) => L.divIcon({
  className: `${styles.car} ${kind === "player" ? styles.player : styles.ai}`, iconSize: [22, 22],
  html: `<span>${place}</span>`,
});

/** A live car's marker and the place and kind its icon shows. */
interface CarMarker {marker: L.Marker; icon: string}

/** The cars of the live race, the leader on top, its name on hover. Leaflet markers kept outside React: `cars` (the
 * newest view) adds and removes them and sets their icons; every animation frame moves them to where
 * `trail` glides them. A car without a place in the newest view (`at` null) has no marker. */
function LiveCars({cars, trail}: {cars: LiveCar[]; trail: LiveTrail}) {
  const map = useMap();
  const markers = useRef(new Map<number, CarMarker>());
  useEffect(() => {
    const shown = markers.current;
    for (const car of cars) {
      if (!car.at) continue;
      const icon = `${car.place}:${car.kind}`;
      let one = shown.get(car.slot);
      if (!one) {
        one = {marker: L.marker(car.at, {keyboard: false, icon: carIcon(car.place, car.kind)})
          .bindTooltip("", {direction: "top", offset: [0, -12]}).addTo(map), icon};
        shown.set(car.slot, one);
      } else if (one.icon !== icon) {
        one.marker.setIcon(carIcon(car.place, car.kind));
        one.icon = icon;
      }
      // the name as text: Leaflet takes a string as HTML, and players choose their names
      const name = document.createElement("span");
      name.textContent = car.name;
      one.marker.setTooltipContent(name).setZIndexOffset(1000 - car.place);
    }
    for (const [slot, one] of shown) {
      if (!cars.some(car => car.slot === slot && car.at)) { one.marker.remove(); shown.delete(slot); }
    }
  }, [cars, map]);
  useEffect(() => {
    const shown = markers.current;
    let frame = requestAnimationFrame(function step() {
      const at = trail.at(Date.now());
      for (const [slot, one] of shown) {
        const here = at.get(slot);
        if (here) one.marker.setLatLng(here);
      }
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [trail]);
  useEffect(() => {
    const shown = markers.current;
    return () => { for (const one of shown.values()) one.marker.remove(); shown.clear(); };
  }, [map]);
  return null;
}

/** The map (worldCopyJump: dragged around the earth it stays on the real one, its clicks' longitudes within -180 .. 180). */
export function TrackMap({tab, track, picked, move, cars, trail}: {tab: Tab; track: NewTrack; picked: Track | undefined;
                                                            move: MapMove | null; cars?: LiveCar[]; trail: LiveTrail}) {
  const [first] = useState(savedView);
  return (
    <MapContainer className={styles.map} center={first.center} zoom={first.zoom} worldCopyJump zoomControl={false}>
      <ZoomControl position="bottomleft" />
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19}
                 attribution="&copy; OpenStreetMap contributors" />
      {tab === "new" && track.aerial && track.measure.tiles && <TileLayer key={track.measure.tiles} url={track.measure.tiles}
        maxZoom={19} maxNativeZoom={19} attribution={track.measure.photo} />}
      <View move={move} />
      {tab === "new" && track.routeCoords && <EditBar track={track} />}
      {(tab === "new" || tab === "mine") && <MapCar route={tab === "new" ? track.routeCoords : picked?.line ?? null}>
        {tab === "new" && <AerialButton track={track} />}</MapCar>}
      <MapStreetView route={tab === "new" && track.mode !== "area" ? track.routeCoords : picked?.line ?? null} />
      {tab === "new" && track.mode !== "area" && <Route track={track} />}
      {tab === "new" && track.mode === "area" && <Area track={track} />}
      {(tab === "mine" || tab === "multiplayer") && picked && <Picked track={picked} />}
      {tab === "multiplayer" && cars && <LiveCars cars={cars} trail={trail} />}
    </MapContainer>
  );
}
