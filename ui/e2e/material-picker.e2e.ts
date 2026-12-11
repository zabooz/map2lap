import * as THREE from "three";
import {centre, expect, openEditor, scene, test} from "./fixtures";
import {saved, saveTrack} from "./edit-helpers";

const image = {name: "ground.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVQIHWP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC", "base64")};

test("appearance and ground Edit open the same searchable material picker; Escape keeps the selection", async ({page, backend}) => {
  await backend.post("/__test/rebuild", {name: "alpha", title: "Alpha Test", ground_material: "gc_shrub", trees: false});
  await openEditor(page);
  const at = await centre(scene(page));
  await page.mouse.click(at.x, at.y);
  const panel = page.getByRole("complementary", {name: "Inspector"});
  await expect(panel.locator("#inspect-selection")).toContainText("Shrubland");
  const thumbnail = panel.getByRole("img", {name: "Selected texture"});
  const originalThumbnail = await thumbnail.getAttribute("src");
  const originalBytes = await (await page.request.get(originalThumbnail!)).body();
  await panel.getByRole("button", {name: "Change texture…"}).click();
  const picker = page.getByRole("dialog", {name: "Asset library"});
  await expect(picker).toBeVisible();
  await expect(picker).toContainText("Shrubland");
  await picker.getByLabel("Search textures").fill("hello");
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(panel.locator("#inspect-selection")).toContainText("Shrubland");
  await page.mouse.click(at.x, at.y, {button: "right"});
  await page.getByRole("menuitem", {name: "Edit…"}).click();
  await expect(picker).toBeVisible();
  await expect(picker.getByLabel("Search textures")).toHaveValue("hello");
  await picker.getByLabel("Search textures").fill("");
  await picker.getByLabel('Texture file').setInputFiles(image);
  const importer = page.getByRole("dialog", {name: "Import texture"});
  await importer.getByLabel("Name", {exact: true}).fill("Test ground");
  await importer.getByRole("button", {name: "Add to library", exact: true}).click();
  await expect(importer).toBeHidden();
  await expect(picker.getByRole("img", {name: "Texture preview", exact: true})).toBeVisible();
  await page.screenshot({path: test.info().outputPath("material-picker.png")});
  await picker.getByRole("button", {name: "Apply", exact: true}).click();
  await expect(picker).toBeHidden();
  await saved(page);
  await expect(page.locator("#edit-paints")).toContainText("1 material change");
  await expect(panel.locator("#inspect-selection")).toContainText("Shrubland");
  await expect(thumbnail).not.toHaveAttribute("src", originalThumbnail!);
  const firstThumbnail = (await thumbnail.getAttribute("src"))!;
  const appliedBytes = await (await page.request.get(firstThumbnail)).body();
  expect(appliedBytes.equals(originalBytes)).toBe(false);
  await scene(page).focus();
  await page.keyboard.press("Control+z"); await saved(page);
  await expect(thumbnail).toHaveAttribute("src", originalThumbnail!);
  await page.keyboard.press("Control+Shift+z"); await saved(page);
  await expect(thumbnail).toHaveAttribute("src", firstThumbnail);
  await panel.getByRole("button", {name: "Change texture…"}).click();
  await picker.getByLabel('Texture file').setInputFiles({name: "blue.png", mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC", "base64")});
  await importer.getByRole("button", {name: "Add to library", exact: true}).click();
  await picker.getByRole("button", {name: "Apply", exact: true}).click();
  await expect(picker).toBeHidden();
  await expect(thumbnail).not.toHaveAttribute("src", firstThumbnail);
  const secondBytes = await (await page.request.get((await thumbnail.getAttribute("src"))!)).body();
  expect(secondBytes.equals(appliedBytes)).toBe(false);
});

test("Selection shows object facts and options; Details keeps selected mesh diagnostics", async ({page}) => {
  await openEditor(page);
  const at = await centre(scene(page));
  await page.mouse.click(at.x, at.y);
  const panel = page.getByRole("complementary", {name: "Inspector"});
  await expect(panel.getByRole("tab", {name: "Selection", exact: true})).toHaveAttribute("aria-selected", "true");
  await expect(panel.locator("#inspect-pointer")).toHaveCount(0);
  await expect(panel.locator("#inspect-selection")).toContainText("Physics");
  await panel.getByRole("tab", {name: "Details", exact: true}).click();
  await expect(panel.locator("#inspect-pointer")).toHaveCount(0);
  await expect(panel.getByText("Selected mesh details", {exact: true})).toBeVisible();
  await panel.getByRole("tab", {name: "Selection", exact: true}).click();
  await expect(panel.locator("#inspect-selection")).toContainText("Asphalt");
  await expect(panel.getByText("Browse library", {exact: true})).toHaveCount(0);
  await page.screenshot({path: test.info().outputPath("properties-panel.png")});
});

test("asphalt can use an imported material without changing its driving surface", async ({page, backend}) => {
  await backend.post("/__test/rebuild", {name: "alpha", title: "Alpha Test", ai_moves: true, trees: false});
  const url = "/api/editor/alpha/ai-line";
  expect((await (await page.request.post(url + "/recalculate", {data: {}})).json()).status).toBe("ready");
  const installed = () => page.request.get("/__test/fast-lane?name=alpha").then(r => r.body());
  const before = await installed();
  let recalculations = 0;
  page.on("request", r => { if (r.url().endsWith(url + "/recalculate")) recalculations++; });
  await openEditor(page);
  const recalculate = page.getByRole("button", {name: "Recalculate AI line"});
  await expect(recalculate).toBeDisabled();
  const at = await centre(scene(page));
  await page.mouse.click(at.x, at.y, {button: "right"});
  await page.getByRole("menuitem", {name: "Edit…"}).click();
  const picker = page.getByRole("dialog", {name: "Asset library"});
  await expect(picker).toContainText("Asphalt");
  await picker.getByLabel('Texture file').setInputFiles(image);
  const importer = page.getByRole("dialog", {name: "Import texture"});
  await importer.getByRole("button", {name: "Add to library", exact: true}).click();
  await picker.getByRole("button", {name: "Apply", exact: true}).click();
  await expect(picker).toBeHidden();
  await saved(page);
  await expect(recalculate).toBeDisabled();
  const index = await (await page.request.get("/api/editor/alpha/index")).json() as {meshes: {name: string}[]};
  expect(index.meshes.some(m => m.name === "1ROAD_ground_0_0")).toBe(true);
  await saveTrack(page);
  await expect(page.locator("#edit-saved")).toHaveText(/^Saved /);
  expect((await (await page.request.get(url)).json()).validity).toBe("ready");
  expect(await installed()).toEqual(before);
  expect(recalculations).toBe(0);
  await page.route("**/api/editor/alpha/paint-asset/*", route => route.fulfill({status: 400, body: "temporarily unavailable"}));
  await page.reload();
  await expect(page.locator("#edit-status")).toHaveText(/\d+ parts loaded/);
  await expect(page.locator("#edit-view-failed")).toBeVisible();     // (a toast: no Details tab to open first)

});

test("a ground selection of more than 64 tiles has no limit before Apply", async ({page}) => {
  await page.route("**/api/editor/alpha/surface?**", async route => {
    const response = await route.fetch();
    const data = await response.json() as {tiles: {tile: number[]; mask: string}[]};
    data.tiles = Array.from({length: 65}, (_, i) => ({...data.tiles[0], tile: [i, 0]}));
    await route.fulfill({response, json: data});
  });
  await openEditor(page);
  const at = await centre(scene(page));
  await page.mouse.click(at.x, at.y);
  await page.locator("#inspect-options").getByRole("button", {name: "Change texture…"}).click();
  const picker = page.getByRole("dialog", {name: "Asset library"});
  await expect(picker).toContainText("Appearance changes only");
  await expect(picker).not.toContainText("at most 64");
});

test("a road verge takes a library colour, Undo restores it, and Save writes the recoloured strip", async ({page, backend}) => {
  await backend.post("/__test/rebuild", {name: "alpha", title: "Alpha Test", verge: true, trees: false});
  await openEditor(page);
  const mid = await centre(scene(page)), at = {x: mid.x + 130, y: mid.y};
  await page.mouse.click(at.x, at.y);
  await expect(page.locator("#edit-surface")).toContainText("Road verge");
  await page.locator("#edit-select-texture").click();
  const picker = page.getByRole("dialog", {name: "Asset library"});
  await expect(picker).toContainText("Apply to: Road verge");
  await picker.getByLabel("Texture file").setInputFiles(image);
  const importer = page.getByRole("dialog", {name: "Import texture"});
  await importer.getByLabel("Name", {exact: true}).fill("Verge sample");
  await importer.getByRole("button", {name: "Add to library", exact: true}).click();
  await picker.getByRole("button", {name: "Apply", exact: true}).click();
  await expect(picker).toBeHidden();
  await expect(async () => {
    await page.mouse.click(at.x, at.y);
    await expect(page.locator("#inspect-appearance")).toContainText("map2lap_verge_", {timeout: 800});
  }).toPass({timeout: 10000});
  const index = async () => (await page.request.get("/api/editor/alpha/copies")).json();
  await expect.poll(async () => (await index()).meshes[0]?.verge_source).toEqual({mesh: "nocol_road_edge_dirt_0_0", faces: [[0, 2]]});
  await page.getByRole("button", {name: /Undo/}).click(); await saved(page);
  await expect.poll(async () => (await index()).meshes.length).toBe(0);
  await page.getByRole("button", {name: /Redo/}).click(); await saved(page);
  await page.reload();
  await expect(page.locator("#edit-status")).toHaveText(/\d+ parts loaded/);
  await page.mouse.click(at.x, at.y);
  await expect(page.locator("#edit-surface")).toContainText("Road verge");
  await expect(page.locator("#inspect-appearance")).toContainText("map2lap_verge_");
  await page.locator("#edit-save").click();
  await page.locator("#save-dialog").getByRole("button", {name: "Overwrite", exact: true}).click();
  await expect(page.locator("#edit-saved")).toHaveText(/^Saved /);
  const meshes = await (await page.request.get("/__test/meshes?name=alpha")).json();
  expect(Object.keys(meshes).some(n => n.startsWith("nocol_road_edge_dirt_0_0_verge_"))).toBe(true);
  await page.reload();
  await expect(page.locator("#edit-status")).toHaveText(/\d+ parts loaded/);
  await page.mouse.click(at.x, at.y);
  await expect(page.locator("#inspect-appearance")).toContainText("map2lap_verge_");
  await page.keyboard.press("Delete"); await saved(page);
  await expect.poll(async () => (await index()).meshes.length).toBe(0);
  await page.getByRole("button", {name: /Undo/}).click(); await saved(page);
  await expect.poll(async () => (await index()).meshes[0]?.verge_source.faces).toEqual([[0, 2]]);
});

test("a bridge railing can change to wood and steel with its source and collision saved together", async ({page, backend}) => {
  await backend.post("/__test/rebuild", {name: "alpha", title: "Alpha Test", hill: true, trees: false, structure: "railing"});
  await backend.post("/__test/builtin-models");
  await openEditor(page);
  const c = await centre(scene(page));
  const selectAtCentre = async (mesh: RegExp) => {
    for (let dy = -260; dy < 120; dy += 3) {
      await page.mouse.move(c.x, c.y + dy);
      await page.evaluate(() => new Promise(requestAnimationFrame));
      if (mesh.test(await page.locator("#hover-box").innerText())) {
        await page.mouse.click(c.x, c.y + dy);
        return;
      }
    }
    throw Error("Railing was not pickable in the scene");
  };
  await selectAtCentre(/1WALL_deck_con/);
  const style = page.getByLabel("Railing style");
  await expect(style).toHaveValue("bridge_concrete");
  const replace = page.getByRole("button", {name: "Replace railing"});
  await expect(replace).toBeDisabled();
  await style.selectOption("bridge_wood");
  await expect(replace).toHaveCSS("background-color", await style.evaluate(el => getComputedStyle(el).backgroundColor));
  await replace.click();
  const draft = async () => (await page.request.get("/api/editor/alpha/edits")).json();
  await expect.poll(async () => (await draft()).models.length).toBe(1);
  const original = await draft();
  expect(original.surfaces[0].mesh).toBe("1WALL_deck_con_0_0");
  await page.getByRole("button", {name: /Undo/}).click(); await saved(page);
  expect((await draft()).surfaces).toEqual([]);
  expect((await draft()).models).toEqual([]);
  await page.getByRole("button", {name: /Redo/}).click(); await saved(page);
  await page.reload(); await expect(page.locator("#edit-status")).toHaveText(/\d+ parts loaded/);
  const rect = (await scene(page).boundingBox())!;
  const camera = new THREE.PerspectiveCamera(55, rect.width / rect.height, .5, 10000);
  camera.position.set(128, 22, 5); camera.lookAt(128, 0, -40); camera.updateMatrixWorld();
  const topRail = new THREE.Vector3(128, original.models[0].at[1] + .955, -66.32).project(camera);
  await scene(page).click({position: {x: (topRail.x + 1) * rect.width / 2, y: (1 - topRail.y) * rect.height / 2}});
  await expect(style).toHaveValue("bridge_wood");
  await expect(style.locator('option[value="bridge_steel"]')).toHaveText("Steel guardrail");
  await style.selectOption({label: "Red steel guardrail"});
  await page.getByRole("button", {name: "Replace railing"}).click();
  await expect.poll(async () => (await draft()).models[0]?.asset).not.toBe(original.models[0].asset);
  expect((await draft()).models[0].id).toBe(original.models[0].id);
  await page.locator("#edit-save").click();
  await page.locator("#save-dialog").getByRole("button", {name: "Overwrite", exact: true}).click();
  await expect(page.locator("#edit-saved")).toHaveText(/^Saved /);
  const written: Record<string, number> = await (await page.request.get("/__test/meshes?name=alpha")).json();
  const count = (prefix: string) => Object.entries(written).filter(([mesh]) => mesh.startsWith(prefix)).reduce((n, [, size]) => n + size, 0);
  const visible = count("nocol_m2l_model_");
  expect(visible).toBeGreaterThan(0);
  expect(count("1WALL_m2l_model_")).toBe(2 * visible);
  expect(count("1WALL_deck_con_")).toBe(0);
  expect(count("1ROAD_deck_")).toBeGreaterThan(0);
});

for (const part of ["bridge", "stitch", "bridge_joint", "tunnel_joint"]) test(`the ${part} driving surface takes a Library texture through Save`, async ({page, backend}) => {
  await backend.post("/__test/rebuild", {name: "alpha", title: "Alpha Test", hill: true, trees: false, structure: part === "stitch" ? "bridge" : part});
  if (part === "stitch") {
    await page.goto("/");
    const reply = await page.evaluate(async () => {
      const now = await (await fetch("/api/editor/alpha/edits")).json();
      const stitch = {id: "shortcut", road_ids: [], rows: [[128, -25], [128, -56]], width: [10, 10],
        heights: [Array(9).fill(1), Array(9).fill(1)], marks: []};
      const response = await fetch("/api/editor/alpha/edits", {method: "PUT", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({base: now.base, revision: now.revision, id: "test-stitch", deleted: [], stitches: [stitch]})});
      return response.ok ? "ok" : response.text();
    });
    expect(reply).toBe("ok");
  }
  await openEditor(page);
  const c = await centre(scene(page));
  const joint = part.endsWith("_joint");
  if (joint) {
    const rect = (await scene(page).boundingBox())!;
    const camera = new THREE.PerspectiveCamera(55, rect.width / rect.height, .5, 10000);
    camera.position.set(128, 22, 5); camera.lookAt(128, 0, -40); camera.updateMatrixWorld();
    const z = -59.75, h = 3 * Math.exp(-(((z + 80) / 18) ** 2));
    const hit = new THREE.Vector3(128, h + .05, z).project(camera);
    const x = c.x + hit.x * rect.width / 2, y = c.y - hit.y * rect.height / 2;
    await page.mouse.move(x, y);
    await expect(page.locator("#hover-box")).toContainText("1ROAD_ground_0_0_1");
    await page.mouse.click(x, y);
  } else {
    const mesh = part === "bridge" ? /nocol_road_asphalt/ : /1ROAD_stitch_/;
    for (let dy = part === "bridge" ? -100 : 0; dy >= -260; dy -= 8) {
      await page.mouse.move(c.x, c.y + dy);
      await page.evaluate(() => new Promise(requestAnimationFrame));
      if (mesh.test(await page.locator("#hover-box").innerText())) { await page.mouse.click(c.x, c.y + dy); break; }
    }
  }
  await page.locator("#inspect-options").getByRole("button", {name: "Change texture…"}).click();
  const picker = page.getByRole("dialog", {name: "Asset library"});
  await expect(picker).toContainText("Apply to: Road surface");
  await picker.getByLabel("Texture file").setInputFiles(image);
  await page.getByRole("dialog", {name: "Import texture"}).getByRole("button", {name: "Add to library", exact: true}).click();
  await picker.getByRole("button", {name: "Apply", exact: true}).click();
  await expect(picker).toBeHidden(); await saved(page);
  const colour = async () => {
    const draft = await (await page.request.get("/api/editor/alpha/edits")).json();
    return (part === "stitch" ? draft.stitches : draft.surfaces)[0]?.material ?? null;
  };
  const key = await colour(); expect(key).toMatch(/^[a-f0-9]{64}$/);
  if (joint) {
    const {surfaces} = await (await page.request.get("/api/editor/alpha/edits")).json();
    const owners = surfaces.map((s: {mesh: string}) => s.mesh).sort();
    const expected = ["1ROAD_ground_0_0_1", "nocol_road_asphalt_2lane_0_0"];
    if (part === "bridge_joint") expected.push("1ROAD_deck_0_0");
    expect(owners).toEqual(expected.sort());
  }
  await page.getByRole("button", {name: /Undo/}).click(); await saved(page);
  expect(await colour()).toBe(null);
  await page.getByRole("button", {name: /Redo/}).click(); await saved(page);
  await page.locator("#edit-save").click();
  await page.locator("#save-dialog").getByRole("button", {name: "Overwrite", exact: true}).click();
  await expect(page.locator("#edit-saved")).toHaveText(/^Saved /);
  await page.reload(); await expect(page.locator("#edit-status")).toHaveText(/\d+ parts loaded/);
  expect(await colour()).toBe(key);
  const index = await (await page.request.get("/api/editor/alpha/index")).json();
  expect(index.materials.some((m: {name: string}) => m.name === "map2lap_road_" + key)).toBe(true);
});
