import {unzipSync} from "fflate";
import type {Page} from "@playwright/test";
import {button,centre,dragMouse,expect,test} from "./fixtures";
import {add,blank,type Layout} from "../src/studio/layout";
import {DEFAULT_TERRAIN} from "../src/studio/landscape";
import {STORAGE_KEY} from "../src/studio/project";
import {readKn5,STRIDE} from "../src/studio/import/kn5Read";
import {packScene} from "../src/studio/objects/sceneryResource";

test.use({contextOptions:{reducedMotion:"reduce"}});

const plan=add({...blank(),name:"Riverside",terrain:{...DEFAULT_TERRAIN,form:"flat"},looks:{gate:"none",pit:"none"}},
  [{x:-80,y:0},{x:0,y:0},{x:80,y:0}]);

async function open(page:Page,layout:Layout=plan) {
  await page.goto("/");
  await page.getByTestId("nav-studio").click();
  await page.getByTestId("studio-file").setInputFiles({name:"roadside.m2l.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(layout))});
  await expect(page.getByLabel("Blueprint name")).toHaveValue(layout.name);
  await button(page,"2D").click();
  await expect(page.getByTestId("studio-section")).toHaveCount(2);
}
const saved=(page:Page):Promise<Layout>=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),STORAGE_KEY);
async function archive(page:Page) {
  await button(page,"Export & install").click();
  const install=page.getByRole("switch",{name:"Install directly in Assetto Corsa"});
  if (await install.getAttribute("aria-checked")==="true") await install.click();
  const downloaded=page.waitForEvent("download");
  await button(page,"Download ZIP").click();
  const files=unzipSync(new Uint8Array(await Bun.file(await (await downloaded).path()).arrayBuffer()));
  const base="content/tracks/m2l_studio_riverside/";
  const read=(name:string)=>Buffer.from(files[base+name]);
  return {read,kn5:read("m2l_studio_riverside.kn5"),drawing:JSON.parse(read("data/studio.m2l.json").toString()) as Layout};
}

test("a whole-track sidewalk can be changed on just one section and survives a reload and AC export",async({page})=>{
  await open(page);
  const walk=page.getByRole("region",{name:"Sidewalk",exact:true});
  await expect(button(walk,"Off")).toHaveAttribute("aria-pressed","true",{timeout:3000});
  await button(walk,"Right").click();
  await button(walk,"On").click();
  const width=walk.getByLabel("Sidewalk width");
  await expect(width).toHaveValue("2");
  await width.fill("2.5");
  await width.press("Enter");
  await expect(page.getByTestId("studio-sidewalk")).toHaveCount(2);
  const point=await centre(page.getByTestId("studio-section").first());
  await page.mouse.click(point.x,point.y);
  await button(walk,"Off").click();
  await expect(page.getByTestId("studio-sidewalk")).toHaveCount(1);
  await button(walk,"Reset").click();
  await expect.poll(async()=>(await saved(page)).nodes.map(n=>n.edges)).toEqual([undefined,{right:{sidewalk:2.5}},undefined]);
  await page.keyboard.press("Control+z");
  await expect.poll(async()=>(await saved(page)).nodes[0].edges).toEqual({right:{sidewalk:0}});
  await page.reload();
  await page.getByTestId("nav-studio").click();
  await button(page,"2D").click();
  await expect(page.getByTestId("studio-sidewalk")).toHaveCount(1);
  const {kn5,drawing}=await archive(page);
  expect(drawing.nodes[1].edges).toEqual({right:{sidewalk:2.5}});
  expect(kn5.includes("1KERB_studio_edge_curb_right")).toBe(true);
  expect(kn5.includes("1ROAD_studio_edge_pavement_right")).toBe(true);
  expect(kn5.includes("pavement_left")).toBe(false);
});

