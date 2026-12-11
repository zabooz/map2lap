// Build settings, the resulting track and the live build log.
import {card, clickMap, expect, openEditor, test} from "./fixtures";
import {deleteTree, meshes, saved, saveTrack, stored, treeCount} from "./edit-helpers";

test("inferred sidewalks can be switched off for the build and its track code", async ({page}) => {
  await page.goto("/");
  const toggle = page.getByRole("switch", {name: "Infer missing sidewalks"});
  await expect(toggle).toBeChecked();
  await toggle.click();
  await page.getByLabel("Track name").fill("Mapped sidewalks");
  await clickMap(page, .3, .3);
  await clickMap(page, .6, .6);
  await expect(page.getByRole("textbox", {name: "Track code"})).toHaveValue(/^M2L6-/);
  const request = page.waitForRequest(r => r.url().endsWith("/api/build"));
  await page.locator("#go").click();
  expect((await request).postDataJSON().infer_sidewalks).toBe(false);
});

test("new builds start at 2 m tree spacing with half-metre steps from Original to 20 m", async ({page}) => {
  await page.goto("/");
  const spacing = page.getByRole("slider", {name: "Build tree minimum spacing"});
  await expect(spacing).toHaveValue("2");
  await spacing.focus();
  for (const value of ["1.5", "1", "0.5", "0"]) {
    await spacing.press("ArrowLeft");
    await expect(spacing).toHaveValue(value);
  }
  await expect(page.getByTestId("build-options")).toContainText("Original");
  await spacing.press("End");
  await expect(spacing).toHaveValue("20");
  await spacing.press("ArrowRight");
  await expect(spacing).toHaveValue("20");
});

test("AI line can be deferred at build time and calculated later in the Editor", async ({page}) => {
  await page.goto("/");
  const toggle = page.getByRole("switch", {name: "AI line", exact: true});
  await expect(toggle).toHaveAccessibleDescription("Generate AI line now or later in the Editor.");
  await expect(toggle).toBeChecked();
  await page.getByRole("button", {name: "Area", exact: true}).click();
  await expect(toggle).toHaveCount(0);
  await page.getByRole("button", {name: "Circuit", exact: true}).click();
  await expect(toggle).toBeChecked();
  await page.getByRole("button", {name: "Route", exact: true}).click();
  await toggle.click();
  await page.getByLabel("Track name").fill("Deferred");
  await clickMap(page, .3, .3);
  await clickMap(page, .6, .6);
  await expect(page.getByRole("textbox", {name: "Track code"})).toHaveValue(/^M2L5-/);
  const steps = card(page).getByRole("list", {name: "Build steps"});
  const skipped = steps.getByRole("listitem", {name: "Generating AI line, Skipped"});
  await expect(skipped).toContainText("Skipped");
  await expect(skipped.locator("svg")).toBeVisible();
  await expect(steps.getByRole("listitem")).toHaveCount(8);
  const requested = page.waitForRequest(r => r.url().endsWith("/api/build"));
  await page.locator("#go").click();
  expect((await requested).postDataJSON().generate_ai_line).toBe(false);
  await expect(card(page)).toContainText("Installed in Assetto Corsa.");
  await expect(steps.getByRole("listitem", {name: /Complete/})).toHaveCount(7);
  await expect(skipped).toContainText("Skipped");
  const completedTick = steps.getByRole("listitem", {name: /Complete/}).first().locator("svg");
  await expect(skipped.locator("svg")).toHaveCSS("color", await completedTick.evaluate(el => getComputedStyle(el).color));
  await page.getByTestId("nav-my-tracks").click();
  await page.locator("#pane-mine").getByRole("button").filter({hasText: "Deferred"}).click();
  await expect(toggle).not.toBeChecked();

  await openEditor(page, "deferred");
  await page.getByRole("button", {name: "Move line", exact: true}).click();
  await expect(page.locator("#edit-ai-line-set")).toContainText("No AI line is installed");
  await page.getByRole("button", {name: "Recalculate AI line"}).click();
  await expect(page.getByText("AI line updated", {exact: true})).toBeVisible();
  expect((await page.request.get("/__test/fast-lane?name=deferred")).ok()).toBe(true);
});

