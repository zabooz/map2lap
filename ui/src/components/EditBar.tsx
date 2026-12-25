import L from "leaflet";
import type {NewTrack} from "../hooks/useNewTrack";
import type {Editing} from "../roadMarks";
import styles from "./EditBar.module.css";

const MODES: readonly (readonly [Editing, string, string])[] = [
  ["route", "Route", "Click the map to add pins"],
  ["widths", "Width", "Click a stretch of road to change its width"],
  ["rails", "Guard rails", "Click where a guard rail starts, then where it ends"],
  ["walks", "Sidewalks", "Click where a sidewalk starts, then where it ends"],
  ["stages", "Stages", "Click where a stage starts, then where it finishes"],
];

/** What a click on the map changes. */
export function EditBar({track}: {track: NewTrack}) {
  return <div className={styles.bar} role="group" aria-label="What a click on the map changes"
              ref={element => { if (element) { L.DomEvent.disableClickPropagation(element); L.DomEvent.disableScrollPropagation(element); } }}>
    {MODES.filter(([mode]) => mode !== "stages" || track.mode === "route").map(([mode, label, title]) =>
      <button key={mode} type="button" title={title} aria-pressed={track.editing === mode} onClick={() => {
        // (a sidewalk marked means: none elsewhere on the route)
        if (mode === "walks" && !track.marks.some(m => m.kind === "walk")) track.setNoSidewalks(true);
        track.setEditing(mode);
      }}>{label}</button>)}
  </div>;
}
