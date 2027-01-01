import type {Page} from "@playwright/test";
import {expect, test, button, openSettings} from "./fixtures";
import {blank,add} from "../src/studio/layout";
import {encodeTile} from "../src/studio/measured/map";
import {STORAGE_KEY} from "../src/studio/project";
import {update} from "../src/studio/files/draft";

test.use({contextOptions:{reducedMotion:"reduce"}});
const headers={"Content-Type":"application/x-map2lap-draft"};
const path="/api/studio/draft";
const points=(page:Page)=>page.getByTestId("studio-point");
const title=(page:Page)=>page.getByLabel("Blueprint name");

async function rename(page:Page,name:string) {
  await title(page).fill(name);
  await title(page).press("Enter");
}

async function open(page:Page) {
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await button(page,"2D").click();
  await expect(page.getByTestId("studio-plan")).toBeVisible();
}

async function saved(page:Page) {
  const response=await page.request.get(path,{headers});
  if (response.status()!==200) return null;
  const {origin}=JSON.parse(response.headers()["x-studio-draft"]);
  return {plan:await response.json(),origin};
}

async function draw(page:Page) {
  await button(page,"Points").click();
  const box=(await page.getByTestId("studio-plan").boundingBox())!;
  for (const x of [.3,.5,.7]) await page.mouse.click(box.x+x*box.width,box.y+box.height*.45);
}

async function updateWindow(page:Page) {
  const other=await page.context().newPage();
  await other.route("/api/update",route=>route.fulfill({json:{newer:true,can_install:true,version:"99.0.0"}}));
  await other.route("/api/update/size",route=>route.fulfill({json:{program:100,assets:0}}));
  other.on("dialog",dialog=>dialog.accept());
  await other.goto("/");
  await openSettings(other);
  return {other,install:button(other,"Install 99.0.0")};
}

async function holdFirstUpload(page:Page) {
  await open(page);
  let send!:()=>void;
  const ready=new Promise<void>(ok=>{ send=ok; });
  const writing=page.waitForRequest(r=>r.url().endsWith(path) && r.method()==="POST");
  await page.route(path,async route=>{
    await ready;
    await route.continue();
  },{times:1});
  await rename(page,"In transit");
  await writing;
  return send;
}

async function savedAndAcknowledged(page:Page,name:string) {
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe(name);
  // A GET may see the new draft while its POST response is still on the way.
  await expect.poll(()=>page.evaluate(async()=>(await navigator.locks.query()).held?.some(lock=>lock.name==="map2lap-update"))).toBe(false);
}

for (const partial of [false,true]) test("opening Studio while another window is saving does not submit its recovery copy" +
  (partial ? " without a receipt" : ""),async({page,context})=>{
  const send=await holdFirstUpload(page);
  // Another tab can see the layout before the next storage write publishes its receipt.
  if (partial) await page.evaluate(()=>localStorage.removeItem("map2lap.studio.writing.v1"));
  const other=await context.newPage();
  let copies=0;
  other.on("request",r=>{ if (r.url().endsWith(path) && r.method()==="POST") copies++; });
  await open(other);
  await expect(title(other)).toHaveValue("In transit");
  await rename(page,"Queued");
  send();
  await savedAndAcknowledged(page,"Queued");
  expect(copies).toBe(0);
  await expect(button(other,"Keep both")).toHaveCount(0);
  await rename(other,"My changes");
  await expect(button(other,"Keep both")).toBeVisible();
  expect((await saved(page))?.plan.name).toBe("Queued");
});

test("a save completed during recovery cannot make the reader upload a stale copy",async({page,context})=>{
  const send=await holdFirstUpload(page);
  const other=await context.newPage();
  let resume!:()=>void, read!:()=>void, copies=0;
  const reading=new Promise<void>(ok=>{ read=ok; }), wait=new Promise<void>(ok=>{ resume=ok; });
  await other.exposeFunction("pauseReader",async()=>{ read(); await wait; });
  await other.addInitScript(()=>{
    const locks=navigator.locks, query=locks.query.bind(locks);
    locks.query=async()=>{
      await (window as typeof window & {pauseReader():Promise<void>}).pauseReader();
      return query();
    };
  });
  other.on("request",r=>{ if (r.url().endsWith(path) && r.method()==="POST") copies++; });
  const opened=open(other);
  await reading;
  await rename(page,"Queued");
  send();
  await savedAndAcknowledged(page,"Queued");
  resume();
  await opened;
  await expect(title(other)).toHaveValue("Queued");
  expect(copies).toBe(0);
  await expect(button(other,"Keep both")).toHaveCount(0);
});

