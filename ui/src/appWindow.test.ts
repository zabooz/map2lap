import {expect, test} from "bun:test";
import {appWindow} from "./appWindow";

const opened: string[] = [];
class Source { constructor(url: string) { opened.push(url); } }
const at = (port: string, hash: string) => ({port, hash});

test("the title says the port, and only the app window keeps the server open", () => {
  const page = {title: "Map2Lap"};
  appWindow(at("8801", ""), page, Source);
  expect(page.title).toBe("Map2Lap (8801)");
  expect(opened).toEqual([]);
  appWindow(at("8800", "#app"), page, Source);
  expect(page.title).toBe("Map2Lap (8800)");
  expect(opened).toEqual(["/api/alive"]);
});
