import type {NewTrack} from "../hooks/useNewTrack";
import {Seg} from "./Seg";
import styles from "./RoadMarks.module.css";

const SIDES = [["left", "Left"], ["both", "Both"], ["right", "Right"]] as const;
const ROW_SIDES = [...SIDES, ["none", "None here"]] as const;
const WHY = {map: "from the map", drop: "a fall beside the road"};

/** Guard rails for stretches of the route: choose a tool, click the start and the end on the route. */
export function RoadMarks({track}: {track: NewTrack}) {
  const {markTool: tool} = track;
  const marks = track.marks.flatMap((m, i) => m.kind === "rail" ? [{...m, at: i}] : []);
  return <div className="field">
    <div className="label-row">
      {track.canUndo && <button type="button" className={styles.undo} onClick={track.undo}>Undo last change</button>}</div>
    <div className={styles.row}>
      <button type="button" className="add-stop clear" aria-pressed={tool?.kind === "rail"}
              onClick={() => track.setMarkTool(tool?.kind === "rail" ? null : {kind: "rail", side: "both"})}>Guard rail</button>
      <button type="button" className="add-stop clear" disabled={track.finding.busy} onClick={() => void track.findRails()}>
        {track.finding.busy ? "Looking..." : "Find guard rails"}</button>
    </div>
    {track.finding.error && <span className="small" role="alert">{track.finding.error}</span>}
    {tool?.kind === "rail" && <Seg choices={SIDES} value={tool.side} onChoose={side => track.setMarkTool({kind: "rail", side})} />}
    {tool && <span className="small muted" role="status">
      {track.markStart ? "Click where the stretch ends." : "Click where the stretch starts."} Left and right are as you drive.
    </span>}
    {marks.length > 0 && <details className={styles.list}>
      <summary>{marks.length} guard rails (zoom in and drag their ends)</summary>
      {marks.map((m, i) => <div className={styles.row} key={m.at}>
        <span>{i + 1}. {m.found ? WHY[m.found] : "Guard rail"}</span>
        <select aria-label={`Side of guard rail ${i + 1}`} value={m.side} onChange={e => track.setSide(m.at, e.target.value as typeof m.side)}>
          {ROW_SIDES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="button" className={styles.x} title="Remove" onClick={() => track.removeMark(m.at)}>×</button>
      </div>)}
    </details>}
  </div>;
}
