import {expect, test} from "bun:test";
import {dissolve, add, blank, patch, remove, reverse, setStart, split, type Layout} from "./layout";
import {makeCorner} from "./corners";
import {drop} from "./cut";
import {edgeOf, setEdge, type Edge} from "./edges";
import {validate} from "./project";

const route = add(blank(), [[0,0],[200,0],[200,200],[0,200]].map(([x,y]) => ({x,y})));
const lap: Layout = {...route, closed: true};
const gravel = setEdge(route, 1, "left", {surface: "gravel", width: 12});

test("one side, the other or both take a setting, and clearing it all leaves no trace in the file", () => {
  expect(gravel.nodes[1].edges).toEqual({left: {surface: "gravel", width: 12}});
  const both = setEdge(gravel, 1, "both", {kerb: true});
  expect(both.nodes[1].edges).toEqual({left: {surface: "gravel", width: 12, kerb: true}, right: {kerb: true}});
  expect(edgeOf(both, 1, "both")).toEqual({kerb: true});
  expect(edgeOf(both, 1, "left").width).toBe(12);
  const cleared = setEdge(both, 1, "both", {surface: undefined, width: undefined, kerb: undefined});
  expect("edges" in cleared.nodes[1]).toBe(false);
  expect(JSON.stringify(cleared)).toBe(JSON.stringify(route));
});

test("road edges stay with their stretch of road through every layout tool", () => {
  const halves = split(gravel, 1, .4);
  expect(halves.nodes[1].edges).toEqual(gravel.nodes[1].edges!);
  expect(halves.nodes[2].edges).toEqual(gravel.nodes[1].edges!);
  // Section 1 runs from point 1 to 2. Driven the other way it starts at point 2, with the gravel on the right.
  const back = reverse(gravel);
  expect(back.nodes.map(p => p.edges)).toEqual([undefined, {right: {surface: "gravel", width: 12}}, undefined, undefined]);
  expect(reverse(back).nodes.map(p => p.edges)).toEqual(gravel.nodes.map(p => p.edges));
  const round = setEdge(lap, 3, "right", {barrier: true});
  expect(reverse(round).nodes.find(p => p.edges)?.edges).toEqual({left: {barrier: true}});
  expect(setStart(round, 2).nodes[1].edges).toEqual({right: {barrier: true}});
  const corner = makeCorner(gravel, 1)!;
  expect(corner.nodes.slice(1, 3).map(p => p.edges)).toEqual([gravel.nodes[1].edges, gravel.nodes[1].edges]);
  const own = setEdge(corner, 1, "both", {surface: "asphalt"});
  expect(dissolve(own, 1).nodes[1].edges).toEqual(gravel.nodes[1].edges!);
  expect(remove(gravel, 2).nodes[1].edges).toEqual(gravel.nodes[1].edges!);
  const shorter = drop(gravel, 0);
  expect(shorter.nodes[0].edges).toEqual(gravel.nodes[1].edges!);
});

test("one edit changes only the chosen fields and sides of multiple road sections", () => {
  const first = setEdge(gravel, 0, "left", {shoulder: 3, shoulderSurface: "grass", barrier: true});
  const before = setEdge(first, 1, "right", {kerb: true});
  const wide = setEdge(before, [0, 1, 2], "left", {shoulder: 2});
  expect(wide.nodes.map(p => p.edges)).toEqual([
    {left: {shoulder: 2, shoulderSurface: "grass", barrier: true}},
    {left: {shoulder: 2, surface: "gravel", width: 12}, right: {kerb: true}},
    {left: {shoulder: 2}}, undefined
  ]);
  expect(before.nodes[0].edges!.left!.shoulder).toBe(3);
  expect(setEdge(wide, [0, 1, 2], "both", {shoulder: undefined}).nodes[2].edges).toBeUndefined();
  expect(setEdge(wide, [0, 1, 2], "left", {shoulder: 2})).toBe(wide);
});

test("a file with an unknown surface or an impossible width is refused", () => {
  expect(validate(gravel)).toBe(gravel);
  expect(() => validate(setEdge(route, 0, "both", {shoulder: 2.5}))).not.toThrow();
  for (const edges of [null, [], {left: {surface: "ice"}}, {left: {shoulderSurface: "ice"}}, {left: {width: 41}}, {right: {width: -1}}, {left: {width: "5"}},
    {left: {shoulder: 11}}, {left: {shoulder: "2"}}, {left: {kerb: "on"}}, {right: {barrier: 1}}, {left: null}, {middle: {width: 2}}]) {
    expect(() => validate(patch(route, 0, {edges} as never))).toThrow(/valid Track Studio/);
  }
});

test("sidewalk is a width in metres, zero means off and reset follows the original again", () => {
  const path = setEdge(route, 1, "left", {sidewalk: 2.5});
  expect(validate(path)).toBe(path);
  expect(split(path, 1, .5).nodes[2].edges?.left?.sidewalk).toBe(2.5);
  expect(reverse(path).nodes[1].edges?.right?.sidewalk).toBe(2.5);
  expect(validate(setEdge(path, 1, "left", {sidewalk: 0})).nodes[1].edges?.left?.sidewalk).toBe(0);
  expect(setEdge(path, 1, "left", {sidewalk: undefined})).toEqual(route);
  for (const sidewalk of [-1, .1, 11, NaN, "2", null]) {
    expect(() => validate(setEdge(path, 1, "left", {sidewalk} as Edge))).toThrow(/valid Track Studio/);
  }
});
