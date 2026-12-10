import {lazy, Suspense, useEffect, useState} from "react";
import {createPortal} from "react-dom";
import {get, post} from "../api";
import shell from "../App.module.css";
import type {Track as InstalledTrack} from "../types";
import {isOn, type LiveRace, type RaceResult} from "./liveRace";
import {LiveRacePanel, RaceGridPanel, RaceResultsPanel, RaceTrackPanel, type RaceFacts, type GridPlace} from "./RacePanels";
import {feedOffline, type Feed} from "./feedState";
import type {Qualified} from "./QualifyingDialog";
import {Seg} from "./Seg";
import {SelfHosted} from "./SelfHosted";
import styles from "./Multiplayer.module.css";

// (the dice need three.js: loaded with the dialog, so the tab itself stays light)
const QualifyingDialog = lazy(() => import("./QualifyingDialog").then(m => ({default: m.QualifyingDialog})));

interface Seat {name: string; roll: number; car?: string}
interface Track extends RaceFacts {track_version: number | null; installed: boolean}
interface Frozen extends RaceFacts {race_id: string; slot: number; car: string; starting_grid?: GridPlace[]}
interface Ticket extends Frozen {installed: boolean; start_at_ms: number; car_installed: boolean; name: string}
/** The latest frozen race, for every viewer, until the next one freezes. */
interface Current extends RaceFacts {
  race_id: string; phase: "loading" | "waiting" | "racing" | "finished" | "failed"; start_at_ms: number | null;
  /** The classification once the race server reported it; null before. */
  results?: RaceResult[] | null;
}
interface Grid extends Track {
  round_id: string; server_time_ms: number; grid_size: number; driver: string;
  /** The next grid's registration: open while a race runs (it closes a registration time after that race ended),
   * closing at `scheduled_ms`, closed from then until the grid freezes, paused without a schedule. */
  registration: "open" | "closing" | "closed" | "paused"; scheduled_ms: number | null;
  cars: string[]; installed_cars: string[]; entries: Seat[]; entry: Seat | null; join: Ticket | null;
  car_names?: Record<string,string>;
  /** The next grid as it stands, the AI included. */
  starting_grid?: GridPlace[];
  preparing: Frozen | null;
  current: Current | null;
  launch_pending: boolean;
  removed: boolean;
  install_progress: {state: string; id: string | null; done: number; total: number; error: string | null};
}

