import {useState, type ReactNode} from "react";
import {MultiplayerIcon} from "./icons";
import styles from "./SessionCard.module.css";

/** One workspace-wide multiplayer control. Hover previews the actions, a tap pins them, and a join opens them. */
export function SessionCard({title, clock, clockColor, ready, children}: {
  title: string; clock?: string; clockColor?: string; ready: boolean; children: ReactNode;
}) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [inside, setInside] = useState(false);
  const open = ready || pinned || hovered || inside;
  return <section className={styles.card} data-multiplayer-session aria-label="Multiplayer session" data-ready={ready}
    onPointerEnter={e => setHovered(e.pointerType === "mouse")} onPointerLeave={() => setHovered(false)}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) { setInside(false); setPinned(false); } }}
    onKeyDown={e => {
      if (e.key === "Escape" && !ready) {
        e.stopPropagation();
        e.currentTarget.querySelector("button")?.focus();
        setPinned(false); setInside(false); setHovered(false);
      }
    }}>
    <button className={styles.summary} type="button" aria-label={`Multiplayer session: ${title}${clock ? " " + clock : ""}`} aria-expanded={open} aria-controls="multiplayer-session-actions"
      onClick={() => setPinned(!pinned)}>
      <span className={styles.icon} aria-hidden="true"><MultiplayerIcon /></span>
      <strong>{title}</strong>{clock && <span className={styles.clock} data-countdown={clockColor ? true : undefined} style={{color: clockColor}}>{clock}</span>}
      <span className={styles.chevron} aria-hidden="true">{open ? "▴" : "▾"}</span>
    </button>
    <div id="multiplayer-session-actions" className={styles.body} hidden={!open} onFocus={() => setInside(true)}>{children}</div>
  </section>;
}
