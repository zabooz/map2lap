import L from "leaflet";
import {useState} from "react";
import {Polyline, Tooltip, useMap, useMapEvents} from "react-leaflet";
import type {NewTrack} from "../hooks/useNewTrack";
import {cutRoute, type WidthMark} from "../roadMarks";
import type {LatLon} from "../types";

const EARTH_M = 40075016;

/** How sure a stretch's width is: set by hand blue; measured green, amber or red. Pure. */
export function widthColour(mark: WidthMark) {
  if (mark.manual) return "#1a73e8";
  const sure = mark.confidence ?? 1;
  return sure >= .7 ? "#26a654" : sure >= .4 ? "#e8a200" : "#e0243a";
}

/** The road at its real width on the map, a band per stretch; a click chooses one. */
export function WidthBands({track, coords, shownAt}: {track: NewTrack; coords: LatLon[]; shownAt: (at: LatLon) => LatLon}) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({zoomend: () => setZoom(map.getZoom())});
  const metresPerPixel = EARTH_M * Math.cos(map.getCenter().lat * Math.PI / 180) / 2 ** (zoom + 8);
  // (those set by hand drawn last: on top, where they win in the build too)
  const bands = track.marks.map((m, i) => [m, i] as const).sort(([a], [b]) => Number(a.kind === "width" && !!a.manual) - Number(b.kind === "width" && !!b.manual));
  // (they take clicks only while widths are being set: otherwise a click on the road places a pin or a mark)
  const picks = track.editing === "widths";
  return bands.map(([m, i]) => m.kind === "width" &&
    <Polyline key={`${i} ${picks}`} interactive={picks} positions={cutRoute(coords, shownAt(m.start), shownAt(m.end), track.circuitClosed)} bubblingMouseEvents={false}
              eventHandlers={{click: e => { L.DomEvent.stopPropagation(e); track.setSelected(i); }}}
              pathOptions={{color: widthColour(m), weight: Math.max(3, m.metres / metresPerPixel), lineCap: "butt",
                            opacity: i === track.selected ? .85 : .5}}>
      <Tooltip sticky>{m.metres} m{m.manual ? " (by hand)" : m.confidence !== undefined ? ` · ${Math.round(m.confidence * 100)} % sure` : ""}</Tooltip>
    </Polyline>);
}
