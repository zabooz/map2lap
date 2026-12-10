import type {Member} from "./SelfHosted";

export const SESSION_NAMES = {race: "Race", practice: "Practice"} as const;
export type LobbySession = keyof typeof SESSION_NAMES;

/** The shared session, including lobbies opened before hosts could choose one. Pure. */
export function lobbySession(lobby: {kind: string; session?: LobbySession | null}): LobbySession {
  return lobby.session ?? (lobby.kind === "area" ? "practice" : "race");
}

/** The current occupancy and ready count, including the host. Pure. */
export function lobbyCount(lobby: {members: Member[]; slots: number}): string {
  const ready = lobby.members.filter(member => member.state === "ready").length;
  return `${lobby.members.length}/${lobby.slots} players · ${ready} ready`;
}

/** Changes between two rosters. Count matching names because drivers can share a display name. Pure. */
export function lobbyActivity(previous: Member[], current: Member[]): string[] {
  const changes: string[] = [];
  for (const name of new Set(current.map(member => member.name))) {
    const before = previous.filter(member => member.name === name);
    const after = current.filter(member => member.name === name);
    if (after.length > before.length) changes.push(`${name} joined`);
    if (after.filter(m => m.state === "ready").length > before.filter(m => m.state === "ready").length)
      changes.push(`${name} is ready`);
  }
  return changes;
}
