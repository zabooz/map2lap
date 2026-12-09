import {fmtSize} from "../format";
import type {LobbyItem} from "./SelfHosted";
import styles from "./LobbyList.module.css";

const KIND = {route: "Route", circuit: "Circuit", area: "Area"};

/** The open lobbies, newest first (the site's order), in the middle area where other tabs show the map. */
export function LobbyList({lobbies, error, picked, onPick}: {
  lobbies: LobbyItem[] | null; error: string | null; picked: string | null; onPick: (id: string) => void;
}) {
  return <div className={styles.space}>
    <h2 className={styles.heading}>Open lobbies</h2>
    {error && <p role="status" className={styles.note}>{error}</p>}
    {lobbies === null ? <p className={styles.note}>Reading the lobbies …</p>
      : !lobbies.length ? <p className={styles.note}>No open lobbies. Host one on the left.</p>
      : <table className={styles.table} aria-label="Lobbies">
        <thead><tr><th>Track</th><th>Kind</th><th>Region</th><th>Host</th><th>Car</th><th>Players</th>
          <th aria-label="Password" /></tr></thead>
        <tbody>{lobbies.map(l => <tr key={l.id} aria-selected={l.id === picked} className={l.id === picked ? styles.picked : undefined}
          onClick={() => onPick(l.id)}>
          <td><button type="button" className={styles.pick} onClick={e => { e.stopPropagation(); onPick(l.id); }}>{l.title}</button></td>
          <td>{KIND[l.kind]}{l.length_m ? ` · ${fmtSize({length_m: l.length_m, area_m: null})}` : ""}</td>
          <td>{l.region}</td><td>{l.host}</td><td>{l.car}</td>
          <td>{l.members}/{l.slots}{l.started ? " · racing" : ""}</td>
          <td>{l.password ? <span title="Lobby password">🔒</span> : ""}</td>
        </tr>)}</tbody>
      </table>}
  </div>;
}
