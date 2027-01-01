import {type DragEvent, useId, useLayoutEffect, useRef, useState} from "react";
import {fmtLatLon, shortName} from "../format";
import {type MapMove, type NewTrack, type Point} from "../hooks/useNewTrack";
import type {Mode, Place} from "../types";
import {CodeField} from "./CodeField";
import styles from "./NewTrackPane.module.css";
import {SearchField} from "./SearchField";
import {Seg} from "./Seg";

const MODES: readonly (readonly [Mode, string])[] = [["route", "Route"], ["circuit", "Circuit"], ["area", "Area"]];

type PinOrder = {
  from: number;
  over: number;
  pick: (id: number) => void;
  move: NewTrack["reorderPoint"];
};

/** Only the grip starts a drag. Text selection and the custom pin buttons stay independent. */
function PinGrip({id, index, order, disabled}: {id: number; index: number; order: PinOrder; disabled?: boolean}) {
  return (
    <button className={styles.grip} type="button" draggable={!disabled} disabled={disabled}
            aria-label={`Reorder waypoint ${index + 1}`} aria-keyshortcuts="ArrowUp ArrowDown" title="Drag to reorder or press ↑ or ↓"
            onDragStart={e => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("application/x-map2lap-pin", String(id));
              const row = e.currentTarget.parentElement!;
              const rect = row.getBoundingClientRect();
              e.dataTransfer.setDragImage(row, e.clientX - rect.left, e.clientY - rect.top);
              order.pick(id);
            }}
            onKeyDown={e => {
              if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
              e.preventDefault();
              const grip = e.currentTarget;
              order.move(id, index + (e.key === "ArrowUp" ? -1 : 1));
              requestAnimationFrame(() => {
                grip.focus({preventScroll: true});
                grip.scrollIntoView({block: "nearest"});
              });
            }} />
  );
}

/** One pin field of a route or circuit. */
function StopRow({index, last, point, onPick, onRemove, onCustom, disabled, label, circuit, order}: {
  index: number;
  last: number;
  point: Point | null;
  onPick: (p: Place) => void;
  onRemove?: () => void;
  onCustom?: () => void;
  disabled?: boolean;
  label?: string;
  circuit: boolean;
  order?: PinOrder;
}) {
  const kind = index === 0 ? "Start" : !circuit && index === last ? "Finish" : null;
  const what = label ?? kind ?? (circuit ? `Pin ${index + 1}` : `Stop ${index}`);
  const tag = label ? "+" : kind ? kind[0] : circuit ? index + 1 : index;
  const style = label ? "" : kind === "Start" ? styles.start : kind === "Finish" ? styles.finish : "";
  const edge = order?.over === index && order.from !== index ? (order.from < index ? "after" : "before") : undefined;
  return (
    <div className={styles.stop} data-drop={edge} data-dragging={order?.from === index || undefined}>
      {order && point && <PinGrip id={point.id} index={index} order={order} disabled={disabled} />}
      {onCustom && point
        ? <button className={`${styles.tag} ${styles.badge} ${style}`} aria-pressed={point.custom} disabled={disabled}
                  aria-label={`Custom pin #${index + 1}`} onClick={onCustom}
                  title={point.custom ? "Click to make this a normal pin" : "Click to make this a custom pin"}>{tag}</button>
        : <span className={`${styles.tag} ${style}`} title={what}>{tag}</span>}
      <SearchField value={point ? point.label || fmtLatLon(point.lat, point.lon) : ""} ariaLabel={what}
                   placeholder={circuit && label ? "Next pin: search or click the map" : `${what}: search a place or click the map`} onPick={onPick} />
      {onRemove && <button className={styles.x} title="Remove" onClick={onRemove}>×</button>}
    </div>
  );
}

/** Keep the explanation available on hover even before the first pin enables the button. */
function CustomPinButton({track, disabled}: {track: NewTrack; disabled: boolean}) {
  const id = useId();
  const tip = useRef<HTMLSpanElement>(null);
  const show = () => tip.current?.showPopover();
  const hide = () => tip.current?.hidePopover();
  return (
    <span className={styles.pinControl} onPointerEnter={show} onPointerLeave={hide}>
      <button type="button" className={styles.custom} aria-pressed={track.nextCustom} disabled={disabled}
              aria-describedby={id} onFocus={e => { if (e.currentTarget.matches(":focus-visible")) show(); }}
              onBlur={hide} onClick={() => { hide(); track.setNextCustom(!track.nextCustom); }}>
        <svg width="16" height="18" viewBox="0 0 16 18" fill="none" aria-hidden="true">
          <path d="M8 17C6 14 1.7 11 1.7 7a6.3 6.3 0 1 1 12.6 0C14.3 11 10 14 8 17Z" fill="var(--map-custom)" stroke="var(--map-custom-ink)" />
          <path d="M8 4v6M5 7h6" stroke="var(--map-custom-ink)" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
        Custom pin
      </button>
      <span className={styles.pinTip} id={id} role="tooltip" ref={tip} popover="hint">
        <strong>
          <svg width="52" height="18" viewBox="0 0 52 18" aria-hidden="true">
            <path d="M5 12 26 6 47 12" fill="none" stroke="var(--accent)" strokeWidth="2" />
            <g fill="var(--panel)" stroke="var(--accent)" strokeWidth="2">
              <circle cx="5" cy="12" r="3.5" /><circle cx="47" cy="12" r="3.5" />
            </g>
            <rect x="21" y="1" width="10" height="10" rx="3" fill="var(--map-custom)" />
          </svg>
          Custom pin
        </strong>
        Find the shortest route to and from this pin. It can use pedestrian streets, raceways and one-way roads in either direction.
        <span>{!track.points.length ? "Place the start pin first." : track.nextCustom
          ? "Click the map or press Esc to cancel." : "Click a badge to switch pin type."}</span>
      </span>
    </span>
  );
}