function remaining(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** The clock line of the current race's card: what it waits for, or where it stands. The green light is counted on
 * the page's clock, so the card turns to "Racing" at green, not at the next read of the grid. Pure. */
function raceClock(race: Current, now: number): [label: string, value: string] {
  if ((race.phase === "waiting" || race.phase === "racing") && race.start_at_ms)
    return now < race.start_at_ms ? ["Green in", remaining(race.start_at_ms - now)] : ["Status", "Racing"];
  return ["Status", {loading: "Loading grid", waiting: "On the grid", racing: "Racing", finished: "Finished",
    failed: "Cancelled"}[race.phase]];
}

/** The next grid's registration line and whether players may roll or leave now: open, closing with the time left
 * (closed once the page's clock passes it, before the site's next answer), closed, paused. Pure. */
function registrationClock(grid: Grid, now: number): {label: string; value: string; signUp: boolean} {
  const closes = grid.scheduled_ms;
  if (grid.registration === "closing" && closes && closes > now)
    return {label: "Registration closes in", value: remaining(closes - now), signUp: true};
  const state = grid.registration === "closing" ? "closed" : grid.registration;
  return {label: "Registration", value: {open: "Open", closed: "Closed", paused: "Paused"}[state], signUp: state === "open"};
}

/** Whether a race is still to come or on the road (its track is the one on the map). Pure. */
const running = (race: Current | null | undefined) => !!race && race.phase !== "finished" && race.phase !== "failed";

export type MultiplayerKind = "official" | "hosted";
export const MULTIPLAYER_KINDS: readonly (readonly [MultiplayerKind, string])[] = [["official", "Official"], ["hosted", "Self-hosted"]];

type Props = {
  acOk: boolean; settings: () => void; details: HTMLElement | null; onTrack: (name: string) => void; localTrack?: InstalledTrack;
  live: LiveRace | null;
};

/** The Multiplayer tab: the official races on our server, or lobbies players host on their own PC (the lobby list
 * then takes the middle area, `middle`, where the map is). */
export function Multiplayer({kind, onKind, middle, ...props}: Props & {
  kind: MultiplayerKind; onKind: (kind: MultiplayerKind) => void; middle: HTMLElement | null;
}) {
  return <section className={styles.controls} aria-label="Multiplayer">
    <Seg choices={MULTIPLAYER_KINDS} value={kind} onChoose={onKind} />
    {kind === "official" ? <OfficialRaces {...props} />
      : <SelfHosted acOk={props.acOk} settings={props.settings} details={props.details} middle={middle} />}
  </section>;
}

/** Public races from the site. Only the local Python process reads the AC ticket. */
function OfficialRaces({acOk, settings, details, onTrack, localTrack, live}: Props) {
  const [grid, setGrid] = useState<Grid | null>(null);
  const [car, setCar] = useState("");
  const [issue, setIssue] = useState("");
  const [offline, setOffline] = useState("");
  const [working, setWorking] = useState(false);
  const [launched, setLaunched] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const [offset, setOffset] = useState(0);
  const [qualifying, setQualifying] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let lastTrack = "";
    let failures = 0;
    let feed: Feed | undefined;
    const started = performance.now();
    async function read() {
      const next = await get<(Grid | {grid: null}) & {feed?: Feed; error?: string}>("/api/multiplayer", controller.signal);
      if (controller.signal.aborted) return;
      if (next && !next.error) {
        failures = 0;
        feed = next.feed;
      } else failures++;
      const unavailable = feedOffline(feed, failures, (performance.now() - started) / 1000);
      setOffline(unavailable ? feed?.error || "Race service unavailable. Reconnecting…" : "");
      if (next && !next.error && "cars" in next && Array.isArray(next.cars)) {
        const name = next.join?.track ?? next.preparing?.track ?? (running(next.current) ? next.current!.track : next.track);
        const key = `${name}:${next.join?.installed ?? next.installed}`;
        if (key !== lastTrack) { lastTrack = key; onTrack(name); }
        setOffset(next.server_time_ms - Date.now());
        setGrid(next);
        if (!next.launch_pending) setLaunched("");
      }
      timer = setTimeout(() => void read(), 1000);
    }
    void read();
    const tick = setInterval(() => setClock(Date.now()), 500);
    return () => {controller.abort(); clearTimeout(timer); clearInterval(tick);};
  }, [refresh, onTrack]);

  const action = async (kind: "join" | "leave" | "install", body: object) => {
    setWorking(true); setIssue("");
    try {
      const answer = await post(`/api/multiplayer/${kind}`, body);
      if (answer.error) setIssue(answer.error);
      else if (kind === "join") setLaunched(grid?.join?.race_id ?? "");
      setRefresh(v => v + 1);
    } finally { setWorking(false); }
  };
  /** The one roll of this round, for the dialog: the site's roll and the starting place it gives now. */
  const qualify = async (round: Grid, car: string): Promise<Qualified> => {
    const answer = await post<Grid>("/api/multiplayer/roll",
      {round_id: round.round_id, track: round.track, track_version: round.track_version, car});
    setRefresh(v => v + 1);
    const entry = answer.entry;
    if (answer.error || !entry) return {error: answer.error || "The race service sent no roll. Refresh the grid."};
    const place = answer.starting_grid?.find(row => row.kind === "player" && row.name === entry.name)?.position ?? null;
    return {roll: entry.roll, place};
  };
  const now = clock + offset;
  const ticket = grid?.join && grid.join.start_at_ms > now ? grid.join : null;
  const track = ticket ?? grid;
  const selected = grid?.entry?.car || (grid?.installed_cars.includes(car) ? car : grid?.installed_cars[0]) || "";
  const progress = grid?.install_progress;
  const installing = progress?.state === "downloading";
  const installError = progress?.id === track?.track.replace(/^m2l_/, "") && progress?.state === "error" ? progress.error : "";
  const blocked = working || !!offline || installing;
  const current = grid?.current;
  const [clockLabel, clockValue] = current ? raceClock(current, now) : ["", ""];
  const signUp = grid ? registrationClock(grid, now) : null;

  return <>
    {offline && <p role="status" className={styles.notice}>{offline}</p>}
    {!grid || !track ? <p>{offline ? "Check your internet connection." : "Reading the next grid…"}</p> : <>
      {details && current && createPortal(<>
        <RaceTrackPanel race={current} local={localTrack} stage={running(current) ? "Current race" : "Last race"}
          clockLabel={clockLabel} clock={clockValue} />
        {current.results?.length ? <RaceResultsPanel results={current.results} />
          : isOn(live) && <LiveRacePanel race={live} />}</>, details)}
      <RaceTrackPanel race={grid} local={localTrack} stage="Next grid" clockLabel={signUp!.label} clock={signUp!.value} />
      <RaceGridPanel rows={grid.starting_grid ?? []} frozen={false} players={grid.entries.length} capacity={grid.grid_size} />
        <section className={styles.entry}>
          {ticket ? <p>Grid #{ticket.slot} · <strong>{grid.car_names?.[ticket.car] ?? ticket.car}</strong></p> :
            grid.preparing ? <p>Assigned car: {grid.car_names?.[grid.preparing.car] ?? grid.preparing.car}</p> :
            <label className={styles.label}>Car<select value={selected} disabled={blocked || !!grid.entry}
                onChange={event => setCar(event.target.value)}>
              {!selected && <option value="">No eligible car installed</option>}
              {grid.cars.map(model => <option key={model} value={model} disabled={!grid.installed_cars.includes(model)}>
                {grid.car_names?.[model] ?? model}{grid.installed_cars.includes(model) ? "" : " · not installed"}</option>)}</select></label>}
          <div className={shell.actions}>
          {!acOk ? <button onClick={settings}>Set Assetto Corsa folder</button>
            : grid.preparing ? <p className={styles.entered}>Grid #{grid.preparing.slot}. Your join button will appear here.</p>
            : !track.installed ? <button className={shell.primary} disabled={blocked} onClick={() =>
              void action("install", {track: track.track, track_version: track.track_version, race_id: ticket?.race_id})}>
              {installing ? `Installing ${progress?.total ? Math.floor(100 * progress.done / progress.total) + "%" : "…"}` : "Install race track"}</button>
            : ticket ? <button className={shell.playAct} disabled={working || installing || !ticket.car_installed || grid.launch_pending || launched === ticket.race_id}
              onClick={() => void action("join", {race_id: ticket.race_id})}>
              {grid.launch_pending || launched === ticket.race_id ? "Assetto Corsa launched" : working ? "Starting…" : ticket.car_installed ? "Join in Assetto Corsa" : "Install the assigned car"}</button>
            : grid.entry ? <p className={styles.entered}>Entered · rolled {grid.entry.roll}. Join here when the grid closes.</p>
            : grid.removed ? <p role="status">Out of this round. You can enter the next race.</p>
            : <button className={shell.primary} disabled={blocked || !selected || !signUp!.signUp || grid.entries.length >= grid.grid_size}
              onClick={() => setQualifying(true)}>
                {!signUp!.signUp ? `Registration ${grid.registration === "paused" ? "paused" : "closed"}`
                  : grid.entries.length >= grid.grid_size ? "Grid full" : "Qualifying"}</button>}
          {grid.entry && <button type="button" disabled={working || !!offline || !signUp!.signUp}
            title="Give up your place and roll for this round" onClick={() => void action("leave", {round_id: grid.round_id})}>Leave queue</button>}
          </div>
          {(issue || installError) && <p className={styles.notice} role="alert">{issue || installError}</p>}
        </section>
      {qualifying && <Suspense fallback={null}>
        <QualifyingDialog car={grid.car_names?.[selected] ?? selected} onRoll={() => qualify(grid, selected)}
          onClose={() => setQualifying(false)} /></Suspense>}
    </>}
  </>;
}
