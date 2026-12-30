import {expect, test} from "bun:test";
import {brushFields, objectFields} from "./BrushSettings";
import type {Studio} from "./useStudio";

const setLook = () => {};
let told: [string, number] | null = null;
const studio = (kind = "raise", mix = false, along = true, wiping = true) => ({sculpt: {look: {kind, size: 40, speed: 8, strength: .5, soft: 1}, setLook, setSize: () => {}},
  ground: {look: {size: 8, strength: .7, soft: .5, patch: 4, mix}, setLook}, brush: {layer: "runoff", look: {fill:"gravel"}, kind: along ? "along" : "free", width: 10, setWidth: () => {}},
  objects: {group: {size: {radius: 10, density: 12, spacing: 2}, set: (key: string, value: number) => { told = [key, value]; }}, radius: 5, setRadius: (value: number) => { told = ["remove", value]; },
    brush: wiping, share: .3, setShare: (value: number) => { told = ["share", value]; }}}) as unknown as Studio;
const usable = (...args: Parameters<typeof brushFields>) => brushFields(...args).filter(f => f.set).map(f => f.label);

test("every brush shows the same places and only its own values can be changed", () => {
  for (const held of ["sculpt", "brush", "texture", "group", "remove"] as const) expect(brushFields(studio(), held).map(f => f.label).slice(1)).toEqual(["Strength", "Soft edge", "Speed", "Patch size", "Density", "Spacing"]);
  expect(usable(studio("raise"), "sculpt")).toEqual(["Size", "Soft edge", "Speed"]);
  expect(usable(studio("flatten"), "sculpt")).toEqual(["Size", "Strength", "Soft edge"]);
  expect(usable(studio(), "texture")).toEqual(["Size", "Strength", "Soft edge"]);
  expect(usable(studio("raise", true), "texture")).toEqual(["Size", "Strength", "Soft edge", "Patch size"]);
  expect(usable(studio(), "brush")).toEqual(["Width"]);
  expect(usable(studio("raise", false, false), "brush")).toEqual(["Size"]);
  expect(brushFields(studio(), "texture").map(f => f.value).slice(0, 3)).toEqual([8, 70, 50]);
  expect(usable(studio(), "group")).toEqual(["Size", "Density", "Spacing"]);
  expect(usable(studio(), "remove")).toEqual(["Size", "Strength"]);
  // A click deletes the object under it, whatever the brush would leave.
  expect(usable(studio("raise", false, true, false), "remove")).toEqual(["Size"]);
});

test("each barrier has only its shoulder offset and no paint tools or artificial freehand width", () => {
  const model = studio();
  model.brush.layer = "guardrail";
  for (const [fill,min] of [["rail",.75],["concrete",1],["fence",1],["tyres",1.5]] as const) {
    model.brush.look.fill=fill;
    expect(brushFields(model,"brush")[0].limits).toEqual([min,40]);
  }
  expect(brushFields(model, "brush").map(f => [f.label, f.step])).toEqual([["Offset", .25]]);
  model.brush.kind = "free";
  expect(brushFields(model, "brush")).toEqual([]);
});

test("every brush reaches 100 metres in both controls, independently of runoff width", () => {
  for (const held of ["sculpt", "brush", "texture", "group", "remove"] as const) {
    const [size] = brushFields(studio("smooth", false, false), held);
    expect([size.limits[1], (size.slide ?? size.limits)[1]], held).toEqual([100, 100]);
  }
  expect(brushFields(studio(), "brush")[0].limits).toEqual([1, 40]);
});

test("the brushes for objects show their size across, like all others, and keep their radius", () => {
  const [size, , , , , density] = brushFields(studio(), "group"), [wipe] = brushFields(studio(), "remove");
  expect([size.value, density.value, wipe.value]).toEqual([20, 12, 10]);
  size.set!(30);
  expect(told).toEqual(["radius", 15]);
  wipe.set!(3);
  expect(told).toEqual(["remove", 1.5]);
});

test("the strength of the delete brush is the share of the objects that it takes, and never nothing", () => {
  const [, strength] = brushFields(studio(), "remove");
  expect([strength.name, strength.value, strength.limits]).toEqual(["Delete strength", 30, [1, 100]]);
  strength.set!(45);
  expect(told).toEqual(["share", .45]);
});

test("an object shows its values, and without one they stay in view and are off", () => {
  let set: unknown[] = [];
  const fields = objectFields({values: {turn: 15, raise: 30, scale: 1.5, tilt: -20, lean: 5}, set: (...args) => { set = args; }}), [, tilt, , , size] = fields;
  expect(fields.map(f => [f.label, f.value])).toEqual([["Turn", 15], ["Tilt", -20], ["Lean", 5], ["Raise", 30], ["Size", 150]]);
  tilt.set!(40);
  expect(set.slice(0, 2)).toEqual(["tilt", 40]);
  size.set!(200, true);
  expect(set).toEqual(["scale", 2, true]);
  const none = objectFields({values: null, set: () => {}});
  expect(none.map(f => [f.label, f.value, !!f.set])).toEqual([["Turn", 0, false], ["Tilt", 0, false], ["Lean", 0, false], ["Raise", 0, false], ["Size", 100, false]]);
});
