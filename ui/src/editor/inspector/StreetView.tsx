import {useState, type PointerEvent} from "react";
import type {TrackView} from "../scene/view";
import {useStored} from "../../hooks/useStored";
import {GooglePanorama} from "./GooglePanorama";
import {streetViewUrl} from "./streetViewUrl";
import styles from "./StreetView.module.css";

export interface Spot {latLon: [number, number]; heading: number}
/** A spot on show; turn: counts the looks, so the same spot asked again brings back a view walked away from. */
export type Seen = Spot & {turn: number};

const SMALLEST = {width: 260, height: 180};

/** The real street, at the spot at() gives. Google gets that point only when asked for. */
export function StreetView({at, seen, onSeen, onMoved}: {at: () => Spot | null; seen: Seen | null; onSeen: (seen: Seen | null) => void;
                                                      onMoved?: (spot: Spot) => void}) {
  const [key, setKey] = useStored<string>("map2lap.googleKey", "");
  const [offline, setOffline] = useState(false);
  const [size, setSize] = useState({width: 480, height: 340});
  const show = () => {
    const spot = at();
    if (spot) onSeen({...spot, turn: (seen?.turn ?? 0) + 1});
  };
  const resize = (e: PointerEvent<HTMLButtonElement>) => {          // (the panel stands on its bottom left corner)
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.parentElement!.parentElement!.getBoundingClientRect();
    setSize({width: Math.max(SMALLEST.width, e.clientX - box.left + 10), height: Math.max(SMALLEST.height, box.bottom - e.clientY + 10)});
  };
  if (!seen) return <button type="button" className={styles.open} data-view-overlay onClick={show}>Street View</button>;
  return <aside className={styles.panel} style={size} aria-label="Street View">
    <div className={styles.bar}>
      <button type="button" onClick={show}>Look here</button>
      <button type="button" onClick={() => onSeen(null)}>Close</button>
      <button type="button" className={styles.grip} title="Drag to resize" aria-label="Resize Street View"
              onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={resize}>⤢</button>
    </div>
    {onMoved && !key && <input className={styles.key} type="password" aria-label="Google Maps API key"
                               placeholder="Google Maps API key: the blue dot then follows the view"
                               onKeyDown={e => { if (e.key === "Enter") setKey(e.currentTarget.value.trim()); }} />}
    {onMoved && key && !offline ? <GooglePanorama key={seen.turn} apiKey={key} start={seen} className={styles.frame} onMoved={onMoved}
                                      onRefused={() => setKey("")} onFailed={() => setOffline(true)} />
      : <iframe key={seen.turn} className={styles.frame} src={streetViewUrl(seen.latLon, seen.heading)} title="Street View"
                referrerPolicy="no-referrer" />}
  </aside>;
}

/** Street View of what the Editor's camera looks at. */
export function EditorStreetView({view}: {view: TrackView}) {
  const [seen, setSeen] = useState<Seen | null>(null);
  return <StreetView at={() => view.lookedAt()} seen={seen} onSeen={setSeen} />;
}
