import {expect, test} from "bun:test";
import {feedOffline} from "./feedState";

test("the first connection and short reconnects get ten seconds before a notice", () => {
  expect(feedOffline({state: "connecting", silent_s: null}, 0, 0)).toBe(false);
  expect(feedOffline({state: "connecting", silent_s: null}, 0, 10)).toBe(true);
  expect(feedOffline({state: "connecting", silent_s: 9}, 0, 99)).toBe(false);
  expect(feedOffline({state: "connecting", silent_s: 10}, 0, 99)).toBe(true);
  expect(feedOffline({state: "open", silent_s: 0}, 0, 99)).toBe(false);
});

test("two failed local polls show the notice", () => {
  expect(feedOffline(undefined, 1, 0)).toBe(false);
  expect(feedOffline(undefined, 2, 0)).toBe(true);
});

test("the site's refusal is shown when the key was rejected on the first connection", () => {
  expect(feedOffline({state: "connecting", silent_s: null, error: "Installation key refused"}, 0, 0)).toBe(true);
});
