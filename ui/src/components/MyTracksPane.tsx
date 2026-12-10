import {kunosKey, type useKunosTracks} from "../hooks/useTracks";
import {fmtDate} from "../format";
import type {Mode, Track, TrackGroup} from "../types";
import styles from "./MyTracksPane.module.css";
import {Seg} from "./Seg";

const GROUPS: readonly (readonly [TrackGroup, string])[] = [["built", "Built"], ["official", "Map2Lap"], ["kunos", "Kunos"]];

export type TrackFilter = "all" | Mode;
const TYPE_LABELS: Record<Mode, string> = {area: "Area", route: "Route", circuit: "Circuit"};

/** Older area tracks carry their bounds without an explicit kind. Pure. */
export const trackMode = (track: Track): Mode => track.area ? "area" : track.kind ?? "route";

const versionTag = (t: Track) => (t.version ? `v${t.version}` : "before v0.1");

/** An official track's state in the list: not installed, its version, or the update waiting. Pure. */
const officialTag = ({official: o}: Track) => !o ? "" : o.installed_version == null ? "Not installed"
  : o.update ? `v${o.installed_version} · Update to v${o.version}` : `v${o.installed_version}`;

/** The tracks in the selected My Tracks tab. */
export function MyTracksPane({tracks, group, pick, search, filter, note, kunos, onFilter, onSearch, onGroup, onPick}: {
  tracks: Track[]; group: TrackGroup; pick: string | null; search: string; filter: TrackFilter; note?: string | null; onFilter: (type: TrackFilter) => void;
  kunos: ReturnType<typeof useKunosTracks>;
  onSearch: (value: string) => void; onGroup: (group: TrackGroup) => void; onPick: (t: Track) => void;
}) {
  const empty = group === "kunos" ? kunos.empty : group === "official" ? "No Map2Lap tracks yet."
    : search.trim() || filter !== "all" ? "No matching tracks." : "No tracks yet. Build one under “New track”.";
  const rows = group === "kunos" ? kunos.shown.map(t => (
    <button type="button" key={kunosKey(t)} className={`${styles.track}${t === kunos.picked ? ` ${styles.on}` : ""}`}
      aria-pressed={t === kunos.picked} onClick={() => kunos.select(t)}><b title={t.title}>{t.title}</b></button>
  )) : tracks.map(t => (
    <button key={t.name} className={`${styles.track}${t.name === pick ? ` ${styles.on}` : ""}`} aria-pressed={t.name === pick} onClick={() => onPick(t)}>
      <b title={t.title}>{t.title}</b>
      <small>{TYPE_LABELS[trackMode(t)]} · {t.official ? officialTag(t) : t.outdated
         ? <span className={styles.old}>{versionTag(t)} – old</span> : versionTag(t)}{t.edited && " · Edited"}</small>
      <span className={styles.when}>{t.official ? t.official.published ?? "" : fmtDate(t.saved ?? t.built)}</span>
    </button>
  ));
  return (
    <div className={styles.pane}>
      <Seg choices={GROUPS} value={group} onChoose={onGroup} />
      <div className={styles.filters}>
        <input type="search" className={styles.search} data-testid="my-tracks-search" aria-label="Search tracks"
          placeholder="Search tracks" value={search} onChange={e => onSearch(e.target.value)} />
        <select aria-label="Track type" data-testid="my-tracks-type" value={filter}
          onChange={e => onFilter(e.target.value as TrackFilter)}>
          <option value="all">All types</option>
          {Object.entries(TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {group === "official" && note && <p data-testid="official-note" className={styles.note}>{note}</p>}
      <div id="pane-mine" data-testid="my-tracks-list" className={styles.list}>
        {rows.length ? rows : <p className="empty">{empty}</p>}
      </div>
    </div>
  );
}
