// New track: pins, route, stops, search, track codes, area, circuit.
import {button, card, centre, clickMap, dragMouse, expect, handles, mapPoint, pins, test} from "./fixtures";

test("the map draft of New track stays while Track Studio is open", async ({page}) => {
  await page.goto("/");
  await expect(page.getByTestId("workspace-panel").getByRole("tab")).toHaveCount(0);
  await page.getByTestId("track-name").fill("Harbour loop");
  await clickMap(page, .3, .3);
  await clickMap(page, .6, .6);
  await expect(page.getByTestId("build-action")).toBeEnabled();
  const first = await centre(pins(page).first());
  await page.getByTestId("nav-studio").click();
  const canvas = page.getByRole("region", {name: "Track Studio"});
  await expect(canvas).toBeVisible();
  await expect(canvas.getByTestId("studio-marks")).toBeVisible();
  await expect(page.locator(".leaflet-container")).toBeHidden();
  for (const id of ["track-name", "map-hint", "track-details", "build-action"]) {
    await expect(page.getByTestId(id)).toBeHidden();
  }
  await page.getByTestId("nav-new-track").click();
  await expect(page.locator(".leaflet-container")).toBeVisible();
  await expect(page.getByTestId("track-name")).toHaveValue("Harbour loop");
  await expect(pins(page)).toHaveCount(2);
  await expect.poll(async () => Math.abs((await centre(pins(page).first())).x - first.x)).toBeLessThan(2);
  await expect(page.getByTestId("build-action")).toBeEnabled();
  // A reload stays in Track Studio.
  await page.getByTestId("nav-studio").click();
  await page.reload();
  await expect(canvas.getByTestId("studio-marks")).toBeVisible();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`the route card grows into the build checklist with motion set to ${reducedMotion}`, async ({page}) => {
    await page.emulateMedia({reducedMotion});
    await page.goto("/");
    await clickMap(page, 0.3, 0.3);
    await expect(card(page)).toContainText("Now click the finish.");
    // The card may still be on its way to this first height.
    const height = async () => (await card(page).boundingBox())!.height;
    let start = -1;
    await expect.poll(async () => { const before = start; start = await height(); return start === before; }, {intervals: [150]}).toBe(true);
    const heights = await card(page).evaluateHandle(el => {
      const values: number[] = [];
      new ResizeObserver(() => {
        if (el.querySelector("ol")) values.push(el.getBoundingClientRect().height);
      }).observe(el);
      return values;
    });
    await clickMap(page, 0.6, 0.6);
    await expect(card(page).getByRole("list", {name: "Build steps"})).toBeVisible();
    const intermediateSizes = () => heights.evaluate((values, start) => {
      const end = Math.max(...values);
      return new Set(values.filter(h => h > start && h < start + (end - start) * 0.8).map(Math.round)).size;
    }, start);
    await expect.poll(() => heights.evaluate(v => v.length)).toBeGreaterThan(0);
    // (one size between is proof: a busy computer draws few frames in the 0.26 s)
    if (reducedMotion === "no-preference") await expect.poll(intermediateSizes).toBeGreaterThan(0);
    else expect(await intermediateSizes()).toBe(0);
  });
}

test("two pins make a route, its name and its code", async ({page}) => {
  await page.goto("/");
  await expect(page.locator("#go")).toBeDisabled();
  await clickMap(page, 0.3, 0.3);
  await expect(card(page)).toContainText("Now click the finish.");
  await clickMap(page, 0.6, 0.6);
  await expect(card(page)).toContainText("1.00 km");
  await expect(page.locator("#go")).toBeEnabled();
  await expect(pins(page)).toHaveCount(2);
  await expect(page.getByLabel("Track name")).toHaveValue("Testtown Route");
  await expect(page.getByLabel("Start")).toHaveValue(/^Testtown, Part/);
  await expect(page.getByRole("textbox", {name: "Track code"})).toHaveValue(/^M2L2-/);
});

test("a name typed stays, emptied the places give it again", async ({page}) => {
  await page.goto("/");
  await page.getByLabel("Track name").fill("My own");
  await clickMap(page, 0.3, 0.3);
  await clickMap(page, 0.6, 0.6);
  await expect(card(page)).toContainText("1.00 km");
  await expect(page.getByLabel("Track name")).toHaveValue("My own");
  await page.getByLabel("Track name").fill("");
  await expect(page.getByLabel("Track name")).toHaveValue("Testtown Route");
});

test("a changed selection never offers the previous track's code", async ({page}) => {
  await page.goto("/");
  await clickMap(page, 0.3, 0.3);
  await clickMap(page, 0.6, 0.6);
  const code = page.getByRole("textbox", {name: "Track code"});
  await expect(code).toHaveValue(/^M2L2-/);
  const before = await code.inputValue();
  let release!: () => void;
  const ready = new Promise<void>(ok => { release = ok; });
  await page.route("**/api/code", async route => { await ready; await route.continue(); });
  try {
    await page.getByLabel("Corridor each side").fill("200");
    await expect(code).toHaveValue("");
    await expect(page.getByRole("button", {name: "Copy track code"})).toBeDisabled();
  } finally {
    release();
  }
  await expect(code).toHaveValue(/^M2L2-/);
  expect(await code.inputValue()).not.toBe(before);
});

