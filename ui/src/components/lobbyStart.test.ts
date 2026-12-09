import {describe, expect, test} from "bun:test";
import {LOBBY_TOAST, listDelay, lobbyToast} from "./lobbyStart";

const hosting = (phase: "closed" | "waiting" | "race" | "free", reachable: boolean) => ({phase, reachable});

describe("listDelay", () => {
  test("every 2 s while the own lobby starts, else every 10 s", () => {
    expect(listDelay(hosting("waiting", false))).toBe(2_000);
    expect(listDelay(hosting("waiting", true))).toBe(10_000);
    expect(listDelay(hosting("closed", false))).toBe(10_000);
    expect(listDelay(undefined)).toBe(10_000);
  });
});

describe("lobbyToast", () => {
  test("Starting lobby… with a spinner and no × until the site lists the lobby", () => {
    expect(lobbyToast(hosting("waiting", false), false)).toEqual({id: LOBBY_TOAST, tone: "info", title: "Starting lobby…",
      dismissible: false, progress: {value: null, label: "Starting lobby"}});
  });

  test("Lobby started, for a few seconds, once it is listed after starting", () => {
    expect(lobbyToast(hosting("waiting", true), true)).toMatchObject({id: LOBBY_TOAST, tone: "success", title: "Lobby started",
      duration: 5000});
  });

  test("no toast for a lobby already listed when the page opens, or a closed one", () => {
    expect(lobbyToast(hosting("waiting", true), false)).toBeNull();
    expect(lobbyToast(hosting("closed", false), true)).toBeNull();
    expect(lobbyToast(hosting("closed", false), false)).toBeNull();
  });
});
