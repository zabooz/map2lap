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
  await host.getByLabel("Places").selectOption("4");
  await host.getByRole("button", {name: "Open lobby"}).click();
  await expect(host.getByText("Lobby open")).toBeVisible();
  const toast = page.getByTestId("toast-lobby-start");
  await expect(toast).toContainText("Starting lobby…");
  await backend.post("/__test/lobby-tick", {});
  await expect(toast).toContainText("Lobby started", {timeout: 5_000});
  await expect(toast).toHaveCount(0, {timeout: 10_000});
  await expect(page.getByRole("table", {name: "Lobbies"}).getByText("Beta Test")).toBeVisible();
  await host.getByRole("button", {name: "Start"}).click();
  await expect.poll(backend.calls, {timeout: 15_000}).toContainEqual(["online", "127.0.0.1", "beta", "car_a"]);
  await backend.post("/__test/ac-running", {running: false});
  await host.getByRole("button", {name: "Close lobby"}).click();
  await expect(host.getByRole("button", {name: "Open lobby"})).toBeVisible();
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
  expect(JSON.stringify(await (await page.request.get("/api/lobby")).json())).not.toContain("remote-secret");
  await backend.post("/__test/lobby-start");
  await expect.poll(backend.calls, {timeout: 15_000}).toContainEqual(["online", "203.0.113.77", "m2l_remote", "car_a"]);
  await backend.post("/__test/ac-running", {running: false});
  await expect(details.getByText("Zoe")).toBeVisible();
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
  await expect(warning).toContainText("Official");
  await expect(session).toContainText("In lobby · Remote Ring");
  await page.reload();
  await expect(session).toContainText("In lobby · Remote Ring");
});