test("an update in another window waits for the acknowledgement of the last Studio edit",async({page})=>{
  await open(page);
  const {other,install}=await updateWindow(page);
  let installs=0;
  await other.route("/api/update/install",route=>{
    installs++;
    return route.fulfill({status:409,json:{error:"Update reached the server"}});
  });
  let reply!:()=>void;
  const release=new Promise<void>(ok=>{ reply=ok; });
  await page.route(path,async route=>{
    const response=await route.fetch();
    await release;
    await route.fulfill({response});
  },{times:1});
  await rename(page,"On disk");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("On disk");
  await rename(page,"Queued");
  await install.click();
  await expect(install).toBeEnabled();
  expect(installs).toBe(0);
  await expect(other.getByText(/Finish saving the Track Studio draft/)).toBeVisible();
  reply();
  await savedAndAcknowledged(page,"Queued");
  await expect(button(other,"Keep both")).toHaveCount(0);
  await install.click();
  await expect(other.getByText(/Update reached the server/)).toBeVisible();
  expect(installs).toBe(1);
});

test("a Studio edit made during an update is saved after a failed download",async({page})=>{
  await open(page);
  const {other,install}=await updateWindow(page);
  let finish!:()=>void;
  const done=new Promise<void>(ok=>{ finish=ok; });
  await other.route("/api/update/install",route=>route.fulfill({json:{ok:true}}));
  await other.route("/api/update/progress",async route=>{
    await done;
    await route.fulfill({json:{state:"error",error:"Download interrupted"}});
  });
  const downloading=other.waitForRequest("**/api/update/progress");
  await install.click();
  await downloading;
  let attempted=false;
  await page.route(path,route=>{
    attempted=true;
    return route.fulfill({status:503,json:{error:"Still restarting"}});
  });
  await rename(page,"Drawn while downloading");
  await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).name,STORAGE_KEY)).toBe("Drawn while downloading");
  await page.unroute(path);
  finish();
  await expect(other.getByText(/Download interrupted/)).toBeVisible();
  expect(attempted).toBe(false);
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("Drawn while downloading");
});

test("a window that missed the restart still saves its newer edit before reloading",async({page})=>{
  const {other,install}=await updateWindow(page);
  await other.getByTestId("settings-close").click();
  await open(other);
  await openSettings(other);
  const previous=await (await other.request.get("/api/settings")).json();
  let finish!:()=>void;
  const done=new Promise<void>(ok=>{ finish=ok; });
  await other.route("/api/update/install",route=>route.fulfill({json:{ok:true}}));
  await other.route("/api/update/progress",async route=>{
    await done;
    // A background tab may miss the short "restarting" phase.
    await route.fulfill({json:{state:"idle"}});
  });
  const downloading=other.waitForRequest("**/api/update/progress");
  await install.click();
  await downloading;
  await other.getByTestId("settings-close").click();
  await rename(other,"Newer drawing");
  await expect.poll(()=>other.evaluate(key=>JSON.parse(localStorage.getItem(key)!).name,STORAGE_KEY)).toBe("Newer drawing");
  expect((await saved(other))?.plan.name).not.toBe("Newer drawing");
  await other.route("/api/settings",route=>route.fulfill({json:{...previous,version:"99.0.0"}}));
  finish();
  await expect.poll(async()=>(await saved(other))?.plan.name).toBe("Newer drawing");
  await openSettings(other);
  await expect(other.getByText(/Update installed/)).toBeVisible();
  await expect(install).toHaveCount(0);
});