test("Design shows On and Off and a separate reset for a section override",async({page})=>{
  await open(page);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await button(page,"2D").click();
  const point=await centre(page.getByTestId("studio-section").first());
  await page.mouse.click(point.x,point.y);
  const tools=page.getByRole("tabpanel",{name:"Design",exact:true});
  const right=page.getByRole("complementary",{name:"Design settings"});
  await expect(right.getByRole("region",{name:/^Kerbs|Barriers|Guard rail/})).toHaveCount(0);
  const groups=await tools.getByRole("region").evaluateAll(items=>items.map(g=>g.getAttribute("aria-label")));
  expect(groups.slice(-3)).toEqual(["Runoff","Kerbs","Barriers"]);
  for(const name of ["Kerb","Barrier"]) {
    const equipment=tools.getByRole("region",{name:name+"s",exact:true});
    await expect(button(equipment,"Automatic")).toHaveCount(0);
    await button(equipment,"Left").click();
    const group=equipment.getByRole("group",{name,exact:true});
    await expect(button(group,"Off")).toHaveAttribute("aria-pressed","true");
    await button(group,"On").click();
    await expect(button(group,"On")).toHaveAttribute("aria-pressed","true");
    await button(group,"Reset").click();
    await expect(button(group,"Reset")).toBeDisabled();
  }
  await expect.poll(async()=>(await saved(page)).nodes[0].edges).toBeUndefined();
});

async function rails(page:Page) {
  await open(page);
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await button(page,"2D").click();
  const rail=page.getByRole("region",{name:"Barriers",exact:true});
  await expect(rail).toBeVisible({timeout:3000});
  const sections=page.getByTestId("studio-section"),a=await centre(sections.first()),b=await centre(sections.last());
  return {rail,a,b};
}

test("the plan shows both pieces of a freehand rail and leaves the road crossing open",async({page})=>{
  test.slow();
  const {rail,a}=await rails(page);
  await button(rail,"Freehand").click();
  await page.mouse.click(a.x,a.y-78);
  await page.mouse.click(a.x,a.y+78);
  await button(rail,"Finish barrier").click();
  const pieces=page.getByTestId("studio-rail");
  await expect(pieces).toHaveCount(2,{timeout:6000});
  const upper=await pieces.first().boundingBox(),lower=await pieces.last().boundingBox();
  expect(upper!.y+upper!.height).toBeLessThan(a.y);
  expect(lower!.y).toBeGreaterThan(a.y);
  const fit=page.getByRole("group",{name:"Barrier fit"});
  await expect(fit).toContainText("2 runs");
  await expect(fit).toContainText("Road crossings stay open");
  await page.keyboard.press("Escape");
  await page.mouse.click(a.x,a.y);
  await expect(page.getByTestId("studio-rail-point").filter({visible:true})).toHaveCount(0);
  await expect(pieces).toHaveCount(2);
  // Read every contact triangle back out of the downloaded AC track. A single connecting
  // triangle would create an invisible barrier even if the two visible beams stop correctly.
  const {kn5}=await archive(page);
  const {meshes,body,bodyAt}=await readKn5(new Blob([Uint8Array.from(kn5)]),/^1WALL_studio/);
  const view=new DataView(body),sides=new Set<number>();
  for (const mesh of meshes) for (let i=0;i<mesh.indices;i+=3) {
    const z=[0,1,2].map(j=>{
      const index=view.getUint16(mesh.indexAt-bodyAt+2*(i+j),true);
      return view.getFloat32(mesh.at-bodyAt+STRIDE*index+8,true);
    });
    expect(z.every(v=>v>plan.width/2)||z.every(v=>v<-plan.width/2)).toBe(true);
    sides.add(Math.sign(z[0]));
  }
  expect(sides.size).toBe(2);
});

