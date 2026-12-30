import {Seg} from "../components/Seg";
import type {Layout} from "./layout";
import {hasSeasons,seasonNames,SEASONS,seasonOf,type StudioSeason} from "./season";
import panel from "./StudioPanel.module.css";

const choices=SEASONS.map(season=>[season,seasonNames[season]] as const);

/** The season of the land and its plants, in the preview and in Assetto Corsa. */
export function SeasonChoice({plan,choose}:{plan:Pick<Layout,"season"|"fastDesign">; choose:(season:StudioSeason)=>void}) {
  const on=hasSeasons(plan);
  return <div className={panel.row} role="group" aria-label="Season" title={on ? "The track is exported in this season. Play can still choose another" : "This design is not on Earth and has no seasons"}>
    <span className={panel.name}>Season</span>
    <Seg className={panel.sides} choices={choices} value={on ? seasonOf(plan) : null} disabled={!on} onChoose={choose}/>
  </div>;
}
