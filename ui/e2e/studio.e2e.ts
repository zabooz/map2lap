import {readFileSync} from "node:fs";
import {join} from "node:path";
import {maskPng} from "../src/studio/export/mask";
import {STARTERS} from "../src/studio/ground/strokes";
import type {Page} from "@playwright/test";
import {button, centre, dragMouse, expect, openSettings, startDriving, test} from "./fixtures";
import {worlds} from "../src/designCatalog";
import {designKey,SONG_DESIGNS} from "../src/musicSettings";
import {add,blank,type Layout} from "../src/studio/layout";
import {STORAGE_KEY} from "../src/studio/project";
import {DEFAULT_TERRAIN,worldDefaults} from "../src/studio/landscape";
import {joinedPit} from "../src/studio/startPit";

// The land takes its place at once. Its way into sight has a test of its own.
test.use({contextOptions:{reducedMotion:"reduce"}});

/** The right panel, which holds everything about the selection. */
const side = (page: Page) => page.getByRole("complementary",{name:"Selection",exact:true});
const nextOne = (page: Page) => side(page).getByRole("button",{name:"Next",exact:true}).click();
const highlightedRoad = (page:Page) => page.getByTestId("studio-plan").locator("[data-active] > [data-testid=studio-section]");

/** Open the Studio in the plan, where a click has a fixed place. The page itself starts in 3D. */
async function open(page: Page) {
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await button(page,"2D").click();
  await expect(page.getByTestId("studio-plan")).toBeVisible({timeout:3000});
  // An empty layout begins with its start straight. These tests draw plain points.
  if (await button(page,"Start line").getAttribute("aria-pressed")==="true") await button(page,"Points").click();
}
const saved = (page: Page): Promise<Layout> =>
  page.evaluate(key => JSON.parse(localStorage.getItem(key)!), STORAGE_KEY);

/** Another layout is about to take the place of an unsaved one: let it go. */
const dropChanges = (page: Page) => page.getByRole("dialog",{name:/^Save (changes|this blueprint)/}).getByRole("button",{name:"Don't save"}).click();

/** Save the layout under this name, start a new one and open the saved one again. between: what holds while the page is empty. */
async function saveAndReopen(page: Page, name: string, between: () => Promise<unknown>) {
  await page.getByLabel("Blueprint name").fill(name);
  await page.keyboard.press("Enter");
  await button(page,"Save blueprint").click();
  await expect(page.getByText("Blueprint saved")).toBeVisible();
  await button(page,"New blueprint").click();
  await between();
  await button(page,"Open blueprint").click();
  await page.getByRole("dialog",{name:"Your tracks"}).getByRole("button",{name,exact:true}).click();
}

async function onPlan(page: Page, x: number, y: number) {
  const box = (await page.getByTestId("studio-plan").boundingBox())!;
  return {x:Math.round(box.x + x*box.width), y:Math.round(box.y + y*box.height)};
}

async function click(page: Page, x: number, y: number) {
  const p = await onPlan(page,x,y);
  await page.mouse.click(p.x,p.y);
}

test("draw and reshape a section with fixed ends or move the whole curve offline", async ({page}) => {
  // Geometry and texture libraries must already be on hand before the first offline edit.
  const files:string[]=[];
  page.on("response",r=>{ if (/\/studio(\/|-texts-)/.test(r.url())) files.push(new URL(r.url()).pathname); });
  await open(page);
  const {sheets}=JSON.parse(readFileSync(join(import.meta.dirname,"../../assets",files.find(f=>f.includes("/index-"))!),"utf8")) as {sheets:Record<string,string>};
  for (const kind of [...Object.keys(worlds).map(world=>"/studio/world-"+world),"/studio/shared","/studio/parts","/studio-texts"]) {
    expect(files.filter(f=>f.startsWith(kind+"-")),kind).toHaveLength(1);
  }
  expect(files.filter(f=>f.startsWith("/studio/picture-")).sort()).toEqual([...new Set(Object.values(sheets))].map(name=>"/studio/"+name).sort());
  await page.context().setOffline(true);
  await click(page,.2,.6);
  await click(page,.7,.6);
  await expect(page.getByTestId("studio-point")).toHaveCount(2);
  const mid = await onPlan(page,.45,.6);
  await dragMouse(page,mid,{...mid,y:mid.y-80});
  await expect(button(page,"Bézier")).toHaveAttribute("aria-pressed","true");
  await expect(page.getByTestId("studio-handle")).toHaveCount(2);
  const bend = await saved(page);
  expect(bend.nodes[0].curve.kind).toBe("bezier");
  const handle = await centre(page.getByTestId("studio-handle").first());
  await dragMouse(page,handle,{x:handle.x+18,y:handle.y+30});
  expect((await saved(page)).nodes[0].curve).not.toEqual(bend.nodes[0].curve);
  await button(page,"Undo").click();
  expect(await saved(page)).toEqual(bend);
  await page.keyboard.down("Shift");
  await dragMouse(page,{x:mid.x,y:mid.y-80},{x:mid.x+36,y:mid.y-60});
  await page.keyboard.up("Shift");
  const moved = await saved(page);
  expect(moved.nodes[0].x).toBeGreaterThan(bend.nodes[0].x);
  expect(moved.nodes[1].y).toBeGreaterThan(bend.nodes[1].y);
  expect(moved.nodes[0].curve).toEqual(bend.nodes[0].curve);
  await page.keyboard.press("Control+z");
  expect(await saved(page)).toEqual(bend);
  await page.keyboard.press("Control+Shift+z");
  expect(await saved(page)).toEqual(moved);
});

test("spiral, direction, width, banking and linked elevation survive a reload and an export", async ({page}) => {
  await open(page);
  await page.getByLabel("Blueprint name").fill("Goldcrest");
  await click(page,.32,.6);
  await click(page,.65,.6);
  await click(page,.5,.6);
  await button(page,"Spiral").click();
  await expect(button(page,"Golden spiral")).toHaveAttribute("aria-pressed","true");
  await button(page,"Open out").click();
  await button(page,"Flip bend").click();
  await page.getByLabel("Sweep angle", {exact:true}).fill("135");
  await page.getByLabel("Sweep angle", {exact:true}).press("Enter");
  await click(page,.75,.32);
  await click(page,.27,.25);
  await button(page,"Close circuit").click();
  await expect(page.getByTestId("studio-section")).toHaveCount(4);
  await page.getByTestId("studio-point").nth(2).click();
  for (const [label, value] of [["Lane width","7"],["Bank angle","7"]]) {
    const input = page.getByLabel(label,{exact:true});
    await input.fill(value);
    await input.press("Enter");
  }
  const graph = page.getByTestId("studio-elevation");
  const at = await centre(graph);
  await dragMouse(page,at,{x:at.x,y:at.y-27});
  const plan = await saved(page);
  expect(plan.name).toEqual("Goldcrest");
  expect(plan.nodes[0].curve).toMatchObject({kind:"spiral", ratio:(1+Math.sqrt(5))/2});
  expect(Math.abs((plan.nodes[0].curve as {sweep:number}).sweep)).toBeCloseTo(135);
  expect(plan.nodes[2]).toMatchObject({width:14,bank:7});
  expect(plan.levels).toHaveLength(1);
  expect(plan.levels[0].h).toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByTestId("studio-section")).toHaveCount(4);
  expect(await saved(page)).toEqual(plan);
  await button(page,"3D").click();
  await expect(page.getByTestId("studio-preview").locator("canvas")).toBeVisible();
  await button(page,"2D").click();
  await saveAndReopen(page,"Goldcrest",()=>expect(page.getByTestId("studio-point")).toHaveCount(0));
  await expect(page.getByTestId("studio-point")).toHaveCount(4);
  expect(await saved(page)).toEqual(plan);
});

test("a freehand stroke joins clicks, accepts more points and can close a lap", async ({page}) => {
  await open(page);
  await click(page,.18,.5);
  await button(page,"Freehand").click();
  const from = await onPlan(page,.24,.45);
  await page.mouse.move(from.x,from.y);
  await page.mouse.down();
  for (const [x,y] of [[.35,.2],[.54,.21],[.7,.45],[.68,.7],[.55,.7]]) {
    const p = await onPlan(page,x,y);
    await page.mouse.move(p.x,p.y,{steps:10});
  }
  await page.mouse.up();
  const first = await saved(page);
  expect(first.nodes.length).toBeGreaterThan(4);
  expect(first.nodes.length).toBeLessThan(20);
  await button(page,"Undo").click();
  await expect(page.getByTestId("studio-point")).toHaveCount(1);
  await button(page,"Redo").click();
  await button(page,"Points").click();
  await click(page,.28,.8);
  const points = page.getByTestId("studio-point");
  await expect(points).toHaveCount(first.nodes.length+1);
  const last = await centre(points.last());
  await dragMouse(page,last,{x:last.x+32,y:last.y-20});
  await points.first().click();
  await expect(button(page,"Open circuit")).toBeEnabled();
  // Freehand closes the lap at the start as well.
  await button(page,"Open circuit").click();
  expect((await saved(page)).closed).toBe(false);
  await button(page,"Freehand").click();
  await points.first().click();
  await expect(button(page,"Open circuit")).toBeEnabled();
  await expect(button(page,"Select")).toHaveAttribute("aria-pressed","true");
  await expect(page.getByTestId("studio-section")).toHaveCount(first.nodes.length+1);
  await page.getByTestId("nav-new-track").click();
  await expect(page.getByTestId("track-name")).toBeVisible();
  await page.getByTestId("nav-studio").click();
  await expect(points).toHaveCount(first.nodes.length+1);
});

test("split in place, adjust coordinates and move the section with the visible tool", async ({page}) => {
  await open(page);
  await click(page,.22,.52);
  await click(page,.78,.52);
  const mid = await onPlan(page,.5,.52);
  await page.mouse.dblclick(mid.x,mid.y);
  await expect(page.getByTestId("studio-point")).toHaveCount(3);
  const before = await saved(page);
  const input = page.getByLabel("Point X",{exact:true});
  await input.fill("10");
  await input.press("Enter");
  expect((await saved(page)).nodes[1].x).toBe(10);
  await button(page,"Undo").click();
  expect(await saved(page)).toEqual(before);
  const here = await onPlan(page,.36,.52);
  await page.mouse.click(here.x,here.y);
  await button(page,"Move").click();
  await dragMouse(page,here,{x:here.x-30,y:here.y-18});
  const moved = await saved(page);
  expect(moved.nodes[0].x).toBeCloseTo(before.nodes[0].x-30);
  expect(moved.nodes[1].y).toBeCloseTo(before.nodes[1].y-18);
  expect(moved.nodes[2]).toEqual(before.nodes[2]);
  const handle = page.getByTestId("studio-point").last();
  const end = await centre(handle);
  await page.mouse.move(end.x,end.y);
  await page.mouse.down();
  await page.mouse.move(end.x-35,end.y+50);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(await saved(page)).toEqual(moved);
  expect((await centre(handle)).x).toBeCloseTo(end.x,2);
  await handle.click({button:"right"});
  await expect(page.getByTestId("studio-point")).toHaveCount(2);
});

test("an existing track is selected and edited without drawing until a drawing tool is on", async ({page}) => {
  await open(page);
  await click(page,.2,.4);
  await click(page,.5,.4);
  await click(page,.8,.4);
  await page.keyboard.press("Escape");
  await expect(button(page,"Select")).toHaveAttribute("aria-pressed","true");
  const before=await saved(page);
  await click(page,.35,.4);
  await expect(page.getByRole("toolbar",{name:"Selection"})).toContainText("Section 1");
  await expect(button(page,"Add point")).toHaveCount(0);
  await click(page,.5,.7);
  await expect(page.getByRole("toolbar",{name:"Selection"})).toHaveCount(0);
  expect(await saved(page)).toEqual(before);
  await click(page,.35,.4);
  const width=page.getByLabel("Lane width",{exact:true});
  await width.fill("8");
  await width.press("Enter");
  expect((await saved(page)).nodes.map(p=>p.width ?? null)).toEqual([16,16,null]);
  await button(page,"Undo").click();
  expect(await saved(page)).toEqual(before);
  await page.reload();
  await expect(page.getByTestId("studio-point")).toHaveCount(3);
  await click(page,.5,.8);
  await expect(page.getByTestId("studio-point")).toHaveCount(3);
  await button(page,"Points").click();
  await click(page,.5,.8);
  await expect(page.getByTestId("studio-point")).toHaveCount(4);
});

test("keys pick the tools and shapes, and the wheel turns the sizes in the bar in one undo step", async ({page}) => {
  await open(page);
  await click(page,.2,.4);
  await click(page,.7,.4);
  await page.keyboard.press("v");
  await expect(button(page,"Select")).toHaveAttribute("aria-pressed","true");
  await page.keyboard.press("h");
  await expect(button(page,"Freehand")).toHaveAttribute("aria-pressed","true");
  await page.keyboard.press("p");
  await expect(button(page,"Points")).toHaveAttribute("aria-pressed","true");
  await page.keyboard.press("v");
  await click(page,.4,.4);
  await page.keyboard.press("2");
  await expect(button(page,"Straight")).toHaveAttribute("aria-pressed","true");
  const before=await saved(page), length=before.nodes[1].x-before.nodes[0].x;
  const turn=async (key:string,notches:number)=>{
    await page.keyboard.down(key);
    for (let k=0; k<Math.abs(notches); k++) await page.mouse.wheel(0,notches>0 ? -100 : 100);
    await page.keyboard.up(key);
  };
  await turn("Shift",3);
  const size=page.getByLabel("Section length",{exact:true});
  await expect(size).toHaveValue(String(Math.round(length)+3));
  await turn("Control",2);
  await expect(page.getByLabel("Lane width",{exact:true})).toHaveValue("5.5");
  // Each turn is one step, however many notches it had.
  await page.keyboard.press("Control+z");
  expect((await saved(page)).nodes[1].x-before.nodes[0].x).toBeCloseTo(Math.round(length)+3,4);
  await page.keyboard.press("Control+z");
  expect(await saved(page)).toEqual(before);
  await click(page,.4,.4);
  await page.keyboard.press("t");
  await expect(page.getByTestId("studio-point")).toHaveCount(3);
  await page.keyboard.press("x");
  await expect(page.getByTestId("studio-point")).toHaveCount(2);
  await page.keyboard.press("c");
  await click(page,.3,.4);
  await click(page,.5,.4);
  await expect(page.getByTestId("studio-point")).toHaveCount(4);
  await page.keyboard.press("m");
  await expect(button(page,"Move")).toHaveAttribute("aria-pressed","true");
  await page.keyboard.press("m");
  // Letters typed into the name are text.
  await page.getByLabel("Blueprint name").fill("");
  await page.getByLabel("Blueprint name").pressSequentially("chvpx");
  await expect(button(page,"Select")).toHaveAttribute("aria-pressed","true");
});

test("both side panels are equally wide", async ({page}) => {
  await open(page);
  const left=(await page.locator("aside",{has:page.getByLabel("Blueprint name")}).boundingBox())!;
  const right=(await side(page).boundingBox())!;
  expect(right.width).toBeCloseTo(left.width,0);
});

test("Split selects an editable point, then the section between two clicks in either order", async ({page}) => {
  await open(page);
  await click(page,.15,.4);
  await click(page,.85,.4);
  await page.keyboard.press("c");
  const bar=page.getByRole("toolbar",{name:"Selection"});
  await click(page,.6,.4);
  const graph=page.getByTestId("studio-elevation").locator("[data-active] > [data-testid=studio-elevation-section]");
  await expect(highlightedRoad(page)).toHaveCount(0);
  await expect(graph).toHaveCount(0);
  await expect(page.getByTestId("studio-handle")).toHaveCount(0);
  await expect(bar).toContainText("Point 2");
  await expect(page.getByLabel("Point X",{exact:true})).toBeEditable();
  await click(page,.35,.4);
  await expect(bar).toContainText("Section 2");
  await expect(highlightedRoad(page)).toHaveAttribute("data-section","1");
  await expect(graph).toHaveAttribute("data-section","1");
  // A finished pair and a click on empty ground both let the next split stand on its own.
  await click(page,.45,.4);
  await expect(bar).toContainText("Point 3");
  await click(page,.45,.75);
  await expect(bar).toHaveCount(0);
  await click(page,.52,.4);
  await expect(bar).toContainText("Point 4");
  const point=await centre(page.getByTestId("studio-point").nth(3));
  await dragMouse(page,point,{...point,y:point.y+25});
  expect((await centre(page.getByTestId("studio-point").nth(3))).y).toBeCloseTo(point.y+25,0);
});

test("Split, T and double-click in Select use the same metre limit and the exact place on a long road", async ({page}) => {
  await open(page);
  await click(page,.15,.4);
  await click(page,.85,.4);
  await page.keyboard.press("v");
  const points=page.getByTestId("studio-point"), start=await centre(points.first());
  const road=await saved(page), length=road.nodes[1].x-road.nodes[0].x;
  await page.mouse.move(start.x,start.y);
  await page.mouse.wheel(0,-3000);
  const scale=async ()=>((await centre(points.last())).x-(await centre(points.first())).x)/length;
  await expect.poll(scale).toBeGreaterThan(24);
  const origin=await centre(points.first()), zoom=await scale();
  for (const action of ["T","double-click","Split"]) {
    if (action==="Split") await page.keyboard.press("c");
    const insert=async (metres:number)=>{
      const x=origin.x+metres*zoom;
      if (action==="double-click") await page.mouse.dblclick(x,origin.y);
      else {
        await page.mouse.click(x,origin.y);
        if (action==="T") await page.keyboard.press("t");
      }
    };
    await insert(.75);
    await expect(points).toHaveCount(2);
    await expect(page.getByText("Cannot split here",{exact:true})).toBeVisible();
    await insert(2);
    await expect(points).toHaveCount(3);
    expect((await saved(page)).nodes[1].x-road.nodes[0].x).toBeCloseTo(2,1);
    await expect(page.getByRole("toolbar",{name:"Selection"})).toContainText("Point 2");
    await expect(highlightedRoad(page)).toHaveCount(0);
    await page.keyboard.press("Control+z");
    await expect(points).toHaveCount(2);
  }
});

test("Split divides the road, Delete leaves a gap that blocks the export, and Merge closes it", async ({page}) => {
  await open(page);
  await click(page,.15,.4);
  await click(page,.85,.4);
  const sections=page.getByTestId("studio-section"), gap=page.getByTestId("studio-gap");
  await button(page,"Split").click();
  await expect(page.getByRole("toolbar",{name:"Split",exact:true})).toContainText("Click the road to add a point");
  const whole=await saved(page);
  await click(page,.4,.4);
  await expect(page.getByRole("toolbar",{name:"Selection"})).toContainText("Point 2");
  // The new section's Bézier handle would cover the second click.
  await click(page,.55,.4);
  await expect(page.getByRole("toolbar",{name:"Selection"})).toContainText("Section 2");
  await expect(sections).toHaveCount(3);
  await expect(button(page,"Split")).toHaveAttribute("aria-pressed","true");
  const parts=await saved(page);
  expect([parts.nodes[0].x,parts.nodes[3].x]).toEqual([whole.nodes[0].x,whole.nodes[1].x]);
  // The piece between the two cuts is selected, so Delete takes it at once.
  await page.keyboard.press("x");
  await expect(sections).toHaveCount(2);
  await expect(gap).toHaveCount(1);
  expect((await saved(page)).nodes.map(p=>[p.x,!!p.gap])).toEqual(parts.nodes.map((p,i)=>[p.x,i===1]));
  await expect(button(page,"Export & install")).toBeDisabled();
  await expect(page.getByTestId("studio-elevation-gap")).toBeVisible();
  await page.reload();
  await expect(gap).toHaveCount(1);
  await button(page,"1 problem").click();
  await page.keyboard.press("j");
  await expect(gap).toHaveCount(0);
  await expect(sections).toHaveCount(3);
  await expect(button(page,"Export & install")).toBeEnabled();
  // Merging twice more leaves the one section that was drawn.
  await page.keyboard.press("j");
  await page.keyboard.press("j");
  await expect(sections).toHaveCount(1);
  await expect(page.getByRole("region",{name:"Edit",exact:true}).getByRole("button",{name:"Merge"})).toBeDisabled();
});

test("a hairpin drawn freehand and one pulled out of the road come out round", async ({page}) => {
  await open(page);
  await page.keyboard.press("h");
  const tip=await onPlan(page,.7,.5);
  await page.mouse.move(tip.x-260,tip.y-40);
  await page.mouse.down();
  await page.mouse.move(tip.x,tip.y-4,{steps:20});
  await page.mouse.move(tip.x+3,tip.y,{steps:3});
  await page.mouse.move(tip.x,tip.y+4,{steps:3});
  await page.mouse.move(tip.x-260,tip.y+40,{steps:20});
  await page.mouse.up();
  await expect(page.getByTestId("studio-section").first()).toBeVisible();
  await expect(button(page,/problem/)).toHaveCount(0);
});

