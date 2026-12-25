// Street View through Google's Maps JavaScript API, which tells where the view stands and looks (the keyless embed
// doesn't). It needs the user's own API key, kept in this browser and sent only to Google.
import {useEffect, useEffectEvent, useRef} from "react";
import type {Spot} from "./StreetView";

interface Panorama {
  getPosition(): {lat(): number; lng(): number} | undefined;
  getPov(): {heading: number};
  addListener(event: string, run: () => void): {remove(): void};
}
type Maps = {StreetViewPanorama: new (at: HTMLElement, options: object) => Panorama};
declare global {
  interface Window { google?: {maps?: Maps}; map2lapMaps?: () => void; gm_authFailure?: () => void }
}

let loading: Promise<Maps> | undefined;
function load(key: string) {
  return loading ??= new Promise<Maps>((done, fail) => {
    const script = document.createElement("script");
    window.map2lapMaps = () => done(window.google!.maps!);
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=map2lapMaps`;
    script.onerror = () => { loading = undefined; script.remove(); fail(new Error("Google Maps did not load")); };
    document.head.append(script);
  });
}

/** onRefused: Google refused the key. onFailed: it could not be reached (offline): the key stays. */
export function GooglePanorama({apiKey, start, className, onMoved, onRefused, onFailed}: {
  apiKey: string; start: Spot; className: string; onMoved: (spot: Spot) => void; onRefused: () => void; onFailed: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const moved = useEffectEvent(onMoved), refused = useEffectEvent(onRefused), failed = useEffectEvent(onFailed);
  const open = useEffectEvent((maps: Maps) => new maps.StreetViewPanorama(host.current!,
    {position: {lat: start.latLon[0], lng: start.latLon[1]}, pov: {heading: start.heading, pitch: 0}, referrerPolicy: "origin"}));
  useEffect(() => {
    let alive = true, listeners: {remove(): void}[] = [];
    // (the API loaded with a refused key is dropped: the next key typed is asked anew)
    window.gm_authFailure = () => { loading = undefined; delete window.google; refused(); };
    load(apiKey).then(maps => {
      if (!alive) return;
      const view = open(maps);
      const tell = () => {
        const at = view.getPosition();
        if (at) moved({latLon: [at.lat(), at.lng()], heading: Math.round(view.getPov().heading)});
      };
      listeners = [view.addListener("position_changed", tell), view.addListener("pov_changed", tell)];
    }, () => { if (alive) failed(); });
    return () => { alive = false; listeners.forEach(l => l.remove()); };
  }, [apiKey]);
  return <div ref={host} className={className} />;
}
