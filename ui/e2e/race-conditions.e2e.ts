import {expect, test} from "./fixtures";

test("the next grid stands on the left with its rolls, the current race on the right with its own track and weather", async ({page}) => {
  const conditions = {season:"summer", kind:"dry", intensity:"light", airTemperature:20, roadTemperature:26, windSpeed:0, windDirection:0, fog:false};
  const hill = {track:"m2l_hill",track_version:2, track_info:{title:"Hill climb", kind:"route", length_m:7300},
    conditions:{...conditions,kind:"rain",intensity:"heavy",season:"autumn",airTemperature:9,roadTemperature:12},
    record:{name:"Hill record holder",total_ms:302230},
    starting_grid:[{position:1,kind:"ai",name:"AI 1",roll:88},{position:2,kind:"player",name:"Driver",roll:41}]};
  const next = {round_id:"next", track:"m2l_future", track_version:1, installed:false, installed_cars:["car_a"],
    track_info:{title:"Next valley",kind:"route",length_m:4600}, conditions,record:{name:"Next driver",total_ms:400000},
    cars:["car_a"],grid_size:12,entries:[],entry:null,launch_pending:false,driver:"Driver",preparing:null,
    starting_grid:[{position:1,kind:"ai",name:"AI 7",roll:93},{position:2,kind:"ai",name:"AI 2",roll:12}]};
  await page.route("**/api/multiplayer", r => r.fulfill({json:{...next,server_time_ms:Date.now(),scheduled_ms:Date.now()+600000,
    current:{...hill, race_id:"current", phase:"waiting", start_at_ms:Date.now()+120000},
    join:{...hill,installed:false,car:"car_a",race_id:"current",slot:2,name:"Driver",start_at_ms:Date.now()+120000}}}));
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  const right = page.getByRole("complementary",{name:"Race details"});
  await expect(right.getByRole("heading")).toHaveText(["Hill climb"]);
  for (const fact of ["7.30 km", "Heavy rain", "Autumn", "9 °C", "12 °C", "5:02.230 · Hill record holder"]) {
    await expect(right.getByText(fact,{exact:true})).toBeVisible();
  }
  await expect(right.getByText("Green in")).toBeVisible();
  await expect(right.getByText("Current race")).toBeVisible();
  const left = page.getByTestId("workspace-panel");
  await expect(left.getByRole("heading",{name:"Next valley"})).toBeVisible();
  await expect(left.getByText("6:40.000 · Next driver",{exact:true})).toBeVisible();
  await expect(left.getByRole("region",{name:"Starting grid"}).getByRole("listitem")).toHaveText([/1\s*AI 7\s*AI\s*93/, /2\s*AI 2\s*AI\s*12/]);
});

test("a race that is over stays on the right as the last race until the next one takes its place", async ({page}) => {
  const conditions = {season:"summer", kind:"dry", intensity:"light", airTemperature:20, roadTemperature:26, windSpeed:0, windDirection:0, fog:false};
  const next = {round_id:"next", track:"m2l_future", track_version:1, installed:false, installed_cars:["car_a"],
    track_info:{title:"Next valley",kind:"route",length_m:4600}, conditions, record:null, cars:["car_a"], grid_size:12,
    entries:[], entry:null, launch_pending:false, driver:"Driver", preparing:null, starting_grid:[]};
  const results = [{position:1,name:"AI 1",kind:"ai",car:"car_a",total_ms:13842}, {position:2,name:"AI 2",kind:"ai",car:"car_a",total_ms:15142}];
  let phase = "finished";
  await page.route("**/api/multiplayer", r => r.fulfill({json:{...next, server_time_ms:Date.now(), scheduled_ms:Date.now()+600000,
    current:{track:"m2l_hill", track_version:2, track_info:{title:"Hill climb", kind:"route", length_m:7300}, conditions, record:null,
      race_id:"current", phase, start_at_ms:Date.now()-60000, results: phase === "finished" ? results : null}}}));
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  const right = page.getByRole("complementary",{name:"Race details"});
  await expect(right.getByText("Last race")).toBeVisible();
  await expect(right.getByText("Current race")).toHaveCount(0);
  await expect(right.getByRole("region",{name:"Race results"}).getByRole("listitem")).toHaveText([/1\s*AI 1/, /2\s*AI 2\s*AI\s*\+1\.3 s/]);
  phase = "failed";  // a cancelled race is over too
  await expect(right.getByText("Cancelled")).toBeVisible();
  await expect(right.getByText("Last race")).toBeVisible();
});
