import {useState} from "react";
import type {KunosTrack} from "../types";
import styles from "./KunosMap.module.css";

/** The driving map for the selected installed layout. The parent keys it by track and layout. */
export function KunosMap({track}: {track: KunosTrack}) {
  const [missing, setMissing] = useState(false);
  const path = [track.name, track.layout].filter(Boolean).map(encodeURIComponent).join("/");
  return <section className={styles.map} aria-label="Track layout">
    {missing ? <p>Layout map unavailable.</p> :
      <img src={`/api/kunos/${path}/map.png`} alt={`${track.title} layout`} onError={() => setMissing(true)} />}
  </section>;
}
