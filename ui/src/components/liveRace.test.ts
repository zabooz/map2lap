import {expect, test} from "bun:test";
import {fmtGap, gapLabel, glide, GLIDE_DELAY_MS, LiveTrail, resultLabel, type LiveCar, type LiveRace} from "./liveRace";

test("a gap reads as seconds with a tenth, past a minute with minutes", () => {
  expect(fmtGap(500)).toBe("+0.5 s");
  expect(fmtGap(1849)).toBe("+1.8 s");
  expect(fmtGap(62_300)).toBe("+1:02.3");
  expect(fmtGap(null)).toBe("—");
});

test("each row shows the leader, a finisher's time, a retired car as DNF, else its gap", () => {
  const car: LiveCar = {slot: 0, place: 2, name: "AI 2", kind: "ai", at: null, heading_deg: null, progress_m: 5,
    gap_ahead_ms: 314_000, gap_leader_ms: 315_000, total_ms: null};
  expect(gapLabel({...car, place: 1})).toBe("Leader");
  expect(gapLabel({...car, place: 1, total_ms: 61_500})).toBe("1:01.500");
  expect(gapLabel({...car, retired: true, gap_ahead_ms: null})).toBe("DNF");
  expect(gapLabel({...car, gap_ahead_ms: 1800})).toBe("+1.8 s");
});

test("a result shows the winner's race time, a finisher's gap to the winner, a DNF as DNF", () => {
  const row = {position: 2, name: "Alice", kind: "player" as const, car: "bmw", total_ms: 402_300};
  expect(resultLabel({...row, position: 1, total_ms: 400_000}, 400_000)).toBe("6:40.000");
  expect(resultLabel(row, 400_000)).toBe("+2.3 s");
  expect(resultLabel({...row, total_ms: null}, 400_000)).toBe("DNF");
});

const car: LiveCar = {slot: 0, place: 1, name: "A", kind: "ai", at: null, heading_deg: null, progress_m: null,
  gap_ahead_ms: null, gap_leader_ms: null, total_ms: null};
const view = (time: number, ...cars: Partial<LiveCar>[]): LiveRace =>
  ({state: "racing", server_time_ms: time, cars: cars.map(c => ({...car, ...c}))});

test("a car glides between the two views around the time shown", () => {
  // 0.0001° of latitude is about 11 m: 11 m in 250 ms is 44 m/s, driving
  const frames = [view(1000, {at: [47, 12]}), view(1250, {at: [47.0001, 12]})];
  expect(glide(frames, 1125).get(0)![0]).toBeCloseTo(47.00005, 7);
  expect(glide(frames, 900).get(0)).toEqual([47, 12]);
  expect(glide(frames, 2000).get(0)).toEqual([47.0001, 12]);
});

test("a car moved further than any car drives (into its pit box) jumps instead of gliding across the map", () => {
  const frames = [view(1000, {at: [47, 12]}), view(1250, {at: [47.01, 12]})];
  expect(glide(frames, 1200).get(0)).toEqual([47, 12]);
  expect(glide(frames, 1250).get(0)).toEqual([47.01, 12]);
});

test("a car new on the road shows where it is, a car off the road is not shown", () => {
  const frames = [view(1000, {slot: 0, at: [47, 12]}), view(1250, {slot: 0, at: null}, {slot: 1, at: [46, 11]})];
  const at = glide(frames, 1100);
  expect(at.has(0)).toBe(false);
  expect(at.get(1)).toEqual([46, 11]);
});

test("the trail shows a moment behind the newest view, on the server's clock", () => {
  const trail = new LiveTrail();
  // the server's clock runs 5 s ahead of the browser's; each view arrives 20 ms after it was made
  trail.push(view(10_000, {at: [47, 12]}), 5_020);
  trail.push(view(10_250, {at: [47.0001, 12]}), 5_270);
  const shown = trail.at(5_270 + GLIDE_DELAY_MS - 125)!.get(0)![0];
  expect(shown).toBeCloseTo(47.00005, 7);
  trail.clear();
  expect(trail.at(5_270).size).toBe(0);
});

test("3D cars glide in track metres including height and do not cross race boundaries", () => {
  const trail = new LiveTrail();
  trail.push({...view(1000, {position: [20, 5, -10]}), race_id: "one"}, 1000);
  trail.push({...view(1250, {position: [30, 7, -16]}), race_id: "one"}, 1250);
  expect(trail.posesAt(1125 + GLIDE_DELAY_MS).get(0)?.position).toEqual([25, 6, -13]);
  trail.push({...view(1500, {position: [-8, 2, 6]}), race_id: "two"}, 1500);
  expect(trail.posesAt(1500).get(0)?.position).toEqual([-8, 2, 6]);
  trail.push({...view(1750, {position: null}), race_id: "two"}, 1750);
  expect(trail.posesAt(1950).has(0)).toBe(false);
});

test("an 18 Hz stream glides between buffered samples on both maps", () => {
  const trail = new LiveTrail();
  for (let i = 0; i <= 18; i++) {
    const ms = Math.round(i * 1000 / 18);
    trail.push(view(ms, {at: [47 + ms / 1e7, 12], position: [ms / 100, 0, 0]}), ms);
  }
  // With a 100 ms allowance for network jitter, the displayed moment falls between older samples.
  for (const now of [1000, 1016, 1032]) {
    const shown = now - Math.round(1000 / 18) - 100;
    expect(trail.at(now).get(0)![0]).toBeCloseTo(47 + shown / 1e7, 9);
    expect(trail.posesAt(now).get(0)!.position[0]).toBeCloseTo(shown / 100, 5);
  }
});
