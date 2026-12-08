import {expect, test} from "./fixtures";

test("a driver can give up their place in the open queue", async ({page}) => {
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  await page.getByRole("button", {name:"Install race track"}).click();
  await page.getByRole("button", {name:"Roll & enter race"}).click();
  await page.getByRole("button", {name:"Leave queue"}).click();
  await expect(page.getByText("No players entered yet.")).toBeVisible();
  await expect(page.getByText("Out of this round. You can enter the next race.")).toBeVisible();
});

test("install, roll once, then launch the assigned AC session without an admin or visible password", async ({page, backend}) => {
  await page.goto("/");
  await page.getByRole("button", {name: "Multiplayer", exact: true}).click();
  const controls = page.getByTestId("workspace-panel");
  await expect(controls.getByText("Registration closes in")).toBeVisible();
  await expect(page.locator(".leaflet-container")).toBeVisible();
  await controls.getByRole("button", {name: "Install race track"}).click();
  await page.getByRole("button", {name: "Roll & enter race"}).click();
  await expect(page.getByText(/Entered · rolled 63/)).toBeVisible();
  await backend.post("/__test/close-grid");
  await page.getByRole("button", {name: "Refresh", exact: true}).click();
  await expect(page.getByText(/Grid #3 ·/)).toBeVisible();
  expect(JSON.stringify(await (await page.request.get("/api/multiplayer")).json())).not.toContain("private-e2e-ticket");
  await page.getByRole("button", {name:"Join in Assetto Corsa"}).click();
  await expect.poll(backend.calls).toContainEqual(["online","203.0.113.42","m2l_delta","car_a"]);
  await expect.poll(backend.calls).toContainEqual(["race weather","2","autumn",true]);
  await expect(page.getByText("Assetto Corsa launched")).toBeVisible();
  await backend.post("/__test/ac-running", {running:false});
});