test("a pin drags and right-click removes it", async ({page}) => {
  await page.goto("/");
  await clickMap(page, 0.3, 0.3);
  await clickMap(page, 0.6, 0.6);
  await expect(pins(page)).toHaveCount(2);
  const start = await centre(pins(page).nth(1));
  const was = await page.getByLabel("Finish").inputValue();
  await dragMouse(page, {x: start.x, y: start.y + 15}, {x: start.x - 120, y: start.y - 90});
  // (it stays where it was let go: a new position object while dragging used to put it back)
  await expect.poll(async () => Math.round((await centre(pins(page).nth(1))).x)).toBe(Math.round(start.x - 120));
  await expect(page.getByLabel("Finish")).not.toHaveValue(was);
  await pins(page).first().click({button: "right", position: {x: 12, y: 30}});
  await expect(pins(page)).toHaveCount(1);
  await expect(card(page)).toContainText("Now click the finish.");
});

test("the corridor's slider shows on the card", async ({page}) => {
  await page.goto("/");
  await clickMap(page, 0.3, 0.3);
  await clickMap(page, 0.6, 0.6);
  await expect(card(page)).toContainText("±100 m");
  await page.getByLabel("Corridor each side").fill("200");
  await expect(card(page)).toContainText("±200 m");
});

test("an existing stop can move by search, with several matches or none", async ({page}) => {
  await page.goto("/");
  await clickMap(page, 0.3, 0.3);
  await clickMap(page, 0.6, 0.6);
  await expect(card(page)).toContainText("1.00 km");
  const field = page.getByRole("textbox", {name: "Finish", exact: true});
  await field.fill("Nowhere");
  await field.press("Enter");
  const drop = page.getByTestId("search-drop");
  await expect(drop).toContainText("Nothing found");
  await field.press("Escape");
  await expect(drop).toBeHidden();
  await field.fill("Springfield");
  await field.press("Enter");
  await expect(drop.getByRole("button")).toHaveCount(2);
  await field.press("ArrowDown");
  await field.press("Enter");
  await expect(field).toHaveValue("Springfield, Massachusetts, United States");
  await expect(pins(page)).toHaveCount(2);
});

test("after two pins, map clicks add stops without an extra search field", async ({page}) => {
  await page.goto("/");
  await clickMap(page, 0.3, 0.3);
  await clickMap(page, 0.6, 0.6);
  await expect(page.getByRole("textbox", {name: "Next stop", exact: true})).toHaveCount(0);
  await expect(pins(page)).toHaveCount(2);
  await expect(page.getByLabel("Stop 1")).toBeHidden();
  await clickMap(page, .7, .5);
  await expect(pins(page)).toHaveCount(3);
  await expect(page.getByLabel("Stop 1")).toBeVisible();
  await expect(page.getByLabel("Finish", {exact: true})).not.toHaveValue("");
});

test("waypoint handles reorder the route, custom pins, track code and build together", async ({page}) => {
  await page.goto("/");
  const grips = button(page, /^Reorder waypoint /);
  await page.getByLabel("Track name").fill("River road");
  await clickMap(page, .2, .3);
  await expect(grips).toHaveCount(0);
  await button(page, "Custom pin").click();
  await clickMap(page, .43, .6);
  await clickMap(page, .6, .35);
  const [original] = await Promise.all([
    page.waitForRequest(r => r.url().endsWith("/api/route") && r.postDataJSON().points.length === 4),
    clickMap(page, .77, .55),
  ]);
  const [a, b, c, d] = original.postDataJSON().points;
  const code = page.getByRole("textbox", {name: "Track code"});
  await expect(code).toHaveValue(/^M2L8-/);
  const before = await code.inputValue();
  await expect(grips).toHaveCount(4);
  const custom = await page.getByLabel("Stop 1", {exact: true}).inputValue();
  const finish = page.getByLabel("Finish", {exact: true});
  const [request] = await Promise.all([page.waitForRequest("**/api/route"), grips.nth(1).dragTo(finish)]);
  const reordered = {points: [a, c, d, b], custom_pins: [4]};
  expect(request.postDataJSON()).toEqual(reordered);
  await expect(finish).toHaveValue(custom);
  await expect(button(page, "Custom pin #4")).toHaveAttribute("aria-pressed", "true");
  await expect(pins(page).filter({has: page.getByTestId("custom-pin")})).toHaveText("F");
  await expect(code).not.toHaveValue(before);
  await expect(code).toHaveValue(/^M2L8-/);
  const decoded = await page.request.post("/api/code", {data: {code: await code.inputValue()}});
  expect(await decoded.json()).toMatchObject({title: "River road", custom_pins: [4],
    points: reordered.points.map(p => p.map((v: number) => Number(v.toFixed(6))))});
  const [build] = await Promise.all([page.waitForRequest("**/api/build"), button(page, "Build track").click()]);
  expect(build.postDataJSON()).toMatchObject(reordered);
});