test("Auto-Stitch starts off, joins the track code and the build, and a rebuild keeps it", async ({page, backend}) => {
  await page.goto("/");
  const toggle = page.getByTestId("build-options").getByRole("switch", {name: "Auto-Stitch"});
  await expect(toggle).toHaveAccessibleDescription("Experimental. Smooths bridge and tunnel joins.");
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await page.getByLabel("Track name").fill("Stitched");
  await clickMap(page, .3, .3);
  await clickMap(page, .6, .6);
  const row = card(page).locator("dl > div").filter({has: page.getByText("Auto-Stitch", {exact: true})});
  await expect(row.locator("dd")).toHaveText("On");
  const steps = card(page).getByRole("list", {name: "Build steps"});
  const routeSteps = ["Calculating route", "Downloading map data", "Building road tiles", "Terrain, trees & buildings",
    "Distant terrain", "Writing track file", "Generating AI line", "Cleaning up"];
  await expect(steps.getByRole("listitem", {name: /Waiting/})).toHaveText(routeSteps);
  await expect(page.getByRole("textbox", {name: "Track code"})).toHaveValue(/^M2L4-/);
  const requested = page.waitForRequest(r => r.url().endsWith("/api/build"));
  await page.locator("#go").click();
  expect((await requested).postDataJSON()).toMatchObject({auto_stitch: true});
  await expect.poll(backend.calls).toContainEqual(["auto_stitch", "stitched", true]);
  await expect(card(page)).toContainText("Installed in Assetto Corsa.");
  await expect(steps.getByRole("listitem", {name: /Complete/})).toHaveText(routeSteps);
  await expect(row.locator("dd")).toHaveText("On");

  await page.getByTestId("nav-my-tracks").click();
  await page.locator("#pane-mine").getByRole("button").filter({hasText: "Stitched"}).click();
  await expect(toggle).toBeChecked();
  const rebuilt = page.waitForRequest(r => r.url().endsWith("/api/rebuild"));
  await page.locator("#go").click();
  expect((await rebuilt).postDataJSON()).toMatchObject({auto_stitch: true});
});

test("the running area keeps its five steps and selected options when the page reopens", async ({page}) => {
  const plan = {title: "Forest", phases: ["tiles", "scenery", "distant", "kn5", "clean"],
    options: {terrain_cell_m: 1, ground_quality: "hd", parked_cars: false, tree_spacing_m: 4, auto_stitch: false}};
  let state = "running";
  await page.route("**/api/status", route => route.fulfill({json: {state, plan, started: 1,
    progress: {phase: "scenery", done: 2, total: 5, step: 2, steps: 5}}}));
  await page.goto("/");
  const steps = card(page).getByRole("list", {name: "Build steps"});
  await expect(steps.getByRole("listitem")).toHaveCount(5);
  await expect(steps.getByRole("listitem", {name: /Complete/})).toHaveText("Building road tiles");
  await expect(steps.locator('[aria-current="step"]')).toHaveText("Terrain, trees & buildings");
  await expect(steps.getByRole("listitem", {name: /Waiting/})).toHaveCount(3);
  await expect(card(page).getByRole("heading", {name: "Forest"})).toBeVisible();
  await expect(card(page)).toContainText("Min. 4 m");
  state = "stopped";
  await expect(card(page)).toContainText("Build stopped");
  await expect(steps.getByRole("listitem", {name: /Stopped/})).toHaveCount(1);
  await expect(steps.getByRole("listitem", {name: /Complete/})).toHaveCount(1);
  await expect(steps.locator('[aria-current="step"]')).toHaveCount(0);
});

test("the rebuild API uses the requested corridor and retains it in the rebuilt track", async ({page, backend}) => {
  const response = await page.request.post('/api/rebuild', {data: {name: 'alpha', width: 200}});
  expect(response.ok()).toBe(true);
  expect(await backend.calls()).toContainEqual(['corridor', 'alpha', 200]);
  await expect.poll(async () => (await (await page.request.get('/api/status')).json()).state).toBe('done');
  const result = await (await page.request.get('/api/tracks')).json();
  expect(result.tracks.find((t: {name: string}) => t.name === 'alpha').width).toBe(200);
});