test("a rail drawn entirely on asphalt stays editable as an empty line and has no collision wall",async({page})=>{
  const {rail,a,b}=await rails(page);
  await button(rail,"Freehand").click();
  await dragMouse(page,a,b);
  await expect(page.getByRole("group",{name:"Barrier fit"})).toContainText("No panels fit here.");
  await expect(page.getByTestId("studio-rail")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.mouse.click(a.x+20,a.y);
  const handles=page.getByTestId("studio-rail-point").filter({visible:true});
  await expect(handles).toHaveCount(2,{timeout:2500});
  await dragMouse(page,await centre(handles.first()),{x:a.x,y:a.y+65});
  await expect(page.getByTestId("studio-rail")).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("studio-rail")).toHaveCount(0);
  const {kn5,drawing}=await archive(page);
  expect(drawing.strokes).toHaveLength(1);
  expect(kn5.includes("1WALL_studio")).toBe(false);
});

test("guard rails follow a chosen stretch, can be pulled and coexist with a freehand line in 2D, 3D and AC",async({page})=>{
  test.slow();
  const {rail,a,b}=await rails(page);
  await button(rail,"Follow road").click();
  await dragMouse(page,{x:a.x,y:a.y+12},{x:b.x,y:b.y+12});
  const end=page.getByTestId("studio-stroke-to").filter({visible:true});
  await expect(end).toBeVisible();
  const grip=await centre(end);
  await dragMouse(page,grip,{x:grip.x-38,y:grip.y});
  expect((await centre(end)).x).toBeLessThan(grip.x-25);
  await button(rail,"Freehand").click();
  for(const [x,y] of [[a.x,a.y-55],[(a.x+b.x)/2,b.y-55],[b.x,b.y-55]]) await page.mouse.click(x,y);
  await expect(button(rail,"Finish barrier")).toBeEnabled();
  await page.keyboard.press("Enter");
  const points=page.getByTestId("studio-rail-point").filter({visible:true});
  await expect(points).toHaveCount(3);
  const turn=await centre(points.nth(1));
  await dragMouse(page,turn,{x:turn.x,y:turn.y-24});
  expect((await centre(points.nth(1))).y).toBeLessThan(turn.y-18);
  await expect(page.getByTestId("studio-painted")).toHaveCount(0);
  await expect.poll(async()=>(await saved(page)).strokes?.map(s=>[s.layer,s.kind])).toEqual([["guardrail","along"],["guardrail","free"]]);
  await button(page,"3D").click();
  await expect(points).toHaveCount(3);
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-instances",/^[1-9]\d+$/,{timeout:20000});
  await button(rail,"Delete barrier").click();
  await expect.poll(async()=>(await saved(page)).strokes?.length).toBe(1);
  await page.keyboard.press("Control+z");
  await expect.poll(async()=>(await saved(page)).strokes?.length).toBe(2);
  await page.reload();
  await page.getByTestId("nav-studio").click();
  const {kn5,drawing,read}=await archive(page);
  expect(drawing.strokes?.map(s=>s.kind)).toEqual(["along","free"]);
  expect(kn5.includes("1WALL_studio")).toBe(true);
  // The models in the CSP library are numbered. The two rows of panels are the only instances here.
  expect(read("extension/map2lap_studio.kn5").includes("nocol_studio_0")).toBe(true);
  const cells=JSON.parse(read("extension/map2lap_studio_1.json").toString());
  const frames:number[][]=cells.flatMap((cell:[number,number,number,number,number,number[][]])=>cell[5]);
  expect(frames.filter(m=>m[11]>5).length).toBeGreaterThan(3);
  expect(frames.filter(m=>m[11]<-5).length).toBeGreaterThan(3);
});

