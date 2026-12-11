import {useEffect, useRef, useState} from "react";
import {get} from "../api";
import shell from "../App.module.css";
import {DEFAULT_WEATHER, type WeatherOptions} from "../editor/scene/weather";
import type {Track} from "../types";
import {useOfficial} from "../hooks/useOfficial";
import {Seg} from "./Seg";
import type {Hosting, HostTrack} from "./SelfHosted";
import {SESSION_NAMES, type LobbySession} from "./lobbySession";
import styles from "./HostPanel.module.css";
import {LOBBY_TOAST, lobbyToast} from "./lobbyStart";
import {toasts} from "./toastStore";

type Cars = {cars: {id: string; name: string}[]; last: string | null};
const LAPS = [1, 2, 3, 5, 10, 15, 20, 30];
// a reason a rebuild cures (an edited track would lose its Editor changes: that rebuild stays in My tracks)
const REBUILDABLE = new Set(["Not built", "Built with another Map2Lap version", "Map data changed since this build", "Built over a day ago"]);

function trackKey(track: Pick<HostTrack, "name" | "layout">) {
  return track.layout ? `${track.name}/${track.layout}` : track.name;
}

/** Host a lobby on a personal build, published Map2Lap track or Kunos layout. */
export function HostPanel({tracks, hosting, acOk, settings, act, onInstalled}: {
  tracks: HostTrack[]; hosting: Hosting; acOk: boolean; settings: () => void;
  onInstalled: () => void;
  act: (path: string, body?: object) => Promise<{error?: string}>;
}) {
  const [source, setSource] = useState<HostTrack["source"]>("m2l");
  const [selected, setSelected] = useState({m2l: "", official: "", kunos: ""});
  const [cars, setCars] = useState<Cars | null>(null);
  const [car, setCar] = useState("");
  const [minutes, setMinutes] = useState(13 * 60);
  const [weather, setWeather] = useState<WeatherOptions>({...DEFAULT_WEATHER});
  const [preferredSession, setSession] = useState<LobbySession>("race");
  const [laps, setLaps] = useState(3);
  const [slots, setSlots] = useState(8);
  const [password, setPassword] = useState("");
  const [working, setWorking] = useState(false);
  const [rebuilding, setRebuilding] = useState("");

  useEffect(() => {
    let alive = true;
    void get<Cars>("/api/cars").then(answer => {
      if (!alive || !answer || !Array.isArray(answer.cars)) return;
      setCars(answer);
      setCar(old => old || answer.cars.find(c => c.id === answer.last)?.id || answer.cars[0]?.id || "");
    });
    return () => { alive = false; };
  }, []);

  // the start in a toast: "Starting lobby…" until the site lists the lobby, then "Lobby started", which goes by itself
  const wasStarting = useRef(false);
  const starting = hosting.phase !== "closed" && !hosting.reachable;
  useEffect(() => {
    const toast = lobbyToast(hosting, wasStarting.current);
    if (toast) toasts.post(toast);
    else toasts.remove(LOBBY_TOAST);
    wasStarting.current = starting;
  }, [hosting, starting]);
  useEffect(() => () => toasts.remove(LOBBY_TOAST), []);

  const catalog = useOfficial(acOk && source === "official" && hosting.phase === "closed", onInstalled);
  const installed = tracks.filter(t => t.source === source);
  const choices = new Map<string, HostTrack | Track>(installed.map(t => [trackKey(t), t]));
  if (source === "official") {
    for (const published of catalog.tracks) {
      if (published.edited) continue;
      const local = choices.get(published.name);
      if (!local || ("reason" in local && local.reason === "Not built")) choices.set(published.name, published);
    }
  }
  const choice = choices.get(selected[source]) ?? installed.find(t => !t.reason) ?? choices.values().next().value;
  const track = choice && "sessions" in choice ? choice : undefined;
  const download = choice && "official" in choice ? choice.official : undefined;
  const stock = source === "kunos";
  const stockFog = stock && weather.kind === "dry" && weather.fog;
  const session = track?.sessions.includes(preferredSession) ? preferredSession : track?.sessions[0];
  const places = Math.max(2, track?.places ?? 2);     // (the server's: the start places, at most 8 players)
  const update = <K extends keyof WeatherOptions>(key: K, value: WeatherOptions[K]) => setWeather(old => ({...old, [key]: value}));
  const run = async (path: string, body?: object) => {
    setWorking(true);
    try {
      return await act(path, body);
    } finally { setWorking(false); }
  };

  if (!acOk) return <section className={styles.host} aria-label="Host a lobby">
    <button onClick={settings}>Set Assetto Corsa folder</button></section>;

  if (hosting.phase !== "closed") {
    const mine = tracks.find(t => t.name === hosting.track && (t.layout || "") === (hosting.layout || ""));
    return <section className={styles.host} aria-label="Host a lobby">
      <p className={styles.open}>Lobby open</p>
      <p className={styles.trackName}>{mine?.title ?? hosting.track}{hosting.session && ` · ${SESSION_NAMES[hosting.session]}`}</p>
      <p className={styles.muted}>{hosting.phase === "race" ? "Race running. The lobby returns here after it."
        : hosting.phase === "free" ? "Open for driving." : `${hosting.members.length || 1} in the lobby`}</p>
      <div className={shell.actions}>
        <button className={shell.playAct} disabled={working || hosting.phase === "race"}
          onClick={() => void run("/api/lobby/play")}>Start</button>
        <button disabled={working} onClick={() => void run("/api/lobby/close")}>Close lobby</button>
      </div>
    </section>;
  }

  return <section className={styles.host} aria-label="Host a lobby">
    <div className={styles.trackHeader}>
      <label htmlFor="lobby-track">Track</label>
      <div role="group" aria-label="Course source">
        <Seg choices={[["m2l", "Own tracks"], ["official", "M2L"], ["kunos", "Kunos"]] as const} value={source} onChoose={setSource} />
      </div>
    </div>
    {!choice ? <p className={styles.muted}>{source === "kunos" ? "No Kunos tracks found in this AC installation."
      : source === "official" ? catalog.note || "No Map2Lap tracks available." : "Build a Map2Lap track to host it here."}</p> : <>
      <select className={styles.trackSelect} id="lobby-track" value={trackKey(choice)}
        onChange={e => setSelected({...selected, [source]: e.target.value})}>
        {Array.from(choices.values(), t => <option key={trackKey(t)} value={trackKey(t)} className={"reason" in t && t.reason ? styles.unfit : undefined}
          title={"reason" in t ? t.reason ?? undefined : undefined}>{t.title || t.name}</option>)}
      </select>
      {download && <>
        <button disabled={!!catalog.installing} onClick={() => void catalog.install(download.id)}>
          {catalog.installing?.id === download.id ? "Installing…" : "Install track"}</button>
        {catalog.failed?.id === download.id && <p className={styles.notice}>{catalog.failed.error}</p>}
      </>}
    </>}
    {track && <>
      {track.reason && <div className={styles.reason}>
        <p className={styles.notice}>{track.reason}</p>
        {source === "m2l" && REBUILDABLE.has(track.reason) && (rebuilding === track.name
          ? <p className={styles.muted}>Rebuilding. It can host once the build is done.</p>
          : <button type="button" disabled={working} onClick={async () => {
              const answer = await run("/api/rebuild", {name: track.name});
              if (!answer.error) setRebuilding(track.name);
            }}>Rebuild</button>)}
      </div>}
      <label className={styles.label}>Session
        <select value={session} disabled={track.sessions.length === 1}
          onChange={e => setSession(e.target.value as LobbySession)}>
          {track.sessions.map(value => <option key={value} value={value}>{SESSION_NAMES[value]}</option>)}
        </select></label>
      <label className={styles.label}>Car
        <select value={car} disabled={!cars} onChange={e => setCar(e.target.value)}>
          {cars?.cars.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></label>
      <label className={styles.label}>Time of day <span className={styles.value}>
        {`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`}</span>
        <input type="range" min={0} max={1439} value={minutes} onChange={e => setMinutes(Number(e.target.value))} /></label>
      <div className={styles.pair}>
        <label className={styles.label}>Weather
          <select value={weather.kind} onChange={e => update("kind", e.target.value as WeatherOptions["kind"])}>
            <option value="dry">Dry</option><option value="rain">Rain</option><option value="snow">Snow</option>
          </select></label>
        <label className={styles.label}>{stockFog ? "Fog density" : weather.kind === "dry" ? "Cloud cover" : "Intensity"}
          <select value={stockFog && weather.intensity === "medium" ? "light" : weather.intensity} onChange={e => update("intensity", e.target.value as WeatherOptions["intensity"])}>
            <option value="light">{weather.kind === "dry" && !stockFog ? "Clear" : "Light"}</option>
            {!stockFog && <option value="medium">{weather.kind === "dry" ? "Partly cloudy" : "Moderate"}</option>}
            <option value="heavy">{weather.kind === "dry" && !stockFog ? "Overcast" : "Heavy"}</option>
          </select></label>
      </div>
      <div className={styles.pair}>
        <label className={styles.label}>Season
          <select value={weather.kind === "snow" ? "winter" : weather.season} disabled={weather.kind === "snow"}
            onChange={e => update("season", e.target.value as WeatherOptions["season"])}>
            <option value="spring">Spring</option><option value="summer">Summer</option>
            <option value="autumn">Autumn</option><option value="winter">Winter</option>
          </select></label>
        {session === "race" && track.kind === "circuit" && <label className={styles.label}>Laps
          <select value={laps} onChange={e => setLaps(Number(e.target.value))}>
            {LAPS.map(n => <option key={n} value={n}>{n}</option>)}
          </select></label>}
      </div>
      {(!stock || weather.kind === "dry") && <label className={styles.check}><input type="checkbox" checked={weather.fog}
        onChange={e => update("fog", e.target.checked)} />{stock ? "Fog" : "Additional fog"}</label>}
      <div className={styles.pair}>
        <label className={styles.label}>Places
          <select value={Math.min(slots, places)} onChange={e => setSlots(Number(e.target.value))}>
            {Array.from({length: places - 1}, (_, i) => i + 2).map(n => <option key={n} value={n}>{n}</option>)}
          </select></label>
        <label className={styles.label}>Lobby password
          <input type="password" maxLength={64} value={password} placeholder="Optional"
            onChange={e => setPassword(e.target.value)} /></label>
      </div>
      <div className={`${shell.actions} ${styles.openActions}`}>
        <button className={shell.primary} disabled={working || !!track.reason || !car}
          onClick={() => void run("/api/lobby/host", {track: track.name, source, layout: track.layout, car, session, clock: minutes / 60, weather,
            laps: session === "race" && track.kind === "circuit" ? laps : undefined, slots: Math.min(slots, places),
            lobby_password: password || undefined})}>{working ? "Opening …" : "Open lobby"}</button>
      </div>
    </>}
  </section>;
}
