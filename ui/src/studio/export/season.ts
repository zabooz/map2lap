import {unzipSync} from "fflate";
import type {Layout} from "../layout";
import {seasonOf} from "../season";

/** Loads the season in AC. It stands in the block that Play replaces with its own (CONFIG in src/app/studioseason.py). */
export const SEASON_CONFIG="; MAP2LAP_WEATHER_BEGIN\n[INCLUDE: map2lap_seasons.ini]\n; MAP2LAP_WEATHER_END\n";

/** The files that make a track autumn or winter, by path. Map2Lap makes them, since the plants get other models. None in summer.
 * trees: the plant list of the track. */
export async function seasonal(plan:Pick<Layout,"season"|"fastDesign">,trees:string):Promise<[path:string,data:Uint8Array][]> {
  const season=seasonOf(plan);
  if (season==="summer") return [];
  let reason="Check that Map2Lap is still running, or set Season to Summer.";
  try {
    const response=await fetch((globalThis.location?.origin ?? "")+"/api/studio/season",{method:"POST",
      headers:{"Content-Type":"application/json"},body:JSON.stringify({season,world:plan.fastDesign?.world,trees})});
    if (response.ok) return Object.entries(unzipSync(new Uint8Array(await response.arrayBuffer())));
    const problem=await response.json().catch(()=>null);
    if (typeof problem?.error==="string") reason=problem.error;
  } catch { /* Without a connection the first reason holds. */ }
  throw new Error("The season of this track could not be prepared. "+reason);
}