test("a rail can be cancelled, drawn in one drag and picked again without switching runoff settings",async({page})=>{
  const {rail,a,b}=await rails(page);
  await button(rail,"Freehand").click();
  await page.mouse.click(a.x,a.y+45);
  await page.mouse.click(b.x,b.y+45);
  await page.keyboard.press("Backspace");
  await expect(button(rail,"Finish barrier")).toBeDisabled();
  await page.keyboard.press("Escape");
  expect((await saved(page)).strokes).toBeUndefined();
  if(await button(rail,"Freehand").getAttribute("aria-pressed")!=="true") await button(rail,"Freehand").click();
  await dragMouse(page,{x:a.x,y:a.y+45},{x:b.x,y:b.y+45});
  await expect(button(rail,"Delete barrier")).toBeEnabled();
  await page.keyboard.press("Escape");
  await page.mouse.click((a.x+b.x)/2,a.y+45);
  await expect(button(rail,"Delete barrier")).toBeEnabled();
  await button(page,"Along road").click();
  await dragMouse(page,{x:a.x,y:a.y+10},{x:b.x,y:b.y+10});
  await expect.poll(async()=>(await saved(page)).strokes?.map(s=>s.layer)).toEqual(["guardrail","runoff"]);
  await page.keyboard.press("Escape");
  await page.mouse.click((a.x+b.x)/2,a.y+45);
  await button(rail,"Delete barrier").click();
  await expect.poll(async()=>(await saved(page)).strokes?.map(s=>s.layer)).toEqual(["runoff"]);
});

async function openStreet(page: Page, other: "house" | "rail") {
  const part={position:Float32Array.of(-15,0,-1,-15,0,1,15,0,1,15,0,-1),normal:Float32Array.from({length:12},(_,i)=>Number(i%3===1)),
    indices:Uint32Array.of(0,1,2,0,2,3),uv:Float32Array.of(0,0,0,1,30,1,30,0),material:{name:"Bricks",colour:[.6,.6,.6,1]}};
  const wall={...part,position:Float32Array.of(-10,-2,0,-10,5,0,10,5,0,10,-2,0)};
  const house=other==="house";
  const pack=packScene({models:[
    {name:"Sidewalk",role:"walk",layer:"props",parts:[part],hulls:{kerb:[part]}},
    house ? {name:"House",layer:"buildings",building:true,parts:[wall],hulls:{wall:[wall]}} :
      {name:"Guard rail",role:"guard",variant:"guardrail",layer:"props",parts:[part],hulls:{wall:[part]}},
  ],sheets:{},keys:Uint32Array.of(0,1),poses:Float32Array.of(-40,.15,6,0,1,0,0,1, -40,house ? 0 : .5,house ? 8.5 : -6,0,1,0,0,1)});
  const res=await page.request.post("/api/studio/resources",{headers:{"Content-Type":"application/x-map2lap-resource"},data:Buffer.from(await pack.arrayBuffer())});
  await expect(res).toBeOK();
  await open(page,{...plan,resources:{scenery:(await res.json()).id}});
}

test("the plan narrows the shoulder for a matching imported sidewalk against a house",async({page})=>{
  await openStreet(page,"house");
  const shoulder=page.getByRole("region",{name:"Shoulder",exact:true});
  const input=shoulder.getByLabel("Shoulder width");
  await input.fill("3");
  await input.press("Enter");
  const limit=page.getByTestId("studio-edge-tight");
  await expect(limit).toHaveCount(1,{timeout:10000});
  await expect(shoulder).toContainText("It narrows at the red line.");
  const where=await limit.evaluate((path:SVGGraphicsElement)=>path.getBBox().y);
  expect(where).toBeCloseTo(6.45,2);
  const walk=page.getByRole("region",{name:"Sidewalk",exact:true});
  await button(walk,"Right").click();
  await button(walk,"Off").click();
  await expect(limit).toHaveCount(0);
  await expect(input).toHaveValue("3");
  await button(walk,"Reset").click();
  await expect(limit).toHaveCount(1);
});

