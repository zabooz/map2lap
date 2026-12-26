import L from "leaflet";
import {useCallback, useMemo, useState} from "react";
import {Marker, useMap} from "react-leaflet";
import {longitudeNear} from "../circuitLongitude";
import {StreetView, type Seen} from "../editor/inspector/StreetView";
import {headingAt} from "../roadMarks";
import type {LatLon} from "../types";
import styles from "./MapStreetView.module.css";

const eye = (heading: number) => L.divIcon({className: styles.eye, iconSize: [30, 30], iconAnchor: [15, 15],
  html: `<span style="transform: rotate(${heading}deg)">▲</span>`});

/** Street View on the map: a marker shows where it stands and which way it looks; drag the marker to move it. With a
    Google key it follows the view; the keyless frame can't be read, so there it stays where it was put. */
export function MapStreetView({route}: {route: LatLon[] | null}) {
  const map = useMap();
  const [seen, setSeen] = useState<Seen | null>(null);
  const own = useCallback((element: HTMLDivElement | null) => {      // (its clicks and drags are not the map's)
    if (element) { L.DomEvent.disableClickPropagation(element); L.DomEvent.disableScrollPropagation(element); }
  }, []);
  const spot = (latLon: LatLon) => ({latLon, heading: route && route.length > 1 ? headingAt(route, latLon) : 0});
  const at = () => {
    const {lat, lng} = map.getCenter().wrap();
    return spot([lat, lng]);
  };
  const follow = (moved: {latLon: LatLon; heading: number}) => setSeen(old => old && {...old, ...moved});
  // (the same array between renders: a new one would pull a marker back in the middle of its drag)
  const position = useMemo((): LatLon | null => seen && [seen.latLon[0], longitudeNear(seen.latLon[1], map.getCenter().lng)], [seen, map]);
  return <>
    {seen && position && <Marker position={position} icon={eye(seen.heading)} draggable
      title="Street View: drag to move" eventHandlers={{dragend: e => {
        const {lat, lng} = (e.target as L.Marker).getLatLng().wrap();
        setSeen({...spot([lat, lng]), turn: seen.turn + 1});
      }}} />}
    {!seen && <span className={styles.cross} aria-hidden="true">+</span>}
    <div ref={own} className={styles.corner}><StreetView at={at} seen={seen} onSeen={setSeen} onMoved={follow} /></div>
  </>;
}
