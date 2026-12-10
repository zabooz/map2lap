import type {Page} from "@playwright/test";
import {expect, test} from "./fixtures";

const card = (page: Page) => page.getByRole("region", {name: "Multiplayer session"});

test("a driver can give up their place in the open queue", async ({page}) => {
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  await card(page).hover();
  await card(page).getByRole("button", {name:"Install race track"}).click();
  await expect(page.getByRole("button", {name:"Test dice"})).toHaveCount(0);
  await page.getByRole("button", {name:"Qualifying"}).click();
  await page.getByRole("button", {name:"Roll dice"}).click();
  await page.getByRole("button", {name:"Done"}).click();
  await page.getByRole("region", {name:"Multiplayer session"}).hover();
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
  await card(page).hover();
  await card(page).getByRole("button", {name: "Install race track"}).click();
  await page.getByRole("button", {name: "Qualifying"}).click();
  const dialog = page.getByRole("dialog", {name: "Qualifying"});
  await expect(dialog.getByText("Roll: -", {exact: true})).toBeVisible();
  await expect(dialog.getByText("Starting place: -", {exact: true})).toBeVisible();
  await dialog.getByRole("button", {name: "Cancel"}).click();
  await expect(dialog).toBeHidden();
  await card(page).hover();
  await page.getByRole("button", {name: "Qualifying"}).click();
  await dialog.getByRole("button", {name: "Roll dice"}).click();
  await expect(dialog.getByRole("button", {name: "Cancel"})).toBeDisabled();
  await expect(dialog.getByText("Starting place: 1", {exact: true})).toBeVisible({timeout: 10_000});
  await expect(dialog.getByText("Roll: 63", {exact: true})).toBeVisible();
  await dialog.getByRole("button", {name: "Done"}).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("region", {name: "Multiplayer session"})).toContainText("Queued");
  await backend.post("/__test/close-grid");
  await expect(card(page).getByText("Starting place 3")).toBeVisible({timeout: 10_000});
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
  let state = "waiting", elapsed = -1000;
  await page.route("**/api/multiplayer/live", r => r.fulfill({contentType:"text/event-stream", body:`retry: 1000\n\ndata: ${
    JSON.stringify({...current, state, server_time_ms:current.start_at_ms + elapsed, cars:[
      {...car, slot:4, place:1, name:"Lea", kind:"player", at:[47.001, 11.001], gap_ahead_ms:null},
      {...car, slot:0, place:2, name:"AI 0", at:[47.0, 11.0], gap_ahead_ms:1849, gap_leader_ms:1849},
      {...car, slot:1, place:3, name:"AI 1", at:null, gap_ahead_ms:null, gap_leader_ms:null}]})}\n\n`}));
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  await expect(page.getByRole("button", {name: "Refresh", exact: true})).toHaveCount(0);
  const right = page.getByRole("complementary", {name:"Race details"});
  const live = right.getByRole("region", {name:"Live race"});
  await expect(live.getByText("On the grid")).toBeVisible();
  state = "racing";
  elapsed = 61999;
  await expect(live.getByText("Race time 1:01")).toBeVisible();
  elapsed = 62000;
  await expect(live.getByText("Race time 1:02")).toBeVisible();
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
  await card(page).hover();
  await card(page).getByRole("button", {name: "Install race track"}).click();
  const track = controls.getByRole("region", {name: "Race track"});
  await expect(track).toContainText(/Registration\s*Open/);
  await expect(card(page).getByRole("button", {name: "Qualifying"})).toBeEnabled();
  registration = "closing";
  await expect(track).toContainText(/Registration closes in\s*1[45]:\d\d/, {timeout: 10_000});
  registration = "closed";
  await expect(track).toContainText(/Registration\s*Closed/, {timeout: 10_000});
  await expect(card(page).getByRole("button", {name: "Registration closed"})).toBeDisabled();
  registration = "paused";
  await expect(track).toContainText(/Registration\s*Paused/, {timeout: 10_000});
  await expect(card(page).getByRole("button", {name: "Registration paused"})).toBeDisabled();
});

test("only a visible official race map subscribes to live positions", async ({page}) => {
  // Count open browser subscriptions, including closes, independently of the test site's race state.
  await page.addInitScript(() => {
    let count = 0;
    class Subscription {
      onmessage = null;
      constructor(url: string) {
        if (url !== "/api/multiplayer/live") throw new Error("Unexpected event stream " + url);
        document.documentElement.dataset.liveCount = String(++count);
      }
      close() { document.documentElement.dataset.liveCount = String(--count); }
    }
    Object.defineProperty(window, "EventSource", {value: Subscription});
  });
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  const active = () => page.evaluate(() => Number(document.documentElement.dataset.liveCount ?? 0));
  await expect.poll(active).toBe(1);
  await page.getByRole("button", {name: "Lobbies"}).click();
  await expect.poll(active, {timeout: 3000}).toBe(0);
  await page.getByRole("button", {name: "Official", exact: true}).click();
  await expect.poll(active).toBe(1);
  const visibility = (value: DocumentVisibilityState) => page.evaluate(state => {
    Object.defineProperty(document, "visibilityState", {configurable: true, value: state});
    document.dispatchEvent(new Event("visibilitychange"));
  }, value);
  await visibility("hidden");
  await expect.poll(active).toBe(0);
  await visibility("visible");
  await expect.poll(active).toBe(1);
  await page.getByTestId("nav-my-tracks").click();
  await expect.poll(active).toBe(0);
});