test("waypoint handles reopen a circuit only on a move and keep its new start ordinary", async ({page}) => {
  await page.goto("/");
  await button(page, "Circuit").click();
  await clickMap(page, .3, .3);
  await clickMap(page, .62, .33);
  await button(page, "Custom pin").click();
  await clickMap(page, .46, .65);
  const close = button(page, "Close circuit");
  await expect(close).toBeEnabled();
  const [closed] = await Promise.all([page.waitForRequest("**/api/route"), close.click()]);
  const [a, b, c] = closed.postDataJSON().points;
  const build = button(page, "Build track");
  await expect(build).toBeEnabled();
  const grip = button(page, "Reorder waypoint 3");
  await expect(grip).toBeVisible();
  await grip.dragTo(page.getByLabel("Track name"));
  await expect(build).toBeEnabled();
  await grip.dragTo(page.getByLabel("Pin 3", {exact: true}));
  await expect(build).toBeEnabled();
  const start = page.getByLabel("Start", {exact: true});
  const [draft] = await Promise.all([page.waitForRequest("**/api/route"), grip.dragTo(start)]);
  expect(draft.postDataJSON()).toEqual({points: [c, a, b], circuit_draft: true});
  await expect(build).toBeDisabled();
  await expect(pins(page).getByTestId("custom-pin")).toHaveCount(0);
  const [moved] = await Promise.all([page.waitForRequest("**/api/route"), button(page, "Reorder waypoint 1").dragTo(grip)]);
  expect(moved.postDataJSON()).toEqual({points: [a, b, c], circuit_draft: true});
  const [lap] = await Promise.all([page.waitForRequest("**/api/route"), close.click()]);
  expect(lap.postDataJSON()).toEqual({kind: "circuit", points: [a, b, c]});
  await expect(build).toBeEnabled();
});

test("waypoint handles drop on the pin under a stationary mouse after the list scrolls", async ({page}) => {
  await page.goto("/");
  for (let i = 0; i < 7; i++) await clickMap(page, .2 + .08 * i, .4);
  await button(page, "Custom pin").click();
  await clickMap(page, .8, .5);
  const first = button(page, "Reorder waypoint 1");
  const end = button(page, "Reorder waypoint 8");
  await expect(end).toBeInViewport();
  await expect(first).not.toBeInViewport();
  await expect(button(page, "Custom pin #8")).toHaveAttribute("aria-pressed", "true");
  const from = await centre(end);
  const top = await button(page, "Reorder waypoint 4").boundingBox();
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 80, top!.y + 4, {steps: 12});
  await expect(first).toBeInViewport({ratio: 1});
  const [up] = await Promise.all([page.waitForRequest("**/api/route"), page.mouse.up()]);
  const [newStart, ...rest] = up.postDataJSON().points;
  await expect(page.getByTestId("custom-pin")).toHaveCount(0);
  await expect(pins(page)).toHaveCount(8);

  // Moving the first row to the end must leave the new finish visible after the browser reflows the list.
  const start = await centre(first);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 80, from.y + 14, {steps: 12});
  await expect(end).toBeInViewport({ratio: 1});
  const [down] = await Promise.all([page.waitForRequest("**/api/route"), page.mouse.up()]);
  expect(down.postDataJSON().points).toEqual([...rest, newStart]);
  await expect(end).toBeInViewport({ratio: 1});
});

test("waypoint handles follow the selected pin through a scrolling list with the arrow keys", async ({page}) => {
  await page.goto("/");
  const points = Array.from({length: 7}, (_, i) => [48.5 + .01 * i, 11 + .005 * i]);
  const make = {title: "Long route", points, width: 100, custom_pins: [7]};
  const {code} = await (await page.request.post("/api/code", {data: {make}})).json();
  const field = page.getByRole("textbox", {name: "Track code"});
  await field.fill(code);
  await field.press("Enter");
  await expect(button(page, "Build track")).toBeEnabled();
  const grip = (n: number) => button(page, `Reorder waypoint ${n}`);
  await expect(grip(7)).toBeVisible();
  await grip(7).focus();
  let previous = 7;
  for (const n of [6, 5, 4, 3, 2, 3]) {
    const [request] = await Promise.all([page.waitForRequest("**/api/route"),
      page.keyboard.press(n < previous ? "ArrowUp" : "ArrowDown")]);
    expect(request.postDataJSON().custom_pins).toEqual([n]);
    await expect(grip(n)).toBeFocused();
    await expect(grip(n)).toBeInViewport({ratio: .98});
    previous = n;
  }
});

