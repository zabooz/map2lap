// Guard rail: points clicked on the ground, then one rail model along them (app/editorrailings.drawn).
import {useEffect, useState} from "react";
import {post} from "../../api";
import type {ModelInstance, TrackEdits} from "../state/edits";
import {serverEdit} from "../state/serverEdit";
import type {TrackView} from "../scene/view";
import type {Picked} from "../types";
import {Latest} from "./latest";
import {ToolAction, ToolChoice, ToolOptions, thenView} from "./ToolOptions";
import type {ToolController} from "./toolHost";

const STYLES = [["bridge_steel", "Steel guardrail"], ["bridge_steel_red", "Red steel guardrail"], ["bridge_concrete", "Concrete parapet"], ["bridge_wood", "Wooden railing"]] as const;

/** The tool's state and controller. */
export function useRail({name, view, edits, enabled, onNote}: {name: string; view: TrackView; edits: TrackEdits; enabled: boolean;
  onNote: (text: string | null) => void}) {
  const [points, setPoints] = useState<[number, number, number][]>([]);     // [x, z, y] clicks
  const [style, setStyle] = useState<string>(STYLES[0][0]);
  const [flip, setFlip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [requests] = useState(() => new Latest());      // (a rail answered after Esc is not placed)
  const clear = () => { requests.drop(); setBusy(false); setPoints([]); onNote(null); };

  const place = async () => {
    if (busy || points.length < 2) return;
    const mine = requests.next();
    setBusy(true);
    const result = await serverEdit(edits, {
      ask: (base, revision) => post<{model: ModelInstance}>(`/api/editor/${encodeURIComponent(name)}/model`,
        {base, revision, rail: style, flip, points}),
      put: answer => { if (!answer.model) return false; edits.addModels([answer.model]); return true; },
      wanted: () => requests.current(mine), failure: "Could not place the guard rail", unkept: "The guard rail could not be kept."});
    if (!requests.current(mine)) return;
    setBusy(false);
    if (result.state === "refused" || result.state === "unkept") onNote(result.message);
    if (result.state !== "applied") return;
    setPoints([]);
    onNote("Guard rail placed. Ctrl+Z undoes it.");
  };

  useEffect(() => {
    if (!enabled) return;
    const line = points.map(([x, z, y]): [number, number, number] => [x, y, z]);
    view.drawBand(line.length > 1 ? line : null, 0.2);
    view.drawPins(line);
    return () => { view.drawBand(null, 0); view.drawPins([]); };
  }, [enabled, view, points]);

  const controller: ToolController = {
    progress: busy ? "Building the guard rail…" : null,
    click: (p: Picked | null) => { if (p && !busy) setPoints(old => [...old, [p.position[0], p.position[2], p.position[1]]]); },
    clear,
    toggleMode: () => setFlip(f => !f),
    key: (e: KeyboardEvent) => {
      if (e.key === "Backspace") setPoints(old => old.slice(0, -1));
      else if (e.key === "Enter") void place();
      else return false;
      return true;
    },
    options: <ToolOptions id="edit-rail-options" title="Guard rail (G)"
      note={points.length ? `${points.length} point${points.length > 1 ? "s" : ""}: click on to extend, Backspace removes the last.` : "Click along where the guard rail should run."}
      options={{
        shift: <ToolChoice label={flip ? "Beam faces right" : "Beam faces left"} on={flip} hint="The side the beam faces, seen along your clicks (Shift)" onClick={thenView(view, () => setFlip(!flip))} />,
        ctrl: <label>Style <select aria-label="Guard rail style" value={style} onChange={e => setStyle(e.target.value)}>
          {STYLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>,
      }}
      actions={<ToolAction id="edit-rail-place" label="Place" shortcut="Enter" hint="Build the guard rail along the points" disabled={points.length < 2 || busy}
        onClick={thenView(view, () => void place())} />} />,
  };
  return {controller};
}