test("a folded bend is repaired with one key, also while the right panel is closed", async ({page}) => {
  await open(page);
  const nodes=[[0,0,"line"],[120,0,"bezier"],[120,8,"line"],[0,8,"auto"]].map(([x,y,kind],i)=>
    ({id:i+1,x,y,curve:kind==="bezier" ? {kind,out:{x:40,y:0},in:{x:40,y:0}} : {kind}}));
  await page.locator("input[type=file]").first().setInputFiles({name:"fold.m2l.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({version:1,name:"Fold",closed:false,width:10,nextId:5,levels:[],nodes}))});
  await button(page,"Collapse panel").click();
  await button(page,"1 problem").click();
  await expect(page.getByRole("toolbar",{name:"Selection"})).toContainText("The road folds");
  await page.keyboard.press("r");
  await expect(button(page,/problem/)).toHaveCount(0);
  // Both ends of the narrow hairpin move to make room between the approaches.
  const shapes = async () => (await saved(page)).nodes.map(node=>node.curve.kind);
  expect(await shapes()).toEqual(["line","arc","line","auto"]);
  await page.keyboard.press("1");
  expect(await shapes()).toEqual(["line","auto","line","auto"]);
});

test("deleting a section of a lap opens it, and every group of the panel stays in its place", async ({page}) => {
  await open(page);
  const groups=["Track","Start & pit","Draw","Edit","Road","Structure","Shape","Shoulder"];
  for (const name of groups) await expect(page.getByRole("region",{name,exact:true})).toBeVisible();
  await expect(button(page,"Straight")).toBeDisabled();
  await expect(button(page,"Close circuit")).toBeDisabled();
  await button(page,/Try an example/).click();
  await nextOne(page);
  await expect(button(page,"Arc")).toBeEnabled();
  const heights=()=>Promise.all(groups.map(async name=>(await page.getByRole("region",{name,exact:true}).boundingBox())!.y));
  const before=await heights();
  await page.keyboard.press("Escape");
  // With nothing selected the width is that of the whole track.
  const width=page.getByLabel("Lane width",{exact:true});
  await expect(page.getByLabel("Bank angle",{exact:true})).toBeDisabled();
  await width.fill("6");
  await width.press("Enter");
  expect((await saved(page)).width).toBe(12);
  expect((await saved(page)).nodes.every(p=>p.width===undefined)).toBe(true);
  await page.getByTestId("studio-point").nth(1).click();
  await expect(button(page,"Corner")).toBeVisible();
  expect(await heights()).toEqual(before);
  await page.keyboard.press("Escape");
  expect(await heights()).toEqual(before);
  await nextOne(page);
  await page.keyboard.press("Delete");
  await expect(button(page,"Close circuit")).toBeEnabled();
  await expect(page.getByTestId("studio-section")).toHaveCount(8);
  expect((await saved(page)).nodes).toHaveLength(9);
});

test("the sign of a bank chooses the higher side, which the view marks", async ({page}) => {
  await open(page);
  await click(page,.25,.4);
  await click(page,.75,.4);
  await click(page,.5,.4);
  const size=page.getByLabel("Bank angle",{exact:true});
  const banks=async ()=>(await saved(page)).nodes.map(p=>p.bank);
  const mark=page.getByTestId("studio-bank").filter({visible:true}), set=async (v:string)=>{ await size.fill(v); await size.press("Enter"); };
  await expect(mark).toHaveCount(0);
  await set("-6");
  expect(await banks()).toEqual([-6,-6]);
  await expect(mark).toHaveText("-6°");
  const right=await centre(mark);
  await set("6");
  expect(await banks()).toEqual([6,6]);
  await expect(page.getByRole("toolbar",{name:"Selection"})).toContainText("+6°");
  // The road runs to the right, so its left side is the upper one on the screen.
  expect((await centre(mark)).y).toBeLessThan(right.y);
  await set("0");
  await expect(mark).toHaveCount(0);
});

test("an arc between fixed neighbours adapts alone and stays smooth when it is pulled", async ({page}) => {
  await open(page);
  for (const [x,y] of [[.15,.3],[.35,.3],[.6,.55],[.4,.75]]) await click(page,x,y);
  const sections=page.getByTestId("studio-section"), settings=side(page);
  await page.keyboard.press("v");
  await click(page,.25,.3);
  await button(settings,"Straight").click();
  await nextOne(page);
  await nextOne(page);
  await button(settings,"Straight").click();
  const before=await saved(page);
  await side(page).getByRole("button",{name:"Previous",exact:true}).click();
  await button(settings,"Arc").click();
  const arc=await saved(page);
  expect([arc.nodes[0],arc.nodes[2],arc.nodes[3]]).toEqual([before.nodes[0],before.nodes[2],before.nodes[3]]);
  await expect(button(page,/problem/)).toHaveCount(0);
  const middle=await sections.nth(1).evaluate((line:SVGPolylineElement)=>{
    const p=line.points.getItem(Math.floor(line.points.numberOfItems/2)), q=new DOMPoint(p.x,p.y).matrixTransform(line.getScreenCTM()!);
    return {x:q.x,y:q.y};
  });
  await dragMouse(page,middle,{x:middle.x+25,y:middle.y+25});
  expect((await saved(page)).nodes[1].curve).not.toEqual(arc.nodes[1].curve);
  await expect(button(page,/problem/)).toHaveCount(0);
  // An angle entered by hand holds, and Smooth brings the arc back.
  await settings.getByLabel("Sweep angle",{exact:true}).fill("40");
  await settings.getByLabel("Sweep angle",{exact:true}).press("Enter");
  await button(page,/problem/).click();
  await page.keyboard.press("r");
  await expect(button(page,/problem/)).toHaveCount(0);
  expect((await saved(page)).nodes[0]).toEqual(before.nodes[0]);
});

test("the Studio starts in 3D, keeps the chosen view, and the right panel reads out the selection", async ({page}) => {
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await expect(button(page,"3D")).toHaveAttribute("aria-pressed","true");
  await expect(page.getByTestId("studio-marks")).toBeVisible();
  await button(page,"2D").click();
  await page.reload();
  await expect(button(page,"2D")).toHaveAttribute("aria-pressed","true");
  const data=side(page), edges=page.getByRole("region",{name:"Shoulder",exact:true});
  await expect(data).toContainText("Whole track");
  await button(page,/Try an example/).click();
  const place=(await edges.boundingBox())!.y;
  await nextOne(page);
  await expect(data).toContainText("Section 1 / 9");
  await page.getByTestId("studio-point").nth(2).click();
  await expect(data).toContainText("Point 3");
  await page.getByTestId("studio-height").nth(1).click();
  await expect(data).toContainText("Height mark");
  expect((await edges.boundingBox())!.y).toBe(place);
});

test("the first click lays the start area, and the pits report loose ends until they are on the road", async ({page}) => {
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await button(page,"2D").click();
  const start=page.getByRole("region",{name:"Start & pit"});
  await expect(button(page,"Start line")).toHaveAttribute("aria-pressed","true");
  await click(page,.3,.7);
  await expect(page.getByTestId("studio-point")).toHaveCount(2);
  await expect(button(page,"Points")).toHaveAttribute("aria-pressed","true");
  // The next click draws on from the end of the start area.
  await click(page,.8,.7);
  await expect(page.getByTestId("studio-point")).toHaveCount(3);
  // On a route only the way out has to lead somewhere.
  await expect(start).toContainText("Pit exit is not connected");
  await expect(button(page,/problem/)).toHaveText("1 problem");
  await page.keyboard.press("Escape");
  const exit=await centre(page.getByTestId("studio-pit-exit")), road=await onPlan(page,.5,.7);
  await dragMouse(page,exit,road);
  await expect(button(page,/problem/)).toHaveCount(0);
  const {pit,grid}=await saved(page);
  expect(pit).toMatchObject({side:"right",entry:{},exit:{on:{}}});
  expect(grid).toMatchObject({slots:20,gap:16});
  await button(start,"None").click();
  await expect(page.getByTestId("studio-pit")).toHaveCount(0);
});

test("a locked grade stops a height mark, marks steep places and flattens them on request", async ({page}) => {
  await open(page);
  await click(page,.2,.4);
  await click(page,.8,.4);
  const lock=button(page,"Lock the grade"), limit=page.getByLabel("Maximum grade",{exact:true}), flatten=button(page,"Flatten");
  const steep=page.getByTestId("studio-steep");
  await expect(lock).toHaveAttribute("aria-pressed","false");
  await expect(flatten).toBeDisabled();
  const chart=(await page.getByTestId("studio-elevation").boundingBox())!;
  // Below the strip with the sections, where a click selects one instead.
  await page.mouse.click(chart.x+chart.width/2,chart.y+30);
  const mark=page.getByTestId("studio-height").nth(1), h=page.getByLabel("Elevation height",{exact:true});
  await h.fill("60");
  await h.press("Enter");
  // Nothing changes by itself: the steep place only shows.
  await lock.click();
  await expect(limit).toHaveValue("10");
  expect((await saved(page)).maxGrade).toBe(10);
  await expect(steep).toHaveCount(1);
  await flatten.click();
  await expect(steep).toHaveCount(0);
  await expect(flatten).toBeDisabled();
  // Pulled far up, the mark stops at the limit.
  const from=await centre(mark);
  await dragMouse(page,from,{x:from.x,y:from.y-70});
  await expect(steep).toHaveCount(0);
  const held=(await saved(page)).levels.at(-1)!.h;
  await mark.click();
  await h.fill(String(held+40));
  await h.press("Enter");
  await expect(steep).toHaveCount(0);
  await expect(h).toHaveValue(String(Number((await saved(page)).levels.at(-1)!.h.toFixed(2))));
  await lock.click();
  expect((await saved(page)).maxGrade).toBeUndefined();
  await h.fill("60");
  await h.press("Enter");
  await expect(h).toHaveValue("60");
});

test("every layout tool works in the 3D view", async ({page}) => {
  await open(page);
  await button(page,"3D").click();
  const view=page.getByTestId("studio-preview"), box=(await view.boundingBox())!, points=page.getByTestId("studio-marks").getByTestId("studio-point");
  const at=(x:number,y:number)=>({x:box.x+x*box.width,y:box.y+y*box.height});
  const tap=(p:{x:number;y:number})=>page.mouse.click(p.x,p.y);
  const between=async (i:number,t=.5)=>{
    const a=await centre(points.nth(i)), b=await centre(points.nth(i+1));
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
  };
  // Points: on the empty ground, exactly under the pointer.
  await tap(at(.2,.45));
  await tap(at(.75,.5));
  await expect(points).toHaveCount(2);
  const placed=await centre(points.nth(1));
  expect(Math.hypot(placed.x-at(.75,.5).x,placed.y-at(.75,.5).y)).toBeLessThan(2);
  await page.keyboard.press("v");
  await page.keyboard.press("Escape");
  // Split twice, delete the piece between, close the gap again.
  await page.keyboard.press("c");
  const [first,second]=[await between(0,.3),await between(0,.7)];
  await tap(first);
  await expect(page.getByRole("toolbar",{name:"Selection"})).toContainText("Point 2");
  await expect(page.getByRole("toolbar",{name:"Selection"})).toContainText("before or after this point");
  await tap(second);
  await expect(page.getByRole("toolbar",{name:"Selection"})).toContainText("Section 2");
  await expect(page.getByRole("toolbar",{name:"Selection"})).not.toContainText("before or after this point");
  await expect(points).toHaveCount(4);
  await page.keyboard.press("x");
  await expect(view.locator("canvas")).toHaveAttribute("data-gaps","1");
  await tap(await between(1));
  await page.keyboard.press("j");
  await expect(view.locator("canvas")).toHaveAttribute("data-gaps","0");
  // Move a section with both its ends, then drag one point.
  const before=await saved(page);
  await page.keyboard.press("m");
  const middle=await between(1);
  await dragMouse(page,middle,{x:middle.x,y:middle.y+40});
  const moved=await saved(page);
  expect(moved.nodes.map((p,i)=>p.y>before.nodes[i].y+5)).toEqual([false,true,true,false]);
  await page.keyboard.press("v");
  const point=await centre(points.nth(3));
  await dragMouse(page,point,{x:point.x+30,y:point.y-30});
  const dragged=await centre(points.nth(3));
  expect(Math.hypot(dragged.x-point.x-30,dragged.y-point.y+30)).toBeLessThan(3);
  // Bend the road and pull the shoulder out.
  await page.keyboard.press("Escape");
  const bend=await between(2);
  await dragMouse(page,bend,{x:bend.x+10,y:bend.y+35});
  await expect(button(page,"Bézier")).toHaveAttribute("aria-pressed","true");
  await expect(page.getByTestId("studio-marks").getByTestId("studio-handle")).toHaveCount(2);
  await button(page.getByRole("region",{name:"Shoulder",exact:true}),"Right").click();
  await page.getByLabel("Shoulder width",{exact:true}).fill("3");
  await page.getByLabel("Shoulder width",{exact:true}).press("Enter");
  const grip=page.getByTestId("studio-marks").getByTestId("studio-shoulder-grip");
  const edge=await grip.evaluate((line:SVGPolylineElement)=>{
    const p=line.points.getItem(Math.floor(line.points.numberOfItems/2)), q=new DOMPoint(p.x,p.y).matrixTransform(line.getScreenCTM()!);
    return {x:q.x,y:q.y};
  });
  await dragMouse(page,edge,{x:edge.x,y:edge.y+25});
  expect((await saved(page)).nodes[2].edges!.right!.shoulder!).toBeGreaterThan(4);
  // Freehand continues from the last point.
  await page.keyboard.press("h");
  const count=(await saved(page)).nodes.length, end=await centre(points.last());
  await page.mouse.move(end.x,end.y);
  await page.mouse.down();
  for (const [x,y] of [[-30,-60],[-120,-110],[-240,-90]]) await page.mouse.move(end.x+x,end.y+y,{steps:8});
  await page.mouse.up();
  expect((await saved(page)).nodes.length).toBeGreaterThan(count);
  // A drag of the ground does nothing, as in the Editor.
  const drawn=await saved(page), place=await centre(points.first());
  await page.keyboard.press("v");
  await dragMouse(page,at(.1,.85),{x:at(.1,.85).x+80,y:at(.1,.85).y});
  expect(await saved(page)).toEqual(drawn);
  const turned=await centre(points.first());
  expect(turned).toEqual(place);
  // The wheel held turns the camera, also while a tool owns the left button.
  await page.keyboard.press("h");
  const start=at(.5,.6);
  await page.mouse.move(start.x,start.y);
  await page.mouse.down({button:"middle"});
  await page.mouse.move(start.x+80,start.y,{steps:5});
  await page.mouse.up({button:"middle"});
  expect(Math.abs((await centre(points.first())).x-turned.x)).toBeGreaterThan(5);
  expect(await saved(page)).toEqual(drawn);
  await points.nth(1).click({button:"right"});
  expect((await saved(page)).nodes).toHaveLength(drawn.nodes.length-1);
});

test("Layout edits shoulders across the whole track until a section is selected", async ({page})=>{
  await open(page);
  const strip=page.getByRole("region",{name:"Shoulder",exact:true}), width=strip.getByLabel("Shoulder width");
  await expect(width).toBeDisabled();
  for (const x of [.2,.5,.8]) await click(page,x,.5);
  await page.keyboard.press("v");
  await click(page,.4,.25);
  await expect(side(page)).toContainText("Whole track");
  await expect(width).toBeEnabled();
  const edges=async ()=>(await saved(page)).nodes.map(p=>p.edges);
  const grips=page.getByTestId("studio-shoulder-grip");
  await width.fill("3");
  await expect(grips).toHaveCount(4);
  const both={left:{shoulder:3},right:{shoulder:3}};
  expect(await edges()).toEqual([both,both,undefined]);
  await button(page,"Undo").click();
  await expect(grips).toHaveCount(0);
  await button(page,"Redo").click();
  await expect(grips).toHaveCount(4);

  await nextOne(page);
  await button(strip,"Right").click();
  await button(strip,"Gravel").click();
  await width.fill("2");
  await width.press("Enter");
  const first={left:{shoulder:3},right:{shoulder:2,shoulderSurface:"gravel"}};
  expect(await edges()).toEqual([first,both,undefined]);
  await page.keyboard.press("Escape");
  await expect(width).toHaveAttribute("placeholder","Mixed");
  await expect(strip.getByRole("group",{name:"Shoulder surface"}).getByRole("button",{pressed:true})).toHaveCount(0);
  await button(strip,"Grass").click();
  const grass=[2,3].map(shoulder=>({left:{shoulder:3},right:{shoulder,shoulderSurface:"grass"}}));
  expect(await edges()).toEqual([...grass,undefined]);
  await button(page,"Undo").click();
  expect(await edges()).toEqual([first,both,undefined]);
  await width.fill("0");
  await width.press("Enter");
  expect((await edges()).slice(0,2).map(edge=>edge?.right?.shoulder)).toEqual([0,0]);
  await button(page,"Undo").click();
  await saveAndReopen(page,"Shoulders",()=>expect(width).toBeDisabled());
  await expect(grips).toHaveCount(4);
  expect(await edges()).toEqual([first,both,undefined]);
});

test("the shoulders of a design show in Layout and can be pulled there like entered ones",async ({page})=>{
  await open(page);
  const plan:Layout=add({...blank(),name:"Pull",fastDesign:{world:"touge",seed:1,density:0,roadside:true,
    generated:{...worldDefaults("touge"),width:250}}},[{x:0,y:0},{x:60,y:0},{x:120,y:0}]);
  await page.getByTestId("studio-file").setInputFiles({name:"pull.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue("Pull");
  await page.getByRole("tab",{name:"Layout",exact:true}).click();
  await button(page,"2D").click();
  await expect(page.getByTestId("studio-edge")).toHaveCount(4);
  const grips=page.getByTestId("studio-shoulder-grip");
  await expect(grips).toHaveCount(4);
  const grip=await page.locator('[data-testid="studio-shoulder-grip"][data-strip="0"][data-edge="right"]').evaluate((line:SVGPolylineElement)=>{
    const p=line.points.getItem(Math.floor(line.points.numberOfItems/2)),at=new DOMPoint(p.x,p.y).matrixTransform(line.getScreenCTM()!);
    return {x:at.x,y:at.y};
  });
  await dragMouse(page,grip,{x:grip.x,y:grip.y+30});
  const {nodes}=await saved(page);
  expect(nodes[0].edges!.right!.shoulder).toBeGreaterThan(3);
  // The other side and the other section keep following the design.
  expect([nodes[0].edges!.left,nodes[1].edges]).toEqual([undefined,undefined]);
});

test("shoulder, kerb and barrier belong to one side of a section, and the shoulder can be pulled out in the plan",async ({page})=>{
  await open(page);
  await click(page,.25,.5);
  await click(page,.7,.5);
  await page.keyboard.press("v");
  const road = await onPlan(page,.45,.5);
  await page.mouse.click(road.x,road.y);
  const strip = page.getByRole("region",{name:"Shoulder",exact:true}), first = async ()=>(await saved(page)).nodes[0].edges;
  await expect(button(strip,"Both")).toHaveAttribute("aria-pressed","true");
  await button(strip,"Right").click();
  await button(page.getByRole("group",{name:"Shoulder surface"}),"Gravel").click();
  const shoulder = page.getByLabel("Shoulder width",{exact:true});
  await shoulder.fill("2");
  await shoulder.press("Enter");
  expect(await first()).toEqual({right:{shoulderSurface:"gravel",shoulder:2}});
  // Pull the outer line away from the road.
  const grip = await page.getByTestId("studio-shoulder-grip").evaluate((line:SVGPolylineElement)=>{
    const p = line.points.getItem(Math.floor(line.points.numberOfItems/2)), at = new DOMPoint(p.x,p.y).matrixTransform(line.getScreenCTM()!);
    return {x:at.x,y:at.y};
  });
  await dragMouse(page,grip,{x:grip.x,y:grip.y+30});
  const pulled = (await first())!.right!.shoulder!;
  expect(pulled).toBeGreaterThan(3);
  expect(pulled*2).toBe(Math.round(pulled*2));
  await button(page,"Undo").click();
  expect(await first()).toEqual({right:{shoulderSurface:"gravel",shoulder:2}});
  // Kerb and barrier belong to Design, for the section that is clicked there.
  await expect(page.getByRole("group",{name:"Kerb"})).toHaveCount(0);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  const equipment = page.getByRole("region",{name:"Barriers",exact:true}), kerb = button(page.getByRole("region",{name:"Kerbs",exact:true}),"On");
  await expect(kerb).toBeDisabled();
  await button(page,"2D").click();
  // Design gives the plan a different height when it opens the editing tools.
  const section=await centre(page.getByTestId("studio-section"));
  await page.mouse.click(section.x,section.y);
  await expect(button(equipment,"Both")).toHaveAttribute("aria-pressed","true");
  await expect(kerb).toBeEnabled();
  await kerb.click();
  await equipment.getByRole("group",{name:"Barrier",exact:true}).getByRole("button",{name:"On"}).click();
  expect(await first()).toEqual({left:{kerb:true,barrier:true},right:{shoulderSurface:"gravel",shoulder:2,kerb:true,barrier:true}});
  await button(page,"3D").click();
  // The 3D view builds the same edges without any design.
  await expect.poll(()=>page.getByTestId("studio-preview").locator("canvas").getAttribute("data-verges"),{timeout:15000}).not.toBeNull();
  await button(page,"Export & install").click();
  await button(page,/Assetto Corsa/).click();
  await page.getByRole("switch",{name:"Install directly in Assetto Corsa"}).click();
  const archive = page.waitForEvent("download");
  await button(page,"Download ZIP").click();
  const {unzipSync} = await import("fflate");
  const files = unzipSync(new Uint8Array(await Bun.file(await (await archive).path()).arrayBuffer()));
  const track = Buffer.from(files[Object.keys(files).find(name=>/tracks\/(\w+)\/\1\.kn5$/.test(name))!]);
  for (const name of ["1GRAVEL_studio_edge_shoulder_gravel_right","1KERB_studio_edge_kerb_left","1WALL_studio","nocol_barrier_left"])
    expect(track.includes(name)).toBe(true);
});

test("a kink is reported, becomes a street corner with an exact radius and turns back into a point", async ({page}) => {
  await open(page);
  await page.context().setOffline(true);
  await click(page,.25,.2);
  await click(page,.25,.6);
  await click(page,.25,.4);
  await button(page,"Straight").click();
  await click(page,.7,.6);
  await expect(button(page,/problem/)).toHaveCount(0);
  // The point stays selected after it is placed. Step to its section to make it straight too.
  await click(page,.25,.4);
  await nextOne(page);
  await button(page,"Straight").click();
  const before=await saved(page);
  await button(page,"1 problem").click();
  await expect(page.getByRole("toolbar",{name:"Selection"})).toContainText("Kink of 90°");
  await button(page,"Corner").click();
  await expect(button(page,"Corner")).toHaveAttribute("aria-pressed","true");
  await expect(button(page,/problem/)).toHaveCount(0);
  // The author still sees three points, although the file holds both ends of the corner.
  await expect(page.getByTestId("studio-point")).toHaveCount(3);
  const radius=page.getByLabel("Inside radius",{exact:true});
  await expect(radius).toHaveValue("6");
  await radius.fill("12.5");
  await radius.press("Enter");
  const corner=await saved(page), {x,y}=before.nodes[1];
  expect(corner.nodes).toHaveLength(4);
  expect(corner.nodes[1].curve).toEqual({kind:"corner",at:{x,y},radius:12.5});
  expect(corner.nodes[1].y).toBeCloseTo(y-17.5);
  expect(corner.nodes[2].x).toBeCloseTo(x+17.5);
  const handle=await centre(page.getByTestId("studio-point").nth(1));
  // Visiting the kink zooms in. Drag the same number of metres at any scale.
  const metre=await page.getByTestId("studio-section").first().evaluate(p=>(p as SVGGraphicsElement).getScreenCTM()!.a);
  await dragMouse(page,handle,{x:handle.x+8*metre,y:handle.y-10*metre});
  const moved=await saved(page);
  expect((moved.nodes[1].curve as {at:{x:number}}).at.x).toBeGreaterThan(x+5);
  expect(moved.nodes[0]).toEqual(corner.nodes[0]);
  await button(page,"Undo").click();
  expect(await saved(page)).toEqual(corner);
  await page.context().setOffline(false);
  await page.reload();
  await expect(page.getByTestId("studio-point")).toHaveCount(3);
  await page.getByTestId("studio-point").nth(1).click();
  await button(page,"Curve").click();
  expect((await saved(page)).nodes).toEqual(before.nodes);
});

test("a straight takes an exact length and Smooth lets the road run on without a kink", async ({page}) => {
  await open(page);
  await click(page,.2,.5);
  await click(page,.45,.5);
  await click(page,.3,.5);
  await button(page,"Straight").click();
  const length=page.getByLabel("Section length",{exact:true});
  await length.fill("250");
  await length.press("Enter");
  const exact=await saved(page);
  expect(exact.nodes[1].x-exact.nodes[0].x).toBeCloseTo(250,5);
  await button(page,"Undo").click();
  await click(page,.75,.3);
  await click(page,.3,.5);
  await nextOne(page);
  await button(page,"Straight").click();
  await button(page,"1 problem").click();
  await button(page,"Smooth").click();
  await expect(button(page,/problem/)).toHaveCount(0);
  const smooth=await saved(page);
  expect(smooth.nodes.map(p=>p.curve.kind).slice(0,2).sort()).toEqual(["bezier","line"]);
});

test("elevation selects the same spot in both views and keeps its position when the plan changes", async ({page}) => {
  await open(page);
  await click(page,.25,.5);
  await click(page,.75,.5);
  const graph = page.getByTestId("studio-elevation");
  const at = await centre(graph);
  await page.mouse.click(at.x,at.y-15);
  await page.mouse.move(0,0);
  const marker = page.getByTestId("studio-location");
  await expect(marker).toBeVisible();
  const before = await centre(marker);
  const height = page.getByLabel("Elevation height",{exact:true});
  await height.fill("21.5");
  await height.press("Enter");
  await page.getByTestId("studio-height").nth(1).click();
  await page.mouse.move(0,0);
  expect((await centre(marker)).x).toBeCloseTo(before.x,2);
  const old = await saved(page);
  expect(old.levels[0].h).toBe(21.5);
  const end = await centre(page.getByTestId("studio-point").last());
  await dragMouse(page,end,{x:end.x+75,y:end.y});
  expect((await saved(page)).levels).toEqual(old.levels);
  await page.getByTestId("studio-height").nth(1).click();
  await page.mouse.move(0,0);
  expect((await centre(marker)).x).toBeGreaterThan(before.x+30);
  await button(page,"Remove height").click();
  await expect(page.getByTestId("studio-height")).toHaveCount(2);
  expect((await saved(page)).levels).toHaveLength(0);
});

test("the browser can preview an example offline and recover from an invalid local file", async ({page}) => {
  await open(page);
  await page.context().setOffline(true);
  await button(page,/Try an example/).click();
  const plan = await saved(page);
  await page.getByTestId("studio-file").setInputFiles({name:"broken.m2l.json",mimeType:"application/json",buffer:Buffer.from("{}")});
  await expect(page.getByText("Could not open blueprint")).toBeVisible();
  expect(await saved(page)).toEqual(plan);
  await button(page,"3D").click();
  await expect(page.getByTestId("studio-preview").locator("canvas")).toBeVisible();
  const chart = page.getByTestId("studio-elevation");
  const {x,y} = await centre(chart);
  await page.mouse.click(x,y+20);
  expect((await saved(page)).levels.length).toBeGreaterThan(plan.levels.length);
  await button(page,"2D").click();
  await page.keyboard.press("Control+z");
  expect(await saved(page)).toEqual(plan);
});

test("pick a road section in 3D and carry its settings back to the plan", async ({page}) => {
  await open(page);
  await click(page,.25,.5);
  await click(page,.75,.5);
  await page.keyboard.press("Escape");
  await button(page,"3D").click();
  const view = page.getByTestId("studio-preview").locator("canvas");
  await view.click();
  await expect(button(page,"Arc")).toBeVisible({timeout:2000});
  await button(page,"Arc").click();
  await expect(button(page,"Arc")).toHaveAttribute("aria-pressed","true");
  await button(page,"2D").click();
  expect((await saved(page)).nodes[0].curve).toMatchObject({kind:"arc",sweep:90});
  await expect(button(page,"Arc")).toHaveAttribute("aria-pressed","true");
});

test("a freehand gesture previews the smoothed points before committing a single edit",async ({page})=>{
  await open(page);
  await button(page,"Freehand").click();
  const a = await onPlan(page,.22,.52), b = await onPlan(page,.4,.24), c = await onPlan(page,.68,.46);
  await page.mouse.move(a.x,a.y);
  await page.mouse.down();
  await page.mouse.move(b.x,b.y,{steps:10});
  await page.mouse.move(c.x,c.y,{steps:10});
  const anchors = page.getByTestId("studio-sketch-node");
  await expect(anchors).toHaveCount(3,{timeout:2000});
  expect(await saved(page)).toBeNull();
  await page.mouse.up();
  await expect(anchors).toHaveCount(0);
  expect((await saved(page)).nodes).toHaveLength(3);
  await button(page,"Undo").click();
  await expect(page.getByTestId("studio-point")).toHaveCount(0);
});

test("Ctrl+S includes a name still being typed, and Ctrl+Z works from a focused slider",async ({page})=>{
  await open(page);
  const title = page.getByLabel("Blueprint name");
  await title.fill("Ridge Run");
  await title.press("Control+s");
  await expect(page.getByText("Blueprint saved")).toBeVisible();
  expect((await saved(page)).name).toBe("Ridge Run");
  expect((await (await page.request.get("/api/studio/layouts")).json()).saved).toMatchObject([{name:"Ridge Run"}]);
  await button(page,/Try an example/).click();
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  const width = page.getByLabel("Adjust terrain width");
  await width.press("ArrowRight");
  expect((await saved(page)).terrain!.width).toBe(121);
  await width.press("Control+z");
  expect((await saved(page)).terrain).toBeUndefined();
});

test("WASD pans the active plan continuously and leaves drawing, fields, dialogs and other tabs alone",async ({page})=>{
  await open(page);
  await click(page,.45,.5);
  await click(page,.75,.5);
  await button(page,"Freehand").click();
  const point=page.getByTestId("studio-point").first();
  const start=await centre(point), draft=await saved(page);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+1000));
  await page.keyboard.down("w");
  await page.clock.runFor(96);
  const first=await centre(point);
  expect(first.y).toBeGreaterThan(start.y+10);
  await page.keyboard.down("d");
  await page.clock.runFor(96);
  await page.keyboard.up("w");
  await page.keyboard.up("d");
  const diagonal=await centre(point);
  expect(diagonal.x).toBeLessThan(first.x-10);
  expect(diagonal.y).toBeGreaterThan(first.y+10);
  expect(Math.hypot(diagonal.x-first.x,diagonal.y-first.y)).toBeCloseTo(first.y-start.y,0);
  await page.clock.runFor(160);
  expect(await centre(point)).toEqual(diagonal);
  expect(await saved(page)).toEqual(draft);
  const name=page.getByLabel("Blueprint name");
  await name.fill("");
  await name.pressSequentially("wasd");
  await expect(name).toHaveValue("wasd");
  await page.keyboard.down("a");
  await page.clock.runFor(96);
  await page.keyboard.up("a");
  expect(await centre(point)).toEqual(diagonal);
  await name.press("Enter");
  await openSettings(page,"Editor");
  await page.getByLabel("Move (W A S D)").fill("100");
  await button(page,"Close settings").click();
  await page.keyboard.down("s");
  await page.clock.runFor(96);
  const fast=await centre(point);
  expect(diagonal.y-fast.y).toBeCloseTo(2*(first.y-start.y),0);
  await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
  await page.clock.runFor(96);
  await page.keyboard.up("s");
  expect(await centre(point)).toEqual(fast);
  await page.getByTestId("nav-new-track").click();
  await page.keyboard.down("a");
  await page.clock.runFor(96);
  await page.keyboard.up("a");
  await page.getByTestId("nav-studio").click();
  expect(await centre(point)).toEqual(fast);
});

test("WASD moves the 3D camera and the Design plan offline without changing the other view or the project",async ({page})=>{
  await open(page);
  await button(page,/Try an example/).click();
  await page.context().setOffline(true);
  const point=page.getByTestId("studio-point").first(), start=await centre(point);
  await button(page,"3D").click();
  const preview=page.getByTestId("studio-preview"), high=preview.getByTestId("studio-height-high");
  await expect(high).toBeVisible();
  const before=await centre(high);
  await page.keyboard.press("d");
  await expect.poll(async ()=>(await centre(high)).x).toBeLessThan(before.x-5);
  await button(page,"2D").click();
  expect(await centre(point)).toEqual(start);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await button(page,"Alpine").click();
  await expect(preview.locator("canvas")).toHaveAttribute("data-design","alpine");
  await page.getByRole("switch",{name:"Elevation colours"}).click();
  await expect(high).toBeVisible();
  const draft=await saved(page), design=await centre(high);
  await page.keyboard.press("a");
  await expect.poll(async ()=>(await centre(high)).x).toBeGreaterThan(design.x+5);
  await button(page,"2D").click();
  // The Design plan has a different viewport height from Layout.
  const designStart=await centre(point);
  await page.keyboard.press("s");
  await expect.poll(async ()=>(await centre(point)).y).toBeLessThan(designStart.y-5);
  expect(await saved(page)).toEqual(draft);
});

test("Reset elevation to 0 m keeps the anchors, banking and design and undoes in one step",async ({page})=>{
  await open(page);
  const reset=button(page,"Reset elevation to 0 m");
  await expect(reset).toBeDisabled({timeout:2000});
  await button(page,/Try an example/).click();
  await page.getByTestId("studio-point").nth(1).click();
  const angle=page.getByLabel("Bank angle",{exact:true});
  await angle.fill("6");
  await angle.press("Enter");
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await button(page,"Ridges").click();
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await button(page,"Alpine").click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-design","alpine");
  await page.getByTestId("studio-height").nth(1).click();
  const original=await saved(page);
  expect(original.levels.some(k=>k.h>0)).toBe(true);
  expect(original.levels.some(k=>k.h<0)).toBe(true);
  await button(page,/^Elevation \(m\)/).click();
  await reset.click();
  await expect(reset).toBeDisabled();
  await expect(page.getByLabel("Elevation height",{exact:true})).toHaveValue("0");
  await expect(page.getByRole("region",{name:"Elevation statistics"})).toContainText("0.0%");
  expect(await saved(page)).toEqual({...original,levels:original.levels.map(k=>({...k,h:0}))});
  await button(page,"Undo").click();
  expect(await saved(page)).toEqual(original);
  await button(page,"Redo").click();
  await page.getByRole("tab",{name:"Layout"}).click();
  await expect(page.getByTestId("studio-height-bands")).toBeHidden();
  await expect(reset).toBeDisabled();
});

test("the plan colours the actual height, labels both extremes and follows edits without changing the saved layout",async ({page})=>{
  await open(page);
  await click(page,.25,.5);
  await click(page,.75,.5);
  const toggle = page.getByRole("switch",{name:"Elevation colours"});
  const scale = side(page);
  const bands = page.getByTestId("studio-height-bands");
  await expect(toggle).toBeVisible();
  await expect(bands).toHaveCount(0);
  const graph = page.getByTestId("studio-elevation");
  const at = await centre(graph);
  await page.mouse.click(at.x,at.y-15);
  const number = page.getByLabel("Elevation height",{exact:true});
  await number.fill("28.5");
  await number.press("Enter");
  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-checked","true",{timeout:2000});
  await expect(scale).toContainText("0 – 28.5 m");
  await expect(bands).toBeVisible();
  const low = bands.locator("path").first(), high = bands.locator("path").last();
  expect(await low.evaluate(p=>getComputedStyle(p).fill)).not.toEqual(await high.evaluate(p=>getComputedStyle(p).fill));
  await expect(page.getByTestId("studio-height-high")).toContainText("28.5 m");
  await expect(page.getByTestId("studio-height-low")).toContainText("0 m");
  const before = await saved(page);
  const p = await onPlan(page,.5,.5);
  await page.mouse.move(p.x,p.y);
  await expect(page.getByTestId("studio-height-readout")).toContainText("m");
  await toggle.click();
  await expect(bands).toHaveCount(0);
  await expect(toggle).toHaveAttribute("aria-checked","false");
  await toggle.click();
  expect(await saved(page)).toEqual(before);
  await button(page,"Undo").click();
  await expect(scale).not.toContainText("28.5 m");
  await button(page,"Undo").click();
  await expect(bands).toHaveCount(0);
});

test("plan elevation remains legible while reshaping a circuit offline and with the graph collapsed",async ({page})=>{
  await open(page);
  await button(page,/Try an example/).click();
  await page.context().setOffline(true);
  await button(page,"Values below the view").click();
  await expect(page.getByTestId("studio-elevation")).toBeHidden();
  await expect(page.getByTestId("studio-height-high")).toContainText("28 m",{timeout:2000});
  await expect(page.getByTestId("studio-height-low")).toContainText("-6 m");
  const anchor = page.getByTestId("studio-point").nth(4);
  const p = await centre(anchor);
  const old = await centre(page.getByTestId("studio-height-high"));
  await dragMouse(page,p,{x:p.x-75,y:p.y+24});
  expect((await centre(page.getByTestId("studio-height-high"))).x).toBeLessThan(old.x-20);
  await expect(page.getByRole("switch",{name:"Elevation colours"})).toBeChecked();
  await button(page,"Fit view").click();
  await expect(page.getByTestId("studio-height-bands")).toBeVisible();
});

test("the height label at a raised finish leaves the finish name readable",async ({page})=>{
  await open(page);
  await click(page,.25,.5);
  await click(page,.75,.5);
  const height = page.getByLabel("Point elevation",{exact:true});
  await height.fill("10");
  await height.press("Enter");
  await page.mouse.move(0,0);
  const finish = page.getByTestId("studio-plan").getByText("Finish",{exact:true});
  const readable = async (label:string) => {
    const a = (await finish.boundingBox())!, b = (await page.getByTestId(label).boundingBox())!;
    return a.x+a.width<=b.x || b.x+b.width<=a.x || a.y+a.height<=b.y || b.y+b.height<=a.y;
  };
  expect(await readable("studio-height-high")).toBe(true);
  await page.getByTestId("studio-point").last().hover();
  expect(await readable("studio-height-readout")).toBe(true);
});

test("Fit view and F bring the whole track back in 3D and keep the loaded scene",async ({page})=>{
  await open(page);
  await button(page,/Try an example/).click();
  await page.getByRole("toolbar",{name:"View",exact:true}).getByRole("button",{name:"3D"}).click();
  const high = page.getByTestId("studio-preview").getByTestId("studio-height-high"), canvas = page.getByTestId("studio-preview").locator("canvas");
  await expect(high).toBeVisible();
  await canvas.evaluate(node=>{ node.dataset.kept = "yes"; });
  await button(page,"Fit view").click();
  // Fit projects the height marks on the next draw. Read the reference after that frame has painted.
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  const home = await centre(high), away = async () => { const now = await centre(high); return Math.hypot(now.x-home.x,now.y-home.y); };
  for (const fit of [()=>button(page,"Fit view").click(),()=>page.keyboard.press("f")]) {
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.wheel(0,900);
    await expect.poll(away).toBeGreaterThan(15);
    await fit();
    await expect.poll(away).toBeLessThan(2);
    await expect(canvas).toHaveAttribute("data-kept","yes");
  }
});

test("the view bar and the statistics hold across 2D and 3D without touching the draft", async ({page})=>{
  await open(page);
  const panel = side(page);
  await expect(panel).toBeVisible({timeout:2000});
  const bar = page.getByRole("toolbar",{name:"View",exact:true});
  const colours = bar.getByRole("switch",{name:"Elevation colours"});
  const grid = bar.getByRole("switch",{name:"Height grid"});
  await expect(colours).toBeChecked();
  await expect(grid).toBeDisabled();
  await expect(bar.getByRole("button",{name:"2D"})).toHaveAttribute("aria-pressed","true");
  await button(page,/Try an example/).click();
  const draft = await saved(page);
  await expect(panel).toContainText("2.03 km");
  await expect(panel).toContainText("9");
  await expect(panel).toContainText("8.0%");
  await page.context().setOffline(true);
  await bar.getByRole("button",{name:"3D"}).click();
  await expect(grid).toBeChecked();
  const preview = page.getByTestId("studio-preview");
  await expect(preview.getByTestId("studio-height-high")).toContainText("28 m");
  await expect(preview.getByTestId("studio-height-low")).toContainText("-6 m");
  const canvas = preview.locator("canvas");
  const withGrid = await canvas.screenshot();
  await grid.click();
  await expect(grid).not.toBeChecked();
  const withoutGrid = await canvas.screenshot();
  expect(withoutGrid.equals(withGrid)).toBe(false);
  await colours.click();
  await expect(colours).not.toBeChecked();
  await expect(preview.getByTestId("studio-height-high")).toBeHidden();
  expect((await canvas.screenshot()).equals(withoutGrid)).toBe(false);
  await bar.getByRole("button",{name:"2D"}).click();
  await expect(page.getByTestId("studio-height-bands")).toHaveCount(0);
  await colours.click();
  await expect(page.getByTestId("studio-height-bands")).toBeVisible();
  await bar.getByRole("button",{name:"3D"}).click();
  await expect(grid).not.toBeChecked();
  await expect(colours).toBeChecked();
  await button(page,"Collapse panel").click();
  await expect(panel).toBeHidden();
  await button(page,"Show info panel").click();
  await expect(panel).toBeVisible();
  expect(await saved(page)).toEqual(draft);
});

test("in 3D the height readout follows the road and the chart, while the grid stays independent",async ({page})=>{
  await open(page);
  await click(page,.25,.5);
  await click(page,.75,.5);
  const h = page.getByLabel("Point elevation",{exact:true});
  await h.fill("22");
  await h.press("Enter");
  await button(page,"3D").click();
  const preview = page.getByTestId("studio-preview");
  // The camera centres this straight horizontally. Perspective shifts its ends by different amounts.
  const points=preview.getByTestId("studio-point");
  await expect(points).toHaveCount(2);
  const a=await centre(points.first()),b=await centre(points.last());
  const {x}=await centre(preview.locator("canvas")),y=a.y+(x-a.x)*(b.y-a.y)/(b.x-a.x);
  await page.mouse.move(x,y);
  const hover = preview.getByTestId("studio-height-readout");
  await expect(hover).toHaveText("11 m · +6.9%",{timeout:2000});
  // Point a quarter of the way along the profile so a stale 3D readout would fail.
  const section=(await page.getByTestId("studio-elevation-section").boundingBox())!;
  await page.mouse.move(section.x+section.width/4,section.y+section.height/2);
  await expect(hover).toHaveText("5.5 m · +6.9%");
  await page.getByRole("switch",{name:"Elevation colours"}).click();
  await expect(page.getByRole("switch",{name:"Height grid"})).toBeChecked();
  await expect(hover).toBeHidden();
  await page.mouse.click(x,y);
  await expect(button(page,"Arc")).toBeVisible();
});

test("Design builds real terrain offline, remembers the recipe and leaves the layout tools intact",async ({page})=>{
  await open(page);
  const design=page.getByRole("tab",{name:"Design",exact:true});
  const layout=page.getByRole("tab",{name:"Layout",exact:true});
  await expect(design).toBeDisabled({timeout:2000});
  await button(page,/Try an example/).click();
  const original=await saved(page);
  await page.context().setOffline(true);
  await design.click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await expect(design).toHaveAttribute("aria-selected","true");
  expect(await saved(page)).toEqual(original);
  const first=await canvas.screenshot();
  await button(page,"Ridges").click();
  const width=page.getByLabel("Terrain width",{exact:true});
  await width.fill("85");
  await width.press("Enter");
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  expect((await canvas.screenshot()).equals(first)).toBe(false);
  const changed=await saved(page);
  expect(changed.terrain).toMatchObject({form:"ridges",width:85});
  expect(changed.nodes).toEqual(original.nodes);
  expect(changed.levels).toEqual(original.levels);
  await button(page,"Undo").click();
  await expect(width).toHaveValue("120");
  await button(page,"Redo").click();
  await expect(width).toHaveValue("85");
  await canvas.evaluate(node=>{ node.dataset.kept="yes"; });
  await layout.click();
  await expect(page.getByTestId("studio-plan")).toBeVisible();
  // Layout hides the ground that Design shows, keeping the scene even under the 2D plan.
  await expect(canvas).toBeHidden();
  await expect(canvas).not.toHaveAttribute("data-terrain",/./);
  await page.getByRole("switch",{name:"Terrain"}).click();
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("data-kept","yes");
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  const anchor=page.getByTestId("studio-point").nth(4);
  const p=await centre(anchor);
  await dragMouse(page,p,{x:p.x-63,y:p.y+28});
  const moved=await saved(page);
  expect(moved.nodes).not.toEqual(changed.nodes);
  expect(moved.terrain).toEqual(changed.terrain);
  await design.click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await expect(width).toHaveValue("85");
  await page.context().setOffline(false);
  await saveAndReopen(page,"Ridges",async()=>{
    await expect(layout).toHaveAttribute("aria-selected","true");
    await expect(canvas).toBeHidden();
  });
  await expect.poll(()=>saved(page)).toEqual({...moved,name:"Ridges"});
  await page.reload();
  await design.click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await expect(button(page,"Ridges")).toHaveAttribute("aria-pressed","true");
  await expect(width).toHaveValue("85");
});

/** Record asset loads and Studio calls after opening. Only a local draft save can run while editing offline. */
function designRequests(page:Page) {
  const origin=new URL(page.url()).origin;
  const requests:string[]=[];
  page.on("request",request=>{
    const url=new URL(request.url());
    if (url.href===origin+"/api/studio/draft" && request.method()==="POST" && request.headers()["content-type"]==="application/x-map2lap-draft") return;
    if (url.origin!==origin || /^\/(?:api\/(?:studio|library|assets)\b|studio[/-])|\/designs\.json$/.test(url.pathname))
      requests.push(request.method()+" "+url.href);
  });
  return requests;
}

test("Fast Design applies every song world offline over the existing hills without changing the route",async ({page})=>{
  await open(page);
  const requests=designRequests(page);
  await button(page,/Try an example/).click();
  await page.context().setOffline(true);
  const design=page.getByRole("tab",{name:"Design",exact:true}), fast=page.getByRole("tab",{name:"Fast Design",exact:true});
  await design.click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await button(page,"Ridges").click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  const initial=await saved(page);
  await fast.click();
  // This switches every original model and texture set through the software WebGL renderer.
  test.setTimeout(420000);   // (all 17 worlds: two minutes alone, more beside the other tests)
  // Finish on Space for the layout edit and undo below.
  const choices=[...SONG_DESIGNS.filter(name=>name!=="Space"),"Space"];
  for (const name of choices) {
    await button(page,"Choose design").click();
    const picker=page.getByRole("dialog",{name:"Fast Design"});
    await picker.getByRole("button",{name,exact:true}).click();
    await expect(picker).toBeHidden();
    await expect(canvas).toHaveAttribute("data-design",designKey(name),{timeout:30000});
    const sky=name==="Alpine" ? "alpine_sky" : name==="Ocean" ? "ocean_water" :
      worlds[designKey(name)].group==="Earth" ? "daylight" : "nebula";
    await expect(canvas).toHaveAttribute("data-sky",sky);
    if (name==="Ocean") await expect(canvas).toHaveAttribute("data-shells",/^[1-9]/);
    await expect(canvas).toHaveAttribute("data-instances",/^[1-9]\d+$/);
    const {fastDesign,...rest}=await saved(page);
    expect(rest).toEqual(initial);
    expect(fastDesign?.world).toBe(designKey(name));
  }
  await button(page,"Shuffle scenery").click();
  await page.getByRole("switch",{name:"Roadside"}).click();
  const changed=await saved(page);
  expect(changed.fastDesign).toMatchObject({world:"space",roadside:false});
  expect(changed.fastDesign!.seed).toBeGreaterThan(1);
  await page.getByRole("tab",{name:"Layout",exact:true}).click();
  const p=await centre(page.getByTestId("studio-point").nth(4));
  await dragMouse(page,p,{x:p.x-63,y:p.y+28});
  const moved=await saved(page);
  expect(moved.nodes).not.toEqual(changed.nodes);
  expect(moved.fastDesign).toEqual(changed.fastDesign);
  await fast.click();
  await expect(canvas).toHaveAttribute("data-design","space");
  await button(page,"Remove design").click();
  await expect(canvas).not.toHaveAttribute("data-design","space");
  expect((await saved(page)).fastDesign).toBeUndefined();
  await button(page,"Undo").click();
  await expect(canvas).toHaveAttribute("data-design","space");
  expect(await saved(page)).toEqual(moved);
  expect(requests).toEqual([]);
});

test("generated landscapes follow every Fast Design offline and remember the controls for each world",async ({page})=>{
  test.setTimeout(420000);   // (all 17 worlds: two minutes alone, more beside the other tests)
  await open(page);
  const requests=designRequests(page);
  await button(page,/Try an example/).click();
  await page.context().setOffline(true);
  const design=page.getByRole("tab",{name:"Design",exact:true}), fast=page.getByRole("tab",{name:"Fast Design",exact:true});
  await design.click();
  await button(page,"Ridges").click();
  const before=await saved(page);
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  const choose=async (name:string)=>{
    await button(page,"Choose design").click();
    await page.getByRole("dialog",{name:"Fast Design"}).getByRole("button",{name,exact:true}).click();
  };
  await fast.click();
  await choose("Ocean");
  await expect(button(page,"Keep terrain")).toHaveAttribute("aria-pressed","true");
  await button(page,"Generate terrain").click();
  const depth=page.getByLabel("Basin depth",{exact:true});
  await design.click();
  await depth.fill("83");
  await depth.press("Enter");
  await fast.click();
  for (const name of [...SONG_DESIGNS.filter(s=>s!=="Ocean"),"Ocean"]) {
    await choose(name);
    await expect(button(page,"Generate terrain")).toHaveAttribute("aria-pressed","true");
    await expect(canvas).toHaveAttribute("data-design",designKey(name),{timeout:30000});
    await expect(canvas).toHaveAttribute("data-terrain","ready");
    await expect(canvas).toHaveAttribute("data-instances",/^[1-9]\d+$/);
    const {fastDesign,...after}=await saved(page);
    expect(after).toEqual(before);
    expect(fastDesign?.generated).toMatchObject({form:designKey(name),enabled:true});
    if (name==="Space") {
      await design.click();
      await expect(page.getByLabel("Belt radius",{exact:true})).toBeVisible();
      await fast.click();
    }
    if (name==="Favelas" || name==="Morocco") {
      const count=async ()=>Number(await canvas.getAttribute("data-instances"));
      const full=await count(),trees=await canvas.getAttribute("data-trees");
      expect(Number(trees)).toBeGreaterThan(30);
      const buildings=page.getByRole("switch",{name:"Buildings",exact:true});
      const plants=page.getByRole("switch",{name:"Vegetation",exact:true});
      await buildings.click();
      await expect.poll(count).toBeLessThan(full);
      await expect(canvas).toHaveAttribute("data-trees",trees!);
      const withoutHouses=await count();
      await plants.click();
      await expect(canvas).toHaveAttribute("data-trees","0");
      expect(await count()).toBeLessThan(withoutHouses);
      await plants.click();
      await buildings.click();
      await expect.poll(count).toBe(full);
    }
  }
  await design.click();
  await expect(depth).toHaveValue("83");
  await fast.click();
  await button(page,"Keep terrain").click();
  await choose("City");
  await expect(button(page,"Keep terrain")).toHaveAttribute("aria-pressed","true");
  await design.click();
  await expect(button(page,"Ridges")).toHaveAttribute("aria-pressed","true");
  await fast.click();
  await button(page,"Remove design").click();
  expect(await saved(page)).toEqual(before);
  expect(requests).toEqual([]);
});

test("Design starts flat and remembers a chosen relief after reloading the drawing",async ({page})=>{
  await open(page);
  await button(page,/Try an example/).click();
  const design=page.getByRole("tab",{name:"Design",exact:true});
  await design.click();
  await expect(button(page,"Flat")).toHaveAttribute("aria-pressed","true");
  await button(page,"Hills").click();
  expect((await saved(page)).terrain?.form).toBe("hills");
  await page.reload();
  await page.getByTestId("nav-studio").click();
  await design.click();
  await expect(button(page,"Hills")).toHaveAttribute("aria-pressed","true");
});

test("Alpine can generate mountains offline and restore the original land after edits and reload",async ({page})=>{
  test.slow();
  await open(page);
  await button(page,/Try an example/).click();
  const design=page.getByRole("tab",{name:"Design",exact:true}), fast=page.getByRole("tab",{name:"Fast Design",exact:true});
  await design.click();
  await button(page,"Flat").click();
  const width=page.getByLabel("Terrain width",{exact:true});
  await width.fill("450");
  await width.press("Enter");
  const before=await saved(page);
  await page.context().setOffline(true);
  await fast.click();
  await button(page,"Choose design").click();
  await button(page,"Alpine").click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(button(page,"Keep terrain")).toHaveAttribute("aria-pressed","true");
  await button(page,"Generate terrain").click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  const original=await saved(page);
  expect(original.fastDesign?.generated).toMatchObject({form:"alpine",width:600,enabled:true});
  expect(original.terrain).toEqual(before.terrain);
  await design.click();
  // Both sources have the same width, but switching still needs a different terrain grid.
  await width.fill("450");
  await width.press("Enter");
  const height=page.getByLabel("Mountain height",{exact:true});
  await height.fill("275");
  await height.press("Enter");
  await button(page,"Next variation").click();
  await fast.click();
  await button(page,"Shuffle scenery").click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  const edited=await saved(page);
  expect(edited.fastDesign?.generated).toMatchObject({seed:2,relief:275,width:450});
  expect(edited.nodes).toEqual(before.nodes);
  expect(edited.levels).toEqual(before.levels);
  const trees=await canvas.getAttribute("data-trees");
  await page.getByRole("tab",{name:"Layout",exact:true}).click();
  const p=await centre(page.getByTestId("studio-point").nth(4));
  await dragMouse(page,p,{x:p.x-63,y:p.y+28});
  const moved=await saved(page);
  expect(moved.nodes).not.toEqual(edited.nodes);
  expect(moved.fastDesign).toEqual(edited.fastDesign);
  await design.click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  expect(await canvas.getAttribute("data-trees")).not.toBe(trees);
  await button(page,"Undo").click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  expect(await canvas.getAttribute("data-trees")).toBe(trees);
  expect(await saved(page)).toEqual(edited);
  const mountains=await canvas.screenshot();
  await fast.click();
  await button(page,"Keep terrain").click();
  await design.click();
  await expect(button(page,"Flat")).toHaveAttribute("aria-pressed","true");
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  expect((await canvas.screenshot()).equals(mountains)).toBe(false);
  await button(page,"Undo").click();
  expect(await saved(page)).toEqual(edited);
  await page.context().setOffline(false);
  await page.reload();
  await design.click();
  await expect(height).toHaveValue("275");
  await fast.click();
  await expect(button(page,"Generate terrain")).toHaveAttribute("aria-pressed","true");
  await button(page,"Remove design").click();
  expect(await saved(page)).toEqual(before);
});

test("the 3D preview binds the original Alpine ground and cliff scans with their normal maps",async ({page})=>{
  await page.addInitScript(()=>{
    // This layout has no models. Each of four soils and the cliff uses two 2K scans.
    const uploaded=new Set<ImageBitmap>();
    const proto=WebGL2RenderingContext.prototype;
    for (const name of ["texImage2D","texSubImage2D"] as const) {
      Object.defineProperty(proto,name,{value:new Proxy(proto[name],{
        apply(original,gl,args) {
          const image=args.at(-1);
          if (image instanceof ImageBitmap && image.width===2048 && image.height===2048) {
            uploaded.add(image);
            if (gl.canvas instanceof HTMLCanvasElement) gl.canvas.dataset.fullScans=String(uploaded.size);
          }
          return Reflect.apply(original,gl,args);
        },
      })});
    }
  });
  await open(page);
  await page.context().setOffline(true);
  const plan:Layout={
    version:1,width:10,name:"Rock face",closed:false,levels:[],nextId:3,
    nodes:[{id:1,x:0,y:0,curve:{kind:"auto"}},{id:2,x:600,y:0,curve:{kind:"auto"}}],
    terrain:{form:"ridges",width:220,relief:60,scale:125,blend:16,seed:1},
    fastDesign:{world:"alpine",seed:1,density:0,roadside:false},
  };
  await page.getByTestId("studio-file").setInputFiles({
    name:"ridge.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan)),
  });
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-instances","0");
  await expect.poll(async()=>Number(await canvas.getAttribute("data-full-scans"))).toBeGreaterThanOrEqual(10);
});

test("night preview changes only the 3D view and leaves the chosen design and road edges editable",async ({page})=>{
  const glErrors:string[]=[];
  page.on("console",m=>{ if (/GL_INVALID_|Shader Error/.test(m.text())) glErrors.push(m.text()); });
  await open(page);
  await click(page,.18,.45);
  await click(page,.74,.57);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await button(page,"Favelas").click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-design","favelas");
  await button(page,"Generate terrain").click();
  await expect(canvas).toHaveAttribute("data-verges",/^[1-9]\d*$/);
  const night=page.getByRole("switch",{name:"Night preview"});
  const before=await saved(page);
  const count=await canvas.getAttribute("data-instances");
  await night.click();
  await expect(canvas).toHaveAttribute("data-night","true");
  await expect(canvas).toHaveAttribute("data-instances",count!);
  expect(await saved(page)).toEqual(before);
  const lamps=page.getByRole("switch",{name:"Streetlights",exact:true});
  await expect(canvas).toHaveAttribute("data-road-lights",/^[1-9]\d*$/);
  await lamps.click();
  await expect(canvas).toHaveAttribute("data-road-lights","0");
  await lamps.click();
  await expect(canvas).toHaveAttribute("data-road-lights",/^[1-9]\d*$/);
  await button(page,"2D").click();
  await expect(night).toBeDisabled();
  await button(page,"3D").click();
  await expect(night).toBeChecked();
  await expect(canvas).toHaveAttribute("data-night","true");
  const strips=["Shoulders","Runoff","Sidewalk","Barriers"];
  for (const name of strips) await page.getByRole("switch",{name,exact:true}).click();
  await expect(canvas).toHaveAttribute("data-verges","0");
  for (let i=0;i<strips.length;i++) await button(page,"Undo").click();
  await expect(canvas).toHaveAttribute("data-verges",/^[1-9]\d*$/);
  await night.click();
  await expect(canvas).toHaveAttribute("data-night","false");
  expect(glErrors).toEqual([]);
});

test("Fast Design can hide vegetation and houses independently and remembers the selection",async ({page})=>{
  await open(page);
  await click(page,.25,.5);
  await click(page,.75,.5);
  const design=page.getByRole("tab",{name:"Fast Design",exact:true});
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await design.click();
  await button(page,"Choose design").click();
  await button(page,"Alpine").click();
  const layer=(name:string)=>page.getByRole("switch",{name,exact:true});
  await expect(canvas).toHaveAttribute("data-trees",/^[1-9]\d*$/);
  const count=await canvas.getAttribute("data-instances");
  await layer("Vegetation").click();
  await expect(canvas).toHaveAttribute("data-trees","0");
  const fewer=await canvas.getAttribute("data-instances");
  expect(Number(fewer)).toBeLessThan(Number(count));
  await layer("Buildings").click();
  await expect.poll(async()=>Number(await canvas.getAttribute("data-instances"))).toBeLessThan(Number(fewer));
  await button(page,"Undo").click();
  await expect(canvas).toHaveAttribute("data-instances",fewer!);
  await expect(layer("Buildings")).toBeChecked();
  await page.reload();
  await design.click();
  await expect(layer("Vegetation")).not.toBeChecked();
  await expect(canvas).toHaveAttribute("data-trees","0");
  await layer("Vegetation").click();
  await expect(canvas).toHaveAttribute("data-instances",count!);
  await expect(layer("Buildings")).toBeChecked();
  expect((await saved(page)).fastDesign!.hidden).toBeUndefined();
});

test("Fast Design survives reopening a route with default terrain and the last density change wins",async ({page})=>{
  await open(page);
  await click(page,.25,.5);
  await click(page,.75,.5);
  const design=page.getByRole("tab",{name:"Fast Design",exact:true});
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await design.click();
  await button(page,"Choose design").click();
  await button(page,"Alpine").click();
  await expect(canvas).toHaveAttribute("data-design","alpine");
  expect((await saved(page)).terrain).toBeUndefined();
  await page.getByRole("switch",{name:"Roadside"}).click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  const original=await saved(page);
  const decorated=await canvas.screenshot();
  const density=page.getByLabel("Scenery density",{exact:true});
  for (const value of ["175","25","200","0"]) {
    await density.fill(value);
    await density.press("Enter");
  }
  await expect(canvas).toHaveAttribute("data-instances","0");
  expect((await canvas.screenshot()).equals(decorated)).toBe(false);
  await button(page,"Undo").click();
  await expect(density).toHaveValue("200");
  await expect(canvas).toHaveAttribute("data-instances",/^[1-9]\d+$/);
  const chosen=await saved(page);
  expect(chosen.fastDesign).toEqual({...original.fastDesign,density:200});
  await saveAndReopen(page,"Alpine pass",()=>expect(page.getByTestId("studio-point")).toHaveCount(0));
  await expect(canvas).toHaveAttribute("data-design","alpine");
  expect(await saved(page)).toEqual({...chosen,name:"Alpine pass"});
  await page.reload();
  await expect(canvas).toHaveAttribute("data-design","alpine");
  await design.click();
  await expect(density).toHaveValue("200");
  await expect(page.getByRole("switch",{name:"Roadside"})).not.toBeChecked();
});

test("Fast Design retains a large forest in the browser without expanding the local layout",async ({page})=>{
  await open(page);
  await page.context().setOffline(true);
  const project:Layout={
    version:1,width:10,name:"Forest 40",closed:false,levels:[],nextId:3,
    nodes:[{id:1,x:0,y:0,curve:{kind:"auto"}},{id:2,x:40000,y:0,curve:{kind:"auto"}}],
    terrain:{form:"hills",width:500,relief:28,scale:140,blend:26,seed:1},
    fastDesign:{world:"alpine",seed:1,density:100,roadside:true},
  };
  await page.getByTestId("studio-file").setInputFiles({
    name:"forest.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(project)),
  });
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-design","alpine",{timeout:30000});
  const trees=Number(await canvas.getAttribute("data-trees"));
  expect(trees).toBeGreaterThan(70000);
  expect(Number(await canvas.getAttribute("data-instances"))).toBeGreaterThan(trees);
  expect(await saved(page)).toEqual(project);
});

test("offline drawing stays clear of idle race notices while an active join still warns",async ({page})=>{
  let joined=false;
  await page.route("**/api/multiplayer",async route=>{
    const response=await route.fetch(),grid=await response.json();
    const join=joined ? {track:grid.track,track_version:1,race_id:"test",slot:1,start_at_ms:Date.now()+60000,
      car:grid.cars[0],installed:true,car_installed:true} : null;
    await route.fulfill({response,json:{...grid,feed:{state:"connecting",silent_s:15},join}});
  });
  await page.goto("/");
  const notice=page.getByText("Race service unavailable. Reconnecting…");
  await expect(notice).toBeVisible();
  await page.getByTestId("nav-studio").click();
  await expect(page.getByTestId("studio-marks")).toBeVisible();
  await expect(notice).toBeHidden({timeout:2000});
  joined=true;
  await expect(notice).toBeVisible();
});

test("the Editor memory setting reaches Fast Design without becoming part of the layout",async ({page})=>{
  await open(page);
  await click(page,.25,.5);
  await click(page,.75,.5);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await button(page,"Alpine").click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-design","alpine");
  const original=await saved(page);
  await openSettings(page,"Editor");
  await page.getByLabel("Memory limit").fill("3");
  await button(page,"Close settings").click();
  await expect(canvas).toHaveAttribute("data-memory-gb","3",{timeout:3000});
  expect(await saved(page)).toEqual(original);
});

test("switching to Design clears the last drawing selection so Delete cannot remove a hidden point",async ({page})=>{
  await open(page);
  await click(page,.25,.5);
  await click(page,.75,.5);
  await expect(button(page,"Delete point")).toBeVisible();
  const original=await saved(page);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await page.keyboard.press("Delete");
  // Both tabs keep their place and the view when switching between them, and start without a tool.
  await button(page,"2D").click();
  await button(page,"Along road").click();
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await expect(page.getByTestId("studio-plan")).toBeVisible();
  await expect(button(page,"Along road")).toHaveCount(0);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await expect(button(page,"Along road")).toHaveAttribute("aria-pressed","false");
  await button(page,"3D").click();
  expect(await saved(page)).toEqual(original);
  await expect(page.getByTestId("studio-preview").locator("canvas")).toHaveAttribute("data-terrain","ready");
});

test("Design tints the selected stretch of textured asphalt in 3D and clears it on deselection",async ({page})=>{
  await open(page);
  await click(page,.2,.5);
  await click(page,.6,.5);
  await click(page,.8,.5);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  const canvas=preview(page);
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  const barrier=page.getByRole("group",{name:"Barrier",exact:true}).getByRole("button",{name:"On"});
  const turquoise=async ()=>{
    const png=await canvas.screenshot({style:'[data-testid="studio-preview"] svg {visibility:hidden}'});
    return page.evaluate(async data=>{
      const bitmap=await createImageBitmap(await (await fetch("data:image/png;base64,"+data)).blob());
      const ctx=new OffscreenCanvas(bitmap.width,bitmap.height).getContext("2d")!;
      ctx.drawImage(bitmap,0,0);
      const p=ctx.getImageData(0,0,bitmap.width,bitmap.height).data;
      let count=0,x=0;
      for (let i=0;i<p.length;i+=4) if (p[i+1]>p[i]+60 && p[i+2]>p[i]+50 && p[i+1]>130) {
        count++;
        x+=i/4%bitmap.width;
      }
      return {count,x:x/Math.max(1,count)};
    },png.toString("base64"));
  };
  const blank=await turquoise();
  await canvas.click();
  await expect(barrier).toBeEnabled({timeout:3000});
  const first=await turquoise();
  expect(first.count-blank.count).toBeGreaterThan(150);
  await button(page,"2D").click();
  const last=await centre(page.getByTestId("studio-section").last());
  await page.mouse.click(last.x,last.y);
  await button(page,"3D").click();
  const second=await turquoise();
  expect(second.count-blank.count).toBeGreaterThan(150);
  expect(second.x).toBeGreaterThan(first.x);
  await canvas.click({position:{x:40,y:100}});
  await expect(barrier).toBeDisabled();
  expect((await turquoise()).count).toBeLessThan(blank.count+50);
});

test("Runoff keeps the selected strip and its handles visible under the moving brush in both views",async ({page})=>{
  await designView(page,"2D");
  await button(page,"Along road").click();
  const section=page.getByTestId("studio-section"), mid=await centre(section);
  const a={x:mid.x-80,y:mid.y+10}, b={x:mid.x+80,y:mid.y+10};
  await dragMouse(page,a,b);
  const selected=page.getByTestId("studio-stroke-selected").filter({visible:true});
  await expect(selected).toBeVisible({timeout:3000});
  await page.mouse.move(mid.x-100,mid.y-6);
  await expect(page.getByTestId("studio-brush-ghost").filter({visible:true})).toBeVisible({timeout:3000});
  await expect(selected).toBeVisible({timeout:2000});
  const handle=page.getByTestId("studio-stroke-to").filter({visible:true});
  await expect(handle).toBeVisible();
  const end=await centre(handle);
  await dragMouse(page,end,{x:end.x+30,y:end.y});
  expect((await centre(handle)).x).toBeGreaterThan(end.x+20);
  await button(page,"3D").click();
  await expect(selected).toBeVisible();
  await expect(handle).toBeVisible();
  await button(page,"2D").click();
  await button(page,"Along road").click();
  await page.mouse.click(mid.x,mid.y-45);
  await expect(selected).toHaveCount(0);
});

test("Runoff can be selected beside a narrow road and its end handle follows the finish",async ({page})=>{
  await designView(page,"2D");
  const section=page.getByTestId("studio-section"), mid=await centre(section);
  const finish=()=>section.evaluate(el=>{
    const line=el as SVGPolylineElement;
    return line.getPointAtLength(line.getTotalLength()).matrixTransform(line.getScreenCTM()!).x;
  });
  await button(page,"Along road").click();
  await dragMouse(page,{x:mid.x-80,y:mid.y+10},{x:mid.x+80,y:mid.y+10});
  const handle=page.getByTestId("studio-stroke-to").filter({visible:true});
  await expect(handle).toBeVisible();
  const grip=await centre(handle);
  await button(page,"Along road").click();
  await expect(handle).toHaveCount(0);
  await page.mouse.click(mid.x,grip.y);
  await expect(handle).toBeVisible({timeout:2000});
  await dragMouse(page,await centre(handle),{x:(await finish())+10,y:grip.y});
  expect((await centre(handle)).x).toBeCloseTo(await finish(),0);
});

test("the asphalt stays visible above its terrain bed at the full circuit zoom",async ({page})=>{
  await open(page);
  await button(page,/Try an example/).click();
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await page.getByRole("switch",{name:"Elevation colours"}).click();
  const png=await canvas.screenshot({style:'[data-testid="studio-preview"] svg {visibility:hidden}'});
  const blue=await page.evaluate(async data=>{
    const bitmap=await createImageBitmap(await (await fetch("data:image/png;base64,"+data)).blob());
    const ctx=new OffscreenCanvas(bitmap.width,bitmap.height).getContext("2d")!;
    ctx.drawImage(bitmap,0,0);
    const p=ctx.getImageData(0,0,bitmap.width,bitmap.height).data;
    let count=0;
    for (let i=0;i<p.length;i+=4) if (p[i+2]>p[i]+72 && p[i+2]>p[i+1]+22) count++;
    return count;
  },png.toString("base64"));
  // The blue section through the valley spans hundreds of pixels even with antialiasing.
  expect(blue).toBeGreaterThan(150);
});

test("changing the elevation reshapes the terrain and the 3D height grid returns when terrain is hidden",async ({page})=>{
  await open(page);
  await click(page,.25,.5);
  await click(page,.75,.5);
  await page.getByRole("tab",{name:"Design",exact:true}).click({timeout:2000});
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await button(page,"Flat").click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  const before=await canvas.screenshot();
  // Design has Objects where Layout has the graph.
  await expect(page.getByTestId("studio-elevation")).toBeHidden();
  await page.getByRole("tab",{name:"Layout",exact:true}).click();
  const at=await centre(page.getByTestId("studio-elevation"));
  await page.mouse.click(at.x,at.y-28);
  await page.mouse.move(0,0);
  await page.keyboard.press("Escape");
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  expect((await canvas.screenshot()).equals(before)).toBe(false);
  await page.getByRole("tab",{name:"Layout",exact:true}).click();
  await button(page,"3D").click();
  const grid=page.getByRole("switch",{name:"Height grid"});
  const terrain=page.getByRole("switch",{name:"Terrain"});
  // Layout starts with the grid, whatever Design showed.
  await expect(terrain).not.toBeChecked();
  await expect(grid).toBeChecked();
  const draft=await saved(page);
  await expect(canvas).not.toHaveAttribute("data-terrain","ready");
  await terrain.click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await expect(grid).toBeDisabled();
  expect(await saved(page)).toEqual(draft);
});

for (const generate of [false,true]) test(
  "export an Alpine scene offline with editable linked GLB objects and an AC circuit ZIP "+(generate ? "on generated mountains" : "on saved terrain"),
  async ({page})=>{
  test.slow();
  await open(page);
  await expect(button(page,"Export & install")).toBeDisabled();
  await button(page,/Try an example/).click();
  await page.context().setOffline(true);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await button(page,"Alpine").click();
  if (generate) await button(page,"Generate terrain").click();
  await page.getByRole("switch",{name:"Buildings",exact:true}).click();
  const original=await saved(page);
  expect(original.fastDesign!.hidden).toEqual(["buildings"]);
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  const instances=Number(await canvas.getAttribute("data-instances"));
  await button(page,"Export & install").click();
  await button(page,/Blender/).click();
  const glb=page.waitForEvent("download");
  await button(page,"Download GLB").click();
  const file=await glb;
  expect(file.suggestedFilename()).toMatch(/\.glb$/);
  const bytes=await Bun.file(await file.path()).arrayBuffer();
  const header=new DataView(bytes);
  expect(header.getUint32(0,true)).toBe(0x46546c67);
  expect(header.getUint32(8,true)).toBe(bytes.byteLength);
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,header.getUint32(12,true))));
  expect(json.meshes.slice(0,2).map((m:{name:string})=>m.name)).toEqual(["Road","Terrain"]);
  expect(json.meshes.some((m:{name:string})=>/^alpine_(farmhouse|inn|hut|church|chapel|barn|beehouse)$/.test(m.name))).toBe(false);
  const fir=json.meshes.find((m:{name:string})=>m.name==="tree/fir");
  expect(json.accessors[fir.primitives[0].indices].count).toBeGreaterThan(9000*3);
  const ground=json.meshes[1].primitives.map((p:{material:number})=>json.materials[p.material]);
  expect(ground.some((m:{name:string})=>m.name==="alpine_meadow")).toBe(true);
  if (generate) {
    expect(original.fastDesign?.generated?.enabled).toBe(true);
    expect(ground.some((m:{name:string})=>m.name==="alpine_cliff")).toBe(true);
    const peaks=json.meshes[1].primitives.map((p:{attributes:{POSITION:number}})=>json.accessors[p.attributes.POSITION].max[1]);
    expect(Math.max(...peaks)).toBeGreaterThan(150);
  }
  for (const material of ground) expect(material.normalTexture.index).toBeGreaterThanOrEqual(0);
  const placements=json.nodes.filter((n:{matrix?:number[]})=>n.matrix);
  expect(placements.length).toBeGreaterThan(50);
  // The preview counts each placed object once. GLB and AC also give supporting plinths their own transforms.
  const foundation=json.meshes.findIndex((m:{name:string})=>m.name==="Foundation");
  expect(placements.filter((n:{mesh?:number})=>n.mesh!==foundation).length).toBe(instances);
  expect(new Set(placements.map((n:{mesh:number})=>n.mesh)).size).toBeLessThan(placements.length);
  expect(json.images.length).toBeGreaterThan(2);
  expect(json.materials.some((m:{alphaMode:string})=>m.alphaMode==="MASK")).toBe(true);
  await button(page,"Export & install").click();
  await button(page,/Assetto Corsa/).click();
  const toggle=page.getByRole("switch",{name:"Install directly in Assetto Corsa"});
  await toggle.click();
  const archive=page.waitForEvent("download");
  await button(page,"Download ZIP").click();
  const zip=await archive;
  expect(zip.suggestedFilename()).toMatch(/\.zip$/);
  const {unzipSync}=await import("fflate");
  const bytesZip=Buffer.from(await Bun.file(await zip.path()).arrayBuffer());
  const files=unzipSync(bytesZip);
  const root=Object.keys(files)[0].split("/").slice(0,3).join("/");
  expect(root).toMatch(/^content\/tracks\/m2l_studio_/);
  const kn5=files[root+"/"+root.split("/")[2]+".kn5"];
  expect(new TextDecoder().decode(kn5.subarray(0,6))).toBe("sc6969");
  const model=Buffer.from(kn5);
  for (const name of ["ksMultilayer_objsp_nm4","ground_mask","alpine_meadow","alpine_rock","alpine_scree","alpine_forest"])
    expect(model.includes(name)).toBe(true);
  expect(files[root+"/extension/map2lap_studio.kn5"].length).toBeGreaterThan(10000);
  expect(new TextDecoder().decode(files[root+"/data/startinglights.ini"])).toContain("EMISSIVE=255,0,0,255");
  for (let i=0;i<6;i++) expect(model.includes("KS_START_LIGHT_"+i)).toBe(true);
  expect(model.includes("studio_title_start_alpine.png")).toBe(true);
  expect(model.includes("studio_title_finish")).toBe(false);
  expect(files[root+"/extension/map2lap_alpine_sky.jpg"].length).toBeGreaterThan(10000);
  expect(new TextDecoder().decode(files[root+"/extension/ext_config.ini"])).toContain("SCRIPT=map2lap_alpinesky.lua");
  expect(files[root+"/extension/map2lap_moon.lua"]).toBeUndefined();
  expect(model.includes("studio_alpine_road.png")).toBe(true);
  const readCells=(suffix:string)=>JSON.parse(new TextDecoder().decode(files[root+"/extension/map2lap_studio"+suffix+".json"]));
  const regions=readCells("");
  let copies=0;
  for (let i=1;i<=regions.length;i++) {
    expect(regions[i-1]).toHaveLength(3);
    for (const cell of readCells("_"+i)) copies+=cell[5].length;
  }
  expect(copies).toBe(placements.length);
  expect(JSON.parse(new TextDecoder().decode(files[root+"/data/studio.m2l.json"]))).toEqual(original);
  expect(await saved(page)).toEqual(original);
  await page.context().setOffline(false);
  const installed=await page.request.post("/api/studio/install",{data:bytesZip,headers:{"Content-Type":"application/zip"}});
  expect(await installed.json()).toMatchObject({name:"m2l_studio_summit_loop"});
  expect(installed.ok()).toBe(true);
});