test("Clear all resets the route and re-enables automatic naming", async ({page}) => {
  await page.goto("/");
  const name = page.getByLabel("Track name");
  await name.fill("My own");
  await clickMap(page, 0.3, 0.3);
  await clickMap(page, 0.6, 0.6);
  await expect(card(page)).toContainText("1.00 km");
  await button(page, "Clear all").click();
  await expect(pins(page)).toHaveCount(0);
  await expect(name).toHaveValue("");
  await expect(card(page)).toContainText("Set a route");
  await expect(button(page, "Clear all")).toBeDisabled();
  await clickMap(page, 0.35, 0.35);
  await clickMap(page, 0.65, 0.65);
  await expect(name).toHaveValue("Testtown Route");
});

test("a track code sets the track, a wrong one says so", async ({page}) => {
  await page.goto("/");
  const {tracks} = await (await page.request.get("/api/tracks")).json();
  const code = page.getByRole("textbox", {name: "Track code"});
  await code.fill("%%% not a code");
  await code.press("Enter");
  await expect(card(page)).toContainText("Track code: not a Map2Lap track code.");
  await code.fill(tracks[0].code);
  await code.press("Enter");
  await expect(page.getByLabel("Track name")).toHaveValue(tracks[0].title);
  await expect(pins(page)).toHaveCount(2);
  await expect(card(page)).toContainText("km");
});

test("an area: drawn, resized by a corner, cleared; while there is none the map stays put", async ({page}) => {
  await page.goto("/");
  await button(page, "Area").click();
  await expect(card(page)).toContainText("Draw an area");
  await expect(page.getByText("Press and drag to draw")).toBeVisible();
  const pane = page.locator(".leaflet-map-pane");
  const before = await pane.evaluate(e => (e as HTMLElement).style.transform);
  const a = await mapPoint(page, 0.3, 0.3), b = await mapPoint(page, 0.6, 0.6);
  await dragMouse(page, a, b);
  expect(await pane.evaluate(e => (e as HTMLElement).style.transform)).toBe(before);
  await expect(card(page)).toContainText("km²");
  await expect(handles(page)).toHaveCount(4);
  await expect(page.locator("#go")).toBeEnabled();
  await expect(page.getByLabel("Track name")).toHaveValue("Testtown Area");
  const size = await card(page).innerText();
  const corner = await centre(handles(page).nth(3));
  await dragMouse(page, corner, {x: corner.x + 100, y: corner.y - 50});
  await expect.poll(() => card(page).innerText()).not.toBe(size);
  await expect.poll(async () => Math.round((await centre(handles(page).nth(3))).x)).toBe(Math.round(corner.x + 100));
  // (with an area the map moves again)
  const moved = await mapPoint(page, 0.9, 0.9);
  await dragMouse(page, moved, {x: moved.x - 40, y: moved.y - 30});
  await expect.poll(() => pane.evaluate(e => (e as HTMLElement).style.transform)).not.toBe(before);
  await button(page, "Clear area").click();
  await expect(card(page)).toContainText("Draw an area");
  await expect(handles(page)).toHaveCount(0);
  await expect(page.getByLabel("Track name")).toHaveValue("");
});

test("the track modes share one row in Route, Circuit, Area order", async ({page}) => {
  await page.goto("/");
  const modes = page.getByRole("button", {name: /^(Route|Circuit|Area)$/});
  await expect(modes).toHaveText(["Route", "Circuit", "Area"]);
  const boxes = await modes.evaluateAll(buttons => buttons.map(button => {
    const {x, y} = button.getBoundingClientRect();
    return {x, y};
  }));
  expect(boxes.map(box => box.y)).toEqual([boxes[0].y, boxes[0].y, boxes[0].y]);
  expect(boxes[0].x).toBeLessThan(boxes[1].x);
  expect(boxes[1].x).toBeLessThan(boxes[2].x);
});

