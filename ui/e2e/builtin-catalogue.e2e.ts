import {test, expect, openLibrary} from "./library-fixtures";

test("our shipped trees, rocks and lamps have previews, native cost information and author/licence credits", async ({page, backend}, info) => {
  await backend.post("/__test/builtin-models");
  await openLibrary(page, "objects");
  const library = page.getByRole("dialog", {name: "Asset library"}), search = library.getByLabel("Search objects");
  for (const name of ["Broadleaf 1", "Broadleaf 2", "Littleleaf Linden"]) {
    await search.fill(name);
    const card = library.getByRole("button", {name, exact: true});
    await expect(card.getByText("TreeFX", {exact: true})).toBeVisible();
    await card.click();
    await expect(library.getByRole("region", {name: "Object information"})).toContainText("Shared tree model");
    await expect(library.locator("canvas")).toBeVisible();
  }
  await search.fill("Spruce");
  const tree = library.getByRole("button", {name: "Spruce", exact: true});
  await expect(tree.getByText("TreeFX", {exact: true})).toBeVisible();
  await tree.click();
  const details = library.getByRole("region", {name: "Object information"});
  await expect(details.getByText("Map2Lap (zabooz)", {exact: true})).toBeVisible();
  await expect(details.getByText("MIT", {exact: true})).toBeVisible();
  await expect(details).toContainText("Shared tree model");
  await expect(details.getByRole("link", {name: "View source"})).toHaveAttribute("href", "https://github.com/zabooz/map2lap");
  await expect(library.locator("canvas")).toBeVisible();
  await search.fill(""); await library.getByLabel("Filter objects").selectOption("rock");
  for (let n = 1; n <= 6; n++) await expect(library.getByRole("button", {name: `Rock ${n}`, exact: true})).toBeVisible();
  await library.getByLabel("Filter objects").selectOption(""); await search.fill("Street lamp");
  const lamp = library.getByRole("button", {name: "Street lamp", exact: true});
  await expect(lamp.getByText("Track KN5", {exact: true})).toBeVisible();
  // The preview test chooses the loaded card, after its placeholder has been replaced by the picture.
  await expect(lamp.getByRole("img", {name: "Street lamp", exact: true})).toBeVisible();
  await lamp.click();
  await expect(details).toContainText("Lights the road at night with CSP.");
  await expect(details.getByText("MIT", {exact: true})).toBeVisible();
  await library.screenshot({path: info.outputPath("map2lap-lamp-credits.png")});
  await search.fill(""); await library.getByLabel("Filter objects").selectOption("vehicle");
  await search.fill("Parked Zenvo (1A)");
  const car = library.getByRole("button", {name: "Parked Zenvo (1A)", exact: true});
  await expect(car.getByText("CSP parked car", {exact: true})).toBeVisible();
  await car.click();
  await expect(details.getByText("ProbablyNotG", {exact: true})).toBeVisible();
  await expect(details.getByText("CC BY 4.0", {exact: true})).toBeVisible();
  await expect(details).toContainText("Shared parked car model");
  await expect(library.locator("canvas")).toBeVisible();
  await library.getByLabel("Filter objects").selectOption(""); await search.fill("fountain");
  await library.getByRole("button", {name: "Stone fountain", exact: true}).click();
  await expect(details.getByText("MIT", {exact: true})).toBeVisible();
  await expect(library.getByRole("button", {name: "Drinking fountain", exact: true})).toBeVisible();
  await library.screenshot({path: info.outputPath("map2lap-fountain-credits.png")});
});
