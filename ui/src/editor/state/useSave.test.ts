import {expect, test} from "bun:test";
import {needsAiUpdate, savedHere} from "./useSave";
import type {EditState} from "./edits";

test("Recalculate after Save also places legacy margins or writes deferred hints", () => {
  for (const hints of [{state: "current", unplaced: "recalculate"}, {state: "stale", unplaced: null}]) {
    const line = {status: "ready", hints};
    expect(needsAiUpdate("recalculate", line)).toBe(true);
    expect(needsAiUpdate("save", line)).toBe(false);
    expect(needsAiUpdate("play", line)).toBe(false);
  }
  expect(needsAiUpdate("recalculate", {status: "ready", hints: {state: "current", unplaced: null}})).toBe(false);
  expect(needsAiUpdate("save", {status: "pending"})).toBe(true);
  expect(needsAiUpdate("save", {status: "manual", hints: {state: "current", unplaced: "manual"}})).toBe(false);
});

test("Only a real Save counts as saved here: a fresh build's model recipe (at 0) still asks on the first Save and Play", () => {
  const recipe = (at: number) => ({recipe: {at}}) as unknown as EditState;
  expect(savedHere({recipe: null} as unknown as EditState)).toBe(false);
  expect(savedHere(recipe(0))).toBe(false);
  expect(savedHere(recipe(1796535816))).toBe(true);
});
