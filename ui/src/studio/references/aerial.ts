import {point,type Route} from "../curves";
import {fitCamera,type Camera,type Size} from "../drawing";
import {geographic,tilePosition,tilesInView,type Geo,type Tile} from "./geo";

export const tileKey=(tile:Tile)=>tile.join("/");
// 512 full 256 px tiles decode to 128 MiB. On longer routes use a coarser strip before exceeding this.
const DETAIL=512;

/** Cover the travelled way and the 15 m either side sampled by width detection. Pure. */
function strip(anchor:Geo,road:Route,level:number) {
  const tiles=new Map<string,Tile>(), n=2**level;
  const step=Math.min(60,tilePosition(anchor,level).metres/3);
  for (const part of road.sections) {
    const count=Math.max(1,Math.ceil(part.length/step));
    for (let i=0;i<=count;i++) {
      const location=geographic(anchor,point(part,i/count));
      if (Math.abs(location[0])>85.05112878) continue;
      const {x,y,metres}=tilePosition(location,level);
      // A bend can lie half a sample interval from the nearest centre, even on a hairpin.
      const r=(15+step/2)/metres;
      for (let a=Math.floor(x-r);a<=Math.floor(x+r);a++) for (let b=Math.floor(y-r);b<=Math.floor(y+r);b++) {
        if (b<0 || b>=n) continue;
        const key:Tile=[level,(a+n)%n,b];
        tiles.set(tileKey(key),key);
        if (tiles.size>DETAIL) return;
      }
    }
  }
  return [...tiles.values()];
}

/** Choose the photo resolution once for a drawing. A short track fits in one full-resolution picture. Pure. */
export function aerialArea(anchor:Geo,road:Route,size:Size) {
  if (!road.length || Math.abs(anchor[0])>85.05112878) return {level:19,tiles:[]};
  const base=tilesInView(anchor,fitCamera(road,[],size),size);
  // The full bounding box of a continental route may not fit even at the coarsest level.
  const level=base[0]?.[0] ?? 10;
  for (let z=19;z>level;z--) {
    const detail=strip(anchor,road,z);
    if (detail) return {level,tiles:[...base,...detail]};
  }
  return {level,tiles:base};
}

/** Zoom within the initial area only scales the photograph. Panning outside adds the missing surroundings. Pure. */
export function viewTiles(anchor:Geo,camera:Camera,size:Size,area:ReturnType<typeof aerialArea>) {
  const have=new Set(area.tiles.map(tileKey));
  const extra=tilesInView(anchor,camera,size,area.level).filter(t=>!have.has(tileKey(t)));
  return extra.length ? [...extra,...area.tiles] : area.tiles;
}
