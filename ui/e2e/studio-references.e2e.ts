import type {Page} from "@playwright/test";
import {unzipSync} from "fflate";
import {button,centre,dragMouse,expect,test} from "./fixtures";
import {blank,crossSection,patchSection,type Layout} from "../src/studio/layout";
import {STORAGE_KEY} from "../src/studio/project";
import type {BandRow} from "../src/studio/band";

const road:Layout={...blank(),name:"Ridge road",geo:[47,13],width:7,nextId:4,looks:{gate:"none",pit:"none"},
  nodes:[-84,0,84].map((x,i)=>({x,y:0,id:i+1,curve:i===2 ? {kind:"auto"} : {kind:"band",
    rows:Array.from({length:43},(_,j):BandRow=>[x+j*2,0,0,null,7,0])}}))};
const saved=(page:Page):Promise<Layout>=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),STORAGE_KEY);
const toggle=(page:Page,name:string)=>page.getByRole("switch",{name,exact:true});
const detect=(page:Page)=>button(page,"Detect road width");

async function open(page:Page,layout=road) {
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await page.getByTestId("studio-file").setInputFiles({name:"ridge.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(layout))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue(layout.name);
  await button(page,"2D").click();
  await expect(page.getByTestId("studio-section")).toHaveCount(2);
  await expect(toggle(page,"Reference car")).toBeEnabled({timeout:2000});
  await expect.poll(async()=> (await saved(page))?.name).toBe(layout.name);
}

async function sources(page:Page,empty=false) {
  const tiles:number[][]=[], requests:number[][][][]=[];
  const photo=await page.evaluate(()=>{
    const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d")!;
    ctx.fillStyle="#769768"; ctx.fillRect(0,0,300,150);
    ctx.fillStyle="#666"; ctx.fillRect(0,60,300,30);
    return canvas.toDataURL("image/jpeg").split(",")[1];
  });
  await page.route("**/api/studio/aerial",async route=>{
    tiles.push(route.request().postDataJSON().tile);
    await route.fulfill({json:empty ? {photo:null} : {photo,source:"austria",credit:"Datenquelle: basemap.at (CC BY 4.0)"}});
  });
  await page.route("**/api/studio/widths",async route=>{
    const {spans}=route.request().postDataJSON();
    requests.push(spans);
    await route.fulfill({json:{credits:["Datenquelle: basemap.at (CC BY 4.0)"],
      readings:spans.map((_:unknown,i:number)=>empty ? null : {width:9,confidence:i===1 ? .45 : .96})}});
  });
  return {tiles,requests};
}

test("view references are opt-in, share the road position and never enter the blueprint",async({page})=>{
  const {tiles,requests}=await sources(page);
  const external:string[]=[];
  page.on("request",r=>{if (/google\.com/.test(r.url())) external.push(r.url());});
  await open(page);
  const before=await saved(page);
  expect(tiles).toEqual([]);
  await toggle(page,"Aerial photo").click();
  await expect(page.getByTestId("studio-photo-tile").first()).toBeVisible();
  await expect(page.getByRole("link",{name:"basemap.at"})).toBeVisible();
  const opacity=page.getByRole("slider",{name:"Aerial opacity"});
  await opacity.press("Home");
  await opacity.press("ArrowRight");
  await toggle(page,"Street View").click();
  await toggle(page,"Reference car").click();
  const car=page.getByTestId("studio-reference-car"),link=page.getByRole("link",{name:"Open in Google Maps"});
  await expect(car).toBeVisible();
  const start=await link.getAttribute("href");
  expect(start).toContain("heading=90");
  const p=await centre(car);
  await dragMouse(page,p,{x:p.x+40,y:p.y});
  await expect(link).not.toHaveAttribute("href",start!);
  await page.getByRole("slider",{name:"Reference position"}).press("End");
  const end=await link.getAttribute("href");
  expect(end).not.toBe(start);
  await button(page,"3D").click();
  await expect(page.getByTestId("studio-preview")).toHaveAttribute("data-reference-car","true");
  await expect(link).toHaveAttribute("href",end!);
  await toggle(page,"Reference car").click();
  await button(page,"Centre on reference").click();
  await expect(page.getByTestId("studio-street-direction")).toBeVisible();
  await toggle(page,"Reference car").click();
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await expect(toggle(page,"Reference car")).toHaveAttribute("aria-checked","true");
  await expect(detect(page)).toHaveCount(0);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await expect(toggle(page,"Reference car")).toHaveAttribute("aria-checked","true");
  await expect(link).toHaveAttribute("href",end!);
  expect(await saved(page)).toEqual(before);
  expect(external).toEqual([]);
  expect(requests).toEqual([]);
});

test("Street View opens a compact keyless window at the marker with no access to the Studio",async({page,context})=>{
  await context.route("https://www.google.com/maps/**",route=>route.fulfill({contentType:"text/html",body:"Panorama fixture"}));
  await open(page);
  await toggle(page,"Street View").click();
  await page.getByRole("slider",{name:"Reference position"}).press("End");
  const href=await page.getByRole("link",{name:"Open in Google Maps"}).getAttribute("href");
  const small=button(page,"Open Street View in a small window");
  await expect(small).toBeVisible({timeout:2000});
  const pending=context.waitForEvent("page");
  await small.click();
  const popup=await pending;
  await popup.waitForURL(href!);
  expect(popup.url()).toBe(href);
  expect(popup.url()).not.toContain("key=");
  expect(await popup.evaluate(()=>window.opener===null)).toBe(true);
  expect(await popup.evaluate(()=>document.referrer)).toBe("");
  expect(await popup.evaluate(()=>window.innerWidth)).toBeLessThan(800);
  await popup.close();
  await expect(page.getByRole("slider",{name:"Reference position"})).toBeVisible();
});

const embedKey="test_studio_embed_key";
const inside=(page:Page)=>button(page,"Show Street View in Studio");
const keyField=(page:Page)=>page.getByLabel("Maps Embed API key",{exact:true});
const remember=(page:Page)=>page.getByRole("checkbox",{name:"Remember key in this browser"});
const panorama=(page:Page)=>page.locator('iframe[title="Google Street View"]');

async function showWithSavedKey(page:Page) {
  await inside(page).click();
  await keyField(page).fill("  "+embedKey+"  ");
  await remember(page).check();
  await button(page,"Show panorama").click();
  await expect(panorama(page)).toBeVisible();
}

test("only explicit opt-in embeds a panorama, follows the marker and drops the key when closed",async({page})=>{
  const views:URL[]=[];
  await page.route("https://www.google.com/maps/embed/**",r=>{
    views.push(new URL(r.request().url()));
    return r.fulfill({contentType:"text/html",body:"Panorama fixture"});
  });
  await open(page);
  const before=await saved(page);
  await toggle(page,"Street View").click();
  await expect(inside(page)).toBeVisible({timeout:2000});
  await inside(page).click();
  const key=keyField(page);
  await expect(remember(page)).not.toBeChecked();
  await expect(button(page,"Show panorama")).toBeDisabled();
  await key.fill("test_embed_key");
  expect(views).toHaveLength(0);
  await button(page,"Show panorama").click();
  const frame=panorama(page);
  await expect(frame).toBeVisible();
  await expect.poll(()=>views.length).toBe(1);
  expect(views[0].searchParams.get("heading")).toBe("90");
  expect(views[0].searchParams.get("key")).toBe("test_embed_key");
  await page.getByRole("slider",{name:"Reference position"}).press("End");
  await expect.poll(()=>views.length).toBe(2);
  expect(views[1].searchParams.get("location")).not.toBe(views[0].searchParams.get("location"));
  expect(await saved(page)).toEqual(before);
  expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain("test_embed_key");
  await button(page,"Close panorama").click();
  await expect(frame).toHaveCount(0);
  await inside(page).click();
  await expect(key).toHaveValue("");
  await expect(remember(page)).not.toBeChecked();
});

test("Street View remembers a key only on submit, reuses it on demand after reload and can forget it offline",async({page})=>{
  const views:URL[]=[],leaks:string[]=[];
  await page.route("https://www.google.com/maps/embed/**",r=>{
    views.push(new URL(r.request().url()));
    return r.fulfill({contentType:"text/html",body:"Panorama fixture"});
  });
  page.on("request",r=>{
    if (!r.url().startsWith("https://www.google.com/maps/embed/") &&
        (r.url().includes(embedKey) || r.postDataBuffer()?.includes(embedKey))) leaks.push(new URL(r.url()).pathname);
  });
  await open(page);
  const before=await saved(page);
  await toggle(page,"Street View").click();
  await inside(page).click();
  await keyField(page).fill(embedKey);
  await remember(page).check();
  await button(page,"Cancel").click();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain(embedKey);
  expect(views).toHaveLength(0);
  await showWithSavedKey(page);
  await expect.poll(()=>views.length).toBe(1);
  expect(views[0].searchParams.get("key")).toBe(embedKey);
  await button(page,"Close panorama").click();
  await expect(panorama(page)).toHaveCount(0);
  await expect(button(page,"Forget key")).toBeVisible();
  expect(await saved(page)).toEqual(before);
  await page.reload();
  await page.getByTestId("nav-studio").click();
  await toggle(page,"Street View").click();
  await expect(button(page,"Forget key")).toBeVisible();
  await expect(panorama(page)).toHaveCount(0);
  await expect(page.getByRole("link",{name:"Open in Google Maps"})).not.toHaveAttribute("href",/key=/);
  expect(views).toHaveLength(1);
  await inside(page).click();
  await expect.poll(()=>views.length).toBe(2);
  expect(views[1].searchParams.get("key")).toBe(embedKey);
  await expect(keyField(page)).toHaveCount(0);
  await button(page,"Close panorama").click();
  await page.context().setOffline(true);
  await button(page,"Forget key").click();
  await inside(page).click();
  await expect(keyField(page)).toHaveValue("");
  await expect(remember(page)).not.toBeChecked();
  expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain(embedKey);
  expect(views).toHaveLength(2);
  expect(leaks).toEqual([]);
});

test("forgetting the Street View key closes its panoramas in both windows",async({page,context})=>{
  await context.route("https://www.google.com/maps/embed/**",r=>r.fulfill({contentType:"text/html",body:"Panorama fixture"}));
  await open(page);
  await toggle(page,"Street View").click();
  const other=await context.newPage();
  await other.goto("/");
  await other.getByTestId("nav-studio").click();
  await toggle(other,"Street View").click();
  await showWithSavedKey(page);
  await expect(button(other,"Forget key")).toBeVisible();
  await expect(panorama(other)).toHaveCount(0);
  await inside(other).click();
  await expect(panorama(other)).toBeVisible();
  await button(page,"Forget key").click();
  for (const tab of [page,other]) {
    await expect(panorama(tab)).toHaveCount(0);
    await expect(button(tab,"Forget key")).toHaveCount(0);
    await inside(tab).click();
    await expect(keyField(tab)).toHaveValue("");
  }
  await other.close();
});

test("blocked Street View storage warns and still opens the panorama for one visit",async({page})=>{
  await page.route("https://www.google.com/maps/embed/**",r=>r.fulfill({contentType:"text/html",body:"Panorama fixture"}));
  await page.addInitScript(value=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,text) {
      if (text.includes(value)) throw new DOMException("Blocked","SecurityError");
      set.call(this,name,text);
    };
  },embedKey);
  await open(page);
  await toggle(page,"Street View").click();
  await showWithSavedKey(page);
  await expect(page.getByText("Could not remember key",{exact:true})).toBeVisible();
  await expect(button(page,"Forget key")).toHaveCount(0);
  await button(page,"Close panorama").click();
  await inside(page).click();
  await expect(keyField(page)).toHaveValue("");
  await expect(remember(page)).not.toBeChecked();
});

