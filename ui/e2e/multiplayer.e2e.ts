import {expect, test} from "./fixtures";

test("a driver can give up their place in the open queue", async ({page}) => {
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  await page.getByRole("button", {name:"Install race track"}).click();
  await expect(page.getByRole("button", {name:"Test dice"})).toHaveCount(0);
  await page.getByRole("button", {name:"Qualifying"}).click();
  await page.getByRole("button", {name:"Roll dice"}).click();
  await page.getByRole("button", {name:"Done"}).click();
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
  await page.getByRole("button", {name: "Qualifying"}).click();
  const dialog = page.getByRole("dialog", {name: "Qualifying"});
  await expect(dialog.getByText("Roll: -", {exact: true})).toBeVisible();
  await expect(dialog.getByText("Starting place: -", {exact: true})).toBeVisible();
  await dialog.getByRole("button", {name: "Cancel"}).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", {name: "Qualifying"}).click();
  await dialog.getByRole("button", {name: "Roll dice"}).click();
  await expect(dialog.getByRole("button", {name: "Cancel"})).toBeDisabled();
  await expect(dialog.getByText("Starting place: 1", {exact: true})).toBeVisible({timeout: 10_000});
  await expect(dialog.getByText("Roll: 63", {exact: true})).toBeVisible();
  await dialog.getByRole("button", {name: "Done"}).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Entered · rolled 63/)).toBeVisible();
  await backend.post("/__test/close-grid");
  await expect(page.getByText(/Grid #3 ·/)).toBeVisible({timeout: 10_000});
  expect(JSON.stringify(await (await page.request.get("/api/multiplayer")).json())).not.toContain("private-e2e-ticket");
  await page.getByRole("button", {name:"Join in Assetto Corsa"}).click();
  await expect.poll(backend.calls).toContainEqual(["online","203.0.113.42","m2l_delta","car_a"]);
  await expect.poll(backend.calls).toContainEqual(["race weather","2","autumn",true]);
  await expect(page.getByText("Assetto Corsa launched")).toBeVisible();
  await backend.post("/__test/ac-running", {running:false});
});

test("spectators see the running race live: cars on the map and places with their gaps", async ({page}) => {
  const car = {kind:"ai", heading_deg:90, progress_m:300, gap_leader_ms:null, total_ms:null};
  const current = {race_id:"r1", track:"m2l_delta", track_version:1, phase:"racing", start_at_ms:Date.now()-60000};
  await page.route("**/api/multiplayer", async route => {
    const response = await route.fetch();
    await route.fulfill({response, json:{...await response.json(), current}});
  });
  // the stream as the local server sends it: one view, then the stream ends and the page's EventSource asks again
  await page.route("**/api/multiplayer/live", r => r.fulfill({contentType:"text/event-stream", body:`retry: 1000\n\ndata: ${
    JSON.stringify({...current, state:"racing", server_time_ms:Date.now(), cars:[
      {...car, slot:4, place:1, name:"Lea", kind:"player", at:[47.001, 11.001], gap_ahead_ms:null},
      {...car, slot:0, place:2, name:"AI 0", at:[47.0, 11.0], gap_ahead_ms:1849, gap_leader_ms:1849},
      {...car, slot:1, place:3, name:"AI 1", at:null, gap_ahead_ms:null, gap_leader_ms:null}]})}\n\n`}));
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  await expect(page.getByRole("button", {name: "Refresh", exact: true})).toHaveCount(0);
  const right = page.getByRole("complementary", {name:"Race details"});
  const live = right.getByRole("region", {name:"Live race"});
  await expect(live.getByRole("listitem")).toHaveText([/1\s*Lea\s*Leader/, /2\s*AI 0\s*AI\s*\+1\.8 s/, /3\s*AI 1\s*AI\s*—/]);
  await expect(page.locator(".leaflet-marker-pane").getByText("1", {exact:true})).toBeVisible();
  await expect(page.locator(".leaflet-marker-pane").getByText("2", {exact:true})).toBeVisible();
  await expect(page.locator(".leaflet-marker-pane").getByText("3", {exact:true})).toHaveCount(0);
});

test("the next grid's registration: open while a race runs, then closing with its time, closed or paused", async ({page}) => {
  let registration = "open";
  await page.route("**/api/multiplayer", async route => {
    const response = await route.fetch();
    const json = await response.json();
    const closes = registration === "closing" ? json.scheduled_ms
      : registration === "closed" ? json.server_time_ms - 1000 : null;
    await route.fulfill({response, json: {...json, registration, scheduled_ms: closes}});
  });
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  const controls = page.getByTestId("workspace-panel");
  await controls.getByRole("button", {name: "Install race track"}).click();
  const track = controls.getByRole("region", {name: "Race track"});
  await expect(track).toContainText(/Registration\s*Open/);
  await expect(controls.getByRole("button", {name: "Qualifying"})).toBeEnabled();
  registration = "closing";
  await expect(track).toContainText(/Registration closes in\s*1[45]:\d\d/, {timeout: 10_000});
  registration = "closed";
  await expect(track).toContainText(/Registration\s*Closed/, {timeout: 10_000});
  await expect(controls.getByRole("button", {name: "Registration closed"})).toBeDisabled();
  registration = "paused";
  await expect(track).toContainText(/Registration\s*Paused/, {timeout: 10_000});
  await expect(controls.getByRole("button", {name: "Registration paused"})).toBeDisabled();
});

test("the track record shows its time with the driver below it, an AI person's too", async ({page}) => {
  let record: {name: string; total_ms: number} | null = {name: "Axel Rator", total_ms: 15_642};
  await page.route("**/api/multiplayer", async route => {
    const response = await route.fetch();
    await route.fulfill({response, json: {...await response.json(), record}});
  });
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  const controls = page.getByTestId("workspace-panel");
  await controls.getByRole("button", {name: "Install race track"}).click();
  const held = controls.getByRole("region", {name: "Race track"}).getByRole("definition").filter({hasText: "0:15.642"});
  await expect(held).toHaveText("0:15.642by Axel Rator");
  await expect(held.getByText("by Axel Rator")).toHaveCSS("display", "block");
  record = null;
  await expect(controls.getByRole("region", {name: "Race track"})).toContainText(/Track record\s*No time yet/, {timeout: 10_000});
});
