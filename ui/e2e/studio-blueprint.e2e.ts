import type {Page} from "@playwright/test";
import {button,expect,test} from "./fixtures";
import type {Layout} from "../src/studio/layout";
import {STORAGE_KEY} from "../src/studio/project";

test.use({contextOptions:{reducedMotion:"reduce"}});

test("an installed road opens in Layout and its Blueprint never reads the source again",async({page,backend})=>{
  await backend.post("/__test/rebuild",{name:"alpha",title:"Alpha Test",asphalt:true,trees:false,house:true});
  await page.goto("/");
  await page.getByTestId("nav-my-tracks").click();
  // The provisional road already has the title. Opening only ends when the
  // complete drawing and its first undo step have committed together.
  await page.evaluate(()=>{
    let opening=false;
    const observer=new MutationObserver(()=>{
      if (document.body.textContent?.includes("Opening track")) opening=true;
      else if (opening) {
        const undo=document.querySelector<HTMLButtonElement>('button[aria-label="Undo"]');
        document.body.dataset.opened=undo && !undo.disabled ? "editable" : "preview";
        observer.disconnect();
      }
    });
    observer.observe(document.body,{childList:true,subtree:true});
  });
  await page.getByTestId("my-tracks-studio").click();
  await expect(page.locator("body")).toHaveAttribute("data-opened","editable");
  const plan=()=>page.evaluate(async()=>{
    const response=await fetch("/api/studio/draft",{headers:{"Content-Type":"application/x-map2lap-draft"}});
    return (response.status===204 ? {} : await response.json()) as Layout;
  });
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(page.getByLabel("Blueprint name")).toHaveValue("Alpha Test");
  await expect.poll(async()=>!!(await plan()).heightMap?.tiles.length).toBe(true);
  expect(await plan()).not.toHaveProperty("land");
  expect((await plan()).resources?.scenery).toMatch(/^[a-f0-9]{64}$/);
  await expect(page.getByRole("tab",{name:"Layout",exact:true})).toHaveAttribute("aria-selected","true");
  await expect(page.getByRole("switch",{name:"Terrain",exact:true})).toHaveAttribute("aria-checked","false");
  const reads:string[]=[];
  await page.route("**/api/studio/track/alpha**",route=>{ reads.push(route.request().url());return route.abort(); });
  await page.reload();
  await page.getByTestId("nav-studio").click();
  await expect(page.getByLabel("Blueprint name")).toHaveValue("Alpha Test");
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await expect.poll(async()=>Number(await canvas.getAttribute("data-instances"))).toBeGreaterThan(0);
  await button(page,"Ridges").click();
  await expect.poll(async()=>(await plan()).terrain?.form).toBe("ridges");
  await button(page,"Undo").click();
  await expect.poll(async()=>(await plan()).terrain?.form).toBeUndefined();
  expect(reads).toEqual([]);
});

async function olderBlueprint(page:Page) {
  const url="/api/studio/track/alpha", {files}=await (await page.request.get(url)).json();
  const read=(name:string)=>files.find((p:{path:string})=>p.path===name);
  const route=read("data/map2lap_route.txt"),kn=read("alpha.kn5");
  const body=await (await page.request.get(url+"/file?path="+encodeURIComponent(route.path)+"&r="+route.revision+"&from=0&to="+route.size)).text();
  let hash=0x811c9dc5;
  for (let i=0;i<body.length;i++) hash=Math.imul(hash^body.charCodeAt(i),0x01000193);
  const drawing={version:1,name:"My edits",closed:false,width:9,nextId:3,levels:[{node:1,t:0,h:18}],
    nodes:[{id:1,x:0,y:0,curve:{kind:"auto"}},{id:2,x:101,y:2,curve:{kind:"auto"}}]};
  const plan={...drawing,land:{track:"alpha",road:kn.size+"/"+(hash>>>0).toString(16)}};
  return {drawing,plan};
}

test("a converted browser draft keeps the only copy of the old drawing until disk confirms the upload",async({page,backend})=>{
  await backend.post("/__test/rebuild",{name:"alpha",title:"Alpha Test",asphalt:true,trees:false,house:true});
  const {drawing,plan}=await olderBlueprint(page);
  await page.addInitScript(([key,value])=>localStorage.setItem(key,value),[STORAGE_KEY,JSON.stringify(plan)]);
  const path="**/api/studio/draft";
  await page.route(path,r=>r.request().method()==="POST" ? r.fulfill({status:503,json:{error:"Offline"}}) : r.continue());
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await expect(page.getByLabel("Blueprint name")).toHaveValue(drawing.name);
  await expect(page.getByText("Draft not saved on disk")).toBeVisible();
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k) ?? "null"),STORAGE_KEY)).toEqual(plan);
  await page.unroute(path);
  await button(page,"Retry").click();
  await expect(page.getByText("Previous draft kept")).toBeVisible();
  const stored=await (await page.request.get("/api/studio/draft",{headers:{"Content-Type":"application/x-map2lap-draft"}})).json();
  expect(stored).toMatchObject(drawing);
  expect(stored.heightMap?.tiles.length).toBeGreaterThan(0);
  expect(stored).not.toHaveProperty("land");
});