test("the plan loads a photo once per area and keeps it through zoom, 3D and toggling Aerial",async({page})=>{
  const {tiles}=await sources(page);
  await open(page);
  await toggle(page,"Aerial photo").click();
  const pictures=page.getByTestId("studio-photo-tile");
  await expect(pictures.first()).toBeVisible();
  expect(tiles.every(([z])=>z===19)).toBe(true);
  const loaded=page.getByTestId("studio-photo-layer");
  await expect(loaded).toHaveAttribute("aria-busy","false",{timeout:3000});
  const count=tiles.length;
  expect(new Set(tiles.map(t=>t.join("/"))).size).toBe(count);
  const nav=page.getByRole("group",{name:"Plan navigation"});
  for (let k=0;k<4;k++) {
    await nav.getByTitle("Zoom in",{exact:true}).click();
    expect(await pictures.count()).toBeGreaterThan(0);
  }
  await button(page,"Fit view").click();
  await button(page,"3D").click();
  await button(page,"2D").click();
  await expect(pictures.first()).toBeVisible();
  await toggle(page,"Aerial photo").click();
  await toggle(page,"Aerial photo").click();
  await expect(loaded).toHaveAttribute("aria-busy","false");
  await expect(pictures).toHaveCount(count);
  expect(tiles).toHaveLength(count);
});

