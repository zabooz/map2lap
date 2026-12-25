import {useState} from "react";
import type {TrackView} from "../scene/view";
import styles from "./CarReference.module.css";

/** Stands a car of real size where the camera looks, and takes it away again. */
export function CarReference({view}: {view: TrackView}) {
  const [shown, setShown] = useState(false);
  return <div className={styles.bar} data-view-overlay>
    <button type="button" onClick={() => setShown(view.standCar(true))}>{shown ? "Move car here" : "Car to scale"}</button>
    {shown && <><button type="button" onClick={() => setShown(view.standCar(false))}>Hide</button>
      <span>4.5 × 1.8 m</span></>}
  </div>;
}
