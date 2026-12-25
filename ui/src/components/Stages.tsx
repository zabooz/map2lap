import type {NewTrack} from "../hooks/useNewTrack";
import styles from "./RoadMarks.module.css";

/** More stages of the route, each its own start and finish: a layout of the built track, as a mountain road's uphill and
    downhill. */
export function Stages({track}: {track: NewTrack}) {
  const on = track.markTool?.kind === "layout";
  const stages = track.marks.flatMap((m, at) => m.kind === "layout" ? [{...m, at}] : []);
  return <>
    <div className={styles.row}>
      <button type="button" className="add-stop clear" aria-pressed={on} onClick={() => track.setMarkTool(on ? null : {kind: "layout"})}>
        New stage</button>
      <button type="button" className="add-stop clear" onClick={track.addWayBack}>Add the way back</button>
    </div>
    {on && <span className="small muted" role="status">{track.markStart ? "Click where this stage finishes." : "Click where this stage starts."}
      {" "}A finish before the start runs the road the other way.</span>}
    {stages.map((s, i) => <div className={styles.row} key={s.at}>
      <span>S{i + 1}</span>
      <input aria-label={`Name of stage ${i + 1}`} defaultValue={s.name} key={s.name} maxLength={40}
             onBlur={e => track.renameStage(s.at, e.target.value)} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
      <button type="button" className={styles.x} title={`Remove stage ${i + 1}`} onClick={() => track.removeMark(s.at)}>×</button>
    </div>)}
    <span className="small muted">The whole route stays as it is. Each stage is built after it, with its own grid, finish and AI line,
      and is chosen in Assetto Corsa as a layout. This takes longer to build; Editor changes are not copied to the stages.</span>
  </>;
}
