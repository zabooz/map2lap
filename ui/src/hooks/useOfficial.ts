import {useCallback, useEffect, useRef, useState} from "react";
import {get, post} from "../api";
import type {Track} from "../types";

const pause = (ms: number) => new Promise(ok => setTimeout(ok, ms));

export interface OfficialInstall {
  id: string;
  /** Share downloaded, 0 .. 1; null while unknown. */
  part: number | null;
}

interface Progress {state: "idle" | "downloading" | "done" | "error"; id: string | null; done: number; total: number; error: string | null}

/** My tracks → Official: the site's catalog with the installed ones (read when shown), and Install / Update with its
    progress. active: the Official list is on screen. onInstalled: a track was put into AC (the Built list reads it too). */
export function useOfficial(active: boolean, onInstalled: () => void) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [installing, setInstalling] = useState<OfficialInstall | null>(null);
  const [failed, setFailed] = useState<{id: string; error: string} | null>(null);
  const asked = useRef(0);

  const show = useCallback((r: {tracks?: Track[]; error?: string | null} | null) => {
    if (!r?.tracks) return setNote("Map2Lap could not read the official track list");
    setTracks(r.tracks);
    setNote(r.error ?? null);
  }, []);

  const reload = useCallback(async () => {
    const k = ++asked.current;
    const r = await get<{tracks?: Track[]; error?: string | null}>("/api/official");
    if (k === asked.current) show(r);
  }, [show]);

  useEffect(() => {      // (read each time the list is shown: the author may have released a track meanwhile)
    if (!active) return;
    const k = ++asked.current;
    get<{tracks?: Track[]; error?: string | null}>("/api/official").then(r => { if (k === asked.current) show(r); });
  }, [active, show]);

  /** Download and install (or update) the official track id; AC must be closed. */
  const install = async (id: string) => {
    setFailed(null);
    setInstalling({id, part: null});
    const r = await post("/api/official/install", {id});
    let error = r.error ?? null;
    while (!error) {
      await pause(400);
      const p = await get<Progress>("/api/official/progress");
      if (!p) { error = "Map2Lap stopped answering"; break; }
      if (p.state === "error") error = p.error ?? "The install failed";
      if (p.state !== "downloading") break;
      setInstalling({id, part: p.total ? p.done / p.total : null});
    }
    setInstalling(null);
    if (error) setFailed({id, error});
    await reload();
    onInstalled();
  };

  return {tracks, note, installing, failed, install, reload};
}
