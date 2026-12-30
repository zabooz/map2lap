import {expect,test} from "bun:test";
import {renderToStaticMarkup} from "react-dom/server";
import {worldIds} from "../designCatalog";
import {DEFAULT_DESIGN} from "./fastDesign";
import {isEarth} from "./landscape";
import {blank} from "./layout";
import {decode,validate} from "./project";
import {seasonOf,withSeason} from "./season";
import {SeasonChoice} from "./SeasonChoice";

test("a season survives the blueprint file, and summer needs no entry",()=>{
  for (const season of ["autumn","winter"] as const) {
    const plan=withSeason(blank(),season);
    expect(seasonOf(decode(JSON.stringify(plan)))).toBe(season);
    expect(JSON.stringify(withSeason(plan,"summer"))).toBe(JSON.stringify(blank()));
  }
  expect(seasonOf(blank())).toBe("summer");
  for (const season of ["summer","spring","",null,1]) expect(()=>validate({...blank(),season})).toThrow();
});

test("a planet has no season, and the chosen one comes back with a design on Earth",()=>{
  for (const world of worldIds) {
    const plan={...withSeason(blank(),"winter"),fastDesign:{...DEFAULT_DESIGN,world}};
    expect(seasonOf(plan)).toBe(isEarth(world) ? "winter" : "summer");
    const html=renderToStaticMarkup(<SeasonChoice plan={plan} choose={()=>{}}/>);
    // Always in its place, but greyed out where it does nothing.
    expect(html.match(/<button/g)).toHaveLength(3);
    expect(html.match(/<button[^>]* disabled/g)?.length ?? 0).toBe(isEarth(world) ? 0 : 3);
    expect(html.match(/aria-pressed="true"[^>]*>(\w+)/)?.[1] ?? "none").toBe(isEarth(world) ? "Winter" : "none");
  }
});
