import {useCallback, useEffect, useRef, useState} from "react";
import {get} from "../api";
import type {Track, TrackEditorState} from "../types";

/** The tracks built before and the car Play would start with. */
export function useTracks() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [car, setCar] = useState<string | null>(null);
  const asked = useRef(0);

  const reload = useCallback(async () => {
    const k = ++asked.current;
    const r = await get<{tracks?: Track[]; car: string | null}>("/api/tracks");
    if (k !== asked.current || !r?.tracks) return;
    setTracks(r.tracks);
    setCar(r.car);
  }, []);

  useEffect(() => {
    void reload();
    const onFocus = () => void reload();  // Best times may have been saved while AC had focus.
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);

  return {tracks, car, reload};
}

/** The selected track's draft count and whether its Editor files still match. */
export async function fetchTrackEditorState(name: string, signal?: AbortSignal): Promise<TrackEditorState | null> {
  const state = await get<TrackEditorState>(`/api/tracks/${encodeURIComponent(name)}/editor-state`, signal);
  return typeof state?.draft === "number" ? state : null;
}

/** Check the selected KN5 in the background. Refresh on focus for changes made in another tab. */
export function useTrackEditorState(track: Track | undefined) {
  const name = track?.kn5_bytes ? track.name : undefined;
  const key = name ? JSON.stringify([name, track?.kn5_bytes, track?.built, track?.saved]) : null;
  const [result, setResult] = useState<{key: string; state: TrackEditorState | null} | null>(null);

  useEffect(() => {
    if (!name || !key) return;
    let controller: AbortController | undefined;
    const refresh = async () => {
      controller?.abort();
      const request = controller = new AbortController();
      const state = await fetchTrackEditorState(name, request.signal);
      if (!request.signal.aborted) setResult({key, state});
    };
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      controller?.abort();
      window.removeEventListener("focus", refresh);
    };
  }, [name, key]);

  return result?.key === key ? result.state : null;
}
