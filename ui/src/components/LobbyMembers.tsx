import type {Member} from "./SelfHosted";
import styles from "./LobbyMembers.module.css";

const FAILED = {version: "Other Map2Lap version", data: "Other map data", build: "Build differs", content: "Track or layout missing"};

/** A member's state as the list shows it. Pure. */
function memberState(m: Member) {
  if (m.host) return "Host";
  if (m.state === "ready") return "Ready ✓";
  if (m.state === "building") return `Building ${Math.round(100 * (m.progress ?? 0))} %`;
  if (m.state === "failed") return m.reason ? FAILED[m.reason] : "Failed";
  return "Joined";
}

/** Players in the selected lobby and their current build states. */
export function LobbyMembers({members}: {members: Member[]}) {
  return <ul className={styles.members} aria-label="Members">
    {members.map((m, i) => <li key={`${m.name}:${i}`}><span>{m.name}</span>
      <span className={m.state === "ready" && !m.host ? styles.ready : m.state === "failed" ? styles.failed : styles.state}>
        {memberState(m)}</span></li>)}
  </ul>;
}
