import {BRIEF_TOAST_MS, type Posted} from "./toastStore";

/** The own lobby as far as its start shows: open (phase not closed) and listed by the site (reachable). */
type Start = {phase: "closed" | "waiting" | "race" | "free"; reachable: boolean};

export const LOBBY_TOAST = "lobby-start";
const starting = (hosting: Start | undefined) => !!hosting && hosting.phase !== "closed" && !hosting.reachable;

/** The toast of the own lobby's start: "Starting lobby…" until the site lists it, then "Lobby started" for a few
    seconds (wasStarting: the last overview showed it starting). Null: no toast. Pure. */
export function lobbyToast(hosting: Start, wasStarting: boolean): Posted | null {
  if (starting(hosting)) {
    return {id: LOBBY_TOAST, tone: "info", title: "Starting lobby…", dismissible: false,
      progress: {value: null, label: "Starting lobby"}};
  }
  if (wasStarting && hosting.phase !== "closed") {
    return {id: LOBBY_TOAST, tone: "success", title: "Lobby started", duration: BRIEF_TOAST_MS};
  }
  return null;
}
