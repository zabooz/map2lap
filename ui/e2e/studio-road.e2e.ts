import {unzipSync} from "fflate";
import type {Page} from "@playwright/test";
import {button,centre,expect,test} from "./fixtures";
import {add,blank,type Layout} from "../src/studio/layout";
import {DEFAULT_TERRAIN} from "../src/studio/landscape";
import {STORAGE_KEY} from "../src/studio/project";
import {DEFAULT_LINES} from "../src/studio/roadLook";

test.use({contextOptions:{reducedMotion:"reduce"}});
const plan=add({...blank(),name:"Causeway",terrain:{...DEFAULT_TERRAIN,form:"flat"},looks:{gate:"none",pit:"none"}},
  [-80,0,80].map(x=>({x,y:0})));
const saved=(page:Page):Promise<Layout>=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),STORAGE_KEY);
async function open(page:Page,layout:Layout) {
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await page.getByTestId("studio-file").setInputFiles({name:"road.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(layout))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue(layout.name);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await button(page,"2D").click();
  const road=page.getByRole("region",{name:"Road",exact:true});
  const sections=page.getByTestId("studio-section"),canvas=page.getByTestId("studio-preview").locator("canvas");
  const select=async(i:number)=>{
    const {x,y}=await centre(sections.nth(i));
    await page.mouse.click(x,y);
    await expect(road.getByText("Section "+(i+1),{exact:true})).toBeVisible({timeout:3000});
  };
  const surface=page.getByRole("dialog",{name:"Surface",exact:true});
  const lines=page.getByRole("dialog",{name:"Lines",exact:true});
  return {road,canvas,select,surface,lines};
}

test("Road shows its scope, preserves separate line and paving overrides, and resets them independently",async({page})=>{
  test.slow();
  const {road,canvas,select,surface,lines}=await open(page,{...plan,paving:{lanes:3}});
  await expect(road.getByText("Whole track",{exact:true})).toBeVisible({timeout:3000});
  await select(0);
  const fill=()=>page.locator('polygon[data-section="0"]').evaluate(el=>getComputedStyle(el).fill);
  const selected=await fill();
  await button(road,"Asphalt").click();
  await button(surface,"Dark asphalt").click();
  await button(surface,"Done").click();
  const tinted=await fill();
  expect(tinted).not.toBe(selected);
  await button(road,"Edges & centre").click();
  const middle=lines.getByRole("group",{name:"Centre",exact:true});
  await button(middle,"Double").click();
  await button(middle,"Yellow").click();
  await button(lines,"Done").click();
  const yellow={...DEFAULT_LINES,centre:"double",centreColour:"yellow"};
  await expect.poll(async()=>(await saved(page)).nodes[0].paving).toEqual({surface:"dark",lines:yellow});
  const first=page.getByTestId("studio-road-ink").first();
  await expect(first.locator('[data-mark="double"][stroke="yellow"]')).toHaveCount(2,{timeout:2000});
  await expect(first.locator('[data-mark="lane"][stroke="white"]')).toHaveCount(1);
  await select(1);
  await expect(page.getByTestId("studio-road-ink")).toHaveCount(1);
  await expect(page.locator('polygon[data-section="0"]')).toHaveCSS("fill","rgb(59, 59, 57)");
  expect(await fill()).not.toBe(tinted);
  await expect(button(road,"Asphalt")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(road.getByText("Whole track",{exact:true})).toBeVisible();
  await button(road,"Asphalt").click();
  await button(surface,"Concrete").click();
  await button(surface,"Done").click();
  await expect.poll(async()=>(await saved(page)).paving).toEqual({lanes:3,surface:"concrete"});
  await select(0);
  await expect(button(road,"Dark asphalt")).toBeVisible();
  await button(page,"3D").click();
  await expect(canvas).toHaveAttribute("data-paving","2",{timeout:12000});
  await button(road,"Reset section surface").click();
  await expect(button(road,"Concrete")).toBeVisible();
  await expect.poll(async()=>(await saved(page)).nodes[0].paving).toEqual({lines:yellow});
  await expect(canvas).toHaveAttribute("data-paving","1");
  await button(road,"Reset section lines").click();
  await expect.poll(async()=>(await saved(page)).nodes[0].paving).toBeUndefined();
  await page.keyboard.press("Control+z");
  await expect.poll(async()=>(await saved(page)).nodes[0].paving).toEqual({lines:yellow});
  await expect(road.getByText("Section 1",{exact:true})).toBeVisible({timeout:3000});
  await page.reload();
  await page.getByTestId("nav-studio").click();
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await button(page,"2D").click();
  await select(0);
  await button(road,"Edges & centre").click();
  await expect(button(middle,"Yellow")).toHaveAttribute("aria-pressed","true");
  await button(lines,"Done").click();
});

test("resetting the track lines restores the surface defaults and keeps local choices and lane counts",async({page})=>{
  const nodes=plan.nodes.map((n,i)=>i===1 ? {...n,paving:{lines:DEFAULT_LINES}} : n);
  const {road,select}=await open(page,{...plan,nodes,paving:{lanes:3,surface:"setts",lines:DEFAULT_LINES}});
  await button(road,"Reset track lines").click({timeout:2000});
  await expect(button(road,"None")).toBeVisible();
  await expect.poll(async()=>(await saved(page)).paving).toEqual({lanes:3,surface:"setts"});
  await select(1);
  await expect(button(road,"Edges & centre")).toBeVisible();
  await button(road,"Reset section lines").click();
  await expect(button(road,"None")).toBeVisible();
});

for(const [world,centre] of [["alpine","Double"],["space","Solid"]] as const)
test("in Fast Design changing the centre lines on one section preserves the "+world+" road in 3D and KN5",async({page})=>{
  test.slow();
  const {road,canvas,select,lines}=await open(page,{...plan,fastDesign:{world,density:0,seed:1,roadside:false}});
  await select(1);
  await button(road,"From design").last().click();
  await button(lines.getByRole("group",{name:"Centre",exact:true}),centre).click();
  await button(lines,"Done").click();
  await button(page,"3D").click();
  await expect(canvas).toHaveAttribute("data-paving","2",{timeout:12000});
  await button(page,"Export & install").click();
  const install=page.getByRole("switch",{name:"Install directly in Assetto Corsa"});
  if (await install.getAttribute("aria-checked")==="true") await install.click();
  const downloaded=page.waitForEvent("download");
  await button(page,"Download ZIP").click();
  const files=unzipSync(new Uint8Array(await Bun.file(await (await downloaded).path()).arrayBuffer()));
  const read=(end:string)=>Buffer.from(files[Object.keys(files).find(key=>key.endsWith(end))!]);
  const file=JSON.parse(read("data/studio.m2l.json").toString()) as Layout;
  expect(file.paving).toBeUndefined();
  expect(file.nodes.map(n=>n.paving)).toEqual([undefined,{lines:{...DEFAULT_LINES,centre:centre.toLowerCase()}},undefined]);
  expect(read(".kn5").includes((world==="space" ? "cassette" : world)+"_road_bare")).toBe(true);
});

test("repainting one section reuses the fitted road, terrain and all object placements",async({page})=>{
  await page.addInitScript(()=>{
    Worker.prototype.postMessage=new Proxy(Worker.prototype.postMessage,{apply(send,worker,args){
      if (args[0]?.ticket && args[0].surface) document.body.dataset.landCuts=String(Number(document.body.dataset.landCuts||0)+1);
      return Reflect.apply(send,worker,args);
    }});
  });
  const {road,canvas,select,surface,lines}=await open(page,plan);
  await select(0);
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  const count=()=>page.evaluate(()=>document.body.dataset.landCuts);
  const before=await count();
  expect(Number(before)).toBeGreaterThan(0);
  await button(road,"Asphalt").click();
  await button(surface,"Cobbles").click();
  await button(surface,"Done").click();
  await expect(button(road,"None")).toBeVisible();
  const ink=page.getByTestId("studio-road-ink");
  await expect(ink).toHaveCount(1,{timeout:2000});
  await expect(ink.locator("[data-mark]")).toHaveCount(0);
  await button(road,"None").click();
  await button(lines.getByRole("group",{name:"Centre",exact:true}),"Solid").click();
  await button(lines,"Done").click();
  await expect(ink.locator('[data-mark="solid"]')).toHaveCount(1);
  await button(page,"3D").click();
  await expect(canvas).toHaveAttribute("data-paving","2");
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  expect(await count()).toBe(before);
});
