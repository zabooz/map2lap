import {useEffect, useRef, useState} from "react";
import {TrackView} from "../editor/scene/view";
import {RaceCars} from "../editor/scene/raceCars";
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
  useEffect(() => cars.current?.update(live), [live, name, trail]);

  return <section className={styles.scene} aria-label="3D race view">
    <div className={styles.canvas} ref={host} />
    <div className={styles.labels} ref={labels} />
    {(error || status) && <div role="status" className={styles.status}>{error || status}</div>}
  </section>;
}
