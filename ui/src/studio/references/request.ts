import type {Route} from "../curves";
import type {Layout} from "../layout";
import type {Tile} from "./geo";
import {samples,type Batch,type Reading,type Piece} from "./widths";

export interface Photo {photo:string; source:string; credit:string}

/** A local server request which stops when the author leaves the drawing or cancels an operation. */
async function request(path:string,body:unknown,signal:AbortSignal) {
  const response=await fetch("/api/studio/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal});
  if (!response.ok) throw new Error("Could not load the aerial photo.");
  return response.json();
}

/** One re-encoded tile, or no coverage. */
export async function picture(tile:Tile,signal:AbortSignal):Promise<Photo|null> {
  const answer=await request("aerial",{tile},signal);
  return answer?.photo && typeof answer.credit==="string" ? answer : null;
}

function valid(reading:Reading|null) {
  return reading===null || reading && Number.isFinite(reading.width) && reading.width>=3 && reading.width<=20 &&
    Number.isFinite(reading.confidence) && reading.confidence>=0 && reading.confidence<=1;
}

/** One bounded window at a time. No partial set of results can be applied on cancellation or failure. */
export async function detect(plan:Layout,road:Route,windows:Batch[],signal:AbortSignal,progress:(value:number)=>void) {
  const pieces:Piece[]=[],credits=new Set<string>();
  for (const [k,batch] of windows.entries()) {
    signal.throwIfAborted();
    const {readings,credits:used}=await request("widths",{geo:plan.geo,spans:samples(plan,road,batch)},signal);
    signal.throwIfAborted();
    if (!Array.isArray(readings) || readings.length!==batch.spans.length || !readings.every(valid) ||
        !Array.isArray(used) || !used.every(c=>typeof c==="string")) throw new Error("Invalid width measurements.");
    for (const credit of used) credits.add(credit);
    batch.spans.forEach((span,i)=>pieces.push({...span,reading:readings[i],credits:used}));
    progress((k+1)/windows.length);
  }
  return {pieces,credits:[...credits]};
}