test("Grand Prix exports its own pit, gantries and racing asphalt offline",async ({page})=>{
  test.slow();
  await open(page);
  await page.context().setOffline(true);
  const plan:Layout={
    version:1,width:14,name:"Start straight",closed:false,levels:[],nextId:3,
    nodes:[{id:1,x:0,y:0,curve:{kind:"auto"}},{id:2,x:680,y:0,curve:{kind:"auto"}}],
    fastDesign:{world:"grandprix",seed:1,density:0,roadside:true},
  };
  await page.getByTestId("studio-file").setInputFiles({
    name:"straight.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan)),
  });
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Generate terrain").click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-design","grandprix");
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await button(page,"Export & install").click();
  await button(page,/Blender/).click();
  const glb=page.waitForEvent("download");
  await button(page,"Download GLB").click();
  const bytes=await Bun.file(await (await glb).path()).arrayBuffer();
  const size=new DataView(bytes).getUint32(12,true);
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,size)));
  const meshes=doc.meshes.map((m:{name:string})=>m.name);
  for (const key of ["grandprix_gate:startsign","grandprix_gate:finishsign","grandprix_pitlane:pair",
    "grandprix_pitstand:Stand2","grandprix_pitwall:Wall0","grandprix:rail","grandprix:wall"]) expect(meshes).toContain(key);
  const images=doc.images.map((image:{name:string})=>image.name);
  for (const key of ["grandprix_road","grandprix_road_joint","grandprix_pit","grandprix_shoulder"]) expect(images).toContain(key);
});

