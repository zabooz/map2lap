import {useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode} from "react";
import {post} from "../../api";
import type {ModelInstance, TrackEdits} from "../state/edits";
import {ModelLibrary, type LibraryModel} from "../library/ModelLibrary";
import {isUnplaced, nudged, unplaced, type Placement} from "./placing";
import type {WheelKeys} from "../types";
import type {TrackView} from "../scene/view";
import {ToolNumber, ToolOptions} from "./ToolOptions";

interface InsertClick {
  at: [number, number, number];
  pose: Placement;
  pending: number | null;
}

/** Place a selected model repeatedly or exchange the selected tree's binding through the same draft queue as Move and Undo. */
export function Models({name, view, edits, replace: replaceTargets, enabled, choosing, onClose, onPlace, renderLibrary, onWheel}: {
  name: string; view: TrackView; edits: TrackEdits; replace: string[]; enabled: boolean; choosing: boolean;
  onClose: () => void; onPlace: () => void; renderLibrary?: (objects: ReactNode, busy: boolean) => ReactNode;
  onWheel: (wheel: (keys: WheelKeys, by: number) => void) => void;
}) {
  const [selected, setSelected] = useState<LibraryModel | null>(null), [fault, setFault] = useState<string | null>(null);
  const [libraryBusy, setLibraryBusy] = useState(false);
  const [pose, setPose] = useState(() => unplaced(""));
  useEffect(() => {
    if (!enabled) return;
    onWheel((keys, by) => setPose(p => nudged(p, keys === "shift" ? {turn: by * 5}
      : keys === "ctrl" ? {y: by * .1} : keys === "alt" ? {scale: 1.05 ** by} : {})));
    return () => onWheel(() => {});
  }, [enabled, onWheel]);
  const waiting = useRef<{turn: Promise<unknown>; model: string; clicks: InsertClick[]} | null>(null);
  /** Only contiguous clicks waiting for the same draft share a preparation. Other tools and Undo retain their queue position. */
  const apply = useCallback((model: LibraryModel, at?: [number, number, number], replace?: string[], pending: number | null = null) => {
    const click = at ? {at, pose, pending} : null;
    const tail = waiting.current;
    if (click && tail?.turn === edits.settled() && tail.model === model.id && tail.clicks.length < 2000) {
      tail.clicks.push(click);
      return;
    }
    const clicks = click ? [click] : [];
    const turn = edits.inTurn(async () => {
      let kept = false;
      try {
        edits.saveNow();
        const revision = await edits.saved();
        if (revision === null || !edits.canEdit()) return;
        if (waiting.current?.clicks === clicks) waiting.current = null;
        const request = clicks.length > 1
          ? {instances: clicks.map(c => ({model: model.id, at: c.at, turn: c.pose.turn, scale: c.pose.scale}))}
          : {model: model.id, at, replace, keep_height: !!replace};
        const answer = await post<{model?: ModelInstance; models?: ModelInstance[]; placed: Placement[]}>(`/api/editor/${encodeURIComponent(name)}/model`,
          {base: edits.boundRevision(), revision, ...request});
        const models = answer.models ?? (answer.model ? [answer.model] : []);
        if (answer.error || !models.length || (clicks.length && clicks.length !== models.length)) {
          setFault(answer.error ?? "Could not place the model");
          return;
        }
        if (replace) {
          edits.addModels(models, answer.placed);
          view.selection.unpick();
        } else {
          for (const [k, placed] of models.entries()) {
            const c = clicks[k];
            edits.addModels([placed], isUnplaced(c.pose) ? [] : [{...c.pose, id: placed.id + "#0"}]);
            if (c.pending !== null) view.ghost.confirmPending(c.pending, placed.id, revision);
          }
          edits.saveNow();
          if (await edits.saved() === null) {
            const state = edits.state();
            if (state.save === "failed" || state.save === "stuck") edits.rejectModels(models.map(m => m.id));
            else if (models.every(m => state.models.some(current => current.id === m.id))) kept = true;
            return;
          }
        }
        kept = true;
        setFault(null);
      } finally {
        if (waiting.current?.clicks === clicks) waiting.current = null;
        if (!kept) for (const c of clicks) if (c.pending !== null) view.ghost.dropPending(c.pending);
      }
    });
    if (click) waiting.current = {turn, model: model.id, clicks};
  }, [pose, name, edits, view]);
  const place = useEffectEvent((at: [number, number, number], pending: number | null) => {
    if (selected) apply(selected, at, undefined, pending);
    else if (pending !== null) view.ghost.dropPending(pending);
  });
  useEffect(() => {
    if (!enabled || !selected) return;
    void view.ghost.setModel(selected, (at, pending) => place(at, pending));
    return () => view.ghost.setCopy(null, null);
  }, [view, enabled, selected]);
  useEffect(() => { if (enabled) view.ghost.setPose(pose); }, [view, enabled, selected, pose]);
  const library = <ModelLibrary embedded={!!renderLibrary} open={choosing} onBusy={setLibraryBusy} replace={replaceTargets.length} onClose={onClose} onChoose={(model, replace) => {
      if (replace && replaceTargets.length) apply(model, undefined, replaceTargets);
      else { setSelected(model); onPlace(); }
      onClose(); view.focus();
    }} />;
  return <>
    {renderLibrary ? renderLibrary(library, libraryBusy) : choosing && library}
    {(enabled && selected || fault) && <ToolOptions id="edit-insert-set" title="Insert" note={fault ?? `Click ground to place ${selected?.name}. Esc ends placement.`}
      options={[
        <ToolNumber label="Turn" unit="°" hint="Turn the next model (Shift + wheel)" min={-180} max={180} step={5}
          value={pose.turn} onChange={turn => setPose(p => nudged({...p, turn}, {}))} />,
        <ToolNumber label="Raise" unit="cm" hint="Raise the next model above the clicked ground (Ctrl + wheel)" min={-10000} max={10000} step={10}
          value={Math.round(pose.y * 100)} onChange={cm => setPose(p => nudged({...p, y: cm / 100}, {}))} />,
        <ToolNumber label="Size" unit="%" hint="Model size (Alt + wheel)" min={10} max={1000} step={5}
          value={Math.round(pose.scale * 100)} onChange={percent => setPose(p => nudged({...p, scale: percent / 100}, {}))} />,
      ]} />}
  </>;
}