test("the section switches recognise an imported sidewalk and guard rail and Reset brings the originals back",async({page})=>{
  await openStreet(page,"rail");
  const choose=async()=>{
    const p=await centre(page.getByTestId("studio-section").first());
    await page.mouse.click(p.x,p.y);
  };
  await choose();
  const walk=page.getByRole("region",{name:"Sidewalk",exact:true});
  await button(walk,"Right").click();
  await expect(button(walk,"On")).toHaveAttribute("aria-pressed","true",{timeout:12000});
  await expect(walk.getByLabel("Sidewalk width")).toHaveAttribute("placeholder","Original",{timeout:2000});
  const shoulder=page.getByRole("region",{name:"Shoulder",exact:true});
  await button(shoulder,"Right").click();
  await shoulder.getByLabel("Shoulder width").fill("2");
  await shoulder.getByLabel("Shoulder width").press("Enter");
  await expect(shoulder).toContainText("Matching sidewalks and rails move with the shoulder.");
  await expect(button(walk,"On")).toHaveAttribute("aria-pressed","true");
  await button(shoulder,"Reset").click();
  await button(walk,"Left").click();
  await expect(button(walk,"Off")).toHaveAttribute("aria-pressed","true");
  await button(walk,"Right").click();
  await button(walk,"Off").click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await expect(canvas).toHaveAttribute("data-instances","1");
  await button(page,"2D").click();
  await choose();
  const equipment=page.getByRole("region",{name:"Barriers",exact:true}),group=equipment.getByRole("group",{name:"Barrier",exact:true});
  await button(equipment,"Left").click();
  await expect(button(group,"On")).toHaveAttribute("aria-pressed","true");
  await button(group,"Off").click();
  await expect(canvas).toHaveAttribute("data-instances","0");
  await button(group,"Reset").click();
  await expect(canvas).toHaveAttribute("data-instances","1");
  await expect(button(group,"On")).toHaveAttribute("aria-pressed","true");
  await page.getByRole("tab",{name:"Layout",exact:true}).click();
  await choose();
  await button(walk,"Reset").click();
  await expect(button(walk,"On")).toHaveAttribute("aria-pressed","true");
  await page.getByRole("tab",{name:"Design",exact:true}).click();
  await expect(canvas).toHaveAttribute("data-instances","2");
});

test("a rail drawn directly in 3D can be double-clicked to finish, adjusted and picked again",async({page})=>{
  const {rail}=await rails(page);
  await button(page,"3D").click();
  const canvas=page.getByTestId("studio-preview").locator("canvas");
  await expect(canvas).toHaveAttribute("data-terrain","ready");
  const {x,y}=await centre(canvas);
  await button(rail,"Freehand").click();
  await page.mouse.click(x-85,y+65);
  await page.mouse.click(x,y+90);
  await page.mouse.dblclick(x+85,y+65);
  const points=page.getByTestId("studio-rail-point").filter({visible:true});
  await expect(points).toHaveCount(3);
  await expect(canvas).toHaveAttribute("data-instances",/^[1-9]\d*$/);
  const bend=await centre(points.nth(1));
  await dragMouse(page,bend,{x:bend.x,y:bend.y+28});
  expect((await centre(points.nth(1))).y).toBeGreaterThan(bend.y+20);
  const target=await centre(points.nth(1));
  await page.keyboard.press("Escape");
  await expect(points).toHaveCount(0);
  await page.mouse.click(target.x,target.y);
  await expect(points).toHaveCount(3);
  await button(rail,"Delete barrier").click();
  await expect(canvas).toHaveAttribute("data-instances","0");
  await button(rail,"Follow road").click();
  // The initial perspective looks across the road at an angle.
  await dragMouse(page,{x:x-52,y:y-8},{x:x+52,y:y+25});
  await expect(page.getByTestId("studio-stroke-to").filter({visible:true})).toBeVisible();
  const offset=page.getByLabel("Barrier offset",{exact:true});
  await expect(offset).toHaveValue("1.5");
  await offset.fill("3.25");
  await offset.press("Enter");
  await expect.poll(async()=>(await saved(page)).strokes?.[0].width).toBe(3.25);
});