test("install a Studio route directly into AC, keeping the previous track on a second export", async ({page,backend})=>{
  await open(page);
  await page.getByLabel("Blueprint name").fill("Studio Ridge");
  await click(page,.2,.6);
  await click(page,.8,.6);
  const error="Texture compression ran out of resources.";
  for (const name of ["m2l_studio_studio_ridge","m2l_studio_studio_ridge_2"]) {
    if (name.endsWith("_2")) await page.route("**/api/studio/textures",route=>route.fulfill({status:500,json:{error}}));
    await button(page,"Export & install").click();
    await expect(page.getByRole("switch",{name:"Install directly in Assetto Corsa"})).toBeChecked();
    if (name.endsWith("_2")) await button(page,"Add as new track").click();
    const response=page.waitForResponse("**/api/studio/install");
    await button(page,"Install track").click();
    // The browser may already have dropped the answer beside such a large request, so its name is read from the disk below.
    expect((await response).ok()).toBe(true);
    await expect(page.getByRole("status").filter({hasText:"Track installed"})).toBeVisible();
    if (name.endsWith("_2")) await expect(page.getByTestId("toast-studio-export")).toContainText(error);
    expect((await (await page.request.get("/api/tracks")).json()).tracks.map((track:{name:string})=>track.name)).toContain(name);
  }
  const tracks=await (await page.request.get("/api/tracks")).json();
  expect(tracks.tracks.filter((track:{studio?:boolean})=>track.studio)).toMatchObject([
    {kind:"route",ab_timing:true},{kind:"route",ab_timing:true},
  ]);
  await page.getByTestId("nav-my-tracks").click();
  const copy=page.getByTestId("my-tracks-list").getByRole("button",{name:/Studio Ridge \(2\)/});
  await expect(copy).toContainText("Track Studio");
  await copy.click();
  await page.locator("#actions").getByRole("button",{name:"▶ Play"}).click();
  await startDriving(page);
  await expect.poll(backend.calls).toContainEqual(["offline layout","m2l_studio_studio_ridge_2",""]);
});