test("a long road keeps its overview while the sharp strip loads and while zooming to the car",async({page})=>{
  const {tiles}=await sources(page);
  const long:Layout={...road,nodes:[-2455,0,2455].map((x,i)=>({x,y:0,id:i+1,curve:{kind:"line"}}))};
  await open(page,long);
  let release!:()=>void;
  const wait=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**/api/studio/aerial",async r=>{
    if (r.request().postDataJSON().tile[0]===19) await wait;
    await r.fallback();
  });
  const firstDetail=page.waitForRequest(r=>r.url().endsWith("/api/studio/aerial") && r.postDataJSON().tile[0]===19);
  await toggle(page,"Aerial photo").click();
  await firstDetail;
  const visible=page.getByTestId("studio-photo-tile"), layer=page.getByTestId("studio-photo-layer");
  await expect(visible.first()).toBeVisible();
  await toggle(page,"Reference car").click();
  await button(page,"Centre on reference").click();
  await expect(visible.first()).toBeVisible();
  await expect(layer).toHaveAttribute("aria-busy","true");
  release();
  await expect(layer).toHaveAttribute("aria-busy","false",{timeout:20000});
  const initial=tiles.length;
  expect(new Set(tiles.map(t=>t.join("/"))).size).toBe(initial);
  expect(tiles.filter(t=>t[0]===19).length).toBeGreaterThan(80);
  await page.getByRole("slider",{name:"Reference position"}).press("End");
  await button(page,"Centre on reference").click();
  await expect(visible.first()).toBeVisible();
  await button(page,"Fit view").click();
  await expect(visible).toHaveCount(initial);
  await expect(layer).toHaveAttribute("aria-busy","false");
  expect(tiles).toHaveLength(initial);
});