test("an older blueprint reads its original once, keeps edits and reopens without the installation",async({page,backend})=>{
  await backend.post("/__test/rebuild",{name:"alpha",title:"Alpha Test",asphalt:true,trees:false,house:true});
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  const {drawing,plan}=await olderBlueprint(page);
  await page.getByTestId("studio-file").setInputFiles({name:"old.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  const saved=async()=>{
    const response=await page.request.get("/api/studio/draft",{headers:{"Content-Type":"application/x-map2lap-draft"}});
    return response.status()===204 ? {} : response.json();
  };
  await expect(page.getByLabel("Blueprint name")).toHaveValue(drawing.name);
  await expect.poll(async()=>!!(await saved()).heightMap?.tiles.length,{timeout:3000}).toBe(true);
  expect(await saved()).toMatchObject(drawing);
  expect(await saved()).not.toHaveProperty("land");
  expect((await saved()).resources?.scenery).toMatch(/^[a-f0-9]{64}$/);
  const reads:string[]=[];
  await page.route("**/api/studio/track/alpha**",r=>{reads.push(r.request().url());return r.abort();});
  await page.reload();
  await page.getByTestId("nav-studio").click();
  await expect(page.getByLabel("Blueprint name")).toHaveValue(drawing.name);
  await expect(page.getByText("Ground pictures missing")).toHaveCount(0);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await expect(page.getByTestId("studio-preview").locator("canvas")).toHaveAttribute("data-terrain","ready");
  expect(reads).toEqual([]);
});

test("failed resource storage releases the unfinished preview and retry claims only its own worker",async({page,backend})=>{
  await backend.post("/__test/rebuild",{name:"alpha",title:"Alpha Test",asphalt:true,trees:false,house:true});
  await page.addInitScript(()=>{
    const preparing=new WeakSet<Worker>();
    const note=(event:string)=>{ document.body.dataset.preparing=(document.body.dataset.preparing ?? "")+event; };
    Worker.prototype.postMessage=new Proxy(Worker.prototype.postMessage,{apply(send,worker,args){
      if (args[0]?.prepare instanceof MessagePort) { preparing.add(worker); note("start "); }
      if (args[0]?.heightMap && preparing.delete(worker)) note("used");
      return Reflect.apply(send,worker,args);
    }});
    Worker.prototype.terminate=new Proxy(Worker.prototype.terminate,{apply(stop,worker,args){
      if (preparing.delete(worker)) note("stopped ");
      return Reflect.apply(stop,worker,args);
    }});
  });
  await page.route("**/api/studio/resources",r=>r.fulfill({status:503,json:{error:"Disk full"}}),{times:1});
  await page.goto("/");
  await page.getByTestId("nav-my-tracks").click();
  await page.getByTestId("my-tracks-studio").click();
  await expect(page.getByText("Could not open track")).toBeVisible();
  expect(await page.locator("body").getAttribute("data-preparing")).toBe("start stopped ");
  // Pause the final write so Design is chosen on the provisional road, even
  // on machines that would otherwise finish the entire read before the click.
  const path="**/api/studio/resources",design=page.getByRole("tab",{name:"Design",exact:true});
  let resume!:()=>void;
  const wait=new Promise<void>(ok=>{ resume=ok; });
  await page.route(path,async request=>{ await wait; await request.continue(); },{times:1});
  const pending=page.waitForRequest(path);
  await button(page,"Try again").click();
  await pending;
  try {
    await expect(page.getByLabel("Blueprint name")).toHaveValue("Alpha Test");
    await design.click();
    await expect(design).toHaveAttribute("aria-selected","true");
  } finally { resume(); }
  await expect(page.getByText("Opening track",{exact:true})).toHaveCount(0);
  await expect(design).toHaveAttribute("aria-selected","true");
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await expect.poll(async()=>Number(await canvas.getAttribute("data-instances"))).toBeGreaterThan(0);
  expect(await page.locator("body").getAttribute("data-preparing")).toBe("start stopped start used");
});
