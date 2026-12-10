import {useCallback, useEffect, useRef, useState} from "react";
import {multiplayerNotice} from "./multiplayerNotices";
import {DiceRoll} from "./DiceRoll";
import styles from "./QualifyingDialog.module.css";

/** The site's answer to the one qualifying roll: the roll and the starting place it gives now, or why it was refused. */
export type Qualified = {roll: number; place: number | null} | {error: string};

/** The qualifying roll for the next grid: the driver presses Roll dice, the site rolls (once per driver and round),
 * the dice come to rest on the roll and the starting place follows. Closing is held while the dice are in the air. */
export function QualifyingDialog({car, onRoll, onClose}: {car?: string; onRoll: () => Promise<Qualified>; onClose: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [phase, setPhase] = useState<"ready" | "rolling" | "shown">("ready");
  const [result, setResult] = useState<Qualified | null>(null);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const settled = useCallback(() => setPhase("shown"), []);
  const roll = async () => {
    setPhase("rolling");
    const answer = await onRoll();
    setResult(answer);
    if ("error" in answer) {
      multiplayerNotice("race-roll", "Could not enter qualifying", answer.error);
      onClose();
    }
  };
  const busy = phase === "rolling";
  const close = () => { if (!busy) onClose(); };
  const rolled = result && !("error" in result) ? result : null;
  const shown = phase === "shown" ? rolled : null;

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="qualifying-title"
    onCancel={event => { event.preventDefault(); close(); }}>
    <header className={styles.header}>
      <h2 id="qualifying-title">Qualifying</h2>
      {car && <p className={styles.car}>{car}</p>}
    </header>
    <div className={styles.dice}><DiceRoll rolling={busy} roll={rolled?.roll ?? null} onSettled={settled} /></div>
    <footer className={styles.footer}>
      <div className={styles.outcome} role="status" aria-atomic="true">
        <p>Roll: <strong>{shown?.roll ?? "-"}</strong></p>
        <p>Starting place: <strong>{shown?.place ?? "-"}</strong></p>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.roll} disabled={phase !== "ready"} onClick={() => void roll()}>
          {busy ? "Rolling…" : "Roll dice"}</button>
        <button type="button" disabled={busy} onClick={close}>{shown ? "Done" : "Cancel"}</button>
      </div>
    </footer>
  </dialog>;
}