test("the sidewalk palette keeps the imported concrete look when widening, Reset restores the full original",async({page})=>{
  await openStreet(page,"rail");
  const point=await centre(page.getByTestId("studio-section").first());
  await page.mouse.click(point.x,point.y);
  const walk=page.getByRole("region",{name:"Sidewalk",exact:true});
  await button(walk,"Right").click();
  const width=walk.getByLabel("Sidewalk width");
  await expect(width).toHaveAttribute("placeholder","Original");
  const type=walk.getByLabel("Sidewalk surface",{exact:true});
  await expect(type).toBeVisible({timeout:3000});
  await expect(type.locator("option:checked")).toHaveText("Original",{timeout:3000});
  await width.fill("3");
  await width.press("Enter");
  await expect(type).toHaveValue("concrete");
  await type.selectOption("cobbles");
  await expect(width).toHaveValue("3");
  await expect.poll(async()=>(await saved(page)).nodes[0].edges).toEqual({right:{sidewalk:3,sidewalkStyle:"cobbles"}});
  await page.reload();
  await page.getByTestId("nav-studio").click();
  await button(page,"2D").click();
  await page.mouse.click(point.x,point.y);
  await button(walk,"Right").click();
  await expect(type).toHaveValue("cobbles");
  await button(walk,"Reset").click();
  await expect(width).toHaveAttribute("placeholder","Original");
  await expect(type.locator("option:checked")).toHaveText("Original");
  await expect.poll(async()=>(await saved(page)).nodes[0].edges).toBeUndefined();
});

test("one barrier palette changes a section and two kinds of drawing without changing the kerb side",async({page})=>{
  const {rail,a,b}=await rails(page);
  await expect(button(rail,"Section")).toHaveAttribute("aria-pressed","true");
  await page.mouse.click(a.x,a.y);
  const kerbs=page.getByRole("region",{name:"Kerbs",exact:true});
  await button(kerbs,"Left").click();
  await button(kerbs,"On").click();
  await button(rail,"Right").click();
  await button(rail,"Tyre stacks").click();
  await expect(button(kerbs,"Left")).toHaveAttribute("aria-pressed","true");
  await expect.poll(async()=>(await saved(page)).nodes[0].edges).toEqual({left:{kerb:true},right:{barrier:true,barrierType:"tyres"}});
  await button(rail,"Follow road").click();
  await expect(button(rail,"Tyre stacks")).toHaveAttribute("aria-pressed","true");
  await dragMouse(page,{x:a.x,y:a.y-10},{x:b.x,y:b.y-10});
  await button(rail,"Catch fence").click();
  await expect(page.getByTestId("studio-rail")).toHaveCount(1);
  await button(rail,"Freehand").click();
  await dragMouse(page,{x:a.x,y:a.y+70},{x:b.x,y:b.y+65});
  await button(rail,"Concrete wall").click();
  const result=async()=>(await saved(page)).strokes?.map(s=>s.fill);
  await expect.poll(result).toEqual(["fence","concrete"]);
  await page.keyboard.press("Control+z");
  await expect.poll(result).toEqual(["fence","fence"]);
  await button(rail,"Guard rail").click();
  await expect.poll(result).toEqual(["fence","rail"]);
  await button(rail,"Section").click();
  await page.mouse.click(a.x,a.y);
  await expect(button(rail,"Tyre stacks")).toHaveAttribute("aria-pressed","true");
  const {drawing,kn5}=await archive(page);
  expect(drawing.nodes[0].edges?.right?.barrierType).toBe("tyres");
  expect(drawing.strokes?.map(s=>s.fill)).toEqual(["fence","rail"]);
  expect(kn5.includes("1WALL_studio")).toBe(true);
});

test("switching to a deeper barrier keeps a narrow Follow road line outside the driving lanes",async({page})=>{
  const {rail,a,b}=await rails(page);
  await button(rail,"Follow road").click();
  await dragMouse(page,{x:a.x,y:a.y-10},{x:b.x,y:b.y-10});
  const offset=page.getByLabel("Barrier offset",{exact:true});
  await offset.fill("0.75");
  await offset.press("Enter");
  await expect(page.getByTestId("studio-rail")).toHaveCount(1);
  await button(rail,"Tyre stacks").click();
  await expect(offset).toHaveValue("1.5",{timeout:3000});
  await expect.poll(async()=>(await saved(page)).strokes?.[0]).toMatchObject({width:1.5,fill:"tyres"});
  await expect(page.getByTestId("studio-rail")).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await expect(offset).toHaveValue("0.75");
  await expect(button(rail,"Guard rail")).toHaveAttribute("aria-pressed","true");
  await page.keyboard.press("Control+y");
  await expect(offset).toHaveValue("1.5");
  await expect(button(rail,"Tyre stacks")).toHaveAttribute("aria-pressed","true");
});

