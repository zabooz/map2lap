import {expect, test} from "./fixtures";

async function openSelfHosted(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  await page.getByRole("button", {name: "Lobbies"}).click();
}

test("hosting a fresh track opens the lobby, and Start drives the host on its own server", async ({page, backend}) => {
  await openSelfHosted(page);
  const host = page.getByRole("region", {name: "Host a lobby"});
  await host.getByLabel("Track").selectOption("beta");
  await expect(host.getByText("Built over a day ago")).toHaveCount(0);
  const modes = host.getByRole("combobox", {name: "Session", exact: true});
  await expect(modes.getByRole("option")).toHaveText(["Race", "Practice"], {timeout: 3000});
  await modes.selectOption("practice");
  await host.getByLabel("Places").selectOption("4");
  await host.getByRole("button", {name: "Open lobby"}).click();
  await expect(host.getByText("Lobby open")).toBeVisible();
  const toast = page.getByTestId("toast-lobby-start");
  await expect(toast).toContainText("Starting lobby…");
  await backend.post("/__test/lobby-tick", {});
  await expect(toast).toContainText("Lobby started", {timeout: 5_000});
  await expect(toast).toHaveCount(0, {timeout: 10_000});
  await expect(page.getByRole("table", {name: "Lobbies"}).getByText("Beta Test")).toBeVisible();
  await expect(page.getByRole("region", {name: "Lobby", exact: true})).toContainText("Practice");
  await host.getByRole("button", {name: "Start"}).click();
  await expect.poll(backend.calls).toContainEqual(["acserver", "free", "beta", 4]);
  await expect.poll(backend.calls, {timeout: 15_000}).toContainEqual(["online", "127.0.0.1", "beta", "car_a"]);
  await expect.poll(backend.calls).toContainEqual(["online session", "1"]);
  const row = page.getByRole("row").filter({hasText: "Beta Test"});
  await expect(row).toContainText("started");
  await backend.post("/__test/lobby-member", {name: "Lea", state: "ready"});
  await backend.post("/__test/ac-running", {running: false});
  await backend.post("/__test/lobby-tick");
  await expect(row).not.toContainText("started", {timeout: 5000});
  await expect(row).toBeVisible();
  const lobby = page.getByRole("region", {name: "Lobby", exact: true});
  await expect(lobby.getByRole("listitem").filter({hasText: "Lea"})).toContainText("Ready");
  await host.getByRole("button", {name: "Start"}).click();
  await expect(row).toContainText("started");
  await expect.poll(async () => (await backend.calls()).filter(call => call[0] === "online").length).toBe(2);
  await backend.post("/__test/ac-running", {running: false});
  await host.getByRole("button", {name: "Close lobby"}).click();
  await expect(host.getByRole("button", {name: "Open lobby"})).toBeVisible();
});

test("switch between Own tracks and Kunos and drive the selected Kunos layout", async ({page, backend}) => {
  await openSelfHosted(page);
  const host = page.getByRole("region", {name: "Host a lobby"});
  await host.getByRole("button", {name: "Kunos", exact: true}).click({timeout: 3000});
  const season = host.getByRole("combobox", {name: "Season", exact: true});
  await season.selectOption("autumn", {timeout: 3000});
  await host.getByRole("combobox", {name: "Weather", exact: true}).selectOption("snow");
  await expect(season).toBeDisabled();
  await expect(season).toHaveValue("winter");
  await host.getByRole("combobox", {name: "Weather", exact: true}).selectOption("rain");
  await expect(host.getByRole("checkbox", {name: /fog/i})).toHaveCount(0);
  await expect(season).toHaveValue("autumn");
  await host.getByRole("combobox", {name: "Weather", exact: true}).selectOption("dry");
  await expect(host.getByLabel("Fog", {exact: true})).toBeVisible();
  const track = host.getByRole("combobox", {name: "Track", exact: true});
  await track.selectOption({label: "Brands Hatch - Indy"});
  await host.getByRole("button", {name: "Own tracks", exact: true}).click();
  await expect(host.getByLabel("Season")).toBeVisible();
  await expect(track.getByRole("option", {name: "Beta Test"})).toHaveCount(1);
  await host.getByRole("button", {name: "Kunos", exact: true}).click();
  await track.selectOption({label: "Brands Hatch - Indy"});
  await host.getByRole("button", {name: "Open lobby"}).click();
  await expect(host.getByText("Brands Hatch - Indy", {exact: false})).toBeVisible();
  await backend.post("/__test/lobby-tick", {});
  await host.getByRole("button", {name: "Start"}).click();
  await expect(page.getByRole("region", {name: "Lobby", exact: true}).getByText("Autumn", {exact: true})).toBeVisible({timeout: 3000});
  await expect.poll(backend.calls).toContainEqual(["online layout", "ks_brands_hatch", "indy"]);
  await expect.poll(backend.calls).toContainEqual(["race weather", "15", "autumn", true]);
});

