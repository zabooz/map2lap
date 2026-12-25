import {expect, test} from "bun:test";
import {compassHeading, streetViewUrl} from "./streetViewUrl";

test("the camera's heading in AC axes (x east, z south) is a compass bearing", () => {
  expect(compassHeading(0, -1)).toBe(0);
  expect(compassHeading(1, 0)).toBe(90);
  expect(compassHeading(0, 1)).toBe(180);
  expect(compassHeading(-1, 0)).toBe(270);
});

test("the embedded Street View stands at the point and looks the camera's way", () => {
  expect(streetViewUrl([48.858370, 2.294480], 90)).toBe(
    "https://www.google.com/maps?layer=c&cbll=48.858370,2.294480&cbp=11,90,0,0,0&output=svembed");
});