test("Circuit closes a lap through its numbered pins and builds it", async ({page}) => {
  await page.addInitScript(() => localStorage.setItem("map2lap.view", JSON.stringify({c: [48.5, 11], z: 16})));
  await page.goto("/");
  await button(page, "Circuit").click();
  const close = button(page, "Close circuit");
  const previews: {kind?: string}[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/route") previews.push(request.postDataJSON());
  });
  await page.getByLabel("Track name").fill("Testtown Circuit");
  await expect(page.getByPlaceholder("Next pin: search or click the map")).toBeVisible();
  const width = page.getByLabel("Corridor each side");
  await expect(width).toBeVisible();
  await width.fill("180");
  await expect(page.getByText("Click to set pins in driving order · drag to move · right-click to remove")).toBeVisible();
  await clickMap(page, .3, .3);
  await expect(card(page)).toContainText("Now click the next pin.");
  await expect(close).toBeDisabled();
  await clickMap(page, .62, .33);
  await expect(page.getByPlaceholder("Next pin: search or click the map")).toHaveCount(0);
  await clickMap(page, .46, .65);
  await expect(pins(page).locator("span")).toHaveText(["S", "2", "3"]);
  await expect(page.getByLabel("Finish", {exact: true})).toBeHidden();
  await expect(card(page)).toContainText("2.00 km");
  await expect(button(page, "Build track")).toBeDisabled();
  await expect(page.getByTestId("lap-arrow")).toHaveCount(0);
  expect(previews.length).toBeGreaterThan(0);
  expect(previews.every(preview => preview.kind === undefined)).toBe(true);
  const line = page.locator(".leaflet-overlay-pane path").last();
  await expect(line).toBeVisible();
  const [openStart, ...openLegs] = (await line.getAttribute("d"))!.split("L");
  expect(openLegs).toHaveLength(2);
  expect(openLegs.at(-1)).not.toBe(openStart.slice(1));
  const [closed] = await Promise.all([page.waitForRequest("**/api/route"), close.click()]);
  expect(closed.postDataJSON()).toMatchObject({kind: "circuit"});
  await expect(page.getByText("Back to S · Lap 3.0 km", {exact: true})).toBeVisible();
  await expect(line).toBeVisible();
  const [start, ...legs] = (await line.getAttribute("d"))!.split("L");
  expect(legs).toHaveLength(3);
  expect(legs.at(-1)).toBe(start.slice(1));
  const arrows = page.getByTestId("lap-arrow");
  await expect(arrows.first()).toBeVisible();
  expect(await arrows.count()).toBeLessThanOrEqual(12);

  const code = page.getByRole("textbox", {name: "Track code"});
  await expect(code).toHaveValue(/^M2L2-/);
  const decoded = await (await page.request.post("/api/code", {data: {code: await code.inputValue()}})).json();
  expect(decoded).toMatchObject({kind: "circuit", width: 180});
  expect(decoded.points).toHaveLength(3);
  const [build] = await Promise.all([page.waitForResponse("**/api/build"), button(page, "Build track").click()]);
  expect(build.request().postDataJSON()).toMatchObject({kind: "circuit", width: 180});
  expect(build.ok()).toBe(true);
  await expect(card(page)).toContainText("Installed in Assetto Corsa.");
  await page.getByTestId("nav-my-tracks").click();
  await expect(page.locator("#pane-mine").getByRole("button", {name: /^Testtown Circuit\b/})).toBeVisible();
  await expect(card(page).getByText("3.00 km", {exact: true})).toBeVisible();

  await page.getByTestId("nav-new-track").click();
  await button(page, "Route").click();
  await expect(pins(page)).toHaveCount(0);
  await expect(arrows).toHaveCount(0);
  await clickMap(page, .3, .3);
  const [route] = await Promise.all([page.waitForRequest("**/api/route"), clickMap(page, .6, .6)]);
  expect(route.postDataJSON()).not.toHaveProperty("kind");
  await expect(card(page)).toContainText("1.00 km");
});