test("an unsaved drawing survives clearing browser storage, with undo on disk and a binding after Save",async({page})=>{
  await open(page);
  await draw(page);
  await title(page).fill("Ridge");
  await title(page).press("Enter");
  await expect.poll(()=>saved(page)).toMatchObject({plan:{name:"Ridge"},origin:{id:null,clean:false}});
  await button(page,"Undo").click();
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe(blank().name);
  await button(page,"Redo").click();
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("Ridge");
  await page.evaluate(()=>localStorage.clear());
  await open(page);
  await expect(points(page)).toHaveCount(3);
  await button(page,"New blueprint").click();
  await button(page,"Cancel").click();
  await button(page,"Save blueprint").click();
  await expect.poll(async()=>(await saved(page))?.origin.clean).toBe(true);
  const binding=(await saved(page))!.origin.id;
  expect(binding).toMatch(/^[a-f0-9]{32}$/);
  await page.evaluate(()=>localStorage.clear());
  await open(page);
  await title(page).fill("Summit");
  await title(page).press("Enter");
  await button(page,"Save blueprint").click();
  await expect.poll(async()=>(await (await page.request.get("/api/studio/layouts")).json()).saved).toMatchObject([{id:binding,name:"Summit"}]);
  await expect.poll(async()=>(await saved(page))?.origin.clean).toBe(true);
  await button(page,"New blueprint").click();
  await expect(points(page)).toHaveCount(0);
  await expect.poll(async()=>(await saved(page))?.plan.nodes).toEqual([]);
});

test("an existing browser draft migrates without blocking an offline edit or recovery",async({page,context})=>{
  const plan=add({...blank(),name:"Before"},[{x:0,y:0},{x:500,y:0}]);
  await page.addInitScript(([key,value])=>localStorage.setItem(key,value),[STORAGE_KEY,JSON.stringify(plan)]);
  await open(page);
  await expect(title(page)).toHaveValue("Before");
  await expect.poll(async()=>(await saved(page))?.plan).toEqual(plan);
  await context.setOffline(true);
  await title(page).fill("Offline");
  await title(page).press("Enter");
  await expect(page.getByText("Draft not saved on disk")).toBeVisible();
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!).name,STORAGE_KEY)).toBe("Offline");
  await context.setOffline(false);
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("Offline");
  await page.reload();
  await expect(title(page)).toHaveValue("Offline");
});

test("missing ground pictures leave a disk draft intact until the first edit",async({page})=>{
  const ground="4".repeat(64),road="3".repeat(64),resources={ground,road};
  const plan=add({...blank(),name:"Valley",resources},[{x:0,y:0},{x:500,y:0}]);
  const body=await update({plan,note:JSON.stringify({id:null,clean:true,track:null}),revision:"e".repeat(32)},{revision:null});
  await expect(await page.request.post(path,{headers,data:Buffer.from(await body.arrayBuffer())})).toBeOK();
  await page.route("**/api/studio/resources/"+road+"/status",r=>r.fulfill({json:{size:123}}));
  await open(page);
  await expect(title(page)).toHaveValue("Valley");
  await expect(page.getByText("Ground pictures missing")).toBeVisible();
  expect((await saved(page))?.plan.resources).toEqual(resources);
  await rename(page,"New valley");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("New valley");
  expect((await saved(page))?.plan.resources).toEqual({road});
});

test("the newest edit follows a retry even when the previous reply was lost",async({page})=>{
  await open(page);
  let lost=false;
  await page.route(path,async route=>{
    if (lost || route.request().method()!=="POST") return route.continue();
    lost=true;
    await route.fetch();
    await route.abort();
  });
  await title(page).fill("First");
  await title(page).press("Enter");
  await expect(page.getByText("Draft not saved on disk")).toBeVisible();
  await title(page).fill("Last");
  await title(page).press("Enter");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("Last");
  await expect(page.getByText("Draft not saved on disk")).toHaveCount(0);
});

test("the pending edit survives an immediate reload after the preceding edit reached disk",async({page})=>{
  await open(page);
  let onDisk!:()=>void;
  const first=new Promise<void>(resolve=>{onDisk=resolve;});
  let pending=false;
  await page.route(path,async route=>{
    if (pending || route.request().method()!=="POST") return route.continue();
    pending=true;
    const response=await route.fetch();
    expect(response.ok()).toBe(true);
    onDisk();
    // The edit has reached disk, but its acknowledgement never reached the old page.
  });
  await title(page).fill("In transit");
  await title(page).press("Enter");
  await first;
  await title(page).fill("Latest");
  await title(page).press("Enter");
  await page.reload();
  await expect(title(page)).toHaveValue("Latest");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("Latest");
});

