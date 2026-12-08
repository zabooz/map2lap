import {useEffect, useState} from "react";
import {get} from "../api";
import {livePollMs, type LiveRace} from "../components/liveRace";

/** The race that runs now while `active` (the Multiplayer workspace is open), asked for as often as livePollMs says;
 * null when inactive or the race service does not answer. */
export function useLiveRace(active: boolean): LiveRace | null {
  const [live, setLive] = useState<LiveRace | null>(null);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      const next = await get<LiveRace & {error?: string}>("/api/multiplayer/live", controller.signal);
      if (controller.signal.aborted) return;
      const ok = next && !next.error && Array.isArray(next.cars) ? next : null;
      setLive(ok);
      timer = setTimeout(() => void read(), livePollMs(ok?.state));
    }
    void read();
    return () => { controller.abort(); clearTimeout(timer); setLive(null); };
  }, [active]);
  return active ? live : null;
}