test("photo suggestions do not change a track until Apply, and a single Undo restores all widths",async({page})=>{
  const {requests}=await sources(page);
  await open(page);
  const before=await saved(page);
  await detect(page).click();
  const edges=page.getByTestId("studio-detected-edges");
  await expect(edges).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(await saved(page)).toEqual(before);
  await expect(page.getByLabel("Protect manual edits")).toBeChecked();
  const unsure=page.getByLabel("Include uncertain widths");
  await expect(unsure).not.toBeChecked();
  await page.getByLabel("Show detected edges").uncheck();
  await expect(edges).toHaveCount(0);
  await page.getByLabel("Show detected edges").check();
  await button(page,"Discard").click();
  await expect(edges).toHaveCount(0);
  expect(await saved(page)).toEqual(before);
  await detect(page).click();
  await expect(edges).toBeVisible();
  await button(page,"Apply").click();
  await expect.poll(async()=>crossSection(await saved(page),0,.125).width).toBeCloseTo(9);
  const applied=await saved(page);
  expect(crossSection(applied,0,.375).width).toBeCloseTo(7);
  expect(crossSection(applied,1,.625).width).toBeCloseTo(9);
  await button(page,"Undo").click();
  await expect.poll(()=>saved(page)).toEqual(before);
});

test("Split starts over on a different imported section and limits width detection to the new stretch",async({page})=>{
  const {requests}=await sources(page);
  await open(page);
  const sections=page.getByTestId("studio-section"), bar=page.getByRole("toolbar",{name:"Selection"});
  const a=await centre(sections.first()), b=await centre(sections.last());
  await page.keyboard.press("c");
  await page.mouse.click(a.x,a.y);
  await page.mouse.click(b.x,b.y);
  await expect(bar).toContainText("Point 4");
  await page.mouse.click(b.x-(b.x-a.x)/4,b.y);
  await expect(bar).toContainText("Section 4");
  const plan=await saved(page);
  expect(plan.nodes.slice(0,-1).every(n=>n.curve.kind==="band")).toBe(true);
  await detect(page).click();
  await expect(page.getByTestId("studio-detected-edges")).toBeVisible();
  expect(requests).toHaveLength(1);
  const rows=requests[0].flat();
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every(r=>r[0]>=plan.nodes[3].x && r[0]<=plan.nodes[4].x)).toBe(true);
});