function survey() {
  let seed=42;
  const values=Float32Array.from({length:129*129},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)*10);
  const faces=new Uint8Array(128*128).fill(3), edges=new Float32Array(), triangles=new Uint32Array();
  const tiles=Array.from({length:84},(_,index)=>encodeTile({x:128*(index%12),z:128*Math.floor(index/12),step:1,across:128,down:128,values,faces,edges,triangles}));
  const plan=add({...blank(),name:"Survey",heightMap:{tiles}},[{x:0,y:0},{x:500,y:0}]);
  const buffer=Buffer.from(JSON.stringify(plan));
  expect(buffer.length).toBeGreaterThan(5*1024*1024);
  return {buffer,tiles};
}

test("opening a second file offline stops the first reader and needs no installed track",async({page,context})=>{
  await open(page);
  // Hold just the first file. The next click must be able to supersede its read.
  await page.evaluate(()=>{
    let held:Worker|undefined;
    Worker.prototype.postMessage=new Proxy(Worker.prototype.postMessage,{apply(send,worker,args){
      if (!held && args[0] instanceof Blob) {
        held=worker;
        document.body.dataset.reader="waiting";
        return;
      }
      return Reflect.apply(send,worker,args);
    }});
    Worker.prototype.terminate=new Proxy(Worker.prototype.terminate,{apply(stop,worker,args){
      if (held===worker) document.body.dataset.reader="stopped";
      return Reflect.apply(stop,worker,args);
    }});
  });
  const choose=(buffer:Buffer)=>page.getByTestId("studio-file").setInputFiles({name:"drawing.m2l.json",mimeType:"application/json",buffer});
  await context.setOffline(true);
  await choose(Buffer.from(JSON.stringify({...blank(),name:"Earlier"})+" ".repeat(1024*1024)));
  await expect(page.locator("body")).toHaveAttribute("data-reader","waiting");
  await choose(survey().buffer);
  await expect(page.locator("body")).toHaveAttribute("data-reader","stopped");
  await expect(title(page)).toHaveValue("Survey");
  await expect(points(page)).toHaveCount(2);
  await expect(page.getByText("Could not open blueprint")).toHaveCount(0);
});

test("a survey larger than browser storage survives a reload, a rename sends only changed rows",async({page})=>{
  const {buffer,tiles}=survey();
  const uploads:number[]=[];
  page.on("request",request=>{
    if (request.method()==="POST" && request.url().endsWith(path)) uploads.push(request.postDataBuffer()?.length ?? 0);
  });
  await open(page);
  const done=page.waitForResponse(r=>r.request().method()==="POST" && r.url().endsWith(path));
  await page.getByTestId("studio-file").setInputFiles({name:"survey.m2l.json",mimeType:"application/json",buffer});
  expect((await done).ok()).toBe(true);
  await expect(title(page)).toHaveValue("Survey");
  expect(await page.evaluate(k=>localStorage.getItem(k),STORAGE_KEY)).toBeNull();
  const rename=page.waitForResponse(r=>r.request().method()==="POST" && r.url().endsWith(path));
  await title(page).fill("Summit");
  await title(page).press("Enter");
  expect((await rename).ok()).toBe(true);
  expect(uploads[0]).toBeGreaterThan(buffer.length);
  expect(uploads[1]).toBeLessThan(1024);
  const restored=(await saved(page))?.plan;
  expect(restored?.name).toBe("Summit");
  expect(restored?.heightMap.tiles).toEqual(tiles);
  await page.evaluate(()=>localStorage.clear());
  await open(page);
  await expect(title(page)).toHaveValue("Summit");
  await expect(points(page)).toHaveCount(2);
});

test("a complete but unreadable draft is backed up when the next drawing is saved", async({page})=>{
  const plan={...blank(),name:"Broken survey",heightMap:{tiles:["bad".repeat(100000)]}};
  const revision="2".repeat(32), note=JSON.stringify({id:null,clean:false});
  const payload=await update({plan,revision,note},{revision:null});
  expect((await page.request.post(path,{headers,data:await payload.text()})).ok()).toBe(true);
  await open(page);
  expect((await saved(page))?.plan.name).toBe("Broken survey");
  await rename(page,"New drawing");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("New drawing");
  await expect(page.getByText(/library\/studio-draft-.*\.m2l\.json/)).toBeVisible();
  await page.evaluate(()=>localStorage.clear());
  await open(page);
  await expect(title(page)).toHaveValue("New drawing");
  await rename(page,"Second edit");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("Second edit");
});

