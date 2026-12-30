import {createContext, useContext, useLayoutEffect, useRef} from "react";
import {clamp} from "./curves";
import type {Studio} from "./useStudio";
import styles from "./StudioFields.module.css";

/** Only Layout and the land dimensions in Design apply typed numbers during a pause. */
export const AutoNumbers = createContext<Studio | null>(null);

/** Undo, Redo and Cancel end a held press, even if Tab has moved focus elsewhere. */
export const SliderSession = createContext(0);

/** Leave typing to the native field. A pause keeps its focus, Enter and blur finish the edit. */
export function NumberBox({label, value, min, max, step = .1, suffix, empty = "Mixed", set}: {
  label:string; value:number|null; min:number; max:number; step?:number; suffix:string; empty?:string; set:(v:number)=>void;
}) {
  const shown = value===null ? null : Number(value.toFixed(suffix === "×" ? 3 : 2));
  const text = shown===null ? "" : String(shown);
  const target = useContext(AutoNumbers);
  const box = useRef<HTMLInputElement>(null), dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = () => {
    clearTimeout(timer.current);
    dirty.current = false;
  };
  // Two sections can show the same number. Discard the old draft even then.
  useLayoutEffect(() => {
    const input = box.current!;
    if (input.valueAsNumber !== shown) input.value = text;
    return cancel;
  }, [text,shown,label,target?.active,target?.plan,target?.selection,target?.edgeSides]);
  const apply = (input:HTMLInputElement, finish:boolean) => {
    const v = clamp(input.valueAsNumber,min,max), changed = dirty.current;
    cancel();
    if (finish) input.value = text;
    if (changed && Number.isFinite(v) && v !== shown) set(v);
  };
  return <span className={styles.number}>
    <input ref={box} type="number" step={step} min={min} max={max} aria-label={label} defaultValue={text} placeholder={shown===null ? empty : undefined}
      onInput={e => {
        clearTimeout(timer.current);
        dirty.current = true;
        if (!target?.active) return;
        const input = e.currentTarget, v = input.valueAsNumber;
        // Chrome already reports 3 for "3.". Wait for the fraction, or a full value in range.
        const {data,isComposing} = e.nativeEvent as InputEvent;
        if (isComposing || /[.,]$/.test(data ?? "") || !Number.isFinite(v) || v < min || v > max) return;
        timer.current = setTimeout(()=>apply(input,false),400);
      }}
      onKeyDown={e => {
        if (e.key === "Escape") { cancel(); e.currentTarget.blur(); }
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      onBlur={e => apply(e.currentTarget,true)} />
    <span>{suffix}</span>
  </span>;
}

/** One range gesture, including its live preview, is one undo step. */
export function Slider({label, value, valueText, min, max, step = 1, set}: {
  label:string; value:number; valueText?:string; min:number; max:number; step?:number; set:(v:number, preview:boolean)=>void;
}) {
  const session = useContext(SliderSession);
  // A press on the thumb alone must not turn an inherited value into an override.
  const drag = useRef<{session:number; changed:boolean} | null>(null);
  return <input type="range" min={min} max={max} step={step} aria-label={label} aria-valuetext={valueText} value={value}
    onPointerDown={e => { drag.current = {session,changed:false}; e.currentTarget.setPointerCapture(e.pointerId); }}
    onChange={e => {
      // The native thumb keeps moving after Undo until the button comes up.
      if (drag.current && drag.current.session !== session) return;
      if (drag.current) drag.current.changed = true;
      set(e.currentTarget.valueAsNumber,!!drag.current);
    }}
    onLostPointerCapture={e => {
      if (drag.current?.changed && drag.current.session === session) set(e.currentTarget.valueAsNumber,false);
      drag.current = null;
    }} />;
}
