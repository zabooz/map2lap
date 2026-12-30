import {isEarth} from "./landscape";
import type {Layout} from "./layout";

/** The seasons that look different. Spring is as green as summer. */
export const SEASONS=["summer","autumn","winter"] as const;
export type StudioSeason=typeof SEASONS[number];
export const seasonNames:Record<StudioSeason,string>={summer:"Summer",autumn:"Autumn",winter:"Winter"};

/** Whether the land changes with the season. The designs of the Space group are planets and decks: snow on lava or red sand looks wrong.
 * Keep _has_seasons in src/app/seasons.py in step. Pure. */
export const hasSeasons=({fastDesign}:Pick<Layout,"fastDesign">)=>!fastDesign || isEarth(fastDesign.world);
/** The season that the track shows. Pure. */
export const seasonOf=(plan:Pick<Layout,"season"|"fastDesign">):StudioSeason=>hasSeasons(plan) && plan.season || "summer";
/** The layout in a season. Summer has no entry, so an older layout stays as it is. Pure. */
export const withSeason=(plan:Layout,season:StudioSeason):Layout=>({...plan,season:season==="summer" ? undefined : season});
/** The trees of generated tracks that shed their leaves, and those of them that turn golden (DECIDUOUS and season_texture in src/scenery/treefx.py).
 * The designs' own trees stay green. */
const SHEDS=/^forest_(broadleaf(_[12])?|birch|larch|baobab|shrub(_flowers)?|littleleaf_linden)$/;
export const foliageOf=(plant:string)=>!SHEDS.test(plant) ? "evergreen" : /_(birch|larch)$/.test(plant) ? "golden" : "red";
export const validSeason=(value:unknown)=>value===undefined || value==="autumn" || value==="winter";
