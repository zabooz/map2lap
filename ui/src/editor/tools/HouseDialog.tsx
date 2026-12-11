import {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {ModelPreview} from "../library/ModelPreview";
import frame from "../library/ImportDialog.module.css";
import type {HouseEdit, TrackEdits} from "../state/edits";
import styles from "./HouseDialog.module.css";

const fields = [["roof", "Roof shape"], ["roofColour", "Roof colour"], ["facade", "Facade material"],
  ["facadeColour", "Facade colour"], ["windows", "Windows"], ["door", "Door"]] as const;
type Options = Record<typeof fields[number][0], Record<string, string>>;

export function HouseDialog({name, initial, edits, close}: {name: string; initial: HouseEdit; edits: TrackEdits; close: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [house, setHouse] = useState(initial);
  const [preview, setPreview] = useState<{house: HouseEdit; file: File; options: Options} | null>(null);
  const [error, setError] = useState(""), [applying, setApplying] = useState(false);
  useEffect(() => { const el = dialog.current!; el.showModal(); return () => el.close(); }, []);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch(`/api/editor/${encodeURIComponent(name)}/house-preview`, {
        method: "POST", headers: {"Content-Type": "application/json"}, signal: controller.signal,
        body: JSON.stringify({base: edits.boundRevision(), house})});
      if (!response.ok) throw new Error((await response.json()).error ?? "Could not load this house");
      const options: Options = JSON.parse(response.headers.get("X-House-Options")!);
      const file = new File([await response.blob()], "house.glb");
      if (!controller.signal.aborted) { setPreview({house, file, options}); setError(""); }
    }
    void load().catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [name, edits, house]);
  const changed = fields.some(([key]) => (initial[key] ?? "") !== (house[key] ?? ""));
  async function apply() {
    setApplying(true);
    await edits.inTurn(async () => {
      if (!edits.canEdit()) { setError("The track changed. Reopen the house."); return; }
      edits.setHouse(house);
      edits.saveNow();
      if (await edits.saved() !== null) close();
      else setError(edits.state().error ?? "Could not apply the house edit");
    });
    setApplying(false);
  }
  return createPortal(<dialog ref={dialog} className={`${frame.dialog} ${styles.dialog}`} aria-labelledby="edit-house-title"
    onCancel={event => { event.preventDefault(); if (!applying) close(); }}>
    <form className={`${frame.form} ${styles.form}`} onSubmit={event => { event.preventDefault(); void apply(); }}>
      <h2 id="edit-house-title">Edit house</h2>
      <div className={styles.columns}>
        <div className={styles.look}>{preview ? <ModelPreview file={preview.file} elevated /> : <div className={styles.placeholder} />}</div>
        <div className={frame.settings}>{fields.map(([key, label]) => {
          const options = Object.entries(preview?.options[key] ?? {});
          return <label className={frame.field} key={key}>{label}
            <select value={house[key] ?? ""} disabled={!options.length || applying} onChange={event => {
              const next = {...house}; if (event.target.value) next[key] = event.target.value; else delete next[key];
              setError(""); setHouse(next);
            }}>
              <option value="">{preview && !options.length ? "Unavailable on this house" : "Original"}</option>
              {options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
            </select>
          </label>;
        })}
        {error ? <p role="alert" className={frame.error}>{error}</p> : house !== preview?.house && <p role="status" className={frame.note}>Loading preview…</p>}
        </div>
      </div>
      <div className={frame.buttons}><button type="button" disabled={applying} onClick={close}>Cancel</button>
        <button className={frame.primary} type="submit" disabled={!changed || house !== preview?.house || applying || !!error}>Apply</button></div>
    </form>
  </dialog>, document.body);
}
