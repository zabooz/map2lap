import {expect, test} from "bun:test";
import {renderToStaticMarkup} from "react-dom/server";
import {TownName} from "./TownName";
import type {TrackEdits} from "../state/edits";

test("the selected sign's current place name can be edited in the Inspector", () => {
  const panel = renderToStaticMarkup(<TownName name="tyrol" target="towns#1" label="St. Johann in Tirol" edits={{} as TrackEdits} />);
  expect(panel).toContain('aria-label="Town name"');
  expect(panel).toContain('value="St. Johann in Tirol"');
  expect(panel).toContain("Apply name");
});
