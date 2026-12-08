import {useEffect, useState} from "react";
import {get, post} from "../api";
import styles from "./Multiplayer.module.css";

interface Seat {name: string; roll: number; car?: string}
interface Track {track: string; track_version: number | null; installed: boolean}
interface Ticket extends Track {race_id: string; slot: number; start_at_ms: number; car: string; car_installed: boolean; name: string}
interface Grid extends Track {
  round_id: string; server_time_ms: number; scheduled_ms: number | null; grid_size: number; driver: string;
  cars: string[]; installed_cars: string[]; entries: Seat[]; entry: Seat | null; join: Ticket | null;
  preparing: {race_id: string; slot: number; track: string; car: string} | null;
  launch_pending: boolean;
  install_progress: {state: string; id: string | null; done: number; total: number; error: string | null};
}

function remaining(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
const title = (folder: string) => folder.replace(/^m2l_/, "").replaceAll("_", " ");

/** Public races from the site. Only the local Python process reads the AC ticket. */
export function Multiplayer({acOk, settings}: {acOk: boolean; settings: () => void}) {
  const [grid, setGrid] = useState<Grid | null>(null);
  const [car, setCar] = useState("");
  const [issue, setIssue] = useState("");
  const [offline, setOffline] = useState(false);
  const [working, setWorking] = useState(false);
  const [launched, setLaunched] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      const next = await get<Grid & {error?: string}>("/api/multiplayer", controller.signal);
      if (controller.signal.aborted) return;
      if (next && !next.error && Array.isArray(next.cars)) {
        setOffset(next.server_time_ms - Date.now());
        setGrid(next);
        if (!next.launch_pending) setLaunched("");
        setOffline(false);
      } else { setOffline(true); }
      timer = setTimeout(() => void read(), 3500);
    }
    void read();
    const tick = setInterval(() => setClock(Date.now()), 500);
    return () => {controller.abort(); clearTimeout(timer); clearInterval(tick);};
  }, [refresh]);

  const action = async (kind: "join" | "roll" | "install", body: object) => {
    setWorking(true); setIssue("");
    try {
      const answer = await post(`/api/multiplayer/${kind}`, body);
      if (answer.error) setIssue(answer.error);
      else if (kind === "join") setLaunched(grid?.join?.race_id ?? "");
      setRefresh(v => v + 1);
    } finally { setWorking(false); }
  };
  const now = clock + offset;
  const ticket = grid?.join && grid.join.start_at_ms > now ? grid.join : null;
  const track = ticket ?? grid;
  const selected = grid?.entry?.car || (grid?.installed_cars.includes(car) ? car : grid?.installed_cars[0]) || "";
  const deadline = ticket?.start_at_ms ?? grid?.scheduled_ms;
  const progress = grid?.install_progress;
  const installing = progress?.state === "downloading";
  const installError = progress?.id === track?.track.replace(/^m2l_/, "") && progress?.state === "error" ? progress.error : "";
  const blocked = working || offline || installing;

  return <section className={styles.workspace} aria-label="Multiplayer">
    <header className={styles.head}><span className={styles.flag} aria-hidden="true"/><span>Map2Lap / Racing</span>
      <button type="button" onClick={() => setRefresh(v => v + 1)} disabled={working}>Refresh</button></header>
    <h1 className={styles.heading}>Multiplayer</h1>
    {offline && <p role="status" className={styles.notice}>Race service unavailable. Reconnecting…</p>}
    {!grid || !track ? <p>{offline ? "Check your internet connection." : "Reading the next grid…"}</p> : <>
      <article className={styles.card}>
        <div className={styles.intro}><span className={styles.kicker}>{ticket ? "Your grid is ready" : grid.preparing ? "Your race" : "Next grid"}</span>
          <h2>{title(grid.preparing?.track ?? track.track)}</h2><span>{!grid.preparing && track.track_version ? `Official · v${track.track_version}` : "Official track"}</span></div>
        <div className={styles.clock}><span>{ticket ? "Green in" : grid.preparing ? "Server status" : "Registration closes in"}</span>
          <b>{grid.preparing ? "Loading grid" : deadline ? remaining(deadline - now) : "Manual start"}</b></div>
      </article>
      <div className={styles.columns}>
        <section className={styles.panel}><h2>Your entry</h2><p>{ticket?.name || grid.driver}</p>
          {ticket ? <p>Grid #{ticket.slot} · <strong>{ticket.car}</strong></p> : grid.preparing ? <p>Assigned car: {grid.preparing.car}</p> :
            <label className={styles.label}>Car<select value={selected} disabled={blocked || !!grid.entry}
                onChange={event => setCar(event.target.value)}>
              {!selected && <option value="">No eligible car installed</option>}
              {grid.cars.map(model => <option key={model} value={model} disabled={!grid.installed_cars.includes(model)}>
                {model}{grid.installed_cars.includes(model) ? "" : " · not installed"}</option>)}</select></label>}
          {!acOk ? <button className={styles.action} onClick={settings}>Set Assetto Corsa folder</button>
            : grid.preparing ? <p className={styles.entered}>Grid #{grid.preparing.slot}. Your join button will appear here.</p>
            : !track.installed ? <button className={styles.action} disabled={blocked} onClick={() =>
              void action("install", {track: track.track, track_version: track.track_version, race_id: ticket?.race_id})}>
              {installing ? `Installing ${progress?.total ? Math.floor(100 * progress.done / progress.total) + "%" : "…"}` : "Install race track"}</button>
            : ticket ? <button className={styles.action} disabled={blocked || !ticket.car_installed || grid.launch_pending || launched === ticket.race_id}
              onClick={() => void action("join", {race_id: ticket.race_id})}>
              {grid.launch_pending || launched === ticket.race_id ? "Assetto Corsa launched" : working ? "Starting…" : ticket.car_installed ? "Join in Assetto Corsa" : "Install the assigned car"}</button>
            : grid.entry ? <p className={styles.entered}>Entered · rolled {grid.entry.roll}. Join here when the grid closes.</p>
            : <button className={styles.action} disabled={blocked || !selected || !grid.scheduled_ms || grid.scheduled_ms <= now || grid.entries.length >= grid.grid_size} onClick={() =>
              void action("roll", {round_id: grid.round_id, track: grid.track, track_version: grid.track_version, car: selected})}>
                {working ? "Entering…" : !grid.scheduled_ms ? "Registration paused" : grid.entries.length >= grid.grid_size ? "Grid full" : "Roll & enter race"}</button>}
          {(issue || installError) && <p className={styles.notice} role="alert">{issue || installError}</p>}
        </section>
        <section className={styles.panel}><h2>Next race entries <small>{grid.entries.length} / {grid.grid_size}</small></h2>
          {grid.entries.length ? <ol className={styles.list}>{grid.entries.map((seat, i) => <li key={i}>
            <span>{seat.name}</span><strong>{seat.roll}</strong></li>)}</ol> : <p>No players entered yet.</p>}
          <p className={styles.note}>One roll per driver. Higher rolls start ahead; the earlier entry wins a tie.</p>
        </section>
      </div>
    </>}
  </section>;
}