test("Custom pin explains its two connections on hover and keyboard focus without moving the form", async ({page}) => {
  await page.goto("/");
  const custom = button(page, "Custom pin");
  const tip = page.getByRole("tooltip", {name: /^Custom pin /});
  await expect(custom).toBeDisabled();
  await expect(page.getByText(/pedestrian streets.*raceways/i)).toBeHidden({timeout: 1500});
  const before = await button(page, "Clear all").boundingBox();
  await custom.hover();
  await expect(tip).toContainText(/start pin first/i);
  await expect(tip).toContainText(/to and from.*pedestrian streets.*raceways.*one-way/i);
  await expect(tip).toBeInViewport({ratio: 1});
  expect(await button(page, "Clear all").boundingBox()).toEqual(before);
  await page.getByTestId("track-name").hover();
  await expect(tip).toBeHidden();
  await clickMap(page, .3, .3);
  await custom.hover();
  await expect(tip).toBeVisible();
  await expect(tip).not.toContainText(/start pin first/i);
  await custom.click();
  await expect(tip).toBeHidden();
  await clickMap(page, .6, .6);
  await expect(custom).toHaveAttribute("aria-pressed", "false");
  await page.getByTestId("track-name").hover();
  await page.getByRole("textbox", {name: "Start", exact: true}).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(button(page, "Reorder waypoint 1")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(custom).toBeFocused();
  await expect(tip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await page.getByTestId("custom-pin").hover();
  await expect(page.locator(".leaflet-tooltip")).toContainText(/one-way/i);
});

test("Custom pin explains both directions, marks one point and can be cancelled", async ({page}) => {
  await page.goto("/");
  const custom = button(page, "Custom pin");
  await expect(custom).toBeDisabled();
  await expect(custom).toHaveAccessibleDescription(/to and from.*one-way/i);
  await expect(page.getByRole("switch", {name: /pedestrian|raceways/i})).toHaveCount(0);
  await clickMap(page, .25, .35);
  await custom.click();
  await expect(custom).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("map-hint")).toContainText("Esc");
  await page.keyboard.press("Escape");
  await expect(custom).toHaveAttribute("aria-pressed", "false");
  const [normal] = await Promise.all([page.waitForRequest("**/api/route"), clickMap(page, .45, .57)]);
  expect(normal.postDataJSON()).toEqual({points: expect.any(Array)});
  await custom.click();
  const [selected] = await Promise.all([page.waitForRequest("**/api/route"), clickMap(page, .62, .35)]);
  expect(selected.postDataJSON()).toEqual({points: expect.any(Array), custom_pins: [3]});
  await expect(custom).toHaveAttribute("aria-pressed", "false");
  const [following] = await Promise.all([page.waitForRequest("**/api/route"), clickMap(page, .8, .6)]);
  expect(following.postDataJSON()).toEqual({points: expect.any(Array), custom_pins: [3]});
  expect(following.postDataJSON().points.slice(0, 3)).toEqual(selected.postDataJSON().points);
  await expect(pins(page).getByTestId("custom-pin")).toHaveCount(1);
  await expect(button(page, "Custom pin #3")).toHaveAttribute("aria-pressed", "true");
  await custom.click();
  await button(page, "Clear all").click();
  await expect(custom).toHaveAttribute("aria-pressed", "false");
  await expect(custom).toBeDisabled();
});

test("a custom pin stays selected when dragged, renumbers on deletion and becomes ordinary at the start", async ({page}) => {
  await page.goto("/");
  const custom = button(page, "Custom pin");
  await clickMap(page, .23, .3);
  await clickMap(page, .42, .6);
  await custom.click();
  await clickMap(page, .58, .34);
  await clickMap(page, .78, .6);
  const marker = pins(page).nth(2);
  const from = await centre(marker);
  const [moved] = await Promise.all([page.waitForRequest("**/api/route"),
    dragMouse(page, from, {x: from.x + 80, y: from.y - 60})]);
  expect(moved.postDataJSON().custom_pins).toEqual([3]);
  const removeStart = () => pins(page).first().click({button: "right", position: {x: 12, y: 30}});
  const [renumbered] = await Promise.all([page.waitForRequest("**/api/route"), removeStart()]);
  expect(renumbered.postDataJSON().custom_pins).toEqual([2]);
  const [restored] = await Promise.all([page.waitForRequest("**/api/route"), removeStart()]);
  expect(restored.postDataJSON()).toEqual({points: expect.any(Array)});
  await expect(pins(page).getByTestId("custom-pin")).toHaveCount(0);
});

test("Custom pin also applies once to a searched destination", async ({page}) => {
  await page.goto("/");
  await clickMap(page, .3, .3);
  await button(page, "Custom pin").click();
  const field = page.getByRole("textbox", {name: "Finish", exact: true});
  await field.fill("Springfield");
  await field.press("Enter");
  const drop = page.getByTestId("search-drop");
  await expect(drop.getByRole("button")).toHaveCount(2);
  const [selected] = await Promise.all([page.waitForRequest("**/api/route"), drop.getByRole("button").first().click()]);
  expect(selected.postDataJSON().custom_pins).toEqual([2]);
  await expect(button(page, "Custom pin")).toHaveAttribute("aria-pressed", "false");
});

test("a seven-pin Circuit keeps its last pin, lap actions and Custom pin in view", async ({page}) => {
  await page.goto("/");
  const points = Array.from({length: 7}, (_, i) => [48.5 + .01 * i, 11 + .005 * i]);
  const make = {kind: "circuit", title: "Long lap", points, width: 100, custom_pins: [3]};
  const {code} = await (await page.request.post("/api/code", {data: {make}})).json();
  const field = page.getByRole("textbox", {name: "Track code"});
  await field.fill(code);
  await field.press("Enter");
  await expect(button(page, "Build track")).toBeEnabled();
  for (const control of [page.getByLabel("Pin 7"), button(page, "Close circuit"), button(page, "Custom pin")]) {
    // The scroll offset is rounded to a whole pixel while Chrome reports fractional input bounds.
    await expect(control).toBeInViewport({ratio: .99});
  }
});

test("changing a custom pin back restores the original Route even if its previous request finishes late", async ({page}) => {
  await page.goto("/");
  await clickMap(page, .3, .3);
  await clickMap(page, .6, .6);
  const code = page.getByRole("textbox", {name: "Track code"});
  await expect(code).toHaveValue(/^M2L2-/);
  const original = await code.inputValue();
  const badge = button(page, "Custom pin #2");
  const delayed = Promise.withResolvers<void>();
  await page.route("**/api/route", async route => {
    if (!route.request().postDataJSON().custom_pins) return route.continue();
    await delayed.promise;
    await route.fulfill({status: 400, json: {error: "No connection on the old network"}});
  });
  const [mixed] = await Promise.all([page.waitForRequest("**/api/route"), badge.click()]);
  expect(mixed.postDataJSON()).toEqual({points: expect.any(Array), custom_pins: [2]});
  await expect(button(page, "Build track")).toBeDisabled();
  const [restored] = await Promise.all([page.waitForRequest("**/api/route"), badge.click()]);
  expect(restored.postDataJSON()).toEqual({points: mixed.postDataJSON().points});
  await expect(card(page)).toContainText("1.00 km");
  const finished = page.waitForResponse(response => response.request() === mixed);
  delayed.resolve();
  await (await finished).finished();
  await expect(code).toHaveValue(original);
  await expect(card(page)).toContainText("1.00 km");
  await expect(button(page, "Build track")).toBeEnabled();
});

test("custom pins reopen a lap and survive sharing, building and rebuilding", async ({page, backend}) => {
  await page.goto("/");
  await button(page, "Circuit").click();
  await page.getByLabel("Track name").fill("Lake Street");
  await clickMap(page, .3, .3);
  await clickMap(page, .6, .6);
  await clickMap(page, .7, .3);
  const close = button(page, "Close circuit");
  await close.click();
  const build = button(page, "Build track");
  await expect(build).toBeEnabled();
  const custom = button(page, "Custom pin");
  await custom.click();
  await expect(build).toBeEnabled();
  await custom.click();
  const [draft] = await Promise.all([page.waitForRequest("**/api/route"), button(page, "Custom pin #2").click()]);
  expect(draft.postDataJSON()).toMatchObject({custom_pins: [2], circuit_draft: true});
  await expect(build).toBeDisabled();
  await expect(close).toBeEnabled();
  const [combined] = await Promise.all([page.waitForRequest("**/api/route"), button(page, "Custom pin #3").click()]);
  const routing = {custom_pins: [2, 3]};
  expect(combined.postDataJSON()).toMatchObject(routing);
  const [lap] = await Promise.all([page.waitForRequest("**/api/route"), close.click()]);
  expect(lap.postDataJSON()).toMatchObject({...routing, kind: "circuit"});
  const code = page.getByRole("textbox", {name: "Track code"});
  await expect(code).toHaveValue(/^M2L8-/);
  const saved = await code.inputValue();
  await button(page, "Area").click();
  await expect(custom).toBeHidden();
  await page.reload();
  await code.fill(saved);
  await code.press("Enter");
  await expect(pins(page).getByTestId("custom-pin")).toHaveCount(2);
  await expect(pins(page).locator("span")).toHaveText(["S", "2", "3"]);
  await expect(build).toBeEnabled();
  const [sent] = await Promise.all([page.waitForRequest("**/api/build"), build.click()]);
  expect(sent.postDataJSON()).toMatchObject(routing);
  await expect(card(page)).toContainText("Installed in Assetto Corsa.");
  await page.getByTestId("nav-my-tracks").click();
  await page.locator("#pane-mine").getByRole("button").filter({hasText: "Lake Street"}).click();
  await page.locator("#go").click();
  await expect.poll(async () => (await backend.calls()).filter(call => call[0] === "routing")).toEqual([
    ["routing", "lake_street", [2, 3]], ["routing", "lake_street", [2, 3]],
  ]);
});

test("a legacy whole-route code keeps its settings until pin editing and cannot affect a new route", async ({page}) => {
  await page.goto("/");
  const make = {points: [[48.5, 11], [48.51, 11.02]], width: 100, pedestrian_roads: true};
  const {code} = await (await page.request.post("/api/code", {data: {make}})).json();
  const field = page.getByRole("textbox", {name: "Track code"});
  await field.fill(code);
  const [legacy] = await Promise.all([page.waitForRequest("**/api/route"), field.press("Enter")]);
  expect(legacy.postDataJSON()).toEqual({points: make.points, pedestrian_roads: true});
  await expect(field).toHaveValue(/^M2L7-/);
  await expect(page.getByText(/whole route/i)).toBeVisible();
  await button(page, "Clear all").click();
  await clickMap(page, .3, .3);
  const [fresh] = await Promise.all([page.waitForRequest("**/api/route"), clickMap(page, .6, .6)]);
  expect(fresh.postDataJSON()).toEqual({points: expect.any(Array)});
});

test("a Circuit track code restores the lap in Circuit mode", async ({page}) => {
  await page.goto("/");
  const make = {kind: "circuit", title: "Saved lap", points: [[48.5, 11], [48.51, 11], [48.51, 11.02]], width: 100};
  const {code} = await (await page.request.post("/api/code", {data: {make}})).json();
  const field = page.getByRole("textbox", {name: "Track code"});
  await field.fill(code);
  await field.press("Enter");
  await expect(page.getByLabel("Track name")).toHaveValue(make.title);
  await expect(pins(page).locator("span")).toHaveText(["S", "2", "3"]);
  await expect(page.getByText("Back to S · Lap 3.0 km", {exact: true})).toBeVisible();
});

test("Circuit fits a pasted lap and a saved lap across the antimeridian", async ({page}) => {
  const points = [[-16.8, 179.9975], [-16.8, -179.999]];
  const coords = [points[0], points[1], [-16.799, -179.994], [-16.799, 179.996], points[0]];
  const title = "Antimeridian Circuit";
  await page.addInitScript(() => localStorage.setItem("map2lap.view", JSON.stringify({c: [-16.8, -179], z: 7})));
  await page.route("**/api/route", route => route.fulfill({json: {coords, length_m: 2400}}));
  await page.route("**/api/tracks", async route => {
    const response = await route.fetch();
    const listing = await response.json();
    Object.assign(listing.tracks.find((track: {name: string}) => track.name === "alpha"),
                  {kind: "circuit", title, points, line: coords, length_m: 2400});
    await route.fulfill({response, json: listing});
  });
  await page.goto("/");
  const {code} = await (await page.request.post("/api/code", {data: {make: {kind: "circuit", title, points, width: 100}}})).json();
  const field = page.getByRole("textbox", {name: "Track code"});
  await field.fill(code);
  const routed = page.waitForRequest(request => new URL(request.url()).pathname === "/api/route" && request.postDataJSON().kind === "circuit");
  await field.press("Enter");
  const sent = (await routed).postDataJSON();
  expect(sent.kind).toBe("circuit");
  expect(sent.points.map((point: number[]) => point.map(value => Number(value.toFixed(6))))).toEqual(points);
  await expect(page.getByText("Back to S · Lap 2.4 km", {exact: true})).toBeVisible();

  const map = (await page.locator(".leaflet-container").boundingBox())!;
  const paths = page.locator(".leaflet-overlay-pane path");
  const view = () => page.evaluate(() => JSON.parse(localStorage.getItem("map2lap.view")!) as {c: {lng: number}; z: number});
  await expect.poll(async () => (await view()).z).toBeGreaterThan(13);
  expect((await view()).c.lng).toBeLessThan(-179);
  await expect(pins(page)).toHaveCount(2);
  await expect(paths).toHaveCount(2);
  const a = await centre(pins(page).first()), b = await centre(pins(page).last());
  expect(a.x).toBeGreaterThan(map.x);
  expect(b.x).toBeGreaterThan(a.x);
  expect(b.x).toBeLessThan(map.x + map.width);

  const contained = async () => {
    const boxes = await paths.evaluateAll(paths => paths.map(path => {
      const {left, right} = path.getBoundingClientRect();
      return {left, right};
    }));
    return boxes.length > 0 && boxes.every(box => box.left > map.x && box.right < map.x + map.width);
  };
  await expect.poll(contained).toBe(true);
  const arrow = await centre(page.getByTestId("lap-arrow").first());
  expect(arrow.x).toBeGreaterThan(a.x);
  expect(arrow.x).toBeLessThan(b.x);

  await page.reload();
  await page.getByTestId("nav-my-tracks").click();
  await page.locator("#pane-mine").getByRole("button", {name: /^Antimeridian Circuit\b/}).click();
  await expect(card(page).getByText("2.40 km", {exact: true})).toBeVisible();
  await expect.poll(async () => (await view()).z).toBeGreaterThan(13);
  expect((await view()).c.lng).toBeLessThan(-179);
  await expect(paths).toHaveCount(1);
  await expect.poll(contained).toBe(true);
});

test("Circuit shows a lap refusal in the status card", async ({page}) => {
  await page.goto("/");
  const error = "At pin 2 the car would have to turn around: put it on the through road.";
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/route", async route => {
    if (route.request().postDataJSON().kind !== "circuit") return route.continue();
    await ready;
    await route.fulfill({status: 400, json: {error}});
  });
  await button(page, "Circuit").click();
  await clickMap(page, .3, .3);
  await clickMap(page, .6, .6);
  await expect(card(page)).toContainText("1.00 km");
  const line = page.locator(".leaflet-overlay-pane path").last();
  await expect(line).toBeVisible();
  const open = await line.getAttribute("d");
  try {
    await button(page, "Close circuit").click();
    await expect(page.getByText("Back to S", {exact: true})).toBeVisible();
    await expect(button(page, "Build track")).toBeDisabled();
  } finally {
    release();
  }
  await expect(card(page)).toContainText(`Circuit: ${error}`);
  await expect(line).toHaveAttribute("d", open!);
  await expect(button(page, "Build track")).toBeDisabled();
  await clickMap(page, .68, .35);
  await expect(card(page)).toContainText("2.00 km");
  await expect(button(page, "Close circuit")).toBeEnabled();
});
