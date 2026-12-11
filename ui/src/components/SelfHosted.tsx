import {useEffect, useState} from "react";
import {createPortal} from "react-dom";
import {get, post} from "../api";
import type {WeatherOptions} from "../editor/scene/weather";
import {multiplayerNotice, useMultiplayerNotice} from "./multiplayerNotices";
import type {LobbySession} from "./lobbySession";
import {HostPanel} from "./HostPanel";
import {LobbyDetails} from "./LobbyDetails";
import {LobbyList} from "./LobbyList";
import styles from "./SelfHosted.module.css";

export type LobbyKind = "route" | "circuit" | "area";
/** One lobby in the site's list (no address, password or code: those stay with the local server). */
export interface LobbyItem {
  id: string; source?: "official" | "kunos"; track_version?: number; layout?: string; track: string; title: string; kind: LobbyKind; length_m: number | null; region: string; car: string;
  session?: LobbySession; laps: number | null; host: string; members: number; slots: number; password: boolean; started: boolean;
  conditions: Omit<WeatherOptions, "windscreenSnow">;
}
export interface Member {
  name: string; state: "joined" | "building" | "ready" | "failed"; progress: number | null;
  reason: "version" | "data" | "build" | "content" | null; host: boolean;
}
/** This installation's own build state in a lobby, as the local server keeps it. */
export interface Membership {id: string | null; state: "checking" | "building" | "ready" | "failed" | null}
/** The picked lobby: can_drive says the site holds a ticket for this installation (the page never sees it). */
export interface LobbyView extends Omit<LobbyItem, "members"> {
  members: Member[]; starts: number; you: "host" | "member" | null; can_drive: boolean; member: Membership | null;
}
export interface Hosting {
  phase: "closed" | "waiting" | "race" | "free"; session: LobbySession | null; lobby: string | null; reachable: boolean;
  members: Member[]; starts: number; kind: LobbyKind | null; error: string | null; track: string | null; layout?: string | null;
}
/** One of the user's tracks: reason says why it cannot host a lobby (null: it can). */
export interface HostTrack {source: "m2l" | "official" | "kunos"; layout?: string; name: string; title: string | null; kind: LobbyKind; sessions: LobbySession[]; built?: number | null; places: number; reason: string | null}
interface Overview {tracks: HostTrack[]; lobbies: LobbyItem[]; error: string | null; hosting: Hosting}

/** Multiplayer → Lobbies: host a lobby (left), the open lobbies (middle), the picked lobby (right). */
export function SelfHosted({acOk, settings, details, middle}: {
  acOk: boolean; settings: () => void; details: HTMLElement | null; middle: HTMLElement | null;
}) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [offline, setOffline] = useState(false);
  const [listRefresh, setListRefresh] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [view, setView] = useState<LobbyView | null>(null);
  const [viewRefresh, setViewRefresh] = useState(0);
  const [viewError, setViewError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let failures = 0;
    async function read() {
      const next = await get<Overview & {error?: string}>("/api/lobby", controller.signal);
      if (controller.signal.aborted) return;
      if (next && Array.isArray(next.tracks)) {
        failures = 0;
        setOverview(next);
        setOffline(false);
      } else if (++failures >= 2) setOffline(true);
      timer = setTimeout(() => void read(), 2000);
    }
    void read();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [listRefresh]);

  const own = overview?.hosting.lobby ?? null;
  const shown = picked ?? own;
  useEffect(() => {
    if (!shown) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      const next = await get<LobbyView & {error?: string}>(`/api/lobby/${shown}`, controller.signal);
      if (controller.signal.aborted) return;
      if (next && !next.error && Array.isArray(next.members)) {
        setView(next);
        setViewError("");
      } else {
        setViewError(next?.error || "Could not read the selected lobby. Reconnecting…");
        if (next?.error) setView(null);
      }
      timer = setTimeout(() => void read(), 1000);
    }
    void read();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [shown, viewRefresh]);

  /** Refresh the list and details after a lobby action and surface the service's response. */
  const act = async (path: string, body: object = {}) => {
    const answer = await post<{warning?: string}>(path, body);
    if (answer.error) multiplayerNotice("lobby-action", "Lobby action failed", answer.error);
    if (answer.warning) multiplayerNotice("session-switch", "Multiplayer session changed", answer.warning, "warning");
    setListRefresh(v => v + 1);
    setViewRefresh(v => v + 1);
    return answer;
  };

  useMultiplayerNotice("lobby-offline", "Lobby service", offline ? "Map2Lap's server does not answer. Reconnecting…" : overview?.error);
  useMultiplayerNotice("lobby-view", "Could not read the lobby", shown ? viewError : "");
  return <div className={styles.panel}>
    {overview && <HostPanel tracks={overview.tracks} hosting={overview.hosting} acOk={acOk} settings={settings} act={act}
      onInstalled={() => setListRefresh(v => v + 1)} />}
    {middle && createPortal(<LobbyList lobbies={overview?.lobbies ?? null} picked={shown}
      onPick={id => { setPicked(id); setViewError(""); }} />, middle)}
    {details && view && view.id === shown && createPortal(<LobbyDetails view={view} act={act}
      onLeft={() => {setPicked(null); setViewError("");}} />, details)}
  </div>;
}
