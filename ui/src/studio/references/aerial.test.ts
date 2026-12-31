import {expect, test} from "bun:test";
import {add,blank,trace} from "../layout";
import {fitCamera} from "../drawing";
import {aerialArea,viewTiles} from "./aerial";
import {tileCorners,type Geo} from "./geo";

const anchor:Geo=[47,13], size={width:900,height:680};
const straight=(length:number)=>trace(add(blank(),[{x:-length/2,y:0},{x:length/2,y:0}]));
const keys=(tiles:number[][])=>new Set(tiles.map(t=>t.join("/")));

test("a short track gets one detailed photo and no second zoom level when the camera moves closer",()=>{
  const road=straight(168), home=fitCamera(road,[],size), area=aerialArea(anchor,road,size);
  const initial=viewTiles(anchor,home,size,area);
  expect(initial.length).toBeGreaterThan(3);
  expect(initial.length).toBeLessThanOrEqual(80);
  expect(initial.every(t=>t[0]===19)).toBe(true);
  for (const zoom of [8,16,32]) {
    expect(keys(viewTiles(anchor,{x:-30,y:0,zoom},size,area))).toEqual(keys(initial));
  }
  const away=viewTiles(anchor,{...home,x:500},size,area);
  expect(away.length).toBeGreaterThan(initial.length);
  expect(keys(away).size).toBe(away.length);
});

test("one overview and a fixed strip of detail cover a city road throughout a zoom",()=>{
  const road=straight(4910), fit=fitCamera(road,[],size), area=aerialArea(anchor,road,size);
  const initial=viewTiles(anchor,fit,size,area), close=viewTiles(anchor,{x:1850,y:0,zoom:25},size,area);
  expect(keys(close)).toEqual(keys(initial));
  expect(keys(initial).size).toBe(initial.length);
  const detail=initial.filter(([z])=>z===19).map(t=>tileCorners(anchor,t));
  expect(detail.length).toBeGreaterThan(80);
  expect(detail.length).toBeLessThan(400);
  for (let x=-2455;x<=2455;x+=9) for (const y of [-15,15]) {
    expect(detail.some(([a,b,c])=>a.x<=x && x<=b.x && a.y<=y && y<=c.y)).toBe(true);
  }
  expect(initial.filter(([z])=>z!==19).length).toBeLessThanOrEqual(80);
});

test("bound the working set on long mountain routes, skip polar gaps and wrap around the date line",()=>{
  for (const [geo,length] of [[[65,12],170000],[[0,179.9999],4200],[[89,0],1000]] as [Geo,number][]) {
    const road=straight(length),area=aerialArea(geo,road,size);
    const tiles=viewTiles(geo,fitCamera(road,[],size),size,area);
    expect(tiles.length).toBeLessThanOrEqual(592);
    if (geo[0]===89) expect(tiles).toEqual([]);
    else expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.every(([z,x,y])=>Math.min(x,y)>=0 && Math.max(x,y)<2**z)).toBe(true);
    if (geo[1]>179) {
      expect(tiles.some(([,x])=>!x)).toBe(true);
      expect(tiles.some(([z,x])=>x===2**z-1)).toBe(true);
    }
  }
});