/** The list can scroll under a stationary pointer. Hit-test again on scroll and on release. */
function pinAt(list: HTMLDivElement, y: number) {
  const rows = list.children;
  for (let i = 0; i < rows.length - 1; i++) {
    if (y < rows[i].getBoundingClientRect().bottom) return i;
  }
  return rows.length - 1;
}

/** The pin fields: up to five rows fit and a new point shows at the end. */
function Stops({track, disabled}: {track: NewTrack; disabled: boolean}) {
  const {points} = track;
  const [held, pick] = useState<number | null>(null);
  const [over, setOver] = useState(-1);
  const dragY = useRef<number | null>(null);
  const from = held === null || disabled ? -1 : points.findIndex(p => p.id === held);
  const order = points.length > 1 ? {from, over, pick, move: track.reorderPoint} : undefined;
  const circuit = track.mode === "circuit";
  const last = Math.max(1, points.length - 1);
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  const returning = track.closing || track.circuitClosed;

  useLayoutEffect(() => {
    if (box.current && (points.length > shown.current || returning)) box.current.scrollTop = box.current.scrollHeight;
    shown.current = points.length;
  }, [points.length, returning]);

  const aim = (e: DragEvent<HTMLDivElement>) => {
    if (from < 0) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    dragY.current = e.clientY;
    setOver(pinAt(e.currentTarget, e.clientY));
  };
  const leave = () => { dragY.current = null; setOver(-1); };
  const end = () => { leave(); pick(null); };

  return (
    <>
      <div className={`label-row ${styles.pinHeading}`}>
        <span>{circuit ? "Circuit" : "Route"}</span>
        <CustomPinButton track={track} disabled={disabled} />
      </div>
      <div className={styles.stops} ref={box} data-reordering={from >= 0 || undefined}
           onDragEnter={aim} onDragOver={aim} onDragLeave={leave} onDragEnd={end}
           onScroll={e => { if (dragY.current !== null) setOver(pinAt(e.currentTarget, dragY.current)); }}
           onDrop={e => {
             if (from < 0 || held === null) return;
             e.preventDefault();
             track.reorderPoint(held, pinAt(e.currentTarget, e.clientY));
             end();
           }}>
        {points.map((p, i) => (
          <StopRow key={p.id} index={i} last={last} point={p} circuit={circuit} onPick={place => track.movePlace(p.id, place)}
                   onCustom={i > 0 ? () => track.toggleCustom(p.id) : undefined} disabled={disabled}
                   order={order} onRemove={() => track.removePoint(p.id)} />
        ))}
        {points.length < 2 && <StopRow key={`new-${points.length}`} index={points.length} last={last} point={null}
                                      circuit={circuit} onPick={track.addPlace} label={circuit ? "Next pin" : undefined} />}
      </div>
      {returning && <div className={`${styles.stop} ${styles.lap}`}>
        <span className={styles.tag} aria-hidden="true">↻</span>
        <span>Back to S{track.circuitClosed && track.routeKm !== undefined && ` · Lap ${track.routeKm.toFixed(1)} km`}</span>
      </div>}
      <div className={styles.stopActions}>
        <button className="add-stop clear" disabled={disabled} onClick={track.clear}>Clear all</button>
        {circuit && <button className={`add-stop clear ${styles.closeCircuit}`}
                            disabled={disabled || points.length < 2 || !track.canCloseCircuit}
                            onClick={track.closeCircuit}>Close circuit</button>}
      </div>
    </>
  );
}

/** "Find a place" in area mode only moves the map. */
function FindPlace({onMove}: {onMove: (move: MapMove) => void}) {
  const [place, setPlace] = useState("");
  return (
    <SearchField value={place} placeholder="Find a place" onPick={p => {
      setPlace(shortName(p.name));
      onMove({kind: "view", at: [p.lat, p.lon], zoom: 14});
    }} />
  );
}

/** "New track": the pin and area forms share the same space. */
export function NewTrackPane({track, off, busy, onMove}: {track: NewTrack; off: boolean; busy: boolean;
                                                         onMove: (move: MapMove) => void}) {
  const {mode} = track;
  const codeId = useId();
  const nothing = busy || (!track.points.length && !track.area);       // (nothing to clear: quiet)
  return (
    <div className={`${styles.pane}${off ? ` ${styles.off}` : ""}`}>
      <div className={styles.header}>
        <Seg choices={MODES} value={mode} onChoose={track.setMode} />
        <div className="field">
          <div className="label-row"><span>Track name</span></div>
          <input id="title" data-testid="track-name" type="text" value={track.title} spellCheck={false} aria-label="Track name"
                 onChange={e => track.setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label className="label-row" htmlFor={codeId}>Track code</label>
          <CodeField id={codeId} code={track.code} onPaste={track.pasteCode} />
        </div>
      </div>
      <div className={styles.block} hidden={mode === "area"}>
        <Stops track={track} disabled={nothing} />
        {track.legacy && <p className="small muted">
          This code uses special routing for the whole route. Editing pins switches to individual connections.
        </p>}
      </div>
      <div className={styles.block} hidden={mode !== "area"}>
        <div className="field">
          <div className="label-row"><span>Area</span></div>
          <FindPlace onMove={onMove} />
          <div className={styles.stopActions}>
            <button className="add-stop clear" disabled={nothing} onClick={track.clear}>Clear area</button>
          </div>
        </div>
      </div>
    </div>
  );
}
