import {expect, test} from "bun:test";
import {carOutline, cutRoute, halfway, headingAt, onRoute, withFound, without, changedRail, beside, noSidewalks, movedMark} from "./roadMarks";

test("a mark's ends sit on the route and cut it in the route's direction", () => {
  const route: [number, number][] = [[0, 0], [0, 0.01], [0, 0.02]];
  expect(onRoute(route, [0.001, 0.005])).toEqual([0, 0.005]);
  expect(cutRoute(route, [0, 0.015], [0, 0.005], false)).toEqual([[0, 0.005], [0, 0.01], [0, 0.015]]);
});

test("a circuit's stretch runs over the start line", () => {
  const lap: [number, number][] = [[0, 0], [0, 0.01], [0.01, 0.01], [0.01, 0], [0, 0]];
  expect(cutRoute(lap, [0.005, 0], [0, 0.005], true)).toEqual([[0.005, 0], [0, 0], [0, 0.005]]);
});

test("the heading is the route's where it passes", () => {
  expect(headingAt([[0, 0], [0, 0.01], [0.01, 0.01]], [0.005, 0.0101])).toBe(0);
  expect(headingAt([[0, 0], [0, 0.01]], [0.001, 0.005])).toBe(90);
});

test("the car on the map is as long and wide as a car, along its heading", () => {
  const corners = carOutline([0, 0], 90), m = 111320;
  expect((Math.max(...corners.map(c => c[1])) - Math.min(...corners.map(c => c[1]))) * m).toBeCloseTo(4.5);
  expect((Math.max(...corners.map(c => c[0])) - Math.min(...corners.map(c => c[0]))) * m).toBeCloseTo(1.8);
});

test("a stretch is split at half its length along the route", () => {
  expect(halfway([[0, 0], [0, 0.01], [0, 0.04]], [0, 0], [0, 0.04], false)).toEqual([0, 0.02]);
});

test("a new search replaces the last one's rails and keeps the user's", () => {
  const ends = {start: [40, -3] as [number, number], end: [40.001, -3] as [number, number]};
  const mine = {kind: "rail" as const, ...ends, side: "left" as const};
  const old = {...mine, found: "drop" as const}, fresh = {...mine, side: "right" as const, found: "drop" as const};
  expect(withFound([mine, old], [fresh])).toEqual([mine, fresh]);
});

test("removing a rail of the map data says there is none; another is gone", () => {
  const ends = {start: [40, -3] as [number, number], end: [40.001, -3] as [number, number]};
  const mapped = {kind: "rail" as const, ...ends, side: "left" as const, found: "map" as const};
  expect(without([mapped], 0)).toEqual([{kind: "rail", ...ends, side: "none", of: "left"}]);
  expect(without([{...mapped, found: "drop"}], 0)).toEqual([]);
});

test("changing a rail of the map data also takes the map's one away", () => {
  const ends = {start: [40, -3] as [number, number], end: [40.001, -3] as [number, number]};
  const mapped = {kind: "rail" as const, ...ends, side: "left" as const, found: "map" as const};
  expect(changedRail([mapped], 0, {side: "right"})).toEqual([{kind: "rail", ...ends, side: "right"}, {kind: "rail", ...ends, side: "none", of: "left"}]);
  expect(changedRail([mapped], 0, {side: "none"})).toEqual([{kind: "rail", ...ends, side: "none", of: "left"}]);
  expect(changedRail([{...mapped, found: "drop"}], 0, {end: [40.0005, -3]})).toEqual([{kind: "rail", start: ends.start, end: [40.0005, -3], side: "left"}]);
});

test("a line is moved to its left as you go along it", () => {
  const [a, b] = beside([[40, -3], [40.001, -3]], 10);          // (northward: left is west)
  expect(a[0]).toBeCloseTo(40, 9);
  expect(a[1]).toBeLessThan(-3);
  expect(beside([[40, -3], [40.001, -3]], -10)[1][1]).toBeGreaterThan(-3);
  expect(b[0]).toBeCloseTo(40.001, 9);
});

test("no sidewalks is one mark over the route, the added ones kept", () => {
  const added = {kind: "walk" as const, start: [40, -3] as [number, number], end: [40.001, -3] as [number, number], side: "right" as const};
  const got = noSidewalks([added], [40, -3], [40.01, -3]);
  expect(got).toEqual([{kind: "walk", start: [40, -3], end: [40.01, -3], side: "none"}, added]);
  expect(noSidewalks(got, [40, -3], [40.01, -3])).toEqual(got);
});

test("a dragged width goes in front, a dragged stage keeps its place", () => {
  const ends = {start: [40, -3] as [number, number], end: [40.001, -3] as [number, number]};
  const a = {kind: "width" as const, ...ends, metres: 6}, b = {kind: "width" as const, ...ends, metres: 12};
  expect(movedMark([a, b], 1, "start", [40.0005, -3])).toEqual([{...b, start: [40.0005, -3], manual: true}, a]);
  const stage = {kind: "layout" as const, name: "Up", ...ends};
  expect(movedMark([stage], 0, "end", [40.002, -3])).toEqual([{...stage, end: [40.002, -3]}]);
});