test("selection limits the photo request, and overriding protection must be intentional",async({page})=>{
  const {requests}=await sources(page);
  await open(page,patchSection(road,0,{width:11}));
  const a=await centre(page.getByTestId("studio-section").first());
  await page.mouse.click(a.x,a.y);
  await detect(page).click();
  await expect(page.getByTestId("studio-detected-edges")).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0].flat().every(r=>r[0]<0)).toBe(true);
  await expect(button(page,"Apply")).toBeDisabled();
  await page.getByLabel("Protect manual edits").uncheck();
  await page.getByLabel("Include uncertain widths").check();
  await button(page,"Apply").click();
  await expect.poll(async()=>crossSection(await saved(page),0,.5).width).toBeCloseTo(9);
  await page.reload();
  await page.getByTestId("nav-studio").click();
  await expect(page.getByLabel("Blueprint name")).toHaveValue(road.name);
  expect(crossSection(await saved(page),0,.5).width).toBeCloseTo(9);
});

test("unlocated tracks still get the car and manual width grips without requesting imagery",async({page})=>{
  const {tiles,requests}=await sources(page);
  await open(page,{...road,geo:undefined});
  for (const name of ["Street View","Aerial photo"]) await expect(toggle(page,name)).toBeDisabled();
  await expect(detect(page)).toBeDisabled();
  const before=await saved(page), a=await centre(page.getByTestId("studio-section").first());
  await page.mouse.click(a.x,a.y);
  const grip=page.getByTestId("studio-width-grip").first(),p=await centre(grip);
  await dragMouse(page,p,{x:p.x,y:p.y-16});
  await expect.poll(async()=>crossSection(await saved(page),0,.5).width).toBeGreaterThan(7.5);
  await button(page,"Undo").click();
  await expect.poll(()=>saved(page)).toEqual(before);
  expect(tiles).toEqual([]);
  expect(requests).toEqual([]);
});

test("inconclusive photos explain how to adjust the width without changing the drawing",async({page})=>{
  await sources(page,true);
  await open(page);
  const before=await saved(page);
  await detect(page).click();
  await expect(page.getByText("No readable road edges", {exact:true})).toBeVisible();
  await expect(page.getByText(/set the width manually/i)).toBeVisible();
  await expect(button(page,"Apply")).toHaveCount(0);
  expect(await saved(page)).toEqual(before);
});

test("review one uncertain reading, skip another and apply just the selected section",async({page})=>{
  await sources(page);
  await open(page);
  await detect(page).click();
  await expect(page.getByTestId("studio-detected-edges")).toBeVisible();
  const first=(await page.getByTestId("studio-section").first().boundingBox())!;
  await page.mouse.click(first.x+first.width*.8,first.y+first.height/2);
  await expect(page.getByRole("button",{name:/4\/4 ·/})).toBeVisible({timeout:2000});
  await page.mouse.click(first.x+first.width*.2,first.y+first.height/2);
  await expect(page.getByRole("button",{name:/1\/4 ·/})).toBeVisible({timeout:2000});
  await page.getByLabel("Use this width").uncheck({timeout:2000});
  await button(page,"Find next uncertain width").click();
  await page.getByLabel("Use this width").check();
  await button(page,"3D").click();
  await expect(page.getByTestId("studio-detected-edges")).toBeVisible();
  await button(page,"Apply").click();
  await expect.poll(async()=>crossSection(await saved(page),0,.375).width).toBeCloseTo(9);
  const now=await saved(page);
  expect(crossSection(now,0,.125).width).toBeCloseTo(7);
  expect(crossSection(now,1,.625).width).toBeCloseTo(7);
});

test("a manual edit while the detector is waiting invalidates the response",async({page})=>{
  await sources(page);
  await open(page);
  let release!:()=>void;
  const waiting=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**/api/studio/widths",async route=>{ await waiting; await route.fallback(); });
  const started=page.waitForRequest("**/api/studio/widths");
  await detect(page).click();
  await started;
  const lane=page.getByLabel("Lane width",{exact:true});
  await lane.fill("5");
  await lane.press("Enter");
  await expect(detect(page)).toBeEnabled();
  release();
  await expect.poll(async()=>(await saved(page)).width).toBe(10);
  await expect(button(page,"Apply")).toHaveCount(0);
  await expect(page.getByTestId("studio-detected-edges")).toHaveCount(0);
});