test("a reconnect notice preserves a valid Join and the countdown still closes it", async ({page}) => {
  const raceId = "race-1";
  let silent = 4;
  let startAt: number | undefined;
  await page.route("**/api/multiplayer", async route => {
    const response = await route.fetch();
    const grid = await response.json();
    startAt ??= grid.server_time_ms + 120000;
    await route.fulfill({response, json: {...grid, feed: {state: "connecting", silent_s: silent},
      installed: true, join: {track: grid.track, track_version: 1, race_id: raceId, slot: 1, start_at_ms: startAt,
        car: grid.cars[0], installed: true, car_installed: true}}});
  });
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  const join = page.getByRole("button", {name: "Join in Assetto Corsa"});
  const notice = page.getByText("Race service unavailable. Reconnecting…");
  await expect(join).toBeEnabled();
  await expect(notice).toBeHidden();
  silent = 12;
  await expect(notice).toBeVisible({timeout: 4000});
  await expect(join).toBeEnabled();
  startAt = 1;
  await expect(join).toBeHidden();
});

test("the Editor session card qualifies, changes the queued car and opens for Join across workspaces", async ({page, backend}) => {
  await page.goto("/");
  await page.getByTestId("nav-editor").click();
  const session = page.getByRole("region", {name: "Multiplayer session"});
  await expect(session).toBeVisible();
  await session.hover();
  await session.getByRole("button", {name: "Install race track"}).click();
  await session.getByRole("button", {name: "Qualifying"}).click();
  await page.getByRole("button", {name: "Roll dice"}).click();
  await page.getByRole("button", {name: "Done"}).click();
  await page.getByTestId("nav-my-tracks").click();
  await expect(session.getByRole("button", {name: /Queued · P1/})).toContainText(/\d+:\d\d/);
  await expect(session.getByRole("button", {name: "Leave queue"})).toBeHidden();
  await session.hover();
  await expect(session).toContainText("Starting place 1");
  await expect(session).toContainText("Roll 63");
  await session.getByRole("combobox", {name: "Car", exact: true}).selectOption("car_b");
  await expect.poll(async () => (await (await page.request.get("/api/multiplayer")).json()).entry).toMatchObject({car: "car_b", roll: 63});
  await page.mouse.move(10, 10);
  await backend.post("/__test/close-grid");
  await expect(session.getByRole("button", {name: "Join in Assetto Corsa"})).toBeEnabled();
  await expect(session).toContainText("car_b");
});

test("the queue countdown expands before a ticket arrives, and the ticket unlocks Join", async ({page}) => {
  let phase: "open" | "closing" | "ticket" = "open";
  let closes = 0;
  await page.route("**/api/multiplayer", async route => {
    const response = await route.fetch();
    const grid = await response.json();
    if (phase === "closing" && !closes) closes = grid.server_time_ms + 1500;
    await route.fulfill({response, json: {...grid, installed: true, registration: phase === "open" ? "open" : "closing",
      scheduled_ms: closes || null, entry: phase === "ticket" ? null : {roll: 35, name: "Driver", car: "car_a"},
      join: phase !== "ticket" ? null : {race_id: "r1", track: grid.track, slot: 2, car: "car_a", installed: true,
        car_installed: true, start_at_ms: grid.server_time_ms + 60000}}});
  });
  await page.goto("/");
  const session = card(page);
  await expect(session.getByRole("button", {name: /Queued/})).toHaveAttribute("aria-expanded", "false");
  phase = "closing";
  await expect(session.getByRole("button", {name: /Queued.*0:0/})).toBeVisible();
  await expect(session.getByRole("button", {name: "Join in Assetto Corsa"})).toBeDisabled({timeout: 5000});
  phase = "ticket";
  await expect(session.getByRole("button", {name: "Join in Assetto Corsa"})).toBeEnabled();
});

test("qualifying errors appear in the notification stack from the Editor", async ({page}) => {
  await page.route("**/api/multiplayer/roll", route => route.fulfill({status: 409, json: {error: "Grid just closed."}}));
  await page.goto("/");
  await page.getByTestId("nav-editor").click();
  await card(page).hover();
  await card(page).getByRole("button", {name: "Install race track"}).click();
  await card(page).getByRole("button", {name: "Qualifying"}).click();
  await page.getByRole("button", {name: "Roll dice"}).click();
  await expect(page.getByRole("dialog", {name: "Qualifying"})).toBeHidden();
  await expect(page.getByRole("alert")).toContainText("Grid just closed.");
});
