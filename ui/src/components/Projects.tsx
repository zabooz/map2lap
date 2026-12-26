import {useStored} from "../hooks/useStored";
import type {NewTrack} from "../hooks/useNewTrack";
import styles from "./RoadMarks.module.css";
import {BRIEF_TOAST_MS, toasts} from "./toastStore";

/** The routes being worked on, kept in this browser as their track codes (pins, width, options and marks), so one can be
    set up again later, before or after it was built. */
export function Projects({track}: {track: NewTrack}) {
  const [stored, setStored] = useStored<string>("map2lap.projects", "{}");
  const projects: Record<string, string> = JSON.parse(stored);
  const name = track.title.trim();
  const keep = (next: Record<string, string>) => setStored(JSON.stringify(next));
  return <div className="field">
    <div className="label-row"><span>Projects</span></div>
    <div className={styles.row}>
      <button type="button" className="add-stop clear" disabled={!track.code || !name}
              onClick={() => {
                keep({...projects, [name]: track.code});
                toasts.post({id: "project", tone: "success", title: "Project saved", message: name, duration: BRIEF_TOAST_MS});
              }}>Save project</button>
      <select aria-label="Open project" value="" onChange={e => void track.pasteCode(projects[e.target.value])}>
        <option value="" disabled>Open…</option>
        {Object.keys(projects).sort().map(p => <option key={p}>{p}</option>)}
      </select>
      {name in projects && <button type="button" className={styles.x} title={`Delete project ${name}`}
                                   onClick={() => keep(Object.fromEntries(Object.entries(projects).filter(([p]) => p !== name)))}>×</button>}
    </div>
  </div>;
}
