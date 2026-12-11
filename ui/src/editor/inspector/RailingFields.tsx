import {useState} from "react";
import {post} from "../../api";
import type {SurfaceCut} from "../scene/surfaceCuts";
import type {ModelInstance, TrackEdits} from "../state/edits";
import type {Picked} from "../types";
import inspector from "./Inspector.module.css";
import styles from "./RailingFields.module.css";

export function RailingFields({name, source, target, current, edits, done}: {
  name: string; source: Picked; target: string | null; current: string; edits: TrackEdits; done: () => void;
}) {
  const [style, setStyle] = useState(current);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const apply = () => {
    setBusy(true); setError("");
    void edits.inTurn(async () => {
      try {
        edits.saveNow();
        const revision = await edits.saved();
        if (revision === null || !edits.canEdit()) return;
        const hit = source.inspection?.hovered;
        const reply = await post<{model: ModelInstance; cuts: SurfaceCut[]}>(`/api/editor/${encodeURIComponent(name)}/model`,
          {base: edits.boundRevision(), revision, railing: style, target, mesh: hit?.object, face: hit?.triangle});
        if (!reply.model || reply.error) setError(reply.error ?? "Could not replace the railing");
        else { edits.addModels([reply.model], [], reply.cuts); edits.saveNow(); done(); }
      } catch (reason) { setError(String(reason)); }
      finally { setBusy(false); }
    });
  };
  return <div className={styles.fields}>
    <label className={styles.field}>
      <span>Railing style</span>
      <select value={style} onChange={event => setStyle(event.target.value)} disabled={busy}>
        <option value="bridge_concrete">Concrete parapet</option>
        <option value="bridge_steel">Steel guardrail</option>
        <option value="bridge_steel_red">Red steel guardrail</option>
        <option value="bridge_wood">Wooden railing</option>
      </select>
    </label>
    <button className={inspector.change} type="button" disabled={busy || style === current} onClick={apply}>Replace railing</button>
    {error && <p className={inspector.error} role="alert">{error}</p>}
  </div>;
}
