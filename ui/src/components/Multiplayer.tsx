import {lazy, Suspense, useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {get, post} from "../api";
import shell from "../App.module.css";
import type {Track as InstalledTrack} from "../types";
import {isOn, type LiveRace, type RaceResult} from "./liveRace";
import {LiveRacePanel, RaceGridPanel, RaceResultsPanel, RaceTrackPanel, type RaceFacts, type GridPlace} from "./RacePanels";
import {feedOffline, type Feed} from "./feedState";
import type {Qualified} from "./QualifyingDialog";
import {Seg} from "./Seg";
import {SessionCard} from "./SessionCard";
import {multiplayerNotice, useMultiplayerNotice} from "./multiplayerNotices";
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
interface SessionLobby {
  id: string; title: string; car: string; kind: string; you: "host" | "member"; starts: number; can_drive: boolean; build_error?: string | null;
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

/** The driver's current starting place, including the AI on this grid. Pure. */
function startingPlace(rows?: GridPlace[], driver?: Seat | null) {
  return rows?.find(row => row.kind === "player" && row.name === driver?.name)?.position;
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
export const MULTIPLAYER_KINDS: readonly (readonly [MultiplayerKind, string])[] = [["official", "Official"], ["hosted", "Lobbies"]];

type Props = {
  acOk: boolean; settings: () => void; details: HTMLElement | null; onTrack: (name: string) => void; localTrack?: InstalledTrack;
  live: LiveRace | null; visible: boolean; sessionHost: HTMLElement | null;
};

/** The Multiplayer tab: the official races on our server, or lobbies players host on their own PC (the lobby list
 * then takes the middle area, `middle`, where the map is). */
export function Multiplayer({kind, onKind, middle, ...props}: Props & {
  kind: MultiplayerKind; onKind: (kind: MultiplayerKind) => void; middle: HTMLElement | null;
}) {
  const official = props.visible && kind === "official";
  return <section className={styles.controls} hidden={!props.visible} aria-label="Multiplayer">
    {props.visible && <Seg choices={MULTIPLAYER_KINDS} value={kind} onChoose={onKind} />}
    <OfficialRaces {...props} visible={official} />
    {props.visible && !official && <SelfHosted acOk={props.acOk} settings={props.settings} details={props.details} middle={middle} />}
  </section>;
}

/** One official grid subscription owns the global card and the Official tab's race panels. */
function OfficialRaces({acOk, settings, details, onTrack, localTrack, live, visible, sessionHost}: Props) {
  const [grid, setGrid] = useState<Grid | null>(null);
  const [car, setCar] = useState("");
  const [lobbies, setLobbies] = useState<SessionLobby[]>([]);
  const driven = useRef(new Map<string, number>());
  const [hostError, setHostError] = useState("");
  const [offline, setOffline] = useState("");
  const [working, setWorking] = useState(false);
  const [launched, setLaunched] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const [offset, setOffset] = useState(0);
  const [qualifying, setQualifying] = useState<{round: Grid; car: string} | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let failures = 0;
    let feed: Feed | undefined;
    const started = performance.now();
    async function read() {
      const next = await get<(Grid | {grid: null}) & {feed?: Feed; error?: string; lobbies?: SessionLobby[]; host_error?: string}>("/api/multiplayer", controller.signal);
      if (controller.signal.aborted) return;
      if (next && !next.error) {
        failures = 0;
        feed = next.feed;
        setHostError(next.host_error || "");
        if (next.lobbies) {
          setLobbies(next.lobbies);
          for (const lobby of next.lobbies) {
            const last = driven.current.get(lobby.id) ?? (lobby.kind === "area" ? -1 : lobby.starts);
            driven.current.set(lobby.id, last);
            if (lobby.can_drive && lobby.starts > last) {
              driven.current.set(lobby.id, lobby.starts);
              void post(`/api/lobby/${lobby.id}/drive`, {}).then(answer => {
                if (answer.error) multiplayerNotice("lobby-drive", "Could not start Assetto Corsa", answer.error);
              });
            }
          }
        }
      } else failures++;
      const unavailable = feedOffline(feed, failures, (performance.now() - started) / 1000);
      setOffline(unavailable ? feed?.error || "Race service unavailable. Reconnecting…" : "");
      if (next && !next.error && "cars" in next && Array.isArray(next.cars)) {
        setOffset(next.server_time_ms - Date.now());
        setGrid(next);
        if (!next.launch_pending) setLaunched("");
      }
      timer = setTimeout(() => void read(), 1000);
    }
    void read();
    const tick = setInterval(() => setClock(Date.now()), 500);
    return () => {controller.abort(); clearTimeout(timer); clearInterval(tick);};
  }, [refresh]);

  const mapTrack = grid?.join?.track ?? grid?.preparing?.track ?? (running(grid?.current) ? grid?.current?.track : grid?.track);
  const mapInstalled = grid?.join?.installed ?? grid?.installed;
  useEffect(() => { if (visible && mapTrack) onTrack(mapTrack); }, [visible, mapTrack, mapInstalled, onTrack]);

  const action = async (kind: "join" | "leave" | "install" | "car", body: object) => {
    setWorking(true);
    try {
      const answer = await post<Grid>(`/api/multiplayer/${kind}`, body);
      const titles = {join: "Could not join the race", leave: "Could not leave the queue", install: "Track installation failed", car: "Could not change car"};
      if (answer.error) multiplayerNotice("race-action", titles[kind], answer.error);
      else if (answer.cars) setGrid(answer as Grid);
      else if (kind === "join") setLaunched(grid?.join?.race_id ?? "");
      setRefresh(v => v + 1);
    } finally { setWorking(false); }
  };
  /** The one roll of this round, for the dialog: the site's roll and the starting place it gives now. */
  const qualify = async (round: Grid, car: string): Promise<Qualified> => {
    const answer = await post<Grid & {warning?: string}>("/api/multiplayer/roll",
      {round_id: round.round_id, track: round.track, track_version: round.track_version, car});
    setRefresh(v => v + 1);
    const entry = answer.entry;
    if (answer.error || !entry) return {error: answer.error || "The race service sent no roll. Refresh the grid."};
    if (answer.warning) multiplayerNotice("session-switch", "Multiplayer session changed", answer.warning, "warning");
    if (answer.cars) setGrid(answer as Grid);
    const place = startingPlace(answer.starting_grid, entry) ?? null;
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

  useMultiplayerNotice("lobby-build", "Lobby track build failed", lobbies.find(lobby => lobby.build_error)?.build_error);
  useMultiplayerNotice("lobby-host", "Hosting failed", hostError);
  useMultiplayerNotice("race-offline", "Official races", offline);
  useMultiplayerNotice("race-install", "Track installation failed", installError);
  const frozen = ticket ?? grid?.preparing;
  const queued = !!grid?.entry;
  const untilClose = grid?.registration === "closing" && grid.scheduled_ms && grid.scheduled_ms > now
    ? remaining(grid.scheduled_ms - now) : undefined;
  const place = frozen?.slot ?? startingPlace(grid?.starting_grid, grid?.entry);
  const closed = grid?.registration === "closed" || (grid?.registration === "closing" && !untilClose);
  const ready = !!frozen || (queued && closed);
  const title = lobbies.length ? (lobbies[0].you === "host" ? "Hosting" : "In lobby") + " · " + lobbies[0].title
    : ticket ? "Join open" : ready ? "Preparing grid" : queued ? "Queued" : "Multiplayer";
  const summary = place ? `${title} · P${place}` : title;
  const carName = (id: string) => grid?.car_names?.[id] ?? id;
  return <>
    {visible && (!grid ? <p>{offline ? "Check your internet connection." : "Reading the next grid…"}</p> : <>
      {details && current && createPortal(<>
        <RaceTrackPanel race={current} local={localTrack} stage={running(current) ? "Current race" : "Last race"}
          clockLabel={clockLabel} clock={clockValue} />
        {current.results?.length ? <RaceResultsPanel results={current.results} />
          : isOn(live) && <LiveRacePanel race={live} />}</>, details)}
      <RaceTrackPanel race={grid} local={localTrack} stage="Next grid" clockLabel={signUp!.label} clock={signUp!.value} />
      <RaceGridPanel rows={grid.starting_grid ?? []} frozen={false} players={grid.entries.length} capacity={grid.grid_size} />
    </>)}
    {sessionHost && createPortal(<SessionCard title={summary} ready={ready} clock={queued ? untilClose : undefined}>
      {lobbies.map(lobby => <p key={lobby.id}><strong>{lobby.you === "host" ? "Hosting" : "Joined"}</strong> · {lobby.title} · {lobby.car}</p>)}
      {!grid || !track ? <p>{offline || "Reading the next grid…"}</p> : <>
        <p><strong>Official</strong> · {frozen?.track_info?.title ?? track.track_info?.title ?? track.track}</p>
        {place != null && <p>Starting place <strong>{place}</strong>{grid.entry && <> · Roll {grid.entry.roll}</>}</p>}
        {frozen ? <p>Assigned car · <strong>{carName(frozen.car)}</strong></p>
          : <label className={styles.label}>Car<select value={selected} disabled={blocked || (queued && !signUp?.signUp)}
              onChange={event => {
                if (queued) void action("car", {car: event.target.value, round_id: grid.round_id});
                else setCar(event.target.value);
              }}>
            {!selected && <option value="">No eligible car installed</option>}
            {grid.cars.map(model => <option key={model} value={model} disabled={!grid.installed_cars.includes(model)}>
              {carName(model)}{grid.installed_cars.includes(model) ? "" : " · not installed"}</option>)}</select></label>}
        {queued && <p>{untilClose ? "Registration closes in " + untilClose : ready ? "Waiting for the join ticket." : grid.registration === "paused" ? "Registration paused." : "Waiting for the current race to finish."}</p>}
        {grid.preparing && <p>Waiting for the join ticket.</p>}
        <div className={shell.actions}>
          {!acOk ? <button onClick={settings}>Set Assetto Corsa folder</button>
            : !track.installed && !grid.preparing ? <button className={shell.primary} disabled={blocked} onClick={() =>
              void action("install", {track: track.track, track_version: track.track_version, race_id: ticket?.race_id})}>
              {installing ? `Installing ${progress?.total ? Math.floor(100 * progress.done / progress.total) + "%" : "…"}` : "Install race track"}</button>
            : ticket ? <button className={shell.playAct} disabled={working || installing || !ticket.car_installed || grid.launch_pending || launched === ticket.race_id}
              onClick={() => void action("join", {race_id: ticket.race_id})}>
              {grid.launch_pending || launched === ticket.race_id ? "Assetto Corsa launched" : working ? "Starting…" : ticket.car_installed ? "Join in Assetto Corsa" : "Install the assigned car"}</button>
            : ready ? <button className={shell.playAct} disabled>Join in Assetto Corsa</button>
            : queued ? <button disabled={working || !!offline || !signUp?.signUp} onClick={() => void action("leave", {round_id: grid.round_id})}>Leave queue</button>
            : grid.removed ? <p>Out of this round. You can enter the next race.</p>
            : <button className={shell.primary} disabled={blocked || !selected || !signUp?.signUp || grid.entries.length >= grid.grid_size}
              onClick={() => setQualifying({round: grid, car: selected})}>
                {!signUp?.signUp ? `Registration ${grid.registration === "paused" ? "paused" : "closed"}`
                  : grid.entries.length >= grid.grid_size ? "Grid full" : "Qualifying"}</button>}
        </div>
      </>}
    </SessionCard>, sessionHost)}
    {qualifying && sessionHost && createPortal(<Suspense fallback={null}>
      <QualifyingDialog car={carName(qualifying.car)} onRoll={() => qualify(qualifying.round, qualifying.car)}
        onClose={() => setQualifying(null)} /></Suspense>, sessionHost)}
  </>;
}
