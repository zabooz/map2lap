// New track: what a click on the map changes (pins, widths, guard rails, stages).
import {card, clickMap, expect, test} from "./fixtures";

test("each mode's click changes only its own thing, also on a measured road", async ({page}) => {
  await page.route("**/api/widths", async route => {
    const {route: line} = route.request().postDataJSON();
    await route.fulfill({json: {parts: [{start: line[0], end: line.at(-1), metres: 12, confidence: .9}], estimated: true}});
  });
  await page.goto("/");
  await clickMap(page, 0.3, 0.3);
  await clickMap(page, 0.6, 0.6);
  await expect(card(page)).toContainText("1.00 km");
  await page.getByRole("button", {name: "Measure widths"}).click();
  await expect(page.getByText("1 stretches (click one here or on the map)")).toBeVisible();
  const modes = page.getByRole("group", {name: "What a click on the map changes"});
  await expect(modes.getByRole("button", {name: "Width"})).toHaveAttribute("aria-pressed", "true");

  await modes.getByRole("button", {name: "Guard rails"}).click();
  await clickMap(page, 0.36, 0.36);         // (on the measured stretch)
  await clickMap(page, 0.45, 0.45);
  await expect(page.getByText("1 guard rails (zoom in and drag their ends)")).toBeVisible();
  await expect(page.locator(".leaflet-marker-icon", {hasText: "1 L+R"})).toBeVisible();

  await modes.getByRole("button", {name: "Stages"}).click();
  await clickMap(page, 0.32, 0.32);
  await clickMap(page, 0.55, 0.55);
  await expect(page.getByLabel("Name of stage 1")).toHaveValue("Stage 1");
  await expect(page.getByLabel("Stop 1")).toHaveCount(0);
  await page.screenshot({path: "../out/road-marks.png"});

  await modes.getByRole("button", {name: "Route"}).click();
  await clickMap(page, 0.7, 0.4);
  await expect(page.getByLabel("Stop 1")).toHaveCount(1);
});
