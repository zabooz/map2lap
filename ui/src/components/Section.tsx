import type {ReactNode} from "react";
import {useStored} from "../hooks/useStored";
import styles from "./Section.module.css";

/** A module of the sidebar that folds away; whether it is open is kept in this browser. note: what it holds, seen folded. */
export function Section({id, title, note, closed = false, children}: {id: string; title: string; note?: string | number; closed?: boolean;
                                                                        children: ReactNode}) {
  const [open, setOpen] = useStored<string>(`map2lap.section.${id}`, closed ? "0" : "1");
  return <details className={styles.section} open={open === "1"}>
    <summary onClick={e => { e.preventDefault(); setOpen(open === "1" ? "0" : "1"); }}>
      <span>{title}</span>{note !== undefined && note !== 0 && <span className={styles.note}>{note}</span>}</summary>
    <div className={styles.body}>{children}</div>
  </details>;
}