test("the M2L tab installs and hosts an older published track without a rebuild warning", async ({page, backend}) => {
  await openSelfHosted(page);
  const host = page.getByRole("region", {name: "Host a lobby"});
  await expect(host.getByRole("group", {name: "Course source"}).getByRole("button"))
    .toHaveText(["Own tracks", "M2L", "Kunos"]);
  const track = host.getByLabel("Track", {exact: true});
  await track.selectOption("gamma");
  await host.getByRole("button", {name: "M2L", exact: true}).click();
  await track.selectOption({label: "Delta Official"});
  await expect(track.getByRole("option", {name: "Gamma Old"})).toHaveCount(0);
  await host.getByRole("button", {name: "Install track"}).click();
  await expect(host.getByRole("button", {name: "Open lobby"})).toBeEnabled();
  await host.getByRole("button", {name: "Own tracks"}).click();
  await expect(track).toHaveValue("gamma");
  await expect(track.getByRole("option", {name: "Delta Official"})).toHaveCount(0);
  await host.getByRole("button", {name: "M2L", exact: true}).click();
  await expect(host.getByRole("button", {name: "Rebuild"})).toHaveCount(0);
  await host.getByRole("button", {name: "Open lobby"}).click();
  await expect(host.getByText("Lobby open")).toBeVisible();
  await backend.post("/__test/lobby-tick", {});
  await host.getByRole("button", {name: "Start"}).click();
  await expect.poll(backend.calls).toContainEqual(["online", "127.0.0.1", "m2l_delta", "car_a"]);
});

test("the lobby picker excludes Editor saves returned with the Map2Lap catalog", async ({page}) => {
  await page.route("**/api/official", async route => {
    const response = await route.fetch();
    const catalog = await response.json();
    const saved = {...catalog.tracks[0], name: "saved_copy", title: "Editor copy", edited: true};
    await route.fulfill({response, json: {...catalog, tracks: [...catalog.tracks, saved]}});
  });
  await openSelfHosted(page);
  const host = page.getByRole("region", {name: "Host a lobby"});
  await host.getByRole("button", {name: "M2L", exact: true}).click();
  await expect(host.getByLabel("Track", {exact: true}).getByRole("option")).toHaveText(["Delta Official"]);
});

test("an old track shows its reason and Rebuild", async ({page, backend}) => {
  await openSelfHosted(page);
  const host = page.getByRole("region", {name: "Host a lobby"});
  await host.getByLabel("Track").selectOption("gamma");
  await expect(host.getByText("Built with another Map2Lap version")).toBeVisible();
  await expect(host.getByRole("button", {name: "Open lobby"})).toBeDisabled();
  await host.getByRole("button", {name: "Rebuild"}).click();
  await expect.poll(backend.calls).toContainEqual(["build", "gamma", "Gamma Old"]);
});

test("join a lobby, build its track, get the tick, and drive when the host starts", async ({page, backend}) => {
  await openSelfHosted(page);
  const list = page.getByRole("table", {name: "Lobbies"});
  await list.getByText("Remote Ring").click();
  const details = page.getByRole("region", {name: "Lobby"});
  await expect(details.getByText("Zoe")).toBeVisible();
  await details.getByRole("button", {name: "Join lobby"}).click();
  await details.getByRole("button", {name: "Build track"}).click();
  await expect(details.getByText(/Building/)).toBeVisible();
  await expect(details.getByText("Ready ✓")).toBeVisible({timeout: 30_000});
  await details.getByRole("button", {name: "Leave", exact: true}).click();
  await list.getByText("Remote Ring").click();
  await details.getByRole("button", {name: "Join lobby"}).click();
  await expect(details.getByText("Ready ✓")).toBeVisible({timeout: 5000});
  await expect(details.getByRole("button", {name: "Build track"})).toHaveCount(0);
  expect((await backend.calls()).filter(call => call[0] === "build" && call[1] === "m2l_remote")).toHaveLength(1);
  const summary = page.getByRole("button", {name: /^Multiplayer session: In lobby · Remote Ring/});
  await expect(summary).toContainText("2/8 players · 2 ready");
  expect(JSON.stringify(await (await page.request.get("/api/lobby")).json())).not.toContain("remote-secret");
  await backend.post("/__test/lobby-start");
  await expect.poll(backend.calls, {timeout: 15_000}).toContainEqual(["online", "203.0.113.77", "m2l_remote", "car_a"]);
  await backend.post("/__test/ac-running", {running: false});
  await expect(details.getByText("Zoe")).toBeVisible();
});

for (const mode of ["practice", "race"] as const) {
  test(`late join in ${mode} keeps the lobby visible and launches on the appropriate start`, async ({page, backend}) => {
    await backend.post("/__test/lobby-start", {session: mode});
    await openSelfHosted(page);
    const row = page.getByRole("row").filter({hasText: "Remote Ring"});
    await expect(row).toContainText("started");
    await row.getByRole("button", {name: "Remote Ring"}).click();
    const lobby = page.getByRole("region", {name: "Lobby", exact: true});
    await lobby.getByRole("button", {name: "Join lobby"}).click();
    const card = page.getByRole("region", {name: "Multiplayer session"});
    await expect(card).toContainText("In lobby · Remote Ring");
    await lobby.getByRole("button", {name: "Build track"}).click();
    await expect(card).toContainText("2/8 players · 2 ready", {timeout: 30_000});
    if (mode === "race") {
      expect((await backend.calls()).filter(call => call[0] === "online")).toHaveLength(0);
      await backend.post("/__test/lobby-start");
    }
    await expect.poll(backend.calls).toContainEqual(["online session", mode === "race" ? "3" : "1"]);
  });
}

