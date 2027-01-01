import {expect,test} from "bun:test";
import {strToU8,zipSync,zlibSync} from "fflate";
import {crc32} from "../crc";
import {pavingAt} from "../ground/pavingMask";
import {roadFootprint} from "./footprint";
import {mappedRoads} from "./roads";
import {surveyPaving,type PavingInput} from "./paving";

/** An 8-bit grey PNG with all five scanline filters, as written by the terrain painter. */
function png(size:number,draw:(x:number,y:number)=>boolean) {
  const word=(v:number)=>[v>>>24,v>>>16,v>>>8,v];
  const chunk=(type:string,data:Uint8Array)=>{
    const bytes=Uint8Array.of(...strToU8(type),...data);
    return [...word(data.length),...bytes,...word(crc32(bytes))];
  };
  const data=new Uint8Array(size*(size+1)),row=new Uint8Array(size+1);
  for (let y=0,k=0;y<size;y++) {
    const filter=y%5;data[k++]=filter;
    let c=0;
    for (let x=0;x<size;x++) {
      const a=row[x],b=row[x+1],p=a+b-c,u=Math.abs(p-a),v=Math.abs(p-b),w=Math.abs(p-c);
      const value=draw(x,y) ? 255 : 0;
      data[k++]=value-[0,a,b,(a+b)>>1,u<=v && u<=w ? a : v<=w ? b : c][filter];
      row[x+1]=value;
      c=b;
    }
  }
  return Uint8Array.of(137,80,78,71,13,10,26,10,...chunk("IHDR",Uint8Array.of(...word(size),...word(size),8,0,0,0,0)),
    ...chunk("IDAT",zlibSync(data)),...chunk("IEND",new Uint8Array()));
}

test("survey uses real paint, removes only the moving road and keeps the crossing and other paved materials",async()=>{
  const size=256,layers=["asphalt","cobble","concrete","gravel","dirt"].map((kind,i)=>({material:"road_"+kind,mask:i+".png"}));
  const source=zipSync({"tile.json":strToU8(JSON.stringify({features:[],layers,size,tile:[-1,-1]})),
    "0.png":png(size,(x,y)=>x>=8 && x<14 || y>=60 && y<66),
    "1.png":png(size,x=>x===21),"2.png":png(size,x=>x===22),
    "3.png":png(size,x=>x===23),"4.png":png(size,x=>x===24)});
  const inputs:PavingInput[]=[];
  await mappedRoads(new Map([["data/map2lap_editor/tile.zip",new Blob([source.buffer as ArrayBuffer])]]),inputs);
  expect(inputs).toHaveLength(1);
  const mask=roadFootprint([
    {a:{x:-245,y:0},b:{x:-245,y:256},half:3,main:true,level:undefined,id:"main"},
    {a:{x:-256,y:63},b:{x:0,y:63},half:3,main:false,level:undefined,id:"side"},
  ]);
  const paint=pavingAt(await surveyPaving(inputs,mask));
  for (let y=0;y<size;y++) {
    const cross=Number(y>=60 && y<66);
    expect(paint(-245,y+.5)).toBe(cross);
    expect(paint(-2,y+.5)).toBe(cross);
    expect(paint(-235,y+.5)).toBe(1);
    expect(paint(-234,y+.5)).toBe(1);
    expect(paint(-233,y+.5)).toBe(cross);
    expect(paint(-232,y+.5)).toBe(cross);
  }
});

