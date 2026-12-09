import {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {get, post} from "../api";
import type {WeatherOptions} from "../editor/scene/weather";
import {HostPanel} from "./HostPanel";
import {LobbyDetails} from "./LobbyDetails";
import {LobbyList} from "./LobbyList";
import styles from "./SelfHosted.module.css";

export type LobbyKind = "route" | "circuit" | "area";
/** One lobby in the site's list (no address, password or code: those stay with the local server). */
export interface LobbyItem {
  id: string; track: string; title: string; kind: LobbyKind; length_m: number | null; region: string; car: string;
  laps: number | null; host: string; members: number; slots: number; password: boolean; started: boolean;
  conditions: Omit<WeatherOptions, "windscreenSnow">;
}
export interface Member {
  name: string; state: "joined" | "building" | "ready" | "failed"; progress: number | null;
  reason: "version" | "data" | "build" | null; host: boolean;
}
/** This installation's own build state in a lobby, as the local server keeps it. */
export interface Membership {id: string | null; state: "building" | "ready" | "failed" | null}
/** The picked lobby: can_drive says the site holds a ticket for this installation (the page never sees it). */
export interface LobbyView extends Omit<LobbyItem, "members"> {
  members: Member[]; starts: number; you: "host" | "member" | null; can_drive: boolean; member: Membership | null;
}
export interface Hosting {
  phase: "closed" | "waiting" | "race" | "free"; lobby: string | null; reachable: boolean; ports: "upnp" | "manual" | null;
  members: Member[]; starts: number; kind: LobbyKind | null; error: string | null; track: string | null;
}
/** One of the user's tracks: reason says why it cannot host a lobby (null: it can). */
export interface HostTrack {name: string; title: string | null; kind: LobbyKind; built: number | null; places: number; reason: string | null}
interface Overview {tracks: HostTrack[]; lobbies: LobbyItem[]; error: string | null; hosting: Hosting}

const LIST_MS = 10_000;     // the lobby list and the user's tracks
const VIEW_MS = 3_500;      // the picked lobby, as official races' grid

/** Multiplayer → Self-hosted: host a lobby (left), the open lobbies (middle), the picked lobby (right). */
export function SelfHosted({acOk, settings, details, middle}: {
  acOk: boolean; settings: () => void; details: HTMLElement | null; middle: HTMLElement | null;
}) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [offline, setOffline] = useState(false);
  const [listRefresh, setListRefresh] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [view, setView] = useState<LobbyView | null>(null);
  const [viewRefresh, setViewRefresh] = useState(0);
  const [issue, setIssue] = useState("");
  // the start each lobby was last driven at: AC starts by itself once per start of the host (an area: whenever it may)
  const driven = useRef(new Map<string, number>());

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      const next = await get<Overview & {error?: string}>("/api/lobby", controller.signal);
      if (controller.signal.aborted) return;
      if (next && Array.isArray(next.tracks)) { setOverview(next); setOffline(false); } else setOffline(true);
      timer = setTimeout(() => void read(), LIST_MS);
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
        const last = driven.current.get(next.id);
        if (last === undefined) driven.current.set(next.id, next.kind === "area" ? -1 : next.starts);
        if (next.can_drive && next.starts > (driven.current.get(next.id) ?? 0)) {
          driven.current.set(next.id, next.starts);
          const answer = await post(`/api/lobby/${next.id}/drive`, {});
          if (answer.error) setIssue(answer.error);
        }
      } else if (next?.error) { setView(null); setIssue(next.error); }
      timer = setTimeout(() => void read(), VIEW_MS);
    }
    void read();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [shown, viewRefresh]);

  /** A lobby call of the picked lobby or the host's (whose panel shows its own errors); the lists are read again after it. */
  const act = async (path: string, body: object = {}) => {
    setIssue("");
    const answer = await post(path, body);
    if (answer.error && path.startsWith(`/api/lobby/${shown}/`)) setIssue(answer.error);
    setListRefresh(v => v + 1);
    setViewRefresh(v => v + 1);
    return answer;
  };

  return <div className={styles.panel}>
    {offline && <p role="status" className={styles.notice}>Map2Lap's server does not answer. Reconnecting…</p>}
    {overview && <HostPanel tracks={overview.tracks} hosting={overview.hosting} acOk={acOk} settings={settings} act={act} />}
    {middle && createPortal(<LobbyList lobbies={overview?.lobbies ?? null} error={overview?.error ?? null} picked={shown}
      onPick={id => { setPicked(id); setIssue(""); }} />, middle)}
    {details && view && view.id === shown && createPortal(<LobbyDetails view={view} issue={issue} act={act}
      onLeft={() => setPicked(null)} />, details)}
  </div>;
}
