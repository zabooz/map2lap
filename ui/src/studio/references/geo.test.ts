import {expect, test} from "bun:test";
import {geographic, localPoint, streetEmbed, streetUrl, tilesInView, tileCorners, type Geo} from "./geo";

test("the plan agrees with geodesy.EnuFrame east and south, also across the date line",()=>{
  const points:[Geo,number,number,Geo][]=[
    [[47,13],12120,3450,[46.968855840574,13.159263640766]],
    [[-34.6,-58.4],-4500,7800,[-34.670302212390,-58.449098284386]],
    [[0,179.98],16000,-10000,[.090436585374,-179.876269856035]]
  ];
  for (const [anchor,x,y,geo] of points) {
    const [lat,lon]=geographic(anchor,{x,y});
    expect(lat).toBeCloseTo(geo[0],8);
    expect(lon).toBeCloseTo(geo[1],8);
    const back=localPoint(anchor,geo);
    expect(back.x).toBeCloseTo(x,4);
    expect(back.y).toBeCloseTo(y,4);
  }
});

test("photo tiles cover just the plan and line up at edges, across north, east and zoom changes",()=>{
  const anchor:Geo=[47.1352,12.804];
  const tiles=tilesInView(anchor,{x:0,y:0,zoom:15},{width:1200,height:800});
  expect(tiles.length).toBeGreaterThan(1);
  expect(tiles.length).toBeLessThan(30);
  const [z,x,y]=tiles[0];
  expect(z).toBe(19);
  const [a,b,c]=tileCorners(anchor,[z,x,y]);
  expect(b.x-a.x).toBeCloseTo(52,0);
  expect(c.y-a.y).toBeCloseTo(52,0);
  expect(tileCorners(anchor,[z,x+1,y])[0]).toEqual(b);
  expect(tileCorners(anchor,[z,x,y+1])[0]).toEqual(c);
  const far=tilesInView(anchor,{x:0,y:0,zoom:.1},{width:3000,height:1200});
  expect(far[0][0]).toBeLessThan(z);
  expect(far.length).toBeLessThanOrEqual(80);
  expect(tilesInView([90,0],{x:0,y:0,zoom:1},{width:600,height:500})).toEqual([]);
  const wrap=tilesInView([0,179.99999],{x:0,y:0,zoom:4},{width:1000,height:600});
  expect(wrap.some(([,a])=>a===0)).toBe(true);
  expect(wrap.some(([z,a])=>a===2**z-1)).toBe(true);
});

test("street links are panoramas oriented down the road and do not require a key",()=>{
  for (const [x,y,heading] of [[0,-1,0],[1,0,90],[0,1,180],[-1,0,270]]) {
    const url=new URL(streetUrl([47,13],{x,y}));
    expect(url.origin).toBe("https://www.google.com");
    expect(url.searchParams.get("map_action")).toBe("pano");
    expect(url.searchParams.get("viewpoint")).toBe("47.0000000,13.0000000");
    expect(Number(url.searchParams.get("heading"))).toBe(heading);
    expect(url.searchParams.has("key")).toBe(false);
  }
});

test("the optional embedded panorama points to the same place and heading as the keyless window",()=>{
  const place:Geo=[-34.60001234,-58.4554321],dir={x:-.6,y:.8};
  const link=new URL(streetUrl(place,dir)), embedded=new URL(streetEmbed(place,dir,"example_key"));
  expect(embedded.origin+embedded.pathname).toBe("https://www.google.com/maps/embed/v1/streetview");
  expect(embedded.searchParams.get("key")).toBe("example_key");
  expect(link.searchParams.has("key")).toBe(false);
  expect(embedded.searchParams.get("location")).toBe(link.searchParams.get("viewpoint"));
  for (const field of ["heading","pitch","fov"]) expect(embedded.searchParams.get(field)).toBe(link.searchParams.get(field));
});
