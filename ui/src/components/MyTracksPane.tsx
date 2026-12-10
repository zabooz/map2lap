import {useEffect, useState} from "react";
import {get} from "../api";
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
export function MyTracksPane({tracks, group, pick, search, filter, note, playDisabled, onKunosPlay, onFilter, onSearch, onGroup, onPick}: {
  tracks: Track[]; group: TrackGroup; pick: string | null; search: string; filter: TrackFilter; note?: string | null; onFilter: (type: TrackFilter) => void;
  playDisabled: boolean; onKunosPlay: (track: KunosTrack) => void;
  onSearch: (value: string) => void; onGroup: (group: TrackGroup) => void; onPick: (t: Track) => void;
}) {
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
      {group === "kunos" ? <KunosList search={search} filter={filter} disabled={playDisabled} play={onKunosPlay} /> :
      <div id="pane-mine" data-testid="my-tracks-list" className={styles.list}>
        {tracks.length ? tracks.map(t => (
          <button key={t.name} className={`${styles.track}${t.name === pick ? ` ${styles.on}` : ""}`} aria-pressed={t.name === pick} onClick={() => onPick(t)}>
            <b title={t.title}>{t.title}</b>
            <small>{TYPE_LABELS[trackMode(t)]} · {t.official ? officialTag(t) : t.outdated
               ? <span className={styles.old}>{versionTag(t)} – old</span> : versionTag(t)}{t.edited && " · Edited"}</small>
            <span className={styles.when}>{t.official ? t.official.published ?? "" : fmtDate(t.saved ?? t.built)}</span>
          </button>
        )) : <p className="empty">{group === "official" ? "No Map2Lap tracks yet." : search.trim() || filter !== "all" ? "No matching tracks." : "No tracks yet. Build one under “New track”."}</p>}
      </div>}
    </div>
  );
}

interface KunosTrack {name: string; layout: string; title: string; kind: Mode}

function KunosList({search, filter, disabled, play}: {
  search: string; filter: TrackFilter; disabled: boolean; play: (track: KunosTrack) => void;
}) {
  const [tracks, setTracks] = useState<KunosTrack[]>([]);
  const [status, setStatus] = useState("Reading installed tracks…");
  useEffect(() => {
    let request: AbortController;
    const refresh = async () => {
      request?.abort();
      const controller = request = new AbortController();
      const data = await get<{tracks: KunosTrack[]}>("/api/kunos", controller.signal);
      if (controller.signal.aborted) return;
      setTracks(data?.tracks ?? []);
      setStatus(data?.tracks ? "" : "Could not read the installed Kunos tracks.");
    };
    void refresh();
    window.addEventListener("focus", refresh);
    return () => { request.abort(); window.removeEventListener("focus", refresh); };
  }, []);
  const query = search.trim().toLowerCase();
  const shown = tracks.filter(t => (filter === "all" || filter === t.kind)
    && [t.name, t.layout, t.title].some(value => value.toLowerCase().includes(query)));
  return <div id="pane-mine" data-testid="my-tracks-list" className={styles.list}>
    {shown.map(t => <div key={`${t.name}/${t.layout}`} className={styles.kunosRow}>
      <span>{t.title}</span>
      <button type="button" disabled={disabled} aria-label={`Play ${t.title}`}
        onClick={() => play(t)}>▶ Play</button>
    </div>)}
    {!shown.length && <p className="empty">{status || (tracks.length ? "No matching tracks." : "No Kunos tracks installed.")}</p>}
  </div>;
}
