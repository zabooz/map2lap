import {useState} from "react";
import type {NewTrack} from "../hooks/useNewTrack";
import {MAX_MARKS, type WidthMark} from "../roadMarks";
import {widthColour} from "./WidthBands";
import styles from "./Widths.module.css";

/** The road's width stretch by stretch: measured from aerial photos, then changed by hand. */
export function Widths({track}: {track: NewTrack}) {
  const [division, setDivision] = useState(50);
  const widths = track.marks.flatMap((m, i) => m.kind === "width" ? [{mark: m as WidthMark, at: i}] : []);
  const chosen = widths.find(w => w.at === track.selected);
  // (no more stretches than a track keeps)
  const shortest = Math.max(10, Math.ceil((track.routeKm ?? 0) * 1000 / (MAX_MARKS - 50) / 10) * 10);
  const length = Math.max(division, shortest);
  return <div className="field">
    <div className="label-row"><span>Road width</span><span className="val">stretches of {length} m</span></div>
    <input type="range" min={shortest} max={Math.max(200, shortest)} step={10} value={length} aria-label="Length of a width stretch"
           onChange={e => setDivision(+e.target.value)} />
    <div className={styles.row}>
      <button type="button" className="add-stop clear" disabled={track.measure.busy} onClick={() => void track.measureWidths(length)}>
        {track.measure.busy ? "Measuring…" : widths.length ? "Measure again" : "Measure widths"}</button>
    </div>
    {track.measure.error && <span className="small" role="alert">{track.measure.error}</span>}
    {widths.length === 0 && <span className="small muted">Read from aerial photos by a small model that learns your road's colour.
      Unmeasured roads keep the map's width.</span>}
    {chosen && <div className={styles.editor}>
      <button type="button" className={styles.x} title="Narrower" onClick={() => track.setMetres(chosen.at, chosen.mark.metres - .5)}>−</button>
      <b>{chosen.mark.metres} m</b>
      <button type="button" className={styles.x} title="Wider" onClick={() => track.setMetres(chosen.at, chosen.mark.metres + .5)}>+</button>
      <button type="button" className="add-stop clear" onClick={() => track.splitMark(chosen.at)}>Split in two</button>
      <button type="button" className={styles.x} title="Remove: the map's width" onClick={() => track.removeMark(chosen.at)}>×</button>
    </div>}
    {widths.length > 0 && <details className={styles.list}>
      <summary>{widths.length} stretches (click one here or on the map)</summary>
      {widths.map(({mark, at}) => <button type="button" key={at} className={styles.stretch} aria-pressed={at === track.selected}
        onClick={() => { track.setEditing("widths"); track.setSelected(at); }}>
        <span className={styles.dot} style={{background: widthColour(mark)}} />{mark.metres} m
        <span className="muted">{mark.manual ? "by hand" : mark.confidence !== undefined ? `${Math.round(mark.confidence * 100)} %` : ""}</span>
      </button>)}
    </details>}
  </div>;
}
