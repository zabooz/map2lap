import {fmtBytes, fmtLap, fmtSize} from "../format";
import {gapLabel, resultLabel, type LiveRace, type RaceResult} from "./liveRace";
import type {Mode, Track} from "../types";
import {DEFAULT_WEATHER, type WeatherOptions} from "../editor/scene/weather";
import card from "./StatusCard.module.css";
import styles from "./RacePanels.module.css";

export interface GridPlace {position: number; name: string; kind: "player" | "ai"; roll: number}
export interface RaceFacts {
  track: string;
  track_version?: number | null;
  track_info?: {title: string; kind: Mode; length_m: number | null} | null;
  conditions?: Omit<WeatherOptions, "windscreenSnow">;
  record?: {name: string; total_ms: number} | null;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sky = {light: "Clear", medium: "Partly cloudy", heavy: "Overcast"};
const intensity = {light: "Light", medium: "Moderate", heavy: "Heavy"};

export function RaceTrackPanel({race, local, stage, clockLabel, clock}: {
  race: RaceFacts; local?: Track; stage: string; clockLabel: string; clock: string;
}) {
  const installed = local?.name === race.track && (race.track_version == null || local.official?.version === race.track_version) ? local : undefined;
  const info = race.track_info;
  const title = info?.title || installed?.title || race.track.replace(/^m2l_/, "").replaceAll("_", " ");
  const length = info?.length_m ?? installed?.length_m;
  const kind = info?.kind ?? installed?.kind;
  const c = race.conditions ?? DEFAULT_WEATHER;
  const weather = c.kind === "dry" ? sky[c.intensity] : `${intensity[c.intensity]} ${c.kind}`;
  return <section className={card.card} aria-label="Race track">
    <div className={card.content}>
      <div className={card.top}><span className={`${card.badge} ${card.run}`}>{stage}</span>
        <span className={card.time}>Official{race.track_version ? ` · v${race.track_version}` : ""}</span></div>
      <h2 className={card.title}>{title}</h2>
      <dl className={card.stats}>
        {kind && <div><dt>Course</dt><dd>{cap(kind)}</dd></div>}
        {installed?.area_m ? <div><dt>Dimensions</dt><dd>{fmtSize(installed)}</dd></div> :
          length != null && length > 0 && <div><dt>Length</dt><dd>{fmtSize({length_m:length, area_m:null})}</dd></div>}
        {installed?.tiles != null && <div><dt>Tiles</dt><dd>{installed.tiles}</dd></div>}
        {installed?.kn5_bytes != null && <div><dt>Track file</dt><dd>{fmtBytes(installed.kn5_bytes)}</dd></div>}
        <div><dt>{clockLabel}</dt><dd>{clock}</dd></div>
        <div className={styles.record}><dt>Track record</dt><dd>{race.record ? <>{fmtLap(race.record.total_ms)}
          <small>by {race.record.name}</small></> : "No time yet"}</dd></div>
      </dl>
      <dl className={card.stats} aria-label="Race conditions">
        <div><dt>Weather</dt><dd>{weather}{c.fog ? " · fog" : ""}</dd></div>
        <div><dt>Season</dt><dd>{cap(c.kind === "snow" ? "winter" : c.season)}</dd></div>
        <div><dt>Air</dt><dd>{c.airTemperature} °C</dd></div>
        <div><dt>Road</dt><dd>{c.roadTemperature} °C</dd></div>
        <div><dt>Wind</dt><dd>{c.windSpeed ? `${c.windSpeed} km/h from ${c.windDirection}°` : "Calm"}</dd></div>
      </dl>
    </div>
  </section>;
}

/** The starting grid with each driver's roll: the frozen one, or the next one as it stands (the AI with their rolls in
 * the places players leave; a player who rolls takes the place of the AI with the lowest). `players` of `capacity`
 * have entered the next one. */
export function RaceGridPanel({rows, frozen, players, capacity}: {
  rows: GridPlace[]; frozen: boolean; players: number; capacity: number;
}) {
  return <section className={card.card} aria-label="Starting grid"><div className={card.content}>
    <div className={card.top}><h2 className={card.title}>Starting grid</h2>
      <span className={card.time}>{frozen ? `${rows.length} slots` : `${players} / ${capacity} players`}</span></div>
    {rows.length ? <ol className={styles.list}>{rows.map(row => <li key={row.position} value={row.position}>
      <span className={styles.place}>{row.position}</span><span>{row.name}{row.kind === "ai" && <small> AI</small>}</span>
      <span className={styles.gap} title="Roll">{row.roll}</span>
    </li>)}</ol> : <p className={styles.note}>No players entered yet.</p>}
  </div></section>;
}

/** The race that runs now: each car's place, name and gap to the car ahead (the leader once finished: its race time;
 * a retired car: DNF). */
export function LiveRacePanel({race}: {race: LiveRace}) {
  return <section className={card.card} aria-label="Live race"><div className={card.content}>
    <div className={card.top}><h2 className={card.title}>Live</h2>
      <span className={card.time}>{race.state === "waiting" ? "On the grid" : `${race.cars.length} cars`}</span></div>
    <ol className={styles.list}>{race.cars.map(car => <li key={car.slot} value={car.place}>
      <span className={styles.place}>{car.place}</span><span>{car.name}{car.kind === "ai" && <small> AI</small>}</span>
      <span className={styles.gap}>{gapLabel(car)}</span>
    </li>)}</ol>
  </div></section>;
}

/** A finished race's classification as the race server reported it: place, name and the winner's time or the gap to
 * the winner (DNF). It stays until the next grid freezes and its race takes the right panel. */
export function RaceResultsPanel({results}: {results: RaceResult[]}) {
  const winner = results[0]?.total_ms ?? null;
  return <section className={card.card} aria-label="Race results"><div className={card.content}>
    <div className={card.top}><h2 className={card.title}>Results</h2>
      <span className={card.time}>{results.length} cars</span></div>
    <ol className={styles.list}>{results.map(row => <li key={row.position} value={row.position}>
      <span className={styles.place}>{row.position}</span><span>{row.name}{row.kind === "ai" && <small> AI</small>}</span>
      <span className={styles.gap}>{resultLabel(row, winner)}</span>
    </li>)}</ol>
  </div></section>;
}
