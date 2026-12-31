import type {Page} from "@playwright/test";
import {readFileSync} from "node:fs";
import {button, centre, expect, test} from "./fixtures";
import {add, blank, type Layout} from "../src/studio/layout";
import {DEFAULT_DESIGN} from "../src/studio/fastDesign";
import {STORAGE_KEY} from "../src/studio/project";
import {GRID, joinedPit} from "../src/studio/startPit";

test.use({contextOptions:{reducedMotion:"reduce"}});

function circuit() {
  const shape=add({...blank(),closed:true,grid:GRID},[
    {x:0,y:0},{x:350,y:0},{x:500,y:150},{x:350,y:300},{x:-350,y:300},{x:-500,y:150},{x:-350,y:0}
  ]);
  const nodes=shape.nodes.map((p,i)=>[0,3,6].includes(i) ? {...p,curve:{kind:"line" as const}} : p);
  return joinedPit({...shape,nodes,fastDesign:{world:"grandprix",...DEFAULT_DESIGN}},"right");
}

async function openCircuit(page:Page,plan:Layout) {
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await page.getByTestId("studio-file").setInputFiles({name:"loop.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
}

test("a circuit keeps its start straight when two cuts and Delete make room to redraw the opposite straight in 3D", async ({page})=>{
  const plan=circuit(),n=plan.nodes.length;
  const saved=():Promise<Layout>=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),STORAGE_KEY);
  await openCircuit(page,plan);
  const marks=page.getByTestId("studio-marks"),points=marks.getByTestId("studio-point"),pit=marks.getByTestId("studio-pit-boxes");
  const terrain=page.getByRole("switch",{name:"Terrain",exact:true});
  await expect(points).toHaveCount(n);
  await terrain.click();
  await expect(terrain).toHaveAttribute("aria-checked","false");
  await button(page,"Fit view").click();
  const a=await centre(points.nth(3)),b=await centre(points.nth(4));
  const track=page.getByTestId("studio-preview");
  const picture=async (name:string)=>track.screenshot({path:"../out/e2e/"+name+".png"});
  const stable=async ()=>{
    const current=await saved();
    expect(current.closed).toBe(true);
    expect(current.nodes[0].id).toBe(plan.nodes[0].id);
    expect(current.pit).toEqual(plan.pit);
    await expect(pit).toHaveAttribute("data-x","0");
    await expect(marks.getByTestId("studio-pit")).not.toHaveAttribute("data-warning","true");
    await expect(marks.getByTestId("studio-grid-slots").locator("polygon")).toHaveCount(20);
    await expect(marks.getByText("Finish",{exact:true})).toHaveCount(0);
  };
  await stable();
  await picture("before-cut");
  await button(page,"Split").click();
  for (const t of [.28,.72]) await page.mouse.click(a.x+t*(b.x-a.x),a.y+t*(b.y-a.y));
  await expect(points).toHaveCount(n+2);
  await page.keyboard.press("x");
  await picture("after-cut");
  await stable();
  const canvas=track.locator("canvas");
  await expect(canvas).toHaveAttribute("data-gaps","1");
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await expect(canvas).not.toHaveAttribute("data-reveal",/./);
  await expect(canvas).toHaveAttribute("data-instances",/^[1-9]\d+$/);
  await page.getByRole("tab",{name:"Layout",exact:true}).click();
  await stable();
  await button(page,"Undo").click();
  await expect(canvas).toHaveAttribute("data-gaps","0");
  await button(page,"Redo").click();
  await expect(canvas).toHaveAttribute("data-gaps","1");
  await stable();
  await page.reload();
  await expect(canvas).toHaveAttribute("data-gaps","1");
  await stable();
  await terrain.click();
  await button(page,"Points").click();
  const from=await centre(points.nth(4)), to=await centre(points.nth(5));
  await page.mouse.click((from.x+to.x)/2,(from.y+to.y)/2+45);
  await expect(points).toHaveCount(n+3);
  await expect(marks.getByText("Close",{exact:true})).toBeVisible();
  await points.nth(6).click();
  await expect(canvas).toHaveAttribute("data-gaps","0");
  await stable();
  await picture("after-redraw");
  const final=await saved();
  expect(final.nodes[6].id).toBe(plan.nextId+1);
  await button(page,"Export & install").click();
  const dialog=page.getByRole("dialog",{name:"Export track"});
  await button(dialog,/^Blueprint/).click();
  const download=page.waitForEvent("download");
  await button(dialog,"Download blueprint").click();
  const file=await download;
  await button(page,"Undo").click();
  await expect(canvas).toHaveAttribute("data-gaps","1");
  await page.getByTestId("studio-file").setInputFiles({name:file.suggestedFilename(),mimeType:"application/json",buffer:readFileSync(await file.path())});
  await page.getByRole("dialog",{name:/^Save (changes|this blueprint)/}).getByRole("button",{name:"Don't save"}).click();
  await expect(canvas).toHaveAttribute("data-gaps","0");
  await stable();
  expect(await saved()).toEqual(final);
});

test("Merge and Freehand both rejoin a gap in the 2D plan after Set start",async ({page})=>{
  const plan={...circuit(),grid:undefined,pit:undefined,fastDesign:undefined};
  await openCircuit(page,plan);
  await button(page,"2D").click();
  const view=page.getByTestId("studio-plan"), points=view.getByTestId("studio-point"), gaps=view.getByTestId("studio-gap");
  await expect(points).toHaveCount(plan.nodes.length);
  await points.nth(1).click();
  await button(page,"Set start").click();
  const a=await centre(points.nth(2)),b=await centre(points.nth(3));
  await button(page,"Split").click();
  for (const t of [.28,.72]) await page.mouse.click(a.x+t*(b.x-a.x),a.y+t*(b.y-a.y));
  await expect(points).toHaveCount(plan.nodes.length+2);
  await page.keyboard.press("x");
  await expect(gaps).toHaveCount(1);
  await page.keyboard.press("j");
  await expect(gaps).toHaveCount(0);
  await button(page,"Undo").click();
  await expect(gaps).toHaveCount(1);
  await button(page,"Freehand").click();
  const from=await centre(points.nth(3)),to=await centre(points.nth(4));
  await page.mouse.move(from.x,from.y);
  await page.mouse.down();
  await page.mouse.move((from.x+to.x)/2,(from.y+to.y)/2+50,{steps:10});
  await page.mouse.move(to.x,to.y,{steps:10});
  await page.mouse.up();
  await expect(gaps).toHaveCount(0);
  const saved:Layout=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),STORAGE_KEY);
  expect(saved.nodes.length).toBeGreaterThan(plan.nodes.length+2);
  expect(saved.nodes[0].id).toBe(plan.nodes[1].id);
  expect(saved.closed).toBe(true);
});
