import {useState} from "react";
import {post} from "../../api";
import type {ModelInstance, TrackEdits} from "../state/edits";
import type {Placement} from "../tools/placing";
import styles from "./TownName.module.css";

export function TownName({name, target, label, edits}: {name: string; target: string; label: string; edits: TrackEdits}) {
  const [value, setValue] = useState(label), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const changed = value.trim() && value.trim() !== label;
  return <form className={styles.form} onSubmit={event => {
    event.preventDefault();
    if (!changed || busy) return;
    setBusy(true); setError("");
    void edits.inTurn(async () => {
      try {
        edits.saveNow();
        const revision = await edits.saved();
        if (revision === null || !edits.canEdit()) return;
        const answer = await post<{model: ModelInstance; placed: Placement[]}>(`/api/editor/${encodeURIComponent(name)}/model`,
          {base: edits.boundRevision(), revision, sign: target, town_name: value.trim()});
        if (!answer.model || answer.error) setError(answer.error ?? "Could not change the town name");
        else { edits.addModel(answer.model, answer.placed); edits.saveNow(); }
      } finally { setBusy(false); }
    });
  }}>
    <label>Town name<input aria-label="Town name" value={value} onChange={event => setValue(event.target.value)} disabled={busy} /></label>
    <button type="submit" disabled={!changed || busy}>Apply name</button>
    {error && <span role="alert">{error}</span>}
  </form>;
}