test("the plants of a Fast Design are installed as TreeFX trees",async ({page})=>{
  await open(page);
  const project:Layout={...add(blank(),[{x:0,y:0},{x:700,y:0}]),name:"Tree Test",fastDesign:{world:"halong",seed:4,density:30,roadside:true}};
  await page.getByTestId("studio-file").setInputFiles({name:"trees.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(project))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue("Tree Test");
  await button(page,"Export & install").click();
  const response=page.waitForResponse("**/api/studio/install",{timeout:45000});
  await button(page,"Install track").click();
  expect((await response).ok(),await (await response).text().catch(()=>"")).toBe(true);
  const url="/api/studio/track/m2l_studio_tree_test";
  const {files}=await (await page.request.get(url)).json() as {files:{path:string;size:number;revision:string}[]};
  const read=async (path:string)=>{
    const {size,revision}=files.find(f=>f.path===path)!;
    return (await page.request.get(`${url}/file?path=${encodeURIComponent(path)}&r=${revision}&from=0&to=${size}`)).text();
  };
  const list=await read("extension/trees/trees.txt"),models=new Set([...list.matchAll(/^tree: (studio_\w+\.bin);/gm)].map(m=>"extension/trees/"+m[1]));
  expect(models.size).toBeGreaterThan(2);
  expect(files.map(f=>f.path)).toEqual(expect.arrayContaining([...models]));
  expect(await read("extension/ext_config.ini")).toContain("LIST_0 = trees/trees.txt");
});

test("a winter track is installed in its season and Play starts with it",async ({page})=>{
  await open(page);
  const project:Layout={...add(blank(),[{x:0,y:0},{x:400,y:0}]),name:"Snow Test",season:"winter",fastDesign:{world:"alpine",seed:4,density:20,roadside:true}};
  await page.getByTestId("studio-file").setInputFiles({name:"snow.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(project))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue("Snow Test");
  await button(page,"Export & install").click();
  await expect(page.getByRole("dialog").getByText(/ · Winter/)).toBeVisible();
  const response=page.waitForResponse("**/api/studio/install",{timeout:45000});
  await button(page,"Install track").click();
  expect((await response).ok(),await (await response).text().catch(()=>"")).toBe(true);
  const url="/api/studio/track/m2l_studio_snow_test";
  const {files}=await (await page.request.get(url)).json() as {files:{path:string;size:number;revision:string}[]};
  const read=async (path:string)=>{
    const {size,revision}=files.find(f=>f.path===path)!;
    return (await page.request.get(`${url}/file?path=${encodeURIComponent(path)}&r=${revision}&from=0&to=${size}`)).text();
  };
  expect(await read("extension/ext_config.ini")).toContain("[INCLUDE: map2lap_seasons.ini]");
  expect(files.map(f=>f.path)).toEqual(expect.arrayContaining(["extension/map2lap_seasons.ini","extension/map2lap_snow_cover.lua","extension/trees/trees_seasonal.txt"]));
  await page.getByTestId("nav-my-tracks").click();
  await page.getByTestId("my-tracks-list").getByRole("button",{name:/Snow Test/}).click();
  await page.locator("#actions").getByRole("button",{name:"▶ Play"}).click();
  await expect(page.getByRole("dialog",{name:"Play"}).getByRole("combobox",{name:"Season"})).toHaveValue("winter");
});

test("a running game blocks installation and keeps the finished Studio ZIP available",async ({page,backend})=>{
  await backend.post("/__test/ac-running",{running:true});
  await open(page);
  await click(page,.25,.5);
  await click(page,.75,.5);
  await button(page,"Export & install").click();
  await button(page,"Install track").click();
  const error=page.getByTestId("toast-studio-export");
  await expect(error).toContainText(/close Assetto Corsa/i);
  const download=page.waitForEvent("download");
  await error.getByRole("button",{name:"Download ZIP"}).click();
  expect((await download).suggestedFilename()).toMatch(/\.zip$/);
  const {tracks}=await (await page.request.get("/api/tracks")).json();
  expect(tracks.some((track:{studio?:boolean})=>track.studio)).toBe(false);
});

test("an unavailable AC folder leaves both Studio downloads available",async ({page})=>{
  await page.route("**/api/settings",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,json:{...await response.json(),ac_ok:false}});
  });
  await open(page);
  await click(page,.3,.5);
  await click(page,.7,.5);
  await button(page,"Export & install").click();
  const toggle=page.getByRole("switch",{name:"Install directly in Assetto Corsa"});
  await expect(toggle).not.toBeChecked();
  await expect(toggle).toBeDisabled();
  await expect(button(page,"Download ZIP")).toBeEnabled();
  await button(page,/Blender/).click();
  await expect(button(page,"Download GLB")).toBeEnabled();
});

test("cancel a Studio export without losing the layout or installing any files",async ({page})=>{
  await open(page);
  await button(page,/Try an example/).click();
  const before=await saved(page);
  await button(page,"Export & install").click();
  await button(page,"Install track").click();
  await page.getByTestId("toast-studio-export").getByRole("button",{name:"Cancel"}).click();
  await expect(button(page,"Export & install")).toBeEnabled();
  expect(await saved(page)).toEqual(before);
  const {tracks}=await (await page.request.get("/api/tracks")).json();
  expect(tracks.some((track:{studio?:boolean})=>track.studio)).toBe(false);
});

test("a road that crosses itself becomes a bridge or a tunnel with the height that it takes",async ({page})=>{
  const line={kind:"line"},auto={kind:"auto"};
  const plan=(h:number)=>({version:1,name:"Eight",closed:false,width:10,nextId:7,levels:[{node:1,t:0,h:0},{node:2,t:0,h:0},{node:5,t:0,h},{node:6,t:0,h}],
    nodes:[[-200,0,line],[100,0,auto],[200,-100,auto],[100,-200,auto],[0,-120,line],[0,200,auto]].map(([x,y,curve],i)=>({id:i+1,x,y,curve}))});
  const load=(h:number)=>page.locator("input[type=file]").first().setInputFiles({name:"eight.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan(h)))});
  await open(page);
  await load(3);
  const bar=page.getByRole("toolbar",{name:"Selection"}),runs=page.getByRole("region",{name:"Structure",exact:true});
  await button(page,"1 problem").click();
  await expect(bar).toContainText("Crosses itself");
  const height=page.getByLabel("Tunnel height",{exact:true}), slope=page.getByLabel("Structure slope",{exact:true});
  await expect(height).toBeDisabled();
  await runs.getByRole("button",{name:"Bridge"}).click();
  await expect(button(page,"1 problem")).toHaveCount(0);
  await expect(runs.locator("output")).toHaveText("5.7 m");
  await expect(height).toBeDisabled();
  await slope.fill("2");
  await slope.press("Enter");
  await expect(slope).toHaveValue("2");
  await runs.getByRole("button",{name:"Tunnel"}).click();
  await expect(page.getByTestId("studio-tunnel")).toHaveCount(1);
  await expect(button(page,"1 problem")).toHaveCount(0);
  await expect(runs.locator("output")).toHaveText("6.5 m");
  await expect(height).toHaveValue("5.5");
  await height.fill("8");
  await height.press("Enter");
  await expect(height).toHaveValue("8");
  await expect(runs.locator("output")).toHaveText("9.0 m");
  await expect(button(page,"1 problem")).toHaveCount(0);
  await load(9);
  await dropChanges(page);
  await button(page,"1 problem").click();
  await button(page,/Make bridge/).click();
  await expect(page.getByTestId("studio-bridge")).toHaveCount(1);
  await expect(button(page,"1 problem")).toHaveCount(0);
  await expect(runs.getByRole("button",{name:"Bridge"})).toHaveAttribute("aria-pressed","true");
  await runs.getByRole("button",{name:"Ground"}).click();
  await expect(page.getByTestId("studio-bridge")).toHaveCount(0);
  await expect(button(page,"1 problem")).toBeVisible();
});

test("Section lifts one section, Whole curve all of the track, and its last point gives it a steady climb",async ({page})=>{
  await open(page);
  const nodes=[0,200,400,600].map((x,i)=>({id:i+1,x,y:0,curve:{kind:"auto"}})), levels=[{node:1,t:0,h:0},{node:2,t:0,h:4},{node:3,t:0,h:1},{node:4,t:0,h:0}];
  await page.locator("input[type=file]").first().setInputFiles({name:"hills.m2l.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({version:1,name:"Hills",closed:false,width:10,nextId:5,levels,nodes}))});
  const heights=async ()=>(await saved(page)).levels.sort((a,b)=>a.node-b.node).map(k=>k.h), marks=page.getByTestId("studio-height");
  await expect(marks).toHaveCount(4);
  // The last section starts at two thirds of the graph.
  await button(page,"Section").click();
  const graph=(await page.getByTestId("studio-elevation").boundingBox())!;
  await dragMouse(page,{x:graph.x+graph.width*.85,y:graph.y+graph.height*.5},{x:graph.x+graph.width*.85,y:graph.y+graph.height*.5-20});
  const [start,second,third,end]=await heights();
  expect([start,second]).toEqual([0,4]);
  expect(third-1).toBeGreaterThan(1);
  expect(end).toBeCloseTo(third-1,6);
  await button(page,/^Undo/).click();
  expect(await heights()).toEqual([0,4,1,0]);
  await button(page,"Whole curve").click();
  const middle=await centre(marks.nth(1));
  await dragMouse(page,middle,{x:middle.x,y:middle.y-20});
  const [first,...others]=await heights();
  expect(first).toBeGreaterThan(1);
  others.forEach((h,i)=>expect(h).toBeCloseTo([4,1,0][i]+first,6));
  const last=await centre(marks.nth(3));
  await dragMouse(page,last,{x:last.x,y:last.y-20});
  const climbed=await heights(), by=climbed[3]-others[2];
  expect(by).toBeGreaterThan(1);
  expect(climbed[0]).toBeCloseTo(first,6);
  expect(climbed[1]).toBeCloseTo(others[0]+by/3,1);
  await button(page,/^Undo/).click();
  expect(await heights()).toEqual([first,...others]);
});

test("a generated lap lifts a section after a cut, and opened its last point pulls up all of the road",async ({page})=>{
  await open(page);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Generate layout").click();
  await button(page,"Create track").click();
  const lap=await saved(page), graph=page.getByTestId("studio-elevation"), scope=page.getByRole("group",{name:"Drag moves"});
  const pull=async (share: number)=>{ const {x,y,width,height}=(await graph.boundingBox())!, at={x:x+width*share,y:y+height*.5}; await dragMouse(page,at,{x:at.x,y:at.y-20}); };
  expect(lap.closed).toBe(true);
  await scope.getByRole("button",{name:"Section",exact:true}).click();
  await pull(.35);
  expect((await saved(page)).levels).not.toEqual(lap.levels);
  await button(page,/^Undo/).click();
  await page.getByRole("tab",{name:"Layout",exact:true}).click();
  await button(page,"Split").click();
  await page.getByTestId("studio-section").first().click({force:true});
  await expect.poll(async ()=>(await saved(page)).nodes.length).toBe(lap.nodes.length+1);
  expect((await saved(page)).closed).toBe(true);
  await expect(scope.getByRole("button",{name:"Section",exact:true})).toBeEnabled();
  const before=(await saved(page)).levels;
  await pull(.6);
  expect((await saved(page)).levels).not.toEqual(before);
  await button(page,/^Undo/).click();
  await button(page,"Open circuit").click();
  await scope.getByRole("button",{name:"Whole curve",exact:true}).click();
  const flat=(await saved(page)).levels, last=await centre(page.getByTestId("studio-height").last());
  await dragMouse(page,last,{x:last.x,y:last.y-20});
  const rise=(await saved(page)).levels.map(k=>k.h-(flat.find(f=>f.node===k.node && f.t===k.t)?.h ?? 0));
  expect(Math.max(...rise)).toBeGreaterThan(1);
  expect(rise.filter(h=>h>.05).length).toBeGreaterThan(4);
});

test("the tabs below Design and its tools follow each other, and the view keeps its size",async ({page})=>{
  // A graph made taller by hand once made the view jump at every change.
  await page.addInitScript(()=>localStorage.setItem("map2lap.studio.elevationHeight","300"));
  await designView(page,"3D");
  const graph=page.getByTestId("studio-elevation"), tab=(name: string)=>page.getByRole("tab",{name,exact:true}), on=(name: string)=>expect(tab(name)).toHaveAttribute("aria-selected","true");
  const boxes=()=>Promise.all([preview(page),tab("Transform"),tab("Elevation")].map(l=>l.boundingBox())), place=await boxes();
  const section=button(page.getByRole("group",{name:"Drag moves"}),"Section");
  await on("Transform");
  await expect(graph).toBeHidden();
  await tab("Elevation").click();
  await expect(graph).toBeVisible();
  await expect(objectDock(page)).toBeHidden();
  expect(await boxes()).toEqual(place);
  await section.click();
  const at=await centre(graph);
  await dragMouse(page,at,{x:at.x,y:at.y-20});
  expect(Math.max(...(await saved(page)).levels.map(k=>k.h))).toBeGreaterThan(1);
  // A tool in the left panel brings its tab.
  await button(page,"Smooth").click();
  await on("Brush");
  await expect(brushDock(page)).toBeVisible();
  await expect(graph).toBeHidden();
  await tab("Elevation").click();
  await expect(section).toHaveAttribute("aria-pressed","true");
  await button(page,"Lower").click();
  await on("Brush");
  // And a tab takes up its tool.
  await tab("Transform").click();
  await expect(button(objectsPanel(page),"Transform")).toHaveAttribute("aria-pressed","true");
  await expect(objectDock(page)).toBeVisible();
  await tab("Brush").click();
  await expect(button(page,"Lower")).toHaveAttribute("aria-pressed","true");
  await tab("Transform").click();
  await tab("Elevation").click();
  await button(objectsPanel(page),"Transform").click();
  await on("Transform");
  expect(await boxes()).toEqual(place);
});

test("the track generator offers the elevation profiles of the song tracks", async ({page})=>{
  await open(page);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Generate layout").click();
  const dialog=page.getByRole("dialog",{name:"Track generator"});
  const choice=dialog.getByRole("combobox",{name:"Elevation profile"});
  const grade=dialog.getByRole("spinbutton",{name:"Maximum grade"});
  await expect(choice).toHaveValue("custom");
  await expect(choice.getByRole("option",{name:"Downhill"})).toBeDisabled();
  await choice.selectOption("extreme");
  await expect(grade).toHaveValue("18");
  await dialog.getByRole("button",{name:"Route",exact:true}).click();
  await choice.selectOption("downhill");
  await expect(grade).toHaveValue("12");
  await expect(dialog.getByRole("button",{name:"Downhill",exact:true})).toHaveAttribute("aria-pressed","true");
  // A lap cannot run downhill all the way, but the choice is back with the route.
  await dialog.getByRole("button",{name:"Circuit",exact:true}).click();
  await expect(choice).toHaveValue("custom");
  await dialog.getByRole("button",{name:"Route",exact:true}).click();
  await expect(choice).toHaveValue("downhill");
  await button(page,"Create track").click();
  expect((await saved(page)).levels.at(-1)!.h).toBeLessThan(-100);
  // A control moved by hand keeps the rest of the profile.
  await button(page,"Generate layout").click();
  await grade.fill("9");
  await grade.blur();
  await expect(choice).toHaveValue("custom");
  await expect(dialog.getByRole("button",{name:"Downhill",exact:true})).toHaveAttribute("aria-pressed","true");
});

test("generate a track offline, preview without changing the draft and undo a replacement", async ({page})=>{
  await open(page);
  await page.context().setOffline(true);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Generate layout").click();
  const dialog=page.getByRole("dialog",{name:"Track generator"});
  const outline=dialog.getByTestId("generated-road");
  const original=await outline.getAttribute("d");
  await button(page,"Next variation").click();
  await expect(outline).not.toHaveAttribute("d",original!);
  await button(page,"Create track").click();
  await expect(dialog).toBeHidden();
  const circuit=await saved(page);
  expect(circuit.closed).toBe(true);
  expect(circuit.nodes.length).toBeGreaterThan(10);
  await button(page,"Generate layout").click();
  await dialog.getByRole("button",{name:"Route",exact:true}).click();
  const length=dialog.getByRole("spinbutton",{name:"Length"});
  await length.fill("3.6");
  await length.blur(); // Commit the new length before selecting the recalculated corner count.
  await dialog.getByRole("spinbutton",{name:"Corners"}).fill("12");
  await dialog.getByRole("spinbutton",{name:"Maximum grade"}).fill("0");
  await dialog.getByRole("button",{name:"Cancel"}).click();
  expect(await saved(page)).toEqual(circuit);
  await button(page,"Generate layout").click();
  await button(page,"Replace track").click();
  await dropChanges(page);
  const route=await saved(page);
  expect(route.closed).toBe(false);
  expect(route.levels).toEqual([]);
  expect(route.nodes.filter(n=>n.curve.kind==="arc")).toHaveLength(12);
  await expect(page.getByRole("region",{name:"Track statistics"})).toContainText("3.60 km");
  await button(page,"Undo").click();
  expect(await saved(page)).toEqual(circuit);
  await button(page,"Redo").click();
  expect(await saved(page)).toEqual(route);
  await expect(page.getByRole("region",{name:"Fast Design"})).toBeVisible();
});

test("the pits of a generated track are edited like drawn ones",async ({page})=>{
  await open(page);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Generate layout").click();
  await button(page,"Create track").click();
  await page.getByRole("tab",{name:"Layout",exact:true}).click();
  const start=page.getByRole("region",{name:"Start & pit"}), boxes=start.getByLabel("Pit boxes",{exact:true});
  await expect(start.getByLabel("Grid places",{exact:true})).toHaveValue("20");
  await expect(boxes).toHaveValue("20");
  expect((await saved(page)).pit).toMatchObject({side:"right",entry:{on:{}},exit:{on:{}}});
  await expect(button(page,/problem/)).toHaveCount(0);
  await boxes.fill("24");
  await boxes.press("Enter");
  expect((await saved(page)).pit).toMatchObject({count:24});
  await expect(button(page,/problem/)).toHaveCount(0);
  // From the pits of the design back to own ones, which are on the road at once.
  await button(start,"Auto").click();
  await expect(boxes).toBeDisabled();
  await button(start,"Left").click();
  expect((await saved(page)).pit).toMatchObject({side:"left",entry:{on:{}},exit:{on:{}}});
});

test("Design changes the style of the gate and of the pits, each on its own",async ({page})=>{
  await open(page);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Generate layout").click();
  await button(page,"Create track").click();
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  const canvas=page.getByTestId("studio-preview").locator("canvas"), styles=page.getByRole("region",{name:"Start & pit style"});
  const gate=styles.getByRole("combobox",{name:"Gate"}), pit=styles.getByRole("combobox",{name:"Pit"});
  // Without a design the track has the start and the pits of Grand Prix.
  await expect(gate.locator("option:checked")).toHaveText("Default (Grand Prix)");
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await expect.poll(async ()=>Number(await canvas.getAttribute("data-instances"))).toBeGreaterThan(20);
  await gate.selectOption("Alpine");
  await pit.selectOption("Norway");
  expect((await saved(page)).looks).toEqual({gate:"alpine",pit:"norway"});
  await pit.selectOption("None");
  await gate.selectOption("None");
  await expect.poll(async ()=>Number(await canvas.getAttribute("data-instances"))).toBe(0);
  await button(page,/^Undo/).click();
  expect((await saved(page)).looks).toEqual({gate:"alpine",pit:"none"});
  await gate.selectOption("Default (Grand Prix)");
  await pit.selectOption("Default (Grand Prix)");
  expect((await saved(page)).looks).toBeUndefined();
  // A design brings its own styles, and its switches turn the choice off.
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await page.getByRole("dialog",{name:"Fast Design"}).getByRole("button",{name:"Norway"}).click();
  await page.getByRole("switch",{name:"Gates & signs"}).click();
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await expect(gate).toBeDisabled();
  await expect(pit.locator("option:checked")).toHaveText("Design (Norway)");
});

test("the generator creates the chosen Fast Design and the road in one edit",async ({page})=>{
  await open(page);
  await page.context().setOffline(true);
  await button(page,/Try an example/).click();
  const original=await saved(page);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Generate layout").click();
  const dialog=page.getByRole("dialog",{name:"Track generator"});
  await dialog.getByRole("combobox",{name:"Fast Design"}).selectOption("grandprix");
  await dialog.getByRole("button",{name:"Replace track"}).click();
  await expect(page.getByRole("tab",{name:"Fast Design",exact:true})).toHaveAttribute("aria-selected","true");
  const plan=await saved(page);
  expect(plan.fastDesign).toMatchObject({world:"grandprix",generated:{form:"grandprix",enabled:true}});
  expect(plan.nodes).not.toEqual(original.nodes);
  await expect(page.getByTestId("studio-preview").locator("canvas")).toHaveAttribute("data-terrain","ready",{timeout:30000});
  await button(page,"Generate layout").click();
  await expect(dialog.getByRole("combobox",{name:"Fast Design"})).toHaveValue("grandprix");
  await dialog.getByRole("button",{name:"Cancel"}).click();
  await button(page,"Undo").click();
  expect(await saved(page)).toEqual(original);
});

test("Fast Design opens without a layout and carries the chosen design into the generator",async ({page})=>{
  await open(page);
  await page.context().setOffline(true);
  const fast=page.getByRole("tab",{name:"Fast Design",exact:true});
  await expect(fast).toBeEnabled();
  await fast.click();
  await expect(fast).toHaveAttribute("aria-selected","true");
  await expect(button(page,"Export & install")).toBeDisabled();
  await button(page,"Choose design").click();
  await button(page,"Grand Prix").click();
  const draft=await saved(page);
  expect(draft.nodes).toEqual([]);
  expect(draft.fastDesign).toMatchObject({world:"grandprix",generated:{enabled:true}});
  await button(page,"Generate layout").click();
  const dialog=page.getByRole("dialog",{name:"Track generator"});
  await expect(dialog.getByRole("combobox",{name:"Fast Design"})).toHaveValue("grandprix");
  await button(page,"Cancel").click();
  expect(await saved(page)).toEqual(draft);
  await button(page,"Generate layout").click();
  await button(page,"Create track").click();
  await expect(fast).toHaveAttribute("aria-selected","true");
  expect((await saved(page)).fastDesign).toEqual(draft.fastDesign);
  await expect(page.getByTestId("studio-preview").locator("canvas")).toHaveAttribute("data-terrain","ready",{timeout:30000});
  await button(page,"Undo").click();
  expect(await saved(page)).toEqual(draft);
  await expect(fast).toHaveAttribute("aria-selected","true");
  await button(page,"Keep terrain").click();
  await button(page,"Generate layout").click();
  await button(page,"Create track").click();
  expect((await saved(page)).fastDesign?.generated?.enabled).toBe(false);
});

test("only Fast Design offers Generate layout, with or without a road",async ({page})=>{
  await open(page);
  const tab=(name:string)=>page.getByRole("tab",{name,exact:true});
  const generator=button(page,"Generate layout");
  await expect(button(page,"Layout")).toHaveCount(0);
  await expect(generator).toHaveCount(0);
  await tab("Fast Design").click();
  await expect(generator).toBeVisible();
  await generator.click();
  await button(page,"Create track").click();
  await expect(tab("Fast Design")).toHaveAttribute("aria-selected","true");
  await expect(generator).toBeVisible();
  for (const name of ["Design","Layout"]) {
    await tab(name).click();
    await expect(generator).toHaveCount(0);
  }
  await tab("Fast Design").click();
  await expect(generator).toBeVisible();
});

test("generator varies corners automatically, allows fixing them and creates real grade-separated crossings",async ({page})=>{
  await open(page);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Generate layout").click();
  const dialog=page.getByRole("dialog",{name:"Track generator"});
  const corners=dialog.getByRole("spinbutton",{name:"Corners"});
  const initial=await corners.inputValue();
  await button(page,"Next variation").click();
  expect(await corners.inputValue()).not.toBe(initial);
  await corners.fill("13");
  await button(page,"Next variation").click();
  await expect(corners).toHaveValue("13");
  await button(page,"Automatic corners").click();
  await expect(button(page,"Automatic corners")).toHaveAttribute("aria-pressed","true");
  const crossing=dialog.getByRole("combobox",{name:"Crossing"});
  await crossing.selectOption("tunnel");
  await expect(dialog.getByText("Tunnel",{exact:true}).filter({visible:true})).toBeVisible();
  await button(page,"Create track").click();
  expect((await saved(page)).nodes.some(p=>p.structure==="tunnel")).toBe(true);
  await button(page,"Generate layout").click();
  await crossing.selectOption("bridge");
  await button(page,"Replace track").click();
  await dropChanges(page);
  expect((await saved(page)).nodes.some(p=>p.structure==="bridge")).toBe(true);
});

test("Fast Design remembers individual scenery densities and reconnects each group to the overall slider",async ({page})=>{
  test.slow();
  await open(page);
  await button(page,/Try an example/).click();
  const fast=page.getByRole("tab",{name:"Fast Design",exact:true});
  await fast.click();
  await button(page,"Choose design").click();
  await button(page,"Alpine").click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-trees",/^[1-9]/);
  const number=(group:string)=>page.getByLabel(group+" density",{exact:true});
  const slider=(group:string)=>page.getByRole("slider",{name:"Adjust "+group+" density",exact:true});
  const enter=async (group:string,value:string)=>{
    const field=number(group);
    await field.fill(value);
    await field.press("Enter");
  };
  const trees=page.getByRole("switch",{name:"Vegetation",exact:true});
  const count=async ()=>Number(await canvas.getAttribute("data-instances"));
  const initial=await count(),forest=await canvas.getAttribute("data-trees");
  for (const group of ["Vegetation","Buildings","Animals","Rocks","Props","Aircraft"]) {
    await expect(number(group)).toHaveValue("100");
    await expect(slider(group)).toHaveValue("100");
  }
  await expect(slider("Barriers")).toHaveCount(0);
  await slider("Rocks").press("Home");
  await expect.poll(count).toBeLessThan(initial);
  await expect(canvas).toHaveAttribute("data-trees",forest!);
  await expect(number("Rocks")).toHaveValue("0");
  await enter("Vegetation","150");
  await expect.poll(async()=>Number(await canvas.getAttribute("data-trees"))).toBeGreaterThan(Number(forest));
  await trees.click();
  await expect(canvas).toHaveAttribute("data-trees","0");
  await expect(number("Vegetation")).toHaveValue("150");
  await expect(slider("Vegetation")).toBeDisabled();
  await trees.click();
  await enter("Scenery","60");
  await expect(number("Buildings")).toHaveValue("60");
  await expect(number("Vegetation")).toHaveValue("150");
  await expect(number("Rocks")).toHaveValue("0");
  await page.reload();
  await fast.click();
  await expect(number("Vegetation")).toHaveValue("150");
  await expect(number("Rocks")).toHaveValue("0");
  await button(page,"Reset Rocks density").click();
  await expect(number("Rocks")).toHaveValue("60");
  await button(page,"Undo").click();
  await expect(number("Rocks")).toHaveValue("0");
  await button(page,"Reset Rocks density").click();
  await button(page,"Reset Vegetation density").click();
  await expect(number("Vegetation")).toHaveValue("60");
  expect((await saved(page)).fastDesign!.layerDensity).toBeUndefined();
  await button(page,"Choose design").click();
  await button(page,"Morocco").click();
  await expect(number("Rocks")).toHaveCount(0);
  await expect(number("Props")).toHaveValue("60");
  await page.setViewportSize({width:850,height:800});
  const props=slider("Props");
  await props.scrollIntoViewIfNeeded();
  const box=(await props.boundingBox())!;
  // A fifth of the range should be about 40%, even with the narrow sidebar.
  await page.mouse.move(box.x+box.width*.3,box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.2,box.y+box.height/2,{steps:5});
  await page.mouse.up();
  const value=Number(await number("Props").inputValue());
  expect(value).toBeGreaterThan(30);
  expect(value).toBeLessThan(45);
  await button(page,"Undo").click();
  await expect(number("Props")).toHaveValue("60");
});

test("Fast Design links the current scenery layers to the overall density in one edit",async ({page})=>{
  await open(page);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await button(page,"Alpine").click();
  const number=(name:string)=>page.getByLabel(name+" density",{exact:true});
  async function enter(name:string,value:string) {
    await number(name).fill(value);
    await number(name).press("Enter");
  }
  await enter("Vegetation","150");
  await button(page,"Choose design").click();
  await button(page,"Ice").click();
  const group=page.getByRole("group",{name:"Scenery",exact:true});
  const link=button(group,"Link all");
  await expect(link).toBeDisabled();
  await expect(group).toContainText("3 of 3 layers linked");
  // Grabbing the handle without moving it must not unlink a layer.
  await group.getByRole("slider",{name:"Adjust Rocks density"}).click();
  await expect(link).toBeDisabled();
  await enter("Scenery","106");
  await enter("Buildings","23");
  await enter("Rocks","42");
  await enter("Props","90");
  await expect(group).toContainText("0 of 3 layers linked");
  await expect(link).toBeEnabled();
  const reset=button(group,"Reset overall density");
  await expect(reset).toBeEnabled();
  await reset.click();
  await expect(number("Scenery")).toHaveValue("100");
  await expect(number("Rocks")).toHaveValue("42");
  await expect(reset).toBeDisabled();
  await button(page,"Undo").click();
  await expect(number("Scenery")).toHaveValue("106");
  await page.getByRole("switch",{name:"Props",exact:true}).click();
  const before=await saved(page);
  await link.click();
  await expect(group).toContainText("3 of 3 layers linked");
  for (const key of ["Buildings","Rocks","Props"]) await expect(number(key)).toHaveValue("106");
  await expect(number("Props")).toBeDisabled();
  expect((await saved(page)).fastDesign).toEqual({...before.fastDesign,layerDensity:{vegetation:150}});
  await button(page,"Undo").click();
  expect(await saved(page)).toEqual(before);
  await link.click();
  await button(group,"Unlink Rocks density").click();
  await enter("Scenery","80");
  await expect(number("Rocks")).toHaveValue("106");
  await expect(number("Buildings")).toHaveValue("80");
  await button(group,"Reset Rocks density").click();
  await expect(number("Rocks")).toHaveValue("80");
  await button(group,"Show all").click();
  await expect(number("Props")).toBeEnabled();
  await button(group,"Hide all").click();
  await expect(number("Rocks")).toBeDisabled();
  await button(group,"Show all").click();
  await expect(number("Props")).toBeEnabled();
  await expect(link).toBeDisabled();
});

test("Fast Design lets you revisit a scenery variation without losing roadside settings",async ({page})=>{
  await open(page);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await button(page,"Ice").click();
  const road=page.getByRole("switch",{name:"Roadside",exact:true});
  const edge=page.getByRole("switch",{name:"Shoulders",exact:true});
  const barrier=page.getByRole("switch",{name:"Barriers",exact:true});
  await barrier.click();
  await road.click();
  await expect(edge).toBeDisabled();
  await road.click();
  await expect(edge).toBeChecked();
  await expect(barrier).not.toBeChecked();
  const base=(await saved(page)).fastDesign;
  const variation=page.getByRole("spinbutton",{name:"Scenery variation"});
  await variation.fill("43");
  await variation.press("Enter");
  expect((await saved(page)).fastDesign).toEqual({...base,seed:43});
  await button(page,"Shuffle scenery").click();
  await expect(variation).toHaveValue("44");
  await button(page,"Undo").click();
  await expect(variation).toHaveValue("43");
  await variation.fill("9999");
  await variation.press("Enter");
  await button(page,"Shuffle scenery").click();
  expect((await saved(page)).fastDesign).toEqual({...base,seed:1});
});

test("lanes and their width replace the width of the road, and the export has them for traffic",async ({page})=>{
  await open(page);
  await click(page,.18,.45);
  await click(page,.74,.57);
  // Points stays in hand. Its last point is selected, and has lanes as it has a width.
  await expect(page.getByLabel("Lanes",{exact:true})).toBeEnabled();
  await page.keyboard.press("Escape");
  const lanes=page.getByLabel("Lanes",{exact:true}),wide=page.getByLabel("Lane width",{exact:true});
  await expect(lanes).toHaveValue("2");
  await expect(wide).toHaveValue("5");
  await lanes.fill("3");
  await lanes.press("Enter");
  await wide.fill("4");
  await wide.press("Enter");
  expect(await saved(page)).toMatchObject({width:12,paving:{lanes:3}});
  await expect(page.getByTestId("studio-lane-line")).toHaveCount(2*((await saved(page)).nodes.length-1));
  // A section can have others, with a Reset of their own.
  await page.getByTestId("studio-section").last().click({force:true});
  await lanes.fill("5");
  await lanes.press("Enter");
  await expect(wide).toHaveValue("4");
  expect((await saved(page)).nodes.slice(-2).map(p=>p.lanes)).toEqual([5,5]);
  await button(page,"Reset").and(page.getByTitle("Use the lanes of the whole track")).click();
  await expect(lanes).toHaveValue("3");
  expect((await saved(page)).nodes.some(p=>p.lanes)).toBe(false);
  await page.keyboard.press("Escape");
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await button(page,"Favelas").click();
  const road=page.getByRole("group",{name:"Road",exact:true});
  await expect(road.getByLabel("Lanes",{exact:true})).toHaveValue("3");
  await road.getByLabel("Lanes",{exact:true}).fill("4");
  await road.getByLabel("Lanes",{exact:true}).press("Enter");
  expect(await saved(page)).toMatchObject({width:16,paving:{lanes:4}});
  await button(page,"Export & install").click();
  await button(page,/Assetto Corsa/).click();
  await page.getByRole("switch",{name:"Install directly in Assetto Corsa"}).click();
  const archive=page.waitForEvent("download");
  await button(page,"Download ZIP").click();
  const {unzipSync}=await import("fflate"),files=unzipSync(new Uint8Array(await Bun.file(await (await archive).path()).arrayBuffer()));
  const read=(end:string)=>JSON.parse(Buffer.from(files[Object.keys(files).find(name=>name.endsWith(end))!]).toString());
  expect(read("data/traffic.json").lanes).toHaveLength(4);
  expect(read("data/map2lap.json").lanes).toBe(4);
});

test("Fast Design sets the edges of the whole road, from the shoulders to the barrier",async ({page})=>{
  await open(page);
  await click(page,.18,.45);
  await click(page,.74,.57);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await button(page,"Favelas").click();
  const toggle=(name:string)=>page.getByRole("switch",{name,exact:true}),kind=page.getByLabel("Barrier type",{exact:true});
  await expect(toggle("Shoulders")).toHaveCount(0);
  await button(page,"Generate terrain").click();
  await expect(toggle("Sidewalk")).toBeChecked();
  await expect(toggle("Kerbs")).toBeDisabled();
  const canvas=page.getByTestId("studio-preview").locator("canvas"),width=page.getByLabel("Width of all runoff",{exact:true});
  await expect(canvas).toHaveAttribute("data-verges",/^[1-9]\d*$/);
  const before=Number(await canvas.getAttribute("data-instances"));
  await kind.selectOption("tyres");
  await expect.poll(async()=>Number(await canvas.getAttribute("data-instances"))).not.toBe(before);
  await width.fill("5");
  await width.press("Enter");
  await page.getByLabel("Runoff surface",{exact:true}).selectOption("gravel");
  expect((await saved(page)).fastDesign!.edges).toEqual({barrier:"tyres",runoff:5,surface:"gravel"});
  await toggle("Runoff").click();
  await expect(width).toBeDisabled();
  await toggle("Runoff").click();
  await button(page,"Use the runoff of the design").click();
  await kind.selectOption("");
  expect((await saved(page)).fastDesign!.edges).toBeUndefined();
});

const objectsPanel = (page: Page) => page.getByRole("region",{name:"Objects",exact:true});
/** The values of all brushes of Design, below the view. */
const brushDock = (page: Page) => page.getByRole("region",{name:"Brush",exact:true});
/** The values of the objects in hand, in the same place. */
const objectDock = (page: Page) => page.getByRole("region",{name:"Transform",exact:true});
const preview = (page: Page) => page.getByTestId("studio-preview").locator("canvas");
/** The author's objects are on the ground and in the picture. */
const placedObjects = (page: Page,count: number) => expect(preview(page)).toHaveAttribute("data-objects",String(count),{timeout:15000});
type Rows = NonNullable<Layout["objects"]>["rows"];
const rowsOf = async (page: Page): Promise<Rows> => (await saved(page)).objects?.rows ?? [];

/** A straight road seen in the Design tab, and a place in the view as a share of its size. */
async function designView(page: Page,view: "2D"|"3D") {
  await open(page);
  await click(page,.2,.35);
  await click(page,.8,.35);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  if (view==="2D") await button(page,"2D").click();
  await expect(preview(page)).toHaveAttribute("data-terrain","ready",{timeout:20000});
  const box = (await preview(page).boundingBox())!;
  return (x: number,y: number) => ({x:Math.round(box.x+x*box.width),y:Math.round(box.y+y*box.height)});
}
/** Put one of the shipped models into the empty library of the test server. */
async function stock(page: Page,name: string,collision = "none") {
  const glb = readFileSync(join(import.meta.dirname,"../../assets/library/objects/0ac89b4b21853d518fef11af9ef00ae0fcdff3e8717ec9fa8b47d8af32def6b2/original/model.glb"));
  const ready = await page.request.post("/api/library/model-imports?filename=rock.glb",{headers:{"Content-Type":"application/x-map2lap-glb"},data:glb});
  await expect(ready).toBeOK();
  await expect(await page.request.post("/api/library/models",{data:{token:(await ready.json()).token,filename:"rock.glb",name,category:"other",metres_per_unit:1,collision,
    material_colours:"linear",material_lighting:"model",texture_side:1024,simplify_level:100}})).toBeOK();
}
async function choose(page: Page,name: string) {
  await page.keyboard.press("q");
  const library = page.getByRole("dialog",{name:"Asset library",exact:true});
  await library.getByRole("searchbox",{name:"Search objects"}).fill(name);
  await library.getByRole("button",{name:new RegExp(name)}).first().click({timeout:8000});
  await library.getByRole("button",{name:"Place on ground"}).click();
  await expect(library).toHaveCount(0);
}
const ROCK = "Rock Path Round Wide";

for (const view of ["3D","2D"] as const) test("objects are inserted, moved, turned, copied and deleted by hand in "+view,async ({page})=>{
  test.setTimeout(90000);
  await stock(page,ROCK);
  const at = await designView(page,view), group = objectsPanel(page), metrics = (text: string) => expect(group).toContainText(text);
  // Every tool is there from the start. What needs an object is off.
  for (const name of ["Transform","Insert","Copy","Delete"]) await expect(group.getByRole("button",{name,exact:true})).toBeVisible();
  await expect(objectDock(page).getByLabel("Object turn",{exact:true})).toBeDisabled();
  await choose(page,ROCK);
  await expect(group.getByRole("button",{name:"Insert",exact:true})).toHaveAttribute("aria-pressed","true");
  await objectDock(page).getByLabel("Object size",{exact:true}).fill("600");
  await page.keyboard.press("Enter");
  // A change of objects alone never plans the land or the scenery again.
  await page.getByTestId("studio-preview").locator("canvas").evaluate(canvas=>new MutationObserver(()=>{ document.body.dataset.replanned = "true"; }).observe(canvas,{attributeFilter:["data-terrain"]}));
  // Places on the land beside the road, which each view shows from its own side.
  const flat = view==="2D", spot = (plan: [number,number],space: [number,number]) => at(...(flat ? plan : space));
  // Leave the entire sixfold footprint clear of the lane, including when rotated.
  const one = spot([.45,.38],[.45,.58]), two = spot([.6,.38],[.62,.66]);
  await page.mouse.move(one.x,one.y);
  await placedObjects(page,1);
  expect(await rowsOf(page)).toEqual([]);
  await page.mouse.click(one.x,one.y);
  await page.mouse.click(two.x,two.y);
  await expect.poll(async()=>(await rowsOf(page)).length).toBe(2);
  const [first,second] = await rowsOf(page);
  expect(first[6]).toBe(6);
  await page.keyboard.press("Escape");
  await placedObjects(page,2);
  await metrics("2 objects");

  // Select by a click, by Ctrl and by a rectangle.
  await page.mouse.click(one.x,one.y);
  await metrics("1 object selected");
  await page.keyboard.down("Control");
  await page.mouse.click(two.x,two.y);
  await page.keyboard.up("Control");
  await metrics("2 objects selected");
  const empty = spot([.72,.5],[.72,.7]);
  await page.mouse.click(empty.x,empty.y);
  await expect(group).not.toContainText("selected");
  await dragMouse(page,spot([.38,.33],[.38,.53]),spot([.53,.45],[.52,.64]));
  await metrics("1 object selected");
  expect(await rowsOf(page)).toEqual([first,second]);

  // One drag and one turn of the wheel are one step each.
  const moved = spot([.38,.40],[.36,.56]);
  await dragMouse(page,one,moved);
  await expect.poll(async()=>(await rowsOf(page))[0]?.[2]).not.toBe(first[2]);
  const dragged = await rowsOf(page);
  expect(dragged[1]).toEqual(second);
  await page.keyboard.down("Shift");
  for (let i=0;i<3;i++) await page.mouse.wheel(0,-100);
  await page.keyboard.up("Shift");
  await expect.poll(async()=>(await rowsOf(page))[0][4]).toBe(15);
  await expect(objectDock(page).getByLabel("Object turn",{exact:true})).toHaveValue("15");
  // Ctrl and Alt together tilt, and Lean has its field. Upright again, a row is as short as before.
  await page.keyboard.down("Control");
  await page.keyboard.down("Alt");
  for (let i=0;i<3;i++) await page.mouse.wheel(0,-100);
  await page.keyboard.up("Alt");
  await page.keyboard.up("Control");
  await expect.poll(async()=>(await rowsOf(page))[0].slice(7)).toEqual([15,0]);
  await expect(objectDock(page).getByLabel("Object tilt",{exact:true})).toHaveValue("15");
  await objectDock(page).getByLabel("Object lean",{exact:true}).fill("-40");
  await page.keyboard.press("Enter");
  await expect.poll(async()=>(await rowsOf(page))[0].slice(7)).toEqual([15,-40]);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  expect((await rowsOf(page))[0]).toHaveLength(7);
  await page.keyboard.press("Control+z");
  expect(await rowsOf(page)).toEqual(dragged);
  await page.keyboard.press("Control+z");
  expect(await rowsOf(page)).toEqual([first,second]);
  await placedObjects(page,2);

  // A drag of a slider is one step for all that is selected. Their differences outlast its end.
  await page.keyboard.press("v");
  await page.mouse.click(one.x,one.y);
  await page.keyboard.down("Control");
  await page.mouse.click(two.x,two.y);
  await page.keyboard.up("Control");
  await metrics("2 objects selected");
  const high = objectDock(page).getByLabel("Object raise",{exact:true});
  await high.fill("90");
  await high.press("Enter");
  await page.keyboard.press("Control+z");
  expect(await rowsOf(page)).toEqual([first,second]);
  // The view shows the step back a moment after the layout has it. Until then the object is not under the pointer.
  await expect(async()=>{
    await page.mouse.click(one.x,one.y);
    await expect(group).toContainText("1 object selected",{timeout:500});
  }).toPass({timeout:15000});
  await objectDock(page).getByLabel("Object size",{exact:true}).fill("300");
  await page.keyboard.press("Enter");
  const apart = await rowsOf(page);
  await page.keyboard.down("Control");
  await page.mouse.click(two.x,two.y);
  await page.keyboard.up("Control");
  await metrics("2 objects selected");
  const size = (await objectDock(page).getByRole("slider",{name:"Adjust object size"}).boundingBox())!, along = (share: number) => size.x+share*size.width;
  await page.mouse.move(along(.99),size.y+size.height/2);
  await page.mouse.down();
  await page.mouse.move(along(.01),size.y+size.height/2,{steps:5});
  await page.mouse.move(along(.6),size.y+size.height/2,{steps:5});
  expect(await rowsOf(page)).toEqual(apart);
  await page.mouse.up();
  await expect.poll(async()=>(await rowsOf(page))[0][6]).not.toBe(apart[0][6]);
  const [big,small] = await rowsOf(page);
  expect(big[6]/small[6]).toBeCloseTo(apart[0][6]/apart[1][6],2);
  await page.keyboard.press("Control+z");
  expect(await rowsOf(page)).toEqual(apart);
  await page.keyboard.press("Control+z");
  expect(await rowsOf(page)).toEqual([first,second]);
  await page.keyboard.press("t");

  // Esc drops a drag that has begun.
  await page.mouse.move(two.x,two.y);
  await page.mouse.down();
  await page.mouse.move(two.x-40,two.y+20,{steps:4});
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(await rowsOf(page)).toEqual([first,second]);
  await placedObjects(page,2);

  await page.keyboard.press("c");
  await page.mouse.click(two.x,two.y);
  const third = spot([.25,.38],[.26,.52]);
  await page.mouse.move(third.x,third.y);
  await placedObjects(page,3);
  await page.mouse.click(third.x,third.y);
  await expect.poll(async()=>(await rowsOf(page)).length).toBe(3);
  expect((await saved(page)).objects!.models).toHaveLength(1);
  await page.keyboard.press("Escape");
  await placedObjects(page,3);

  // Undo of an object that is selected leaves nothing selected.
  await page.mouse.click(third.x,third.y);
  await metrics("1 object selected");
  await page.keyboard.press("Control+z");
  await placedObjects(page,2);
  await expect(group).not.toContainText("selected");

  await page.keyboard.press("x");
  await expect(group.getByRole("button",{name:"Delete",exact:true})).toHaveAttribute("aria-pressed","true");
  await page.mouse.click(two.x,two.y);
  await expect.poll(()=>rowsOf(page)).toEqual([first]);
  await page.keyboard.press("Shift");
  await expect(group.getByRole("button",{name:"Delete brush",exact:true})).toHaveAttribute("aria-pressed","true");
  await page.mouse.move(one.x,one.y);
  await expect(page.getByTestId("studio-delete-ring").filter({visible:true})).toHaveCount(1);
  await page.mouse.click(one.x,one.y);
  await expect.poll(async()=>(await saved(page)).objects).toBeUndefined();
  await page.keyboard.press("Control+z");
  await expect.poll(()=>rowsOf(page)).toEqual([first]);

  await expect(page.locator("body")).not.toHaveAttribute("data-replanned");

  // They are part of the draft.
  await page.reload();
  await page.getByTestId("nav-studio").click();
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await placedObjects(page,1);
  expect(await rowsOf(page)).toEqual([first]);
});

test("a weaker delete brush thins objects out stroke by stroke",async ({page})=>{
  await stock(page,ROCK);
  const at = await designView(page,"2D"), spot = at(.5,.5), count = async () => (await rowsOf(page)).length;
  await choose(page,ROCK);
  await page.mouse.click(spot.x,spot.y);
  await page.keyboard.press("Escape");
  await placedObjects(page,1);
  const plan = await saved(page), [[,model,,,...pose]] = plan.objects!.rows, [from,to] = plan.nodes;
  // Beside the middle of the road, which every view of the file has in its middle.
  const x = (from.x+to.x)/2, y = from.y+30;
  const rows = Array.from({length:100},(_,i)=>[plan.nextId+i,model,x+2*(i%10)-9,y+2*Math.floor(i/10)-9,...pose]);
  await page.getByTestId("studio-file").setInputFiles({name:"rocks.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...plan,nextId:plan.nextId+100,objects:{...plan.objects,rows}}))});
  await dropChanges(page);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  // An opened file starts in 3D.
  await button(page,"2D").click();
  await placedObjects(page,100);
  await objectsPanel(page).getByRole("button",{name:"Delete brush",exact:true}).click();
  for (const [name,value] of [["Delete brush size","140"],["Delete strength","30"]]) {
    await page.getByLabel(name,{exact:true}).fill(value);
    await page.getByLabel(name,{exact:true}).press("Enter");
  }
  await page.mouse.move(spot.x,spot.y);
  await page.mouse.click(spot.x,spot.y);
  // 30 of 100 on average. Fewer than 10 or more than 55 come up less than once in 100,000 strokes.
  await expect.poll(count).toBeLessThan(100);
  const left = await count();
  expect(left).toBeGreaterThan(45);
  expect(left).toBeLessThanOrEqual(90);
  await placedObjects(page,left);
  await page.mouse.click(spot.x,spot.y);
  await expect.poll(count).toBeLessThan(left);
  expect(await count()).toBeGreaterThan(10);
  await page.keyboard.press("Control+z");
  await expect.poll(count).toBe(left);
});

test("an object under the road is hidden and comes back, and one without its model is named",async ({page})=>{
  await stock(page,ROCK);
  const at = await designView(page,"2D"), group = objectsPanel(page);
  await choose(page,ROCK);
  const spot = at(.5,.45);
  await page.mouse.click(spot.x,spot.y);
  await page.keyboard.press("Escape");
  await placedObjects(page,1);
  const plan = await saved(page), [row] = plan.objects!.rows;
  const load = (layout: Layout) => page.getByTestId("studio-file").setInputFiles({name:"objects.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(layout))});
  await load({...plan,nodes:plan.nodes.map(n=>({...n,y:row[3]}))});
  await dropChanges(page);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await placedObjects(page,0);
  await expect(group).toContainText("1 object, 1 hidden");
  await button(page,"Undo").click();
  await placedObjects(page,1);
  await load({...plan,objects:{models:[{id:"f".repeat(64),name:"Old barn"}],rows:[row]}});
  await dropChanges(page);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await placedObjects(page,1);
  await expect(page.getByText("Missing from your object library")).toBeVisible();
  await expect(page.getByText("Old barn",{exact:false}).first()).toBeVisible();
});

test("the exports hold the author's objects once each with every place, and walls where they are solid",async ({page})=>{
  await stock(page,ROCK,"mesh");
  const at = await designView(page,"2D");
  await choose(page,ROCK);
  for (const x of [.4,.5,.6]) { const p = at(x,.45); await page.mouse.click(p.x,p.y); }
  await page.keyboard.press("Escape");
  await placedObjects(page,3);
  const plan = await saved(page);
  const get = async (kind: RegExp,label: string) => {
    await button(page,"Export & install").click();
    await button(page,kind).click();
    if (label==="Download ZIP") await page.getByRole("switch",{name:"Install directly in Assetto Corsa"}).click();
    const download = page.waitForEvent("download");
    await button(page,label).click();
    return Buffer.from(await Bun.file(await (await download).path()).arrayBuffer());
  };
  const glb = await get(/Blender/,"Download GLB"), doc = JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
  const mesh = doc.meshes.findIndex((m: {name: string})=>m.name===ROCK);
  expect(mesh).toBeGreaterThan(0);
  expect(doc.nodes.filter((n: {mesh?: number})=>n.mesh===mesh)).toHaveLength(3);
  expect(doc.materials[doc.meshes[mesh].primitives[0].material].pbrMetallicRoughness.baseColorTexture).toBeDefined();
  const {unzipSync} = await import("fflate"), archive = await get(/Assetto Corsa/,"Download ZIP"), files = unzipSync(archive);
  const root = Object.keys(files)[0].split("/").slice(0,3).join("/"), read = (name: string) => Buffer.from(files[root+"/"+name]);
  expect(read(root.split("/")[2]+".kn5").includes("1WALL_")).toBe(true);
  const library = read("extension/map2lap_studio.kn5");
  expect(library.includes("nocol_studio_0")).toBe(true);
  expect(library.length).toBeGreaterThan(100000);
  expect(JSON.parse(read("data/studio.m2l.json").toString())).toEqual(plan);
  const installed = await page.request.post("/api/studio/install",{data:archive,headers:{"Content-Type":"application/zip"}});
  await expect(installed).toBeOK();
  // A model that the library no longer has is named instead of being left out.
  await page.getByTestId("studio-file").setInputFiles({name:"gone.m2l.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({...plan,objects:{...plan.objects,models:[{id:"e".repeat(64),name:"Old barn"}]}}))});
  await dropChanges(page);
  await button(page,"Export & install").click();
  await button(page,/Blender/).click();
  await button(page,"Download GLB").click();
  await expect(page.getByText(/no longer has Old barn/)).toBeVisible();
});

test("the grandstand has a style in Start & pit, and is moved and deleted like a house",async ({page})=>{
  await open(page);
  const plan = {...joinedPit({...add(blank(),[{x:0,y:0},{x:600,y:0}]),grid:{slots:6,gap:16}},"right"),terrain:{...DEFAULT_TERRAIN,form:"flat"}};
  await page.getByTestId("studio-file").setInputFiles({name:"a.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await button(page,"2D").click();
  const canvas = preview(page), group = objectsPanel(page), stand = page.getByRole("region",{name:"Start & pit style"}).getByRole("combobox",{name:"Stand"});
  const count = async () => Number(await canvas.getAttribute("data-instances"));
  await expect(canvas).toHaveAttribute("data-terrain","ready",{timeout:20000});
  await expect(stand.locator("option:checked")).toHaveText("Default (None)");
  const before = await count();
  await stand.selectOption("Alpine");
  await expect.poll(count).toBe(before+1);
  await page.keyboard.press("v");
  /** Click over the land until the grandstand is chosen. Nothing else on it can be. */
  const find = async () => {
    const box = (await canvas.boundingBox())!;
    for (let j=0;j<24;j++) for (let i=0;i<16;i++) {
      const x = box.x+box.width*(.15+.7*i/15), y = box.y+box.height*(.3+.4*j/23);
      await page.mouse.click(x,y);
      if ((await group.innerText()).includes("1 object selected")) return {x,y};
    }
    throw new Error("The grandstand was not hit");
  };
  const at = await find();
  await dragMouse(page,at,{x:at.x+40,y:at.y-60});
  await expect.poll(async()=>(await saved(page)).objects?.rows.length).toBe(1);
  expect((await saved(page)).looks).toEqual({stand:"alpine",noStand:true});
  await expect(stand.locator("option:checked")).toHaveText("None");
  await expect.poll(count).toBe(before);
  await page.keyboard.press("Control+z");
  expect((await saved(page)).objects).toBeUndefined();
  await expect.poll(count).toBe(before+1);
  await page.keyboard.press("v");
  await find();
  await page.keyboard.press("Delete");
  await expect.poll(count).toBe(before);
  // Another choice brings one back.
  await stand.selectOption("Grand Prix");
  await expect.poll(count).toBe(before+1);
  expect((await saved(page)).looks).toEqual({stand:"grandprix"});
});

test("a blueprint keeps the cleared places of its Fast Design, and opens above four megabytes",async ({page})=>{
  await open(page);
  const plan: Layout = {version:1,width:10,name:"Cleared",closed:false,levels:[],nextId:3,nodes:[{id:1,x:0,y:0,curve:{kind:"auto"}},{id:2,x:260,y:0,curve:{kind:"auto"}}],
    fastDesign:{world:"alpine",seed:1,density:100,roadside:true},cleared:[[40,30],[80,-30]]};
  await page.getByTestId("studio-file").setInputFiles({name:"a.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan)+" ".repeat(5*1024*1024))});
  await expect(page.getByLabel("Blueprint name",{exact:true})).toHaveValue("Cleared");
  expect((await saved(page)).cleared).toEqual(plan.cleared);
  // So does the file of another variation, which is no change of this layout.
  await page.getByTestId("studio-file").setInputFiles({name:"b.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...plan,name:"Other",fastDesign:{...plan.fastDesign,seed:2}}))});
  await expect(page.getByLabel("Blueprint name",{exact:true})).toHaveValue("Other");
  expect((await saved(page)).cleared).toEqual(plan.cleared);
});

test("a painted texture that is gone and was erased again does not stop the AC export",async ({page})=>{
  const node=(id:number,x:number)=>({id,x,y:0,curve:{kind:"auto"}}),at={size:10,strength:1,soft:0,path:[[60,30]]};
  await page.addInitScript(([key,plan])=>localStorage.setItem(key,plan),[STORAGE_KEY,JSON.stringify({version:1,name:"Erased",closed:false,width:10,nextId:3,levels:[],
    nodes:[node(1,0),node(2,260)],looks:{gate:"none",pit:"none"},ground:[{...at,texture:"a".repeat(64)},{...at,texture:null,size:40}]})]);
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await button(page,"Export & install").click();
  await button(page,/Assetto Corsa/).click();
  await page.getByRole("switch",{name:"Install directly in Assetto Corsa"}).click();
  const download=page.waitForEvent("download",{timeout:40000});
  await button(page,"Download ZIP").click();
  expect((await download).suggestedFilename()).toContain(".zip");
});

for (const view of ["3D","2D"]) test("objects of Fast Design are taken up, moved, copied and deleted in "+view,async ({page})=>{
  test.slow();
  await open(page);
  const plan: Layout = {version:1,width:10,name:"Taken up",closed:false,levels:[],nextId:3,nodes:[{id:1,x:0,y:0,curve:{kind:"auto"}},{id:2,x:260,y:0,curve:{kind:"auto"}}],
    fastDesign:{world:"alpine",seed:1,density:100,roadside:true}};
  await page.getByTestId("studio-file").setInputFiles({name:"a.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  if (view==="2D") await button(page,"2D").click();
  const canvas = preview(page), group = objectsPanel(page);
  await expect(canvas).toHaveAttribute("data-terrain","ready",{timeout:20000});
  const count = async () => Number(await canvas.getAttribute("data-instances")), all = await count();
  expect(all).toBeGreaterThan(100);
  await canvas.evaluate(c=>new MutationObserver(()=>{ document.body.dataset.replanned = "true"; }).observe(c,{attributeFilter:["data-terrain"]}));
  const box = (await canvas.boundingBox())!;
  /** Click until something of the design is chosen. */
  const find = async () => {
    for (let k=0;k<200;k++) {
      const x = box.x+box.width*(.25+.5*((k*.381966)%1)), y = box.y+box.height*(.3+.4*((k*.618034)%1));
      await page.mouse.click(x,y);
      if ((await group.innerText()).includes("1 object selected")) return {x,y};
    }
    throw new Error("No object of the design was hit");
  };
  await page.keyboard.press("v");
  const at = await find();
  expect((await saved(page)).objects).toBeUndefined();

  // Moving makes it the author's. One Undo gives it back.
  await dragMouse(page,at,{x:at.x+30,y:at.y+12});
  await expect.poll(async()=>(await saved(page)).objects?.rows.length).toBe(1);
  await expect(group).toContainText("1 object selected");
  const taken = await saved(page);
  expect(taken.cleared).toHaveLength(1);
  await placedObjects(page,taken.objects!.models[0].id.includes("|") ? 2 : 1);
  await expect.poll(count).toBeLessThan(all);
  expect(all-await count()).toBeLessThan(6);
  await page.keyboard.press("Control+z");
  await expect.poll(count).toBe(all);
  expect((await saved(page)).objects).toBeUndefined();
  expect((await saved(page)).cleared).toBeUndefined();

  // A copy leaves the original to the design.
  await page.keyboard.press("c");
  await page.mouse.click(at.x,at.y);
  await page.mouse.click(at.x+24,at.y+10);
  await expect.poll(async()=>(await saved(page)).objects?.rows.length).toBe(1);
  expect((await saved(page)).cleared).toBeUndefined();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");

  // Turning by the wheel takes it up as well.
  await page.keyboard.press("v");
  await page.mouse.click(at.x,at.y);
  await expect(group).toContainText("1 object selected");
  await page.keyboard.press("t");
  const turn = Number(await objectDock(page).getByLabel("Object turn",{exact:true}).inputValue());
  expect(Math.abs(turn)).toBeLessThanOrEqual(180);
  // Three notches before React draws once are still one step on one object.
  await canvas.evaluate((c,{x,y})=>{
    for (let i=0;i<3;i++) c.dispatchEvent(new WheelEvent("wheel",{deltaY:-100,shiftKey:true,clientX:x,clientY:y,bubbles:true,cancelable:true}));
  },at);
  await expect.poll(async()=>(await saved(page)).objects?.rows.length).toBe(1);
  const [turned] = await rowsOf(page);
  expect((turned[4]-turn+720)%360).toBeCloseTo(15,1);
  expect((await saved(page)).cleared).toHaveLength(1);
  await page.keyboard.press("Control+z");
  await expect.poll(async()=>(await saved(page)).objects).toBeUndefined();
  await expect.poll(count).toBe(all);
  await expect(canvas).toHaveAttribute("data-objects","0");

  // Deleting keeps the place free until another variation.
  await page.keyboard.press("Escape");
  await page.keyboard.press("x");
  await page.mouse.click(at.x,at.y);
  await expect.poll(async()=>(await saved(page)).cleared?.length).toBe(1);
  await expect.poll(count).toBeLessThan(all);
  expect((await saved(page)).objects).toBeUndefined();
  await expect(page.locator("body")).not.toHaveAttribute("data-replanned");
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Shuffle scenery").click();
  await expect.poll(async()=>(await saved(page)).cleared).toBeUndefined();
});

for (const [name,fastDesign] of [["plain",undefined],["Alpine",{world:"alpine",density:20,seed:1,roadside:true,generated:worldDefaults("alpine")}]] as const) {
  test("textures painted on "+name+" land show while dragging, undo in one step and reach the AC file",async ({page})=>{
    test.slow();
    await page.addInitScript(([key,design,texture])=>{
      if (localStorage.getItem(key!)) return;
      const node=(id:number,x:number,y:number)=>({id,x,y,curve:{kind:"auto"}});
      localStorage.setItem(key!,JSON.stringify({version:1,name:"Painted",ground:[{texture,size:12,strength:1,soft:.5,path:[[-60,30],[0,30]]}],closed:false,width:8,nextId:3,levels:[],nodes:[node(1,-90,0),node(2,90,0)],...design ? {fastDesign:JSON.parse(design)} : {}}));
    },[STORAGE_KEY,fastDesign ? JSON.stringify(fastDesign) : "",STARTERS[0]]);
    // One texture of the Library beside the grounds that Studio brings itself. The library of these tests is empty.
    const [meadow]=STARTERS;
    await page.route("**/api/library/materials/"+meadow+"**",route=>{
      if (!/colour$/.test(route.request().url())) return route.fulfill({json:{id:meadow,name:"Natural meadow",repeat:[4,4],maps:{colour:true}}});
      const rgba=Uint8Array.from({length:64*64*4},(_,k)=>k%4===3 ? 255 : [60,140,40][k%4]+k*7919%40);
      return route.fulfill({contentType:"image/png",body:Buffer.from(maskPng(64,64,rgba))});
    });
    await page.goto("/");
    await page.getByTestId("nav-studio").click();
    await page.getByRole("tab",{name:"Design",exact:true}).click();
    const canvas=page.getByLabel("3D layout preview");
    await expect(canvas).toHaveAttribute("data-terrain","ready",{timeout:40000});
    const panel=page.getByRole("region",{name:"Ground textures"}),dock=page.getByRole("region",{name:"Brush",exact:true}),textures=dock.getByRole("group",{name:"Textures",exact:true});
    const choose=(texture:string)=>button(textures,texture).click();
    // The textures are in view and off without their brush, and the block opens as soon as one is in hand.
    await button(page,"Raise").click();
    await expect(button(textures,"Snow")).toBeDisabled();
    await button(page,"Values below the view").click();
    await expect(textures).toBeHidden();
    await button(panel,"Paint").click();
    await choose("Snow");
    await expect(button(panel,"Paint")).toHaveAttribute("aria-pressed","true");
    const box=(await canvas.boundingBox())!,at=(x:number,y:number)=>({x:box.x+x*box.width,y:box.y+y*box.height});
    await page.getByLabel("Texture brush size",{exact:true}).fill("20");
    await page.getByLabel("Texture brush size",{exact:true}).press("Enter");
    const strokes=async ()=>(await saved(page)).ground ?? [];
    const painted=["snow","sand","sand#cc1122"];
    for (const i of painted.keys()) {
      if (i===1) await choose("Sand");
      if (i===2) {
        await dock.getByRole("textbox",{name:/hex/i}).fill("#CC1122");
        await page.keyboard.press("Enter");
      }
      const from=at(.5,.58+.05*i),to=at(.7,.56+.05*i),before=await canvas.screenshot();
      await page.mouse.move(from.x,from.y);
      await expect(page.getByTestId("studio-brush-ring")).toBeVisible();
      await page.mouse.down();
      await page.mouse.move(to.x,to.y,{steps:8});
      // In sight before the mouse is released, and not saved until then.
      await expect.poll(async ()=>before.equals(await canvas.screenshot())).toBe(false);
      expect(await strokes()).toHaveLength(i+1);
      await page.mouse.up();
      expect((await strokes()).map(s=>s.texture)).toEqual([meadow,...painted.slice(0,i+1)]);
    }
    await page.mouse.move(box.x+5,box.y+5);
    await page.screenshot({path:"../out/e2e/painted-"+name+".png"});
    await button(page,"Undo").click();
    expect(await strokes()).toHaveLength(3);
    await button(page,"Redo").click();
    // What is on the track stays at hand.
    await expect(button(textures,"Natural meadow")).toBeVisible();
    await button(page,"Export & install").click();
    await button(page,/Assetto Corsa/).click();
    await page.getByRole("switch",{name:"Install directly in Assetto Corsa"}).click();
    const download=page.waitForEvent("download",{timeout:50000});
    await button(page,"Download ZIP").click();
    await (await download).saveAs("../out/e2e/painted-"+name+".zip");
  });
}

for (const target of ["point","section"]) test(`a longer grid keeps Delete on the selected ${target} when it inserts a straight`, async ({page})=>{
  await open(page);
  const plan=add({...blank(),grid:{slots:2,gap:16,line:2}},[0,60,220,400].map(x=>({x,y:0})));
  await page.getByTestId("studio-file").setInputFiles({name:"route.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  const points=page.getByTestId("studio-point");
  await expect(points).toHaveCount(4);
  if (target==="point") await points.nth(2).click();
  else {
    // A horizontal SVG polyline has no height. Aim halfway between the two markers.
    const [a,b]=await Promise.all([centre(points.nth(1)),centre(points.nth(2))]);
    await page.mouse.click((a.x+b.x)/2,(a.y+b.y)/2);
  }
  const grid=page.getByLabel("Grid places",{exact:true});
  await grid.fill("32");
  await grid.press("Enter");
  await expect(points).toHaveCount(5);
  await button(page,"Delete").click();
  const {nodes}=await saved(page);
  if (target==="point") expect(nodes.map(p=>p.id)).toEqual([5,1,2,4]);
  else expect(nodes.filter(p=>p.gap).map(p=>p.id)).toEqual([2]);
});

test("undo during a drag cannot be overwritten by the pointer release",async ({page})=>{
  await open(page);
  await click(page,.2,.6);
  await click(page,.7,.6);
  await button(page,"Select").click();
  const p=await centre(page.getByTestId("studio-point").last());
  await page.mouse.move(p.x,p.y);
  await page.mouse.down();
  await page.mouse.move(p.x,p.y-60,{steps:4});
  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("studio-point")).toHaveCount(1);
  await page.mouse.move(p.x,p.y-90);
  await page.mouse.up();
  expect((await saved(page)).nodes).toHaveLength(1);
  await button(page,"Redo").click();
  expect((await saved(page)).nodes).toHaveLength(2);
});

test("opening a file supersedes a pending My tracks request",async ({page})=>{
  const slow=JSON.stringify({...blank(),name:"Earlier track"});
  let release!:()=>void;
  const wait=new Promise<void>(ok=>{ release=ok; });
  await page.route("**/api/studio/track/*/file?*",async route=>{
    await wait;
    await route.fulfill({body:slow});
  });
  await page.route(/\/api\/studio\/track\/[^/]+$/,route=>route.fulfill({json:{objects:{},files:[
    {path:"data/studio.m2l.json",size:slow.length,revision:"1",handed_on:true}]}}));
  await page.goto("/");
  await page.getByTestId("nav-my-tracks").click();
  const pending=page.waitForRequest("**/api/studio/track/*/file?*");
  await page.getByTestId("my-tracks-studio").click();
  await pending;
  await page.getByTestId("studio-file").setInputFiles({name:"new.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...blank(),name:"Later layout"}))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue("Later layout");
  release();
  await expect(button(page,"Points")).toBeEnabled();
  expect((await saved(page)).name).toBe("Later layout");
});

test("retry Track Studio after a failed pack download without reloading the page",async ({page,faultsAllowed})=>{
  faultsAllowed.on=true; // React reports the load failure caught by the boundary.
  await page.route("**/studio/index-*.json",route=>route.fulfill({status:503}),{times:1});
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await expect(page.getByText(/Track Studio could not start/)).toBeVisible();
  await expect(button(page,"Try again")).toBeVisible({timeout:3000});
  await button(page,"Try again").click();
  await expect(button(page,"2D")).toBeVisible();
});

test("undo during an elevation drag cancels the mark when the pointer leaves the chart",async ({page})=>{
  await open(page);
  await click(page,.2,.6);
  await click(page,.5,.5);
  await click(page,.8,.6);
  const p=await centre(page.getByTestId("studio-elevation"));
  await page.mouse.move(p.x,p.y);
  await page.mouse.down();
  await page.mouse.move(p.x,p.y-22,{steps:3});
  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("studio-point")).toHaveCount(2);
  await page.mouse.move(p.x,p.y+28);
  await page.mouse.up();
  expect((await saved(page)).nodes).toHaveLength(2);
  expect((await saved(page)).levels).toHaveLength(0);
});

test("undo during a slider drag leaves the earlier value in the saved plan",async ({page})=>{
  await open(page);
  await button(page,/Try an example/).click();
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  const width=page.getByLabel("Adjust terrain width");
  const diskWidth=async()=>{
    const file=await page.request.get("/api/studio/draft",{headers:{"Content-Type":"application/x-map2lap-draft"}});
    return file.status()===200 ? ((await file.json()) as Layout).terrain?.width : null;
  };
  await width.press("ArrowRight");
  await expect.poll(diskWidth).toBe(121);
  const p=await centre(width);
  await page.mouse.move(p.x,p.y);
  await page.mouse.down();
  await page.mouse.move(p.x+18,p.y,{steps:2});
  await page.keyboard.press("Control+z");
  await expect(width).toHaveValue("120");
  await expect.poll(diskWidth).toBeUndefined();
  // Keep the button down long enough for a resumed drag to show up before release.
  await page.mouse.move(p.x+30,p.y,{steps:4});
  await page.waitForTimeout(200);
  const held=await width.inputValue();
  await page.mouse.up();
  expect((await saved(page)).terrain).toBeUndefined();
  expect(held).toBe("120");
  await expect(width).toHaveValue("120");
  await expect.poll(diskWidth).toBeUndefined();
  // Keyboard focus can leave a captured thumb. Redo still has to end its gesture.
  await page.mouse.down();
  await button(page,"Redo").press("Enter");
  await expect(width).toHaveValue("121");
  await page.mouse.move(p.x+40,p.y,{steps:2});
  await page.mouse.up();
  await expect(width).toHaveValue("121");
  await expect.poll(diskWidth).toBe(121);
  await dragMouse(page,p,{x:p.x-30,y:p.y});
  const moved=Number(await width.inputValue());
  expect(moved).toBeGreaterThan(121);
  await expect.poll(diskWidth).toBe(moved);
  await page.keyboard.press("Control+z");
  await expect.poll(diskWidth).toBe(121);
});

test("the blueprint file limit is explained before reading the file",async ({page})=>{
  await open(page);
  await page.getByTestId("studio-file").evaluate(input=>{
    const file=new File(["{}"],"large.m2l.json");
    Object.defineProperty(file,"size",{value:256*1024**2+1});
    Object.defineProperty(input,"files",{value:[file]});
    input.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await expect(page.getByText(/exceeds 256 MiB/)).toBeVisible({timeout:3000});
});

test("a missing original leaves the active blueprint and undo history intact",async ({page})=>{
  await open(page);
  const name=page.getByLabel("Blueprint name");
  await name.fill("This drawing");
  await name.press("Enter");
  await page.route("**/api/studio/track/hill",route=>route.fulfill({json:{objects:{},files:[]}}));
  const plan={...blank(),name:"With land",land:{track:"hill",road:"3/ab"}};
  await page.getByTestId("studio-file").setInputFiles({name:"land.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  await expect(page.getByText(/original build.*hill/i)).toBeVisible({timeout:3000});
  await expect(name).toHaveValue("This drawing");
  await page.keyboard.press("Control+z");
  await expect(name).toHaveValue(blank().name);
});

test("retry Track Studio after its code download fails on the first visit",async ({page,faultsAllowed})=>{
  faultsAllowed.on=true;
  await page.goto("/");
  await expect(page.getByTestId("nav-studio")).toBeVisible();
  await page.route("**/chunk-*.js",route=>route.fulfill({status:503}),{times:1});
  await page.getByTestId("nav-studio").click();
  await expect(page.getByText(/Track Studio could not start/)).toBeVisible();
  await button(page,"Try again").click();
  await expect(button(page,"2D")).toBeVisible();
});