test("terrain toggle follows codes, builds and rebuilds while the log remains accessible", async ({page, backend}) => {
  let allowDone = false;
  await page.route("**/api/status", async route => {
    const response = await route.fetch();
    const status = await response.json();
    if (!allowDone && status.state === "done") status.state = "running";
    await route.fulfill({response, json: status});
  });
  await page.goto("/");
  const workspace = page.getByTestId("workspace-panel");
  const options = workspace.getByTestId("build-options");
  const heading = options.getByTestId("build-options-title");
  await expect(heading).toHaveRole("heading");
  await expect(heading).toHaveText("Build options");
  await expect(options).toHaveCSS("border-top-width", "0px");
  const log = page.getByTestId("track-details").getByTestId("build-log");
  await expect(log).toBeVisible();
  await expect(log).toHaveCSS("border-style", "solid");
  const toggle = options.getByRole("switch", {name: "1 m terrain grid"});
  await expect(toggle).not.toBeChecked();
  const panel = (await options.boundingBox())!;
  expect(panel.width).toBeGreaterThanOrEqual(340);
  const build = workspace.getByTestId("build-action");
  const gap = (await build.boundingBox())!.y - (panel.y + panel.height);
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThan((await build.boundingBox())!.height);

  await page.getByRole("switch", {name: "HD ground textures"}).click();
  await toggle.click();
  await page.getByRole("switch", {name: "Parked cars", exact: true}).click();
  await page.getByRole("slider", {name: "Build tree minimum spacing"}).fill("5.5");
  await page.getByLabel("Track name").fill("Grid trial");
  await page.getByRole("slider", {name: "Corridor each side"}).fill("150");
  await clickMap(page, .3, .3);
  await clickMap(page, .6, .6);
  for (const [label, value] of [["Terrain grid", "1 m"], ["Ground textures", "HD"], ["Parked cars", "Off"], ["Tree spacing", "Min. 5.5 m"]]) {
    const row = card(page).locator("dl > div").filter({has: page.getByText(label, {exact: true})});
    await expect(row.locator("dd")).toHaveText(value);
  }
  const code = page.getByRole("textbox", {name: "Track code"});
  await expect(code).toHaveValue(/^M2L3-/);
  const decoded = await page.request.post("/api/code", {data: {code: await code.inputValue()}});
  expect(await decoded.json()).toMatchObject({terrain_cell_m: 1, parked_cars: false, tree_spacing_m: 5.5, ground_quality: "hd"});
  const requested = page.waitForRequest(r => r.url().endsWith("/api/build"));
  await page.locator("#go").click();
  expect((await requested).postDataJSON()).toMatchObject({terrain_cell_m: 1, parked_cars: false, tree_spacing_m: 5.5, ground_quality: "hd"});
  await expect(log).toBeFocused();
  await expect(log).toContainText("Terrain grid: 1 m");
  await expect(toggle).toBeDisabled();
  await expect(page.getByRole("switch", {name: "HD ground textures"})).toBeDisabled();
  await expect(page.locator("#go")).toHaveText("Stop build");
  await expect(card(page)).toContainText("±150 m");
  allowDone = true;
  await expect(card(page)).toContainText("Installed in Assetto Corsa.");
  await expect(toggle).toBeEnabled();

  await page.getByTestId("nav-my-tracks").click();
  await page.locator("#pane-mine").getByRole("button").filter({hasText: "Grid trial"}).click();
  await expect(toggle).toBeChecked();
  await expect(page.getByRole("switch", {name: "HD ground textures"})).toBeChecked();
  await expect(page.getByRole("switch", {name: "Parked cars", exact: true})).not.toBeChecked();
  await expect(page.getByRole("slider", {name: "Build tree minimum spacing"})).toHaveValue("5.5");
  await page.getByRole("slider", {name: "Corridor each side", exact: true}).fill("200");
  await expect(card(page).getByText("±200 m", {exact: true})).toBeVisible();
  await toggle.click();
  const rebuilt = page.waitForRequest(r => r.url().endsWith("/api/rebuild"));
  await page.locator("#go").click();
  expect((await rebuilt).postDataJSON()).toMatchObject({terrain_cell_m: 2, width: 200, ground_quality: "hd"});
  await expect.poll(backend.calls).toContainEqual(["scenery", "grid_trial", false, 5.5]);
  await expect.poll(backend.calls).toContainEqual(["terrain", "grid_trial", 2]);
  await expect.poll(backend.calls).toContainEqual(["corridor", "grid_trial", 200]);
  await expect(card(page)).toContainText("Installed in Assetto Corsa.");
});

