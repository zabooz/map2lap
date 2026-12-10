import {useEffect, useState, useSyncExternalStore, type RefObject} from "react";
import {LiveTrail, type LiveRace} from "../components/liveRace";

/** No view for this long, ms: the race is gone from view (the race server or the site does not answer). The site
 * sends up to 18 views per second; a race server that does not answer holds it up to 4 s (the site's timeout), so a single
 * failed read does not empty the map. */
const STALE_MS = 6000;

function watchVisibility(update: () => void) {
  document.addEventListener("visibilitychange", update);
  return () => document.removeEventListener("visibilitychange", update);
}

const pageVisible = () => document.visibilityState === "visible";

/** The race shown on the visible official map, from the stream of
 * GET /api/multiplayer/live: `live` is the newest view (places, names, gaps; null when inactive or nothing arrived
 * for STALE_MS), `trail` the views to glide the cars on the map between. The browser's EventSource connects again by
 * itself after the stream ends. */
export function useLiveRace(watchingRace: boolean, map: RefObject<HTMLElement | null>): {live: LiveRace | null; trail: LiveTrail} {
  const visible = useSyncExternalStore(watchVisibility, pageVisible);
  const [inViewport, setInViewport] = useState(false);
  useEffect(() => {
    if (!map.current) return;
    const observer = new IntersectionObserver(([entry]) => setInViewport(entry.isIntersecting));
    observer.observe(map.current);
    return () => observer.disconnect();
  }, [map]);
  const active = watchingRace && visible && inViewport;
  const [live, setLive] = useState<LiveRace | null>(null);
  const [trail] = useState(() => new LiveTrail());
  useEffect(() => {
    if (!active) return;
    const source = new EventSource("/api/multiplayer/live");
    let stale: ReturnType<typeof setTimeout>;
    const fresh = () => {
      clearTimeout(stale);
      stale = setTimeout(() => { trail.clear(); setLive(null); }, STALE_MS);
    };
    source.onmessage = event => {
      let next: LiveRace;
      try { next = JSON.parse(event.data); } catch { return; }
      if (!Array.isArray(next?.cars)) return;
      trail.push(next, Date.now());
      setLive(next);
      fresh();
    };
    return () => { source.close(); clearTimeout(stale); trail.clear(); setLive(null); };
  }, [active, trail]);
  return {live: active ? live : null, trail};
}
