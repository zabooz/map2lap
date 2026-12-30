import {expect, test} from "./fixtures";

test("the app window registers on its own port again after a reload", async ({page}) => {
  const opening = () => page.waitForResponse(r => r.url().endsWith("/api/alive"));
  const [first] = await Promise.all([opening(), page.goto("/#app")]);
  expect(first.status()).toBe(200);
  expect(first.headers()["content-type"]).toBe("text/event-stream");
  await expect(page).toHaveTitle(`Map2Lap (${new URL(page.url()).port})`);
  const [next] = await Promise.all([opening(), page.reload()]);
  expect(next.status()).toBe(200);
});