test("My tracks shares space between the list and build controls; Official has no build controls", async ({page}) => {
  await page.setViewportSize({width: 1500, height: 1280});
  await page.goto('/');
  await page.getByTestId('nav-my-tracks').click();
  await page.locator('#pane-mine button', {hasText: 'Alpha Test'}).click();
  const list = (await page.locator('#pane-mine').boundingBox())!;
  const panel = (await page.getByTestId('build-options').boundingBox())!;
  expect(list.height).toBeGreaterThan(panel.height);
  expect(panel.y).toBeGreaterThanOrEqual(list.y + list.height);
   await page.getByRole('button', {name: 'Map2Lap', exact: true}).click();
  await expect(page.getByTestId('build-options')).toHaveCount(0);
  await expect(page.getByTestId('build-log')).toHaveCount(0);
  await expect(page.getByRole('button', {name: 'Build as copy', exact: true})).toHaveCount(0);
   await expect(page.locator('#go')).toHaveCount(0);
});

test("Editor tree spacing cannot restore trees removed during the build", async ({page, backend}) => {
  const distance = async () => (await stored(page) as Awaited<ReturnType<typeof stored>> & {tree_spacing?: {distance: number}}).tree_spacing?.distance;
  await backend.post("/__test/rebuild", {name: "alpha", title: "Sparse build", tree_spacing_m: 5,
    tree_positions: [[40, -200], [128, -130], [130, -130]]});
  expect(await treeCount(page)).toBe(2);
  await openEditor(page);
  await page.getByRole("tab", {name: "Properties", exact: true}).click();
  await expect(page.getByText("Trees: 2", {exact: true})).toBeVisible();
  const slider = page.getByRole("slider", {name: "Tree minimum spacing", exact: true});
  await slider.fill("100");
  await slider.dispatchEvent("pointerup");
  await expect.poll(distance).toBe(100);
  await saved(page);
  await slider.fill("0");
  await slider.dispatchEvent("pointerup");
  await expect.poll(distance).toBe(0);
  await saved(page);
  await expect(page.getByText("Trees: 2", {exact: true})).toBeVisible();
  await saveTrack(page);
  await expect(page.locator("#edit-saved")).toHaveText(/^Saved \d/);
  expect(await treeCount(page)).toBe(2);
});

test("pasting a 1 m code selects 1 m and an older code resets it to 2 m", async ({page}) => {
  await page.goto("/");
  const toggle = page.getByRole("switch", {name: "1 m terrain grid"});
  const info = {title: "Shared grid", points: [[46, 14], [46.01, 14.01]], width: 100};
  for (const terrain_cell_m of [1, 2]) {
    const made = await page.request.post("/api/code", {data: {make: {...info, ...(terrain_cell_m === 1 ? {terrain_cell_m, ground_quality: "hd"} : {})}}});
    await page.getByRole("textbox", {name: "Track code"}).fill((await made.json()).code);
    await page.getByRole("textbox", {name: "Track code"}).press("Enter");
    await expect(toggle).toBeChecked({checked: terrain_cell_m === 1});
    await expect(page.getByRole("switch", {name: "HD ground textures"})).toBeChecked({checked: terrain_cell_m === 1});
  }
});

test("the Editor loads and saves a split 1 m terrain tile without dropping its geometry", async ({page, backend}) => {
  await backend.post("/__test/rebuild", {name: "alpha", title: "Fine terrain", terrain_cell_m: 1});
  await openEditor(page);
  const geometry = async () => {
    const data = await (await page.request.get("/api/editor/alpha/index")).json();
    return data.meshes.filter((m: {name: string}) => /^1ROAD_ground_0_0(?:_\d+)?$/.test(m.name))
      .map((m: {name: string; vertices: number; indices: number}) => [m.name, m.vertices, m.indices]);
  };
  const before = await geometry();
  const beforeInstalled = await meshes(page);
  expect(before.length).toBeGreaterThan(1);
  expect(before.reduce((sum: number, m: [string, number, number]) => sum + m[2], 0)).toBe(256 * 256 * 6);
  await deleteTree(page);
  await saved(page);
  await saveTrack(page);
  await expect(page.locator("#edit-saved")).toHaveText(/^Saved \d/);
  expect(await geometry()).toEqual(before);
  const afterInstalled = await meshes(page);
  for (const [name, faces] of Object.entries(beforeInstalled)) {
    if (name.startsWith("1ROAD_ground_0_0")) expect(afterInstalled[name]).toBe(faces);
  }
  await page.reload();
  await expect(page.locator("#edit-status")).toHaveText(/\d+ parts loaded/);
  expect(await geometry()).toEqual(before);
});
