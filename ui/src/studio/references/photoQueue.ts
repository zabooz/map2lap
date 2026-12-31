import type {Tile} from "./geo";
import {tileKey} from "./aerial";
import type {Photo,picture} from "./request";

export interface Photos {
  images:ReadonlyMap<string,Photo|null>;
  busy:boolean;
  failed:boolean;
}

/** One queue per drawing. A new view replaces the waiting list, leaving in-flight and completed tiles alone. */
export function photoQueue(read:typeof picture,notify:(state:Photos)=>void) {
  const controller=new AbortController(), {signal}=controller;
  const images=new Map<string,Photo|null>(), inFlight=new Set<string>();
  let waiting:Tile[]=[], wanted=new Set<string>(), failed=false;
  const publish=()=>{
    if (signal.aborted || !wanted.size) return;
    const busy=!!waiting.length || [...inFlight].some(k=>wanted.has(k));
    notify({images:new Map(images),busy,failed});
  };
  const load=async(tile:Tile,k:string)=>{
    inFlight.add(k);
    try {
      const result=await read(tile,signal);
      if (signal.aborted) return;
      images.set(k,result);
      // The road, its overview and two extra screens for panning. Keep only the compressed JPEGs.
      if (images.size>512+3*80) {
        for (const old of images.keys()) if (!wanted.has(old)) { images.delete(old); break; }
      }
    } catch { if (wanted.has(k)) failed=true; }
    finally {
      inFlight.delete(k);
      pump();
    }
  };
  const pump=()=>{
    // Leave local connections free for normal editing, a width request and draft writes.
    while (!signal.aborted && inFlight.size<4 && waiting.length) {
      const tile=waiting.shift()!, k=tileKey(tile);
      if (!images.has(k) && !inFlight.has(k)) void load(tile,k);
    }
    publish();
  };
  return {
    show(tiles:Tile[]) {
      wanted=new Set(tiles.map(tileKey));
      failed=false;
      waiting=tiles.filter(t=>!images.has(tileKey(t)) && !inFlight.has(tileKey(t)));
      pump();
    },
    close(){ controller.abort(); waiting=[]; },
  };
}
