import {useEffect, useRef, useState} from "react";
import {TrackView} from "../editor/scene/view";
import {RaceCars, type SlotAppearance} from "../editor/scene/raceCars";
import {fetchJson, MeshFetchError} from "../editor/scene/requests";
import type {Controls} from "../editor/scene/controls";
import type {FollowTarget, LiveRace, LiveTrail} from "./liveRace";
import styles from "./RaceScene.module.css";

export default function RaceScene({name, live, trail, controls, visible, follow}: {
  name: string; live: LiveRace | null; trail: LiveTrail; controls: Controls; visible: boolean; follow: FollowTarget;
}) {
  const host = useRef<HTMLDivElement>(null), labels = useRef<HTMLDivElement>(null);
  const view = useRef<TrackView | null>(null), cars = useRef<RaceCars | null>(null);
  const [status, setStatus] = useState("Reading the track …");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const scene = new TrackView(host.current!, true);
    view.current = scene;
    cars.current = new RaceCars(labels.current!, trail);
    scene.showRaceCars(cars.current);
    scene.setViewFailed(setError);
    void scene.open(name, (text, progress, about) => {
      setStatus(progress !== undefined || about?.failed || about?.limited ? text : "");
    });
    return () => { scene.dispose(); cars.current = null; view.current = null; };
  }, [name, trail]);
  useEffect(() => view.current?.setControls(controls), [controls, name, trail]);
  useEffect(() => view.current?.show(visible), [visible, name, trail]);
  useEffect(() => cars.current?.follow(follow), [follow, name, trail]);
  const raceId = live?.race_id;
  useEffect(() => {
    const markers = cars.current;
    if (!markers || !raceId) return;
    const abort = new AbortController();
    let retry: ReturnType<typeof setTimeout>;
    const readGrid = async () => {
      try {
        const grid = await fetchJson<{race_id: string; cars: SlotAppearance[]}>("/api/multiplayer/appearance", abort.signal);
        if (grid.race_id !== raceId) throw new Error("Race grid changed");
        if (!abort.signal.aborted) markers.setGrid(grid.cars);
      } catch (error) {
        if (error instanceof MeshFetchError && error.status === 404) return;
        if (!abort.signal.aborted) retry = setTimeout(readGrid, 5000);
      }
    };
    void readGrid();
    return () => { abort.abort(); clearTimeout(retry); markers.clearGrid(); };
  }, [raceId, name, trail]);
  useEffect(() => cars.current?.update(live), [live, name, trail]);

  return <section className={styles.scene} aria-label="3D race view">
    <div className={styles.canvas} ref={host} />
    <div className={styles.labels} ref={labels} />
    {(error || status) && <div role="status" className={styles.status}>{error || status}</div>}
  </section>;
}
