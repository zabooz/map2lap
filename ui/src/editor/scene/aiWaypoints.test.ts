import {expect, test} from "bun:test";
import {PerspectiveCamera, Scene} from "three";
import {Waypoints} from "./aiWaypoints";
import {PreviewQueue} from "./aiPreviewBand";
import type {AiRedraw, TrackEdits} from "../state/edits";
import type {MoveGuide} from "./aiGuide";

test("a rejected redraw hides the old lap section while its controls remain editable", () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {configurable:true, value:new EventTarget()});
  try {
    const controls = [[0,0,0], [3,0,6], [0,0,12]];
    const item = {id:"bend", kind:"redraw", anchor:{metre:10}, end:{metre:22}} as AiRedraw;
    const pencil = new Waypoints({} as HTMLCanvasElement, new Scene(), new PerspectiveCamera(), {} as MoveGuide,
      [item], () => null, () => Infinity, {} as TrackEdits, () => {}, () => {});
    pencil.showSaved({controls:{bend:controls}, skipped:{bend:"No room for car width"}});
    expect(pencil.covers(15)).toBe(true);
    expect(pencil.covers(24)).toBe(false);
    expect(pencil.bandSpans()).toEqual([[controls[0],controls[2]]]);
    pencil.dispose();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "window", descriptor);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("continuous pointer previews coalesce and a final check supersedes pending work immediately", async () => {
  const queue = new PreviewQueue(), calls: number[] = [];
  for (let i=0; i<10; i++) queue.afterMotion(async () => { calls.push(i); });
  expect(calls).toEqual([]);
  await queue.put(async () => { calls.push(10); });
  await Bun.sleep(200);
  expect(calls).toEqual([10]);
  queue.afterMotion(async () => { calls.push(11); });
  queue.afterMotion(async () => { calls.push(12); });
  await Bun.sleep(200);
  expect(calls).toEqual([10,12]);
});
