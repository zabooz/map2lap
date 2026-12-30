import {afterEach,expect,test} from "bun:test";
import {strToU8,zipSync} from "fflate";
import {add,blank} from "../layout";
import {DEFAULT_DESIGN} from "../fastDesign";
import {withSeason} from "../season";
import {worldFiles} from "./environment";
import {trackScene} from "./scene";
import {SEASON_CONFIG,seasonal} from "./season";

const real=globalThis.fetch;
afterEach(()=>{ globalThis.fetch=real; });
const winter=withSeason(add(blank(),[{x:0,y:0},{x:160,y:0}]),"winter"), list="; Map2Lap: planted in Track Studio\n";
const answering=(response:()=>Response,asked:unknown[]=[])=>{
  globalThis.fetch=(async (url:string,{body}:RequestInit)=>{ asked.push([url,JSON.parse(body as string)]); return response(); }) as unknown as typeof fetch;
  return asked;
};

test("a winter track carries the files that Map2Lap makes for its design and its plants",async ()=>{
  const asked=answering(()=>new Response(zipSync({"extension/map2lap_seasons.ini":strToU8("snow")},{level:0}) as Uint8Array<ArrayBuffer>));
  const files=await seasonal({...winter,fastDesign:{...DEFAULT_DESIGN,world:"touge"}},list);
  expect(asked).toEqual([["/api/studio/season",{season:"winter",world:"touge",trees:list}]]);
  expect(files.map(([path,data])=>[path,new TextDecoder().decode(data)])).toEqual([["extension/map2lap_seasons.ini","snow"]]);
});

test("a summer track and a planet ask for nothing",async ()=>{
  const asked=answering(()=>new Response(null,{status:500}));
  expect(await seasonal(withSeason(winter,"summer"),list)).toEqual([]);
  expect(await seasonal({...winter,fastDesign:{...DEFAULT_DESIGN,world:"lava"}},list)).toEqual([]);
  expect(asked).toEqual([]);
});

test("without its season a track is not exported as if it were summer",async ()=>{
  answering(()=>Response.json({error:"Check the free space."},{status:500}));
  expect(seasonal(winter,"")).rejects.toThrow("Check the free space.");
  globalThis.fetch=(()=>Promise.reject(new TypeError("offline"))) as unknown as typeof fetch;
  expect(seasonal(winter,"")).rejects.toThrow("Summer");
});

test("the settings of the season come last, also on a track that has no others",()=>{
  const scene=trackScene({...winter,looks:{gate:"none",pit:"none"}},{sheets:{},models:{}},2);
  for (const [base,season,expected] of [["",SEASON_CONFIG,SEASON_CONFIG],["trees\n",SEASON_CONFIG,"trees\n"+SEASON_CONFIG],["trees\n","","trees\n"],["","",undefined]] as const) {
    const files=new Map<string,unknown>();
    worldFiles(scene,undefined,base,(path,data)=>files.set(path,data),"surfaces",season);
    expect(files.get("extension/ext_config.ini")).toBe(expected);
  }
});