test("conflicting windows keep both drawings only after confirmation and include the latest edit", async({page,context})=>{
  await open(page);
  const other=await context.newPage();
  await open(other);
  await rename(other,"Other window");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("Other window");
  let posts=0;
  page.on("request",r=>{ if(r.method()==="POST" && r.url().endsWith(path)) posts++; });
  await rename(page,"My drawing");
  const both=button(page,"Keep both");
  await expect(both).toBeVisible();
  await rename(page,"My latest");
  await page.evaluate(()=>window.dispatchEvent(new Event("online")));
  expect((await saved(page))?.plan.name).toBe("Other window");
  expect(posts).toBe(1);
  // Two close clicks must never attempt a second replacement with no edit to upload.
  await both.evaluate((element:HTMLButtonElement)=>{ element.click(); element.click(); });
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("My latest");
  await expect(page.getByText(/library\/studio-draft-.*\.m2l\.json/)).toBeVisible();
  await rename(page,"My next edit");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("My next edit");
  await other.close();
});

test("a failed read cannot mark another window's valid drawing as unreadable",async({page})=>{
  const plan={...blank(),name:"Did not reach the browser"};
  const revision="2".repeat(32), note=JSON.stringify({id:null,clean:false});
  const payload=await update({plan,revision,note},{revision:null});
  expect((await page.request.post(path,{headers,data:await payload.text()})).ok()).toBe(true);
  await page.route(path,route=>route.abort(),{times:1});
  await open(page);
  await rename(page,"Drawn offline");
  await expect(button(page,"Keep both")).toBeVisible();
  expect((await saved(page))?.plan.name).toBe(plan.name);
});

test("identical drawings in two windows resume autosave without overwriting a different revision", async({page,context})=>{
  await open(page);
  const other=await context.newPage();
  await open(other);
  await rename(other,"Identical");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("Identical");
  const conflict=page.waitForResponse(r=>r.url().endsWith(path) && r.status()===409);
  await rename(page,"Identical");
  await conflict;
  await rename(page,"Next");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("Next");
  await expect(button(page,"Keep both")).toHaveCount(0);
  await other.close();
});

test("a large conflicting draft asks again if the other window edited during the choice", async({page,context})=>{
  await open(page);
  const other=await context.newPage();
  await open(other);
  await rename(other,"First");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("First");
  const {buffer}=survey();
  await page.getByTestId("studio-file").setInputFiles({name:"survey.m2l.json",mimeType:"application/json",buffer});
  const both=button(page,"Keep both");
  await expect(both).toBeVisible();
  await rename(other,"Second");
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("Second");
  const refused=page.waitForResponse(r=>r.url().endsWith(path) && r.status()===409);
  await both.click();
  await refused;
  expect((await saved(page))?.plan.name).toBe("Second");
  await expect(both).toBeVisible();
  await both.click();
  await expect.poll(async()=>(await saved(page))?.plan.name).toBe("Survey");
  await other.close();
});

for (const from of ["browser","disk"]) test("a missing original keeps the "+from+" draft through the next edit",async({page})=>{
  const plan={...add({...blank(),name:"Linked road"},[{x:0,y:0},{x:500,y:0}]),land:{track:"hill",road:"3/ab"}};
  if (from==="disk") {
    const body=await update({plan,note:JSON.stringify({id:null,clean:true,track:"hill"}),revision:"e".repeat(32)},{revision:null});
    await expect(await page.request.post(path,{headers,data:Buffer.from(await body.arrayBuffer())})).toBeOK();
  } else {
    await page.addInitScript(([key,value])=>localStorage.setItem(key,value),[STORAGE_KEY,JSON.stringify(plan)]);
  }
  await page.route("**/api/studio/track/hill",route=>route.fulfill({json:{objects:{},files:[]}}));
  await open(page);
  await expect(page.getByText(/original build.*hill/i)).toBeVisible({timeout:3000});
  await expect(title(page)).toHaveValue(blank().name);
  if (from==="disk") expect((await saved(page))?.plan).toEqual(plan);
  else expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),STORAGE_KEY)).toEqual(plan);
  await rename(page,"New drawing");
  await expect(page.getByText("Previous draft kept")).toBeVisible();
  await expect.poll(async()=>await saved(page)).toMatchObject({plan:{name:"New drawing"},origin:{id:null,track:null}});
});
