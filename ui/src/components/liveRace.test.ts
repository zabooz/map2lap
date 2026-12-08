import {expect, test} from "bun:test";
import {fmtGap, livePollMs} from "./liveRace";

test("a gap reads as seconds with a tenth, past a minute with minutes", () => {
  expect(fmtGap(500)).toBe("+0.5 s");
  expect(fmtGap(1849)).toBe("+1.8 s");
  expect(fmtGap(62_300)).toBe("+1:02.3");
  expect(fmtGap(null)).toBe("—");
});

test("a running race is asked for twice a second, otherwise every few seconds", () => {
  expect(livePollMs("racing")).toBe(500);
  expect(livePollMs("waiting")).toBe(500);
  expect(livePollMs("idle")).toBe(3000);
  expect(livePollMs(undefined)).toBe(3000);
});