test("a mapped walkway keeps only its painted, on-ground pixels under a moved street",async()=>{
  const size=256,layers=[
    {material:"road_asphalt",road_class:"service",mask:"paths.png"},
    {material:"road_asphalt",road_class:"main",mask:"road.png"},
  ];
  const features=[
    {id:"walk",layer:"roads",tags:{class:"footway",subtype:"road",width:"2"},geometry:[[[44,0],[44,256]]],
      spec:null,level_ranges:[[.25,.5,"bridge"],[.75,1,"tunnel"]]},
    {id:"bike",layer:"roads",tags:{class:"cycleway",subtype:"road"},geometry:[[[30,150],[50,150]]],spec:null},
    {id:"unpaved",layer:"roads",tags:{class:"footway",subtype:"road",osm_surface:"gravel"},geometry:[[[40,0],[40,256]]],spec:null},
  ];
  const source=zipSync({"tile.json":strToU8(JSON.stringify({features,layers,size,tile:[0,-1]})),
    "paths.png":png(size,(x,y)=>x>=43 && x<45 && y<170 || y===149 || y===150),
    "road.png":png(size,x=>x>=34 && x<46)});
  const inputs:PavingInput[]=[];
  const roads=await mappedRoads(new Map([["data/map2lap_editor/tile.zip",new Blob([source.buffer as ArrayBuffer])]]),inputs);
  expect(roads).toHaveLength(0);
  const mask=roadFootprint([{a:{x:40,y:0},b:{x:40,y:256},half:6,main:true,level:undefined,id:"main"}]);
  const ground=pavingAt(await surveyPaving(inputs,mask));
  expect([42,43,44,45].map(x=>ground(x+.5,17))).toEqual([0,1,1,0]);
  expect([90,141,180,210].map(z=>ground(44,z))).toEqual([0,1,0,0]);
  expect([40,41,43].map(x=>ground(x,150))).toEqual([1,1,1]);
  expect(ground(40,22)).toBe(0);
});

test("a service street's own layer cannot widen an interrupted path or ground a crossing on a deck",async()=>{
  const size=256,layers=["walk","street"].map(mask=>({material:"road_asphalt",road_class:"service",mask}));
  const features=[{width:"4 m"},{bridge:"yes"},{tunnel:"yes"},{osm_surface:"gravel:compacted"},{highway:"proposed"}]
    .map((tags,i)=>({id:String(i),layer:"roads",tags:{class:"footway",subtype:"road",...tags},
      geometry:[[[34+i*3,0],[34+i*3,256]]],spec:null}));
  const source=zipSync({"tile.json":strToU8(JSON.stringify({features,layers,size,tile:[0,-1]})),
    walk:png(size,(x,y)=>x>=32 && x<48 && y<50),street:png(size,x=>x>=31 && x<49)});
  const inputs:PavingInput[]=[];
  await mappedRoads(new Map([["data/map2lap_editor/tile.zip",new Blob([source.buffer as ArrayBuffer])]]),inputs);
  const mask=roadFootprint([{a:{x:40,y:0},b:{x:40,y:256},half:9,main:true,level:undefined,id:"service"}]);
  const at=pavingAt(await surveyPaving(inputs,mask));
  expect([32,33,34,35,36,37,40,43,46].map(x=>at(x+.5,20))).toEqual([1,1,1,1,0,0,0,0,0]);
  expect(at(34,80)).toBe(0);
});

test("the fast image subtraction agrees with the point query on bends, crossings and both ends of a road",()=>{
  const mask=roadFootprint([
    {a:{x:-2,y:5},b:{x:12,y:5},half:2.4,main:true,level:undefined,id:"west"},
    {a:{x:12,y:5},b:{x:22,y:27},half:2.9,main:true,level:undefined,id:"bend"},
    {a:{x:22,y:30},b:{x:22,y:27},half:3.3,main:true,level:undefined,id:"north"},
    {a:{x:13,y:26},b:{x:31,y:2},half:1.75,main:false,level:undefined,id:"side"},
    {a:{x:8,y:25},b:{x:1,y:26},half:1.8,main:true,level:"bridge",id:"deck"},
  ]);
  const size=256,ground=new Uint8Array(size*size).fill(255),scratch=new Uint8Array(size*size);
  mask.clearPicture(0,0,32,size,ground,scratch);
  let different=0;
  for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
    if ((ground[j*size+i]===0)!==!!mask.picture((i+.5)/8,(j+.5)/8)) different++;
  }
  expect(different).toBe(0);
});