test("a local proposal stays scoped when deselected and cannot be applied to a transient drag",async({page})=>{
  await sources(page);
  await open(page);
  const first=await centre(page.getByTestId("studio-section").first());
  await page.mouse.click(first.x,first.y);
  await detect(page).click();
  const review=page.getByRole("group",{name:"Detected road widths"});
  await expect(review).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(review.getByText("Section 1",{exact:true})).toBeVisible({timeout:1500});
  await page.mouse.click(first.x,first.y);
  const grip=await centre(page.getByTestId("studio-width-grip").first());
  await page.mouse.move(grip.x,grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x,grip.y-18,{steps:4});
  await expect(review).toHaveCount(0,{timeout:1500});
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(review).toBeVisible();
  await button(page,"Apply").click();
  await expect.poll(async()=>crossSection(await saved(page),0,.125).width).toBeCloseTo(9);
  expect(crossSection(await saved(page),1,.125).width).toBeCloseTo(7);
});

test("the AC export carries only applied measurements and their credits, never the photo, car or proposals",async({page})=>{
  await page.route("https://www.google.com/maps/embed/**",r=>r.fulfill({contentType:"text/html",body:"Panorama fixture"}));
  await sources(page);
  await open(page,{...road,credits:{licenses:["Existing credit"]}});
  const archive=async()=>{
    await button(page,"Export & install").click();
    const install=page.getByRole("switch",{name:"Install directly in Assetto Corsa"});
    if (await install.getAttribute("aria-checked")==="true") await install.click();
    const event=page.waitForEvent("download");
    await button(page,"Download ZIP").click();
    const files=unzipSync(new Uint8Array(await Bun.file(await (await event).path()).arrayBuffer()));
    expect(Object.values(files).some(contents=>Buffer.from(contents.buffer,contents.byteOffset,contents.length).includes(embedKey))).toBe(false);
    const read=(suffix:string)=>Buffer.from(files[Object.keys(files).find(key=>key.endsWith(suffix))!]);
    return {drawing:JSON.parse(read("/data/studio.m2l.json").toString()) as Layout,
      credits:read("/ui/credits.txt").toString(),kn5:read(".kn5")};
  };
  const baseline=await archive();
  await toggle(page,"Reference car").click();
  await toggle(page,"Street View").click();
  await showWithSavedKey(page);
  await button(page,"Close panorama").click();
  await detect(page).click();
  await expect(page.getByTestId("studio-detected-edges")).toBeVisible();
  const preview=await archive();
  expect(preview.kn5.equals(baseline.kn5)).toBe(true);
  expect(preview.drawing).toEqual(baseline.drawing);
  expect(preview.credits).toBe("Existing credit");
  await button(page,"Apply").click();
  const after=await archive();
  expect(after.kn5.equals(baseline.kn5)).toBe(false);
  expect(crossSection(after.drawing,0,.125).width).toBeCloseTo(9);
  expect(crossSection(after.drawing,0,.375).width).toBeCloseTo(7);
  expect(after.credits).toContain("Existing credit");
  expect(after.credits).toContain("basemap.at");
});

test("the 3D focus follows a moving scale car, then releases the camera on Fit",async({page})=>{
  await open(page);
  await toggle(page,"Reference car").click();
  await button(page,"3D").click();
  await button(page,"Centre on reference").click();
  const orange=async()=>{
    const png=await page.getByTestId("studio-preview").locator("canvas").screenshot({
      style:'[data-testid="studio-preview"] svg {visibility:hidden}',
    });
    return page.evaluate(async data=>{
      const bitmap=await createImageBitmap(new Blob([new Uint8Array(data)],{type:"image/png"}));
      const small=document.createElement("canvas");
      small.width=128; small.height=96;
      const ctx=small.getContext("2d")!;
      ctx.drawImage(bitmap,0,0,128,96);
      bitmap.close();
      const pixels=ctx.getImageData(0,0,128,96).data;
      let n=0;
      for (let i=0;i<pixels.length;i+=4) if (pixels[i]>170 && pixels[i+1]>85 && pixels[i+1]<205 && pixels[i+2]<65) n++;
      return n;
    },[...png]);
  };
  await expect.poll(orange,{timeout:3500}).toBeGreaterThan(35);
  await page.getByRole("slider",{name:"Reference position"}).press("End");
  await expect.poll(orange,{timeout:3500}).toBeGreaterThan(35);
  await button(page,"Fit view").click();
  await page.getByRole("slider",{name:"Reference position"}).press("Home");
  await expect.poll(orange,{timeout:3500}).toBeLessThan(30);
});
