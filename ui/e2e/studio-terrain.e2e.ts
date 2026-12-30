import {button,centre,expect,test} from "./fixtures";
import {watchNet} from "./studioNet";
import {worldDefaults} from "../src/studio/landscape";
import {add,blank,type Layout} from "../src/studio/layout";
import {STORAGE_KEY} from "../src/studio/project";
import {encodeTile} from "../src/studio/measured/map";
import {addObjects} from "../src/studio/objects/objects";
import {unzipSync} from "fflate";
import type {Page} from "@playwright/test";

// The land takes its place at once. Its way into sight has a test of its own.
test.use({contextOptions:{reducedMotion:"reduce"}});

for (const stop of ["commit","escape","completed"]) test("a hidden first cut stops at the first road movement and recovers after "+stop,async({page})=>{
  // A slow first cut can answer on either side of pointerup or have already finished.
  await page.addInitScript(complete=>{
    let jobs=0,stops=0,replies=0;
    Worker.prototype.postMessage=new Proxy(Worker.prototype.postMessage,{apply(send,worker,args){
      const body=document.body?.dataset;
      if (args[0]?.cancelTerrain) {
        body.cutStops=String(++stops);
        if (complete) return;
      }
      if (args[0]?.settings && "heightMap" in args[0]) {
        body.cutJobs=String(++jobs);
        if (jobs===1) {
          worker.addEventListener("message",({data}:MessageEvent)=>{
            if (data?.skipped) body.cutSkipped="yes";
            if (data?.positions) body.cutResults=String(++replies);
          });
          window.addEventListener("deliverFirst",()=>Reflect.apply(send,worker,args),{once:true});
          return;
        }
      }
      return Reflect.apply(send,worker,args);
    }});
  },stop==="completed");
  const plan=add({...blank(),name:"Changing road"},[{x:-90,y:0},{x:0,y:0},{x:90,y:0}]);
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await page.getByTestId("studio-file").setInputFiles({name:"road.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue(plan.name);
  const canvas=page.getByTestId("studio-preview").locator("canvas"),body=page.locator("body");
  await expect(body).toHaveAttribute("data-cut-jobs","1");
  const node=page.getByTestId("studio-marks").locator('[data-node="1"]'), start=await centre(node);
  await page.mouse.click(start.x,start.y);
  await expect(body).not.toHaveAttribute("data-cut-stops",/./);
  await page.mouse.down();
  await page.mouse.move(start.x,start.y+25,{steps:5});
  await expect(body).toHaveAttribute("data-cut-stops","1",{timeout:2000});
  await expect(body).toHaveAttribute("data-cut-jobs","1");
  const deliver=()=>page.evaluate(()=>window.dispatchEvent(new Event("deliverFirst")));
  if (stop!=="escape") {
    await deliver();
    if (stop==="completed") await expect(body).toHaveAttribute("data-cut-results","1");
    else await expect(body).toHaveAttribute("data-cut-skipped","yes");
    await expect(body).toHaveAttribute("data-cut-jobs","1");
  }
  if (stop!=="commit") await page.keyboard.press("Escape");
  await page.mouse.up();
  // Design can refit the camera. Check the road in Layout before switching.
  await expect.poll(async()=>{
    const end=await centre(node);
    return Math.hypot(end.x-start.x,end.y-start.y)>5;
  }).toBe(stop==="commit");
  if (stop==="escape") await deliver();
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await expect(body).toHaveAttribute("data-cut-results","1");
});

for (const kind of ["drawn","measured"]) test("Layout prepares the "+kind+" land once and keeps its GPU buffers between visits",async ({page})=>{
  // Count complete landscapes, not jobs to place objects. Hold back the terrain job after a drag so the next switch crosses it.
  await page.addInitScript(()=>{
    const uploads=new WeakSet<Float32Array>();
    let jobs=0,results=0,buffers=0;
    const workers=new WeakSet<Worker>();
    Worker.prototype.postMessage=new Proxy(Worker.prototype.postMessage,{apply(send,worker,args){
      if (!args[0]?.settings || !("heightMap" in args[0])) return Reflect.apply(send,worker,args);
      if (!workers.has(worker)) {
        workers.add(worker);
        worker.addEventListener("message",({data}:MessageEvent)=>{
          if (!data?.positions) return;
          uploads.add(data.positions);
          document.body.dataset.landResults=String(++results);
        });
      }
      document.body.dataset.landJobs=String(++jobs);
      if (jobs===2 || jobs===3) window.addEventListener("release",()=>Reflect.apply(send,worker,args),{once:true});
      else return Reflect.apply(send,worker,args);
    }});
    const gl=WebGL2RenderingContext.prototype;
    gl.bufferData=new Proxy(gl.bufferData,{apply(send,ctx,args){
      if (uploads.has(args[1])) document.body.dataset.landUploads=String(++buffers);
      return Reflect.apply(send,ctx,args);
    }});
  });
  const tile=encodeTile({x:-100,z:-30,step:2,across:100,down:30,values:new Float32Array(101*31),
    faces:new Uint8Array(3000).fill(3),edges:new Float32Array(),triangles:new Uint32Array()});
  const plan=add({...blank(),name:kind,heightMap:kind==="measured" ? {tiles:[tile]} : undefined},[{x:-90,y:0},{x:0,y:0},{x:90,y:0}]);
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await page.getByTestId("studio-file").setInputFiles({name:"land.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue(kind);
  const canvas=page.getByTestId("studio-preview").locator("canvas"), body=page.locator("body");
  const tab=(name:string)=>page.getByRole("tab",{name,exact:true}).click();
  const terrain=page.getByRole("switch",{name:"Terrain",exact:true});
  const ready=async (count:string,jobs=count)=>{
    await expect(canvas).toHaveAttribute("data-terrain","ready");
    await expect(body).toHaveAttribute("data-land-uploads",count);
    await expect(body).toHaveAttribute("data-land-jobs",jobs);
  };
  await expect(terrain).not.toBeChecked();
  await expect(body).toHaveAttribute("data-land-results","1");
  await expect(canvas).not.toHaveAttribute("data-terrain",/./);
  await tab("Design");
  await ready("1");
  await tab("Layout");
  await button(page,"2D").click();
  await terrain.click();
  await ready("1");
  await terrain.click();
  await button(page,"3D").click();
  const node=page.getByTestId("studio-marks").locator('[data-node="1"]'), start=await centre(node);
  await page.mouse.move(start.x,start.y);
  await page.mouse.down();
  await page.mouse.move(start.x,start.y+25,{steps:5});
  await expect(body).toHaveAttribute("data-land-jobs","1");
  await page.mouse.up();
  await expect(body).toHaveAttribute("data-land-jobs","2");
  await tab("Design");
  await expect(canvas).toHaveAttribute("data-terrain","pending");
  await tab("Layout");
  await tab("Design");
  await page.evaluate(()=>window.dispatchEvent(new Event("release")));
  await ready("2");
  await tab("Layout");
  // A new edit before the previous preparation starts must not produce two complete landscapes.
  await button(page,"Undo").click();
  await expect(body).toHaveAttribute("data-land-jobs","3");
  await button(page,"Redo").click();
  await page.evaluate(()=>window.dispatchEvent(new Event("release")));
  await tab("Design");
  await ready("3","4");
  await expect(body).toHaveAttribute("data-land-results","3");
  await tab("Layout");
  await button(page,"Undo").click();
  await expect(body).toHaveAttribute("data-land-results","4");
  await tab("Design");
  await ready("4","5");
});

test("the Blueprint height map reaches WebGL and a width edit clips it until Undo",async({page})=>{
  // Look for two distinct XYZ samples in the actual position buffer, after the worker and the renderer.
  await page.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype,put=gl.bufferData;
    gl.bufferData=new Proxy(put,{apply(target,ctx,args){
      const positions=args[1];
      if (args[0]===ctx.ARRAY_BUFFER && positions instanceof Float32Array && positions.length%3===0) {
        let close=false,far=false;
        for (let k=0;k<positions.length;k+=3) if (positions[k]===48 && positions[k+1]===21.375) {
          if (positions[k+2]===18) close=true;
          if (positions[k+2]===165) far=true;
        }
        if (close) document.body.dataset.samples=far ? "both" : "near";
      }
      return Reflect.apply(target,ctx,args);
    }});
  });
  const tiles=[18,165].map(z=>encodeTile({x:48,z,step:2,across:8,down:8,values:new Float32Array(81).fill(21.375),
    faces:new Uint8Array(64).fill(3),edges:new Float32Array(),triangles:new Uint32Array()}));
  const plan=add({...blank(),name:"Ridges",heightMap:{tiles}},[{x:0,y:0},{x:120,y:0}]);
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await page.getByTestId("studio-file").setInputFiles({name:"measured.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue(plan.name);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  const body=page.locator("body");
  await expect(body).toHaveAttribute("data-samples","both");
  const width=page.getByLabel("Terrain width",{exact:true});
  // The far shore ends at Z=181, measured from the five metre half-width.
  await expect(width).toHaveValue("176");
  await expect(page.getByLabel("Adjust terrain width")).toHaveValue("176");
  await expect(width).toHaveAttribute("max","176");
  await width.fill("120");
  await width.press("Enter");
  await expect(body).toHaveAttribute("data-samples","near");
  await button(page,"Undo").click();
  await expect(body).toHaveAttribute("data-samples","both");
  await expect(width).toHaveValue("176");
  await width.fill("45");
  await width.press("Enter");
  await expect(body).toHaveAttribute("data-samples","near");
  await width.fill("176");
  await width.press("Enter");
  await expect(body).toHaveAttribute("data-samples","both");
});

test("only changing Terrain width sets a boundary and Undo removes it",async({page})=>{
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  const plan=add({...blank(),name:"Hills"},[{x:0,y:0},{x:120,y:0}]);
  await page.getByTestId("studio-file").setInputFiles({name:"hills.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue(plan.name);
  const design=page.getByRole("tab",{name:"Design",exact:true});
  await design.click();
  const width=page.getByLabel("Terrain width",{exact:true});
  const terrain=()=>page.evaluate(key=>(JSON.parse(localStorage.getItem(key)!) as Layout).terrain,STORAGE_KEY);
  await expect(width).toHaveAttribute("max","2000");
  await expect(page.getByLabel("Adjust terrain width")).toHaveAttribute("max","2000");
  await button(page,"Ridges").click();
  const before=await terrain();
  expect(before).toMatchObject({form:"ridges",width:120});
  expect(before).not.toHaveProperty("widthEdited");
  await width.fill("2000");
  await width.press("Enter");
  await expect.poll(terrain).toMatchObject({width:2000,widthEdited:true});
  await button(page,"Undo").click();
  await expect.poll(terrain).toEqual(before);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await button(page,"Alpine").click();
  await button(page,"Generate terrain").click();
  await design.click();
  await expect(width).toHaveAttribute("max","2000");
  await width.fill("750");
  await width.press("Enter");
  await expect(width).toHaveValue("750");
  expect(await terrain()).toEqual(before);
});

for(const world of ["alien","desert","ice","jungle","lava","ocean"] as const) {
  test("generated "+world+" with a narrow and a gravel shoulder exports to both formats",async ({page})=>{
    test.slow();
    await page.goto("/");
    await page.getByTestId("nav-studio").click();
    await button(page,"2D").click();
    const plan:Layout=add({...blank(),width:12,name:"Kerbs",fastDesign:{world,seed:1,density:0,roadside:true,
      generated:{...worldDefaults(world),width:250}}},[{x:0,y:0},{x:500,y:0}]);
    plan.nodes[0].edges={left:{kerb:true,shoulder:.3},right:{kerb:true,shoulder:2,shoulderSurface:"gravel"}};
    await page.getByTestId("studio-file").setInputFiles({name:"kerbs.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
    await expect(page.getByLabel("Blueprint name")).toHaveValue("Kerbs");
    await page.context().setOffline(true);
    await button(page,"Export & install").click();
    await button(page,/Blender/).click();
    const glb=page.waitForEvent("download");
    await button(page,"Download GLB").click();
    const bytes=await Bun.file(await (await glb).path()).arrayBuffer();
    const head=new DataView(bytes);
    expect(head.getUint32(0,true)).toBe(0x46546c67);
    expect(head.getUint32(8,true)).toBe(bytes.byteLength);
    const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,head.getUint32(12,true))));
    expect(doc.images.length).toBeGreaterThan(0);
    await button(page,"Export & install").click();
    await button(page,/Assetto Corsa/).click();
    await page.getByRole("switch",{name:"Install directly in Assetto Corsa"}).click();
    const zip=page.waitForEvent("download");
    await button(page,"Download ZIP").click();
    const data=Buffer.from(await Bun.file(await (await zip).path()).arrayBuffer());
    const files=unzipSync(data);
    const root="content/tracks/m2l_studio_kerbs/";
    expect(Buffer.from(files[root+"m2l_studio_kerbs.kn5"]).includes("1KERB_")).toBe(true);
    expect(JSON.parse(new TextDecoder().decode(files[root+"data/studio.m2l.json"]))).toEqual(plan);
    await page.context().setOffline(false);
    const result=await page.request.post("/api/studio/install",{data,headers:{"Content-Type":"application/zip"}});
    expect(await result.json()).toMatchObject({name:"m2l_studio_kerbs"});
    expect(result.ok()).toBe(true);
  });
}

test("the ring of a brush lies on the shoulders as it does on the road and the land",async ({page})=>{
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  const plan:Layout=add({...blank(),name:"Ring",fastDesign:{world:"touge",seed:1,density:0,roadside:true,
    generated:{...worldDefaults("touge"),width:250,relief:200}}},[{x:0,y:0},{x:60,y:0}]);
  // High above zero, where a point without ground would fall to.
  plan.levels=[{node:plan.nodes[0].id,t:0,h:20}];
  plan.nodes[0].edges={left:{shoulder:2},right:{shoulder:2}};
  await page.getByTestId("studio-file").setInputFiles({name:"ring.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue("Ring");
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await expect(page.getByTestId("studio-preview").locator("canvas")).toHaveAttribute("data-terrain","ready",{timeout:20000});
  await button(page,"Delete brush").click();
  const size=page.getByLabel("Delete brush size",{exact:true}),ring=page.getByTestId("studio-delete-ring").filter({visible:true});
  // As wide as the road and both shoulders.
  await size.fill("20");
  await size.press("Enter");
  const box=(await page.getByTestId("studio-preview").locator("canvas").boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2+16);
  await expect(ring).toHaveCount(1);
  const points=(await ring.getAttribute("points"))!.trim().split(/\s+/).map(p=>p.split(",").map(Number));
  const steps=points.map(([x,y],i)=>{ const [u,v]=points.at(i-1)!; return Math.hypot(x-u,y-v); }).sort((a,b)=>a-b);
  // Even seen from the side, neighbouring points of a circle of 48 lie about equally far apart.
  expect(steps.at(-1)!/steps[24]).toBeLessThan(3);
  await size.fill("99");
  await size.press("Enter");
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2+16);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0,-100);
  await page.keyboard.up("Control");
  await expect(size).toHaveValue("100");
});

test("night preview works with a hand-placed lamp and stays selected after hiding terrain or switching to 2D",async ({page})=>{
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  const road=add({...blank(),name:"Lamp"},[{x:-35,y:0},{x:35,y:0}]);
  const plan=addObjects(road,{id:"sodium",name:"Street lamp"},[{x:0,y:6,turn:0,raise:0,scale:1}])!;
  await page.getByTestId("studio-file").setInputFiles({name:"lamp.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue("Lamp");
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  const terrain=page.getByRole("switch",{name:"Terrain",exact:true}),night=page.getByRole("switch",{name:"Night preview"});
  await expect(night).toBeDisabled();
  await terrain.click();
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await expect(night).toBeEnabled();
  await night.click();
  await expect(canvas).toHaveAttribute("data-night","true");
  await expect(canvas).toHaveAttribute("data-objects","1");
  await terrain.click();
  await expect(night).toBeDisabled();
  await expect(night).not.toBeChecked();
  await expect(canvas).toHaveAttribute("data-night","false");
  await terrain.click();
  await expect(night).toBeChecked();
  await expect(canvas).toHaveAttribute("data-night","true");
  await button(page,"2D").click();
  await expect(night).toBeDisabled();
  await expect(night).not.toBeChecked();
  await button(page,"3D").click();
  await expect(night).toBeChecked();
  await expect(canvas).toHaveAttribute("data-night","true");
  await night.click();
  await expect(canvas).toHaveAttribute("data-night","false");
});

/** The mean red, green and blue of the middle of the view, which shows the land with its road. */
async function landColour(page:Page) {
  const shot=await page.getByTestId("studio-preview").locator("canvas").screenshot();
  return page.evaluate(async base64=>{
    const image=await createImageBitmap(await (await fetch("data:image/png;base64,"+base64)).blob());
    const copy=new OffscreenCanvas(image.width,image.height), c=copy.getContext("2d")!;
    c.drawImage(image,0,0);
    const {data}=c.getImageData(Math.floor(.35*image.width),Math.floor(.42*image.height),Math.floor(.3*image.width),Math.floor(.2*image.height)), sum=[0,0,0];
    for (let i=0;i<data.length;i++) if (i%4<3) sum[i%4]+=4*data[i]/data.length;
    return sum;
  },shot.toString("base64"));
}

test("the season changes the land in the 3D view, belongs to the blueprint and is off on a planet",async ({page})=>{
  const errors:string[]=[];
  page.on("console",m=>{ if (/GL_INVALID_|Shader Error/.test(m.text())) errors.push(m.text()); });
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  const plan=add({...blank(),name:"Meadow"},[{x:-200,y:0},{x:200,y:0}]);
  await page.getByTestId("studio-file").setInputFiles({name:"meadow.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue("Meadow");
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  const canvas=page.getByTestId("studio-preview").locator("canvas"), season=page.getByRole("group",{name:"Season",exact:true});
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  await expect(season.getByRole("button",{name:"Summer"})).toHaveAttribute("aria-pressed","true");
  const summer=await landColour(page);
  await season.getByRole("button",{name:"Winter"}).click();
  await expect(canvas).toHaveAttribute("data-season","winter");
  await expect(season.getByRole("button",{name:"Winter"})).toHaveAttribute("aria-pressed","true");
  await expect.poll(async()=>Math.min(...await landColour(page))).toBeGreaterThan(Math.max(...summer)+30);
  await season.getByRole("button",{name:"Autumn"}).click();
  await expect(canvas).toHaveAttribute("data-season","autumn");
  // Less green against red than in summer.
  await expect.poll(async()=>{ const [r,g]=await landColour(page); return g/r; }).toBeLessThan(summer[1]/summer[0]-.05);
  await button(page,"Undo").click();
  await expect(canvas).toHaveAttribute("data-season","winter");
  await page.reload();
  await expect(canvas).toHaveAttribute("data-season","winter");
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await button(page,"Choose design").click();
  await button(page,"Lava").click();
  await expect(canvas).toHaveAttribute("data-season","summer");
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  for (const name of ["Summer","Autumn","Winter"]) await expect(season.getByRole("button",{name})).toBeDisabled();
  expect(errors).toEqual([]);
});

test.describe("with motion",()=>{
  test.use({contextOptions:{reducedMotion:"no-preference"}});
  test("reopening edited land waits for the new net heights and keeps the finished terrain",async ({page})=>{
    await page.addInitScript(()=>{
      let builds=0;
      Worker.prototype.postMessage=new Proxy(Worker.prototype.postMessage,{apply(send,worker,args){
        if (args[0]?.settings && "heightMap" in args[0]) document.body.dataset.builds=String(++builds);
        if (!args[0]?.grid?.nx) return Reflect.apply(send,worker,args);
        // Simulate a large landscape whose net samples arrive after the flat wave has spread.
        let frames=0;
        const deliver=()=>{ if (++frames<30) requestAnimationFrame(deliver); else Reflect.apply(send,worker,args); };
        requestAnimationFrame(deliver);
      }});
    });
    await page.goto("/");
    await page.getByTestId("nav-studio").click();
    const plan=add({...blank(),name:"Rising"},[{x:0,y:0},{x:100,y:0}]);
    await page.getByTestId("studio-file").setInputFiles({name:"rise.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
    await expect(page.getByLabel("Blueprint name")).toHaveValue("Rising");
    const canvas=page.getByTestId("studio-preview").locator("canvas"), tab=(name:string)=>page.getByRole("tab",{name,exact:true}).click();
    await tab("Design");
    await expect(canvas).toHaveAttribute("data-terrain","ready");
    await expect(canvas).not.toHaveAttribute("data-reveal",/./);
    const width=page.getByLabel("Terrain width",{exact:true});
    await width.fill("180");
    await width.press("Enter");
    await expect(page.locator("body")).toHaveAttribute("data-builds","2");
    await expect(canvas).toHaveAttribute("data-terrain","ready");
    await tab("Layout");
    const read=await watchNet(canvas);
    await tab("Design");
    await expect(canvas).toHaveAttribute("data-terrain","ready");
    await expect(canvas).not.toHaveAttribute("data-reveal",/./);
    expect((await read()).stages).toEqual(["spread","rise","cover"]);
    await expect(page.locator("body")).toHaveAttribute("data-builds","2");
  });
  test("the land forms out of a net, gives way to the finished ground and starts over on the next visit",async ({page})=>{
    await page.goto("/");
    await page.getByTestId("nav-studio").click();
    const road=add({...blank(),name:"Net"},[{x:0,y:0},{x:400,y:0}]);
    const plan=addObjects(road,{id:"sodium",name:"Street lamp"},[{x:200,y:32,turn:0,raise:0,scale:1}])!;
    await page.getByTestId("studio-file").setInputFiles({name:"net.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
    await expect(page.getByLabel("Blueprint name")).toHaveValue("Net");
    const canvas=page.getByTestId("studio-preview").locator("canvas"), tab=(name:string)=>page.getByRole("tab",{name,exact:true}).click();
    const terrain=page.getByRole("switch",{name:"Terrain",exact:true});
    await expect(terrain).not.toBeChecked();
    await button(page,"Save blueprint").click();
    await expect(page.getByText("Blueprint saved")).toBeVisible();
    await button(page,"New blueprint").click();
    await button(page,"Open blueprint").click();
    await page.getByRole("dialog",{name:"Your tracks"}).getByRole("button",{name:"Net",exact:true}).click();
    await expect(page.getByLabel("Blueprint name")).toHaveValue("Net");
    const read=await watchNet(canvas);
    for (const mode of ["Terrain","Design","Design"]) {
      await expect(terrain).not.toBeChecked();
      await expect(canvas).not.toHaveAttribute("data-objects",/./);
      if (mode==="Terrain") await terrain.click();
      else await tab("Design");
      await expect(canvas).toHaveAttribute("data-terrain","ready");
      await expect(canvas).toHaveAttribute("data-objects","1");
      await expect(canvas).not.toHaveAttribute("data-reveal",/./);
      const wave=await read();
      expect(wave.stages).toEqual(["spread","rise","cover"]);
      // The ground both sides of this narrow road more than doubles its opaque area, even as the camera moves back.
      expect(wave.covered).toBeGreaterThan(2*wave.early);
      if (mode==="Terrain") await terrain.click();
      else await tab("Layout");
      await expect(canvas).not.toHaveAttribute("data-terrain",/./);
    }
    // Leaving halfway takes the net along.
    await tab("Design");
    await expect(canvas).toHaveAttribute("data-reveal",/./);
    await tab("Layout");
    await expect(canvas).not.toHaveAttribute("data-reveal",/./);
  });
  test("Keep and Generate terrain change over through the net, also when they are clicked in quick succession",async ({page})=>{
    // The waves wait for slow frames, and next to eleven other tests the software 3D draws very few.
    test.slow();
    await page.goto("/");
    await page.getByTestId("nav-studio").click();
    const plan:Layout=add({...blank(),name:"Change",fastDesign:{world:"desert",seed:1,density:0,roadside:true}},[{x:0,y:0},{x:400,y:0}]);
    await page.getByTestId("studio-file").setInputFiles({name:"change.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
    await expect(page.getByLabel("Blueprint name")).toHaveValue("Change");
    await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
    const canvas=page.getByTestId("studio-preview").locator("canvas");
    const settled=async ()=>{
      await expect(canvas).toHaveAttribute("data-terrain","ready",{timeout:45000});
      await expect(canvas).not.toHaveAttribute("data-reveal",/./,{timeout:45000});
    };
    await settled();
    await button(page,"Generate terrain").click();
    await expect(canvas).toHaveAttribute("data-reveal",/./);
    await settled();
    for (const name of ["Keep terrain","Generate terrain","Keep terrain"]) await button(page,name).click();
    await settled();
    await expect(button(page,"Keep terrain")).toHaveAttribute("aria-pressed","true");
  });
  test("another design changes over through the net, and the last one stays when two are chosen in a row",async ({page})=>{
    test.slow();
    await page.goto("/");
    await page.getByTestId("nav-studio").click();
    const plan:Layout=add({...blank(),name:"Worlds",fastDesign:{world:"desert",seed:1,density:0,roadside:true,
      generated:{...worldDefaults("desert"),width:250}}},[{x:0,y:0},{x:400,y:0}]);
    await page.getByTestId("studio-file").setInputFiles({name:"worlds.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan))});
    await expect(page.getByLabel("Blueprint name")).toHaveValue("Worlds");
    await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
    const canvas=page.getByTestId("studio-preview").locator("canvas");
    const settled=async (design:string)=>{
      await expect(canvas).toHaveAttribute("data-terrain","ready",{timeout:45000});
      await expect(canvas).not.toHaveAttribute("data-reveal",/./,{timeout:45000});
      await expect(canvas).toHaveAttribute("data-design",design);
    };
    const choose=async (name:string)=>{
      await button(page,"Choose design").click();
      await page.getByRole("dialog",{name:"Fast Design"}).getByRole("button",{name:new RegExp("^"+name)}).click();
    };
    await settled("desert");
    await choose("Lava");
    await expect(canvas).toHaveAttribute("data-reveal",/./);
    await settled("lava");
    await choose("Ice");
    await choose("Alpine");
    await settled("alpine");
  });
});
