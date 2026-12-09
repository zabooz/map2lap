import {useState} from "react";
import shell from "../App.module.css";
import {fmtSize} from "../format";
import card from "./StatusCard.module.css";
import type {LobbyView, Member} from "./SelfHosted";
import styles from "./LobbyDetails.module.css";

const KIND = {route: "Route", circuit: "Circuit", area: "Area"};
const SKY = {light: "Clear", medium: "Partly cloudy", heavy: "Overcast"};
const STRENGTH = {light: "Light", medium: "Moderate", heavy: "Heavy"};
const FAILED = {version: "Other Map2Lap version", data: "Other map data", build: "Build differs"};

/** A member's state as the list shows it. Pure. */
function memberState(m: Member) {
  if (m.host) return "Host";
  if (m.state === "ready") return "Ready ✓";
  if (m.state === "building") return `Building ${Math.round(100 * (m.progress ?? 0))} %`;
  if (m.state === "failed") return m.reason ? FAILED[m.reason] : "Failed";
  return "Joined";
}

/** The picked lobby in the right details area: its track, conditions, members, and Join / Build / Leave. */
export function LobbyDetails({view, issue, act, onLeft}: {
  view: LobbyView; issue: string; act: (path: string, body?: object) => Promise<{error?: string}>; onLeft: () => void;
}) {
  const [password, setPassword] = useState("");
  const [working, setWorking] = useState(false);
  const run = async (action: string, body: object = {}) => {
    setWorking(true);
    try { return await act(`/api/lobby/${view.id}/${action}`, body); } finally { setWorking(false); }
  };
  const c = view.conditions;
  const state = view.member?.state ?? null;
  return <section className={card.card} aria-label="Lobby">
    <div className={card.content}>
      <div className={card.top}><span className={`${card.badge} ${card.run}`}>{view.you === "host" ? "Your lobby" : "Lobby"}</span>
        <span className={card.time}>{view.members.length}/{view.slots}</span></div>
      <h2 className={card.title}>{view.title}</h2>
      <dl className={card.stats}>
        <div><dt>Course</dt><dd>{KIND[view.kind]}</dd></div>
        {view.length_m ? <div><dt>Length</dt><dd>{fmtSize({length_m: view.length_m, area_m: null})}</dd></div> : null}
        {view.laps ? <div><dt>Laps</dt><dd>{view.laps}</dd></div> : null}
        <div><dt>Region</dt><dd>{view.region}</dd></div>
        <div><dt>Car</dt><dd>{view.car}</dd></div>
        <div><dt>Weather</dt><dd>{c.kind === "dry" ? SKY[c.intensity] : `${STRENGTH[c.intensity]} ${c.kind}`}{c.fog ? " · fog" : ""}</dd></div>
      </dl>
      <ul className={styles.members} aria-label="Members">
        {view.members.map((m, i) => <li key={`${m.name}:${i}`}><span>{m.name}</span>
          <span className={m.state === "ready" && !m.host ? styles.ready : m.state === "failed" ? styles.failed : styles.state}>
            {memberState(m)}</span></li>)}
      </ul>
      {view.you === null && <div className={styles.join}>
        {view.password && <label className={styles.label}>Lobby password
          <input type="password" maxLength={64} value={password} onChange={e => setPassword(e.target.value)} /></label>}
        <div className={shell.actions}><button className={shell.primary} disabled={working}
          onClick={() => void run("join", view.password ? {password} : {})}>Join lobby</button></div>
      </div>}
      {view.you === "member" && <>
        {state === "ready" ? <p className={styles.ready}>Ready. Assetto Corsa starts when the host starts.</p>
          : state === "building" ? null
          : <div className={shell.actions}><button className={shell.primary} disabled={working}
              onClick={() => void run("build")}>{state === "failed" ? "Build again" : "Build track"}</button></div>}
        <div className={shell.actions}><button disabled={working || state === "building"} onClick={async () => {
          const answer = await run("leave");
          if (!answer.error) onLeft();
        }}>Leave</button></div>
      </>}
      {view.you === "host" && <p className={styles.note}>Start and close your lobby on the left.</p>}
      {view.you === "member" && state === null && <p className={styles.note}>Build the track to get your tick.</p>}
      {issue && <p role="alert" className={styles.failed}>{issue}</p>}
    </div>
  </section>;
}
