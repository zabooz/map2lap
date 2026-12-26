import type {NewTrack} from "../hooks/useNewTrack";
import {Seg} from "./Seg";
import rows from "./RoadMarks.module.css";
import styles from "./Sidewalks.module.css";

const SIDES = [["left", "Left"], ["both", "Both"], ["right", "Right"]] as const;

/** Sidewalks along the route: as the map has them, or none but where added here. */
export function Sidewalks({track}: {track: NewTrack}) {
  const walks = track.marks.flatMap((m, at) => m.kind === "walk" ? [{...m, at}] : []);
  const none = walks.some(m => m.side === "none");
  const added = walks.filter(m => m.side !== "none");
  const tool = track.markTool?.kind === "walk" ? track.markTool : null;
  return <>
    <label className={styles.check}><input type="checkbox" checked={none} onChange={e => track.setNoSidewalks(e.target.checked)} />
      No sidewalks on this route</label>
    <div className={rows.row}>
      <button type="button" className="add-stop clear" aria-pressed={!!tool}
              onClick={() => { if (!none) track.setNoSidewalks(true); track.setMarkTool(tool ? null : {kind: "walk", side: "both"}); }}>
        Add a sidewalk</button>
    </div>
    {tool && <><Seg choices={SIDES} value={tool.side as "left" | "both" | "right"} onChoose={side => track.setMarkTool({kind: "walk", side})} />
      <span className="small muted" role="status">
        {track.markStart ? "Click where the sidewalk ends." : "Click where the sidewalk starts."} Left and right are as you drive.</span></>}
    {added.map((m, i) => <div className={rows.row} key={m.at}>
      <span>{i + 1}. Sidewalk, {m.side}</span>
      <button type="button" className={rows.x} title={`Remove sidewalk ${i + 1}`} onClick={() => track.removeMark(m.at)}>×</button>
    </div>)}
    <span className="small muted">{walks.length ? "The route has sidewalks only where added here."
      : "As the map has them, and guessed in towns. On a mountain road, tick the box."}</span>
  </>;
}
