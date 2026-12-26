import L from "leaflet";
import {useState, type ReactNode} from "react";
import {Marker, Polygon, useMap} from "react-leaflet";
import {CAR_M} from "../editor/scene/carSize";
import {carOutline, headingAt} from "../roadMarks";
import type {LatLon} from "../types";
import styles from "./MapCar.module.css";

const grip = L.divIcon({className: styles.grip, iconSize: [28, 28]});

/** A car of real size on the map, to judge roads by; drag it along. It turns with the route. */
export function MapCar({route, children}: {route: LatLon[] | null; children?: ReactNode}) {
  const map = useMap();
  const [at, setAt] = useState<LatLon | null>(null);
  const heading = at && route && route.length > 1 ? headingAt(route, at) : 0;
  const show = () => {
    if (at) return setAt(null);
    const {lat, lng} = map.getCenter();
    map.setView([lat, lng], 19);        // (farther out a car is under a few pixels)
    setAt([lat, lng]);
  };
  return <>
    {at && <Polygon positions={carOutline(at, heading)} interactive={false} pathOptions={{color: "#111", weight: 1, fillColor: "#d23b2f", fillOpacity: 0.9}} />}
    {at && <Marker position={at} icon={grip} draggable title={`Car, ${CAR_M.length} × ${CAR_M.width} m: drag to move`}
                   eventHandlers={{drag: e => { const p = (e.target as L.Marker).getLatLng(); setAt([p.lat, p.lng]); }}} />}
    <div className={styles.corner} ref={element => { if (element) L.DomEvent.disableClickPropagation(element); }}>
      {children}
      <button type="button" onClick={show}>{at ? "Hide car" : "Car to scale"}</button>
    </div>
  </>;
}
