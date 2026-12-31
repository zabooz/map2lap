import {clamp, type Vec} from "../curves";
import type {Camera, Size} from "../drawing";
import type {Layout} from "../layout";

export type Geo=NonNullable<Layout["geo"]>;
export type Tile=[zoom:number,x:number,y:number];
// WGS84, as in engine/geodesy.py. Work in a frame rotated to longitude zero at the anchor.
const rad=Math.PI/180, A=6378137, f=1/298.257223563, e2=f*(2-f);
const radius=(lat:number)=>A/Math.sqrt(1-e2*Math.sin(lat)**2);
const wrap=(deg:number)=>(deg+540)%360-180;

/** Inverse ENU for a point on the plan's tangent plane. Studio y increases southwards. Pure. */
export function geographic([lat,lon]:Geo,{x,y}:Vec):Geo {
  const phi=lat*rad, r=radius(phi);
  const a=r*Math.cos(phi)+y*Math.sin(phi), b=r*(1-e2)*Math.sin(phi)-y*Math.cos(phi);
  const horizontal=Math.hypot(a,x);
  let angle=Math.atan2(b,horizontal*(1-e2));
  // Iterate the ellipsoid normal to well below one photo pixel, even on long mountain routes.
  for (let k=0;k<4;k++) angle=Math.atan2(b+e2*radius(angle)*Math.sin(angle),horizontal);
  return [angle/rad,wrap(lon+Math.atan2(x,a)/rad)];
}

/** Intersect the geographic normal with the same plane used by geographic(). Pure. */
export function localPoint([lat,lon]:Geo,[at,meridian]:Geo):Vec {
  const phi=lat*rad, theta=at*rad, dl=(meridian-lon)*rad;
  const c=Math.cos(phi), s=Math.sin(phi), u=Math.cos(theta)*Math.cos(dl), v=Math.sin(theta);
  const a=radius(theta)*u-radius(phi)*c, b=(radius(theta)*v-radius(phi)*s)*(1-e2);
  const height=-(a*c+b*s)/(u*c+v*s);
  return {x:(radius(theta)+height)*Math.cos(theta)*Math.sin(dl),y:(a+height*u)*s-(b+height*v)*c};
}

/** Three corners in the local plan, so each photo tile follows the rotation of true north. Pure. */
export function tileCorners(anchor:Geo,[z,x,y]:Tile) {
  const m=2**z;
  const corner=(a:number,b:number)=>localPoint(anchor,[Math.atan(Math.sinh(Math.PI*(1-2*b/m)))/rad,a/m*360-180]);
  return [corner(x,y),corner(x+1,y),corner(x,y+1)] as const;
}

/** Web Mercator tile coordinates and metres per tile at a geographic position. Pure. */
export function tilePosition([lat,lon]:Geo,level:number) {
  const n=2**level;
  return {x:(lon+180)/360*n,y:(1-Math.asinh(Math.tan(lat*rad))/Math.PI)/2*n,metres:2*Math.PI*A*Math.cos(lat*rad)/n};
}

/** Visible tiles in centre-first order, at the requested level or coarser until the screen is covered. Pure. */
export function tilesInView(anchor:Geo,{x,y,zoom}:Camera,{width,height}:Size,level=19):Tile[] {
  const [lat,lon]=geographic(anchor,{x,y});
  // Mercator ends at atan(sinh(pi)). Avoid the opposite hemisphere when zoomed far out.
  if (Math.abs(lat)>85.05112878 || Math.max(width,height)/zoom>1e6) return [];
  const corners=[-1,1].flatMap(a=>[-1,1].map(b=>geographic(anchor,{x:x+a*width/(2*zoom),y:y+b*height/(2*zoom)})));
  for (let z=level;z>=10;z--) {
    const n=2**z;
    const cols=corners.map(([,e])=>Math.floor((lon+wrap(e-lon)+180)/360*n));
    const rows=corners.map(([p])=>clamp(Math.floor((1-Math.asinh(Math.tan(p*rad))/Math.PI)/2*n),0,n-1));
    const a=Math.min(...cols),b=Math.max(...cols),c=Math.min(...rows),d=Math.max(...rows);
    if ((b-a+1)*(d-c+1)>80) continue;
    const keys:Tile[]=[];
    for (let j=c;j<=d;j++) for (let i=a;i<=b;i++) keys.push([z,i,j]);
    const dist=([,i,j]:Tile)=>Math.hypot(2*i-a-b,2*j-c-d);
    return keys.sort((v,w)=>dist(v)-dist(w)).map(([z,i,j])=>[z,(i+n)%n,j]);
  }
  return [];
}

/** Compass bearing of a road tangent, clockwise from north. Pure. */
export const heading=({x,y}:Vec)=>(Math.round(Math.atan2(x,-y)/rad)+360)%360;

const viewpoint=(geo:Geo)=>geo.map(v=>v.toFixed(7)).join(",");
const look=(direction:Vec)=>({heading:String(heading(direction)),pitch:"0",fov:"80"});

/** An external Street View link. The ordinary Maps URL needs no API key. Pure. */
export function streetUrl(geo:Geo,direction:Vec) {
  const params=new URLSearchParams({api:"1",map_action:"pano",viewpoint:viewpoint(geo),...look(direction)});
  return "https://www.google.com/maps/@?"+params;
}

/** Google Maps Embed accepts the geographic location, without a separate panorama lookup. Pure. */
export function streetEmbed(geo:Geo,direction:Vec,key:string) {
  return "https://www.google.com/maps/embed/v1/streetview?"+new URLSearchParams({key,location:viewpoint(geo),...look(direction)});
}