test("the multiplayer card shows lobby players and announces joins and readiness outside the lobby tab", async ({page, backend}) => {
  await openSelfHosted(page);
  await page.getByRole("button", {name: "Open lobby"}).click();
  const card = page.getByRole("region", {name: "Multiplayer session"});
  const summary = card.getByRole("button", {name: /^Multiplayer session:/});
  await expect(summary).toContainText("1/8 players · 1 ready", {timeout: 4000});
  await page.getByTestId("nav-editor").click();
  await backend.post("/__test/lobby-member", {name: "Lea", state: "joined"});
  await expect(summary).toContainText("2/8 players · 1 ready");
  const activity = page.getByRole("status").filter({hasText: "Lea joined"});
  await expect(activity).toContainText("2/8 players · 1 ready");
  await backend.post("/__test/lobby-member", {name: "Lea", state: "ready"});
  await expect(summary).toContainText("2/8 players · 2 ready");
  await expect(page.getByRole("status").filter({hasText: "Lea is ready"})).toBeVisible();
  await summary.hover();
  await expect(card.getByRole("listitem").filter({hasText: "Lea"})).toContainText("Ready");
  await page.reload();
  await expect(summary).toContainText("2/8 players · 2 ready");
  await expect(page.getByRole("status").filter({hasText: "Lea is ready"})).toHaveCount(0);
});

test("the session card follows a host into Official and back to a joined lobby", async ({page}) => {
  await openSelfHosted(page);
  const host = page.getByRole("region", {name: "Host a lobby"});
  await host.getByLabel("Track").selectOption("beta");
  await host.getByRole("button", {name: "Open lobby"}).click();
  const session = page.getByRole("region", {name: "Multiplayer session"});
  await expect(session).toContainText("Hosting · Beta Test");
  await page.getByTestId("nav-editor").click();
  await session.hover();
  await session.getByRole("button", {name: "Install race track"}).click();
  await session.getByRole("button", {name: "Qualifying"}).click();
  await page.getByRole("button", {name: "Roll dice"}).click();
  await page.getByRole("button", {name: "Done"}).click();
  const warning = page.getByTestId("toast-session-switch");
  await expect(warning).toContainText("closed");
  await warning.getByRole("button", {name: "Dismiss notification"}).click();
  await expect(session).toContainText("Queued");
  await page.getByTestId("nav-multiplayer").click();
  await expect(host.getByRole("button", {name: "Open lobby"})).toBeVisible();
  await page.getByRole("table", {name: "Lobbies"}).getByText("Remote Ring").click();
  await page.getByRole("button", {name: "Join lobby"}).click();
  await expect(warning).toContainText("Map2Lap");
  await expect(session).toContainText("In lobby · Remote Ring");
  await page.reload();
  await expect(session).toContainText("In lobby · Remote Ring");
});

test("the track picker and Open lobby have extra space above them", async ({page}) => {
  await openSelfHosted(page);
  const host = page.getByRole("region", {name: "Host a lobby"});
  const bounds = (element: typeof host) => element.evaluate(el => el.getBoundingClientRect().toJSON());
  const tabs = await bounds(host.getByRole("group", {name: "Course source"}));
  const track = await bounds(host.getByLabel("Track", {exact: true}));
  const password = await bounds(host.getByLabel("Lobby password"));
  const open = await bounds(host.getByRole("button", {name: "Open lobby"}));
  const formGap = await host.evaluate(el => parseFloat(getComputedStyle(el).rowGap));
  expect(track.top - tabs.bottom).toBeGreaterThan(formGap);
  expect(open.top - password.bottom).toBeCloseTo(track.top - tabs.bottom);
});

test("host and guest lobby passwords use the standard field and focus styles", async ({page}) => {
  await page.route("**/api/lobby/*", async route => {
    const response = await route.fetch();
    await route.fulfill({response, json: {...await response.json(), password: true}});
  });
  await openSelfHosted(page);
  await page.getByRole("table", {name: "Lobbies"}).getByText("Remote Ring").click();
  const host = page.getByRole("region", {name: "Host a lobby"});
  const lobby = page.getByRole("region", {name: "Lobby", exact: true});
  const reference = host.getByLabel("Places");
  const fieldStyle = (field: typeof reference) => field.evaluate(el => {
    const s = getComputedStyle(el);
    return [s.height, s.borderRadius, s.borderColor, s.backgroundColor, s.outline, s.outlineOffset];
  });
  await reference.focus();
  const expected = await fieldStyle(reference);
  for (const panel of [host, lobby]) {
    const password = panel.getByLabel("Lobby password");
    await password.focus();
    await expect(password).toHaveAttribute("type", "password");
    expect(await fieldStyle(password)).toEqual(expected);
  }
});