test("picking a freehand tyre wall after a narrow steel rail restores the required offset in Follow road",async({page})=>{
  const {rail,a,b}=await rails(page);
  await button(rail,"Freehand").click();
  await button(rail,"Tyre stacks").click();
  await dragMouse(page,{x:a.x,y:a.y+64},{x:b.x,y:a.y+64});
  await button(rail,"Follow road").click();
  await button(rail,"Guard rail").click();
  const offset=page.getByLabel("Barrier offset",{exact:true});
  await offset.fill("0.75");
  await offset.press("Enter");
  await page.keyboard.press("Escape");
  await page.mouse.click((a.x+b.x)/2,a.y+64);
  await expect(button(rail,"Tyre stacks")).toHaveAttribute("aria-pressed","true");
  await button(rail,"Follow road").click();
  await expect(offset).toHaveValue("1.5",{timeout:2000});
  await dragMouse(page,{x:a.x,y:a.y-10},{x:b.x,y:b.y-10});
  await expect.poll(async()=>(await saved(page)).strokes?.[1]).toMatchObject({width:1.5,fill:"tyres"});
});

test("Fast Design changes its defaults while hand-drawn and section barriers keep their own models",async({page})=>{
  test.slow();
  await open(page,{...plan,fastDesign:{world:"alpine",density:0,seed:1,roadside:true,edges:{barrier:"rail"}}});
  const switchTo=async(name:string)=>{
    await page.getByRole("tab",{name,exact:true}).click();
    await button(page,"2D").click();
  };
  await switchTo("Design");
  const rail=page.getByRole("region",{name:"Barriers",exact:true});
  const sections=page.getByTestId("studio-section"),a=await centre(sections.first()),b=await centre(sections.last());
  await page.mouse.click(a.x,a.y);
  await button(rail,"Left").click();
  await expect(button(rail,"Guard rail")).toHaveAttribute("aria-pressed","true");
  await button(rail,"Catch fence").click();
  await expect(page.getByTestId("studio-section-barrier")).toHaveCount(1);
  await button(rail,"Freehand").click();
  await button(rail,"Concrete wall").click();
  await dragMouse(page,{x:a.x,y:a.y+76},{x:b.x,y:b.y+75});
  await expect(page.getByTestId("studio-rail")).toHaveCount(1);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await page.getByLabel("Barrier type",{exact:true}).selectOption("tyres",{timeout:5000});
  const toggle=page.getByRole("switch",{name:"Barriers",exact:true});
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await switchTo("Design");
  await page.mouse.click(a.x,a.y);
  await expect(button(rail,"Catch fence")).toHaveAttribute("aria-pressed","true");
  await expect(page.getByTestId("studio-section-barrier")).toHaveCount(1);
  await expect(page.getByTestId("studio-rail")).toHaveCount(1);
  await page.getByRole("tab",{name:"Fast Design",exact:true}).click();
  await toggle.click();
  await switchTo("Design");
  await page.mouse.click(a.x,a.y);
  await button(rail,"Reset").click();
  await expect(button(rail,"Tyre stacks")).toHaveAttribute("aria-pressed","true");
  await expect(page.getByTestId("studio-section-barrier")).toHaveCount(0);
  await expect(page.getByTestId("studio-rail")).toHaveCount(1);
  const {drawing,kn5}=await archive(page);
  expect(drawing.fastDesign?.edges?.barrier).toBe("tyres");
  expect(drawing.nodes[0].edges).toBeUndefined();
  expect(drawing.strokes?.map(s=>s.fill)).toEqual(["concrete"]);
  expect(kn5.includes("1WALL_studio")).toBe(true);
});
