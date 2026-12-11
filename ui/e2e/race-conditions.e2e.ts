import {expect, test} from "./fixtures";

test("the next grid stands on the left with its rolls, the current race on the right", async ({page}) => {
  const conditions = {season:"summer", kind:"dry", intensity:"light", airTemperature:20, roadTemperature:26, windSpeed:0, windDirection:0, fog:false};
  const hill = {track:"m2l_hill",track_version:2, track_info:{title:"Hill climb", kind:"route", length_m:7300}, conditions, record:null,
    starting_grid:[{position:1,kind:"ai",name:"AI 1",roll:88},{position:2,kind:"player",name:"Driver",roll:41}]};
  const next = {round_id:"next", track:"m2l_future", track_version:1, installed:false, installed_cars:["car_a"],
    track_info:{title:"Next valley",kind:"route",length_m:4600}, conditions,record:null,
    cars:["car_a"],grid_size:12,entries:[],entry:null,launch_pending:false,driver:"Driver",preparing:null,
    starting_grid:[{position:1,kind:"ai",name:"AI 7",roll:93},{position:2,kind:"ai",name:"AI 2",roll:12},
      {position:3,kind:"player",name:"Sam",roll:8},
      ...Array.from({length:6}, (_, i) => ({position:i+4,kind:"ai",name:`Driver ${i+4}`,roll:7-i}))]};
  await page.route("**/api/multiplayer", r => r.fulfill({json:{...next,server_time_ms:Date.now(),scheduled_ms:Date.now()+600000,
    current:{...hill, race_id:"current", phase:"waiting", start_at_ms:Date.now()+120000},
    join:{...hill,installed:false,car:"car_a",race_id:"current",slot:2,name:"Driver",start_at_ms:Date.now()+120000}}}));
  await page.goto("/");
  await page.getByTestId("nav-multiplayer").click();
  const right = page.getByRole("complementary",{name:"Race details"});
  await expect(right.getByRole("heading")).toHaveText(["Hill climb"]);
  await expect(right.getByText("Current race")).toBeVisible();
  const left = page.getByTestId("workspace-panel");
  await expect(left.getByRole("heading",{name:"Next valley"})).toBeVisible();
  const grid = left.getByRole("region",{name:"Starting grid"}).getByRole("list");
  const rows = grid.getByRole("listitem");
  await expect(rows).toHaveCount(9);
  await expect(rows.first()).toHaveText(/1\s*AI 7\s*AI\s*93/);
  await expect(rows.nth(1)).toHaveText(/2\s*AI 2\s*AI\s*12/);
  await expect(rows.nth(2)).toHaveText(/3\s*Sam\s*8/);
  await grid.scrollIntoViewIfNeeded();
  await expect(rows.first()).toBeInViewport({ratio: 1});
  await expect(rows.nth(7)).toBeInViewport({ratio: 1});
  await expect(rows.nth(8)).not.toBeInViewport();
  await grid.hover();
  await page.mouse.wheel(0, 100);
  await expect(rows.nth(8)).toBeInViewport({ratio: 1});
  await expect(rows.first()).not.toBeInViewport();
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
