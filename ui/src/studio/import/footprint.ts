import {gripShift,type Grip,type HeightTile} from "../measured/map";
import type {Vec} from "../curves";
import {projectRoute,type RoadSegment} from "./roads";

// Match engine/surface.py. Collision uses the centre of a terrain cell with
// a metre of wheel margin. The picture only extends 20 cm under the edge decal.
const WHEEL=1, PHOTO=.2;
const key=(x:number,z:number,size:number)=>Math.floor(x/size)*2**21+Math.floor(z/size);

/** Intersect each pixel row with a road of constant width and its two round ends.
 * The same nearest-segment distance as picture(), once per row instead of once per pixel. */
function stripe({a,b,half,main}:RoadSegment,left:number,top:number,pixel:number,n:number,scratch:Uint8Array,margin=PHOTO) {
  const dx=b.x-a.x,dz=b.y-a.y,len=dx*dx+dz*dz,r=half+margin;
  if (!len) return;
  const start=Math.max(0,Math.ceil((Math.min(a.y,b.y)-r-top)/pixel-.5));
  const end=Math.min(n-1,Math.floor((Math.max(a.y,b.y)+r-top)/pixel-.5));
  const extent=r*Math.sqrt(len)/Math.abs(dz);
  for (let j=start;j<=end;j++) {
    const z=top+(j+.5)*pixel,u=z-a.y,v=z-b.y;
    let l=Infinity,h=-Infinity;
    if (Math.abs(u)<=r) {
      const offset=Math.sqrt(r*r-u*u);
      l=a.x-offset; h=a.x+offset;
    }
    if (Math.abs(v)<=r) {
      const offset=Math.sqrt(r*r-v*v);
      l=Math.min(l,b.x-offset); h=Math.max(h,b.x+offset);
    }
    // At fixed z, the two long sides lie on x = centre ± extent.
    // Keep only their projection between the road's two end planes.
    if (dz && (dx || u*v<=0)) {
      const centre=a.x+u*dx/dz;
      let from=centre-extent,to=centre+extent;
      if (dx) {
        const x0=a.x-u*dz/dx,x1=a.x+(len-u*dz)/dx;
        from=Math.max(from,Math.min(x0,x1)); to=Math.min(to,Math.max(x0,x1));
      }
      if (from<=to) {l=Math.min(l,from);h=Math.max(h,to);}
    }
    const first=Math.max(0,Math.ceil((l-left)/pixel-.5)),last=Math.min(n,Math.floor((h-left)/pixel-.5)+1);
    if (first<last) scratch.fill(main ? 1 : 0,j*n+first,j*n+last);
  }
}

/** Project a point on the carriageway that becomes a Studio road. A side street
 * keeps its part of a junction. The ground beneath a deck is independent. Pure. */
export function roadFootprint(roads:readonly RoadSegment[],decks?:Vec[][]) {
  // The mapped pieces are short. A lane and its neighbours fit in a 16 m cell.
  const size=16, grid=new Map<number,RoadSegment[]>();
  const plates=decks?.map(line=>projectRoute(line));
  for (const road of roads) {
    const {a,b,half}=road, reach=half+WHEEL;
    // A mapped tunnel may use a cut directly in the ground. Only a separate
    // deck carries the main road independently of the land at that spot.
    if (road.level && (!road.main || !plates || plates.some(project=>{
      const hit=project((a.x+b.x)/2,(a.y+b.y)/2);
      return hit && !hit.outside;
    }))) continue;
    for (let i=Math.floor((Math.min(a.x,b.x)-reach)/size);i<=Math.floor((Math.max(a.x,b.x)+reach)/size);i++)
      for (let j=Math.floor((Math.min(a.y,b.y)-reach)/size);j<=Math.floor((Math.max(a.y,b.y)+reach)/size);j++) {
        const k=key(i*size,j*size,size), list=grid.get(k);
        if (list) list.push(road); else grid.set(k,[road]);
      }
  }
  function at(x:number,z:number,margin:number,sideMargin=margin) {
    const list=grid.get(key(x,z,size));
    if (!list) return;
    let best=Infinity,hit;
    for (const {a,b,main,half} of list) {
      const dx=b.x-a.x,dz=b.y-a.y,len=dx*dx+dz*dz;
      if (!len) continue;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.y)*dz)/len));
      const u=a.x+t*dx,v=a.y+t*dz,d=(x-u)**2+(z-v)**2;
      if (d>(half+(main ? margin : sideMargin))**2) continue;
      if (!main) return null;
      if (d>=best) continue;
      best=d;
      const toward=(x-u)*dz-(z-v)*dx>=0 ? 1 : -1;
      hit={x:u,z:v,nx:toward*dz/Math.sqrt(len),nz:-toward*dx/Math.sqrt(len),half};
    }
    return hit;
  }
  // Only visit blocks in the corridor. A whole city contains millions of untouched blocks per image.
  const pictureAreas=function*(left:number,top:number,metres:number) {
    for (let x=left;x<left+metres;x+=size) for (let z=top;z<top+metres;z+=size) {
      if (grid.get(key(x,z,size))?.some(s=>s.main)) yield {x,z,size};
    }
  };
  function clearPicture(left:number,top:number,metres:number,n:number,alpha:Uint8Array,scratch:Uint8Array,paths:RoadSegment[]=[]) {
    const nearby=new Set<RoadSegment>();
    for (const {x,z} of pictureAreas(left,top,metres)) for (const road of grid.get(key(x,z,size))!) nearby.add(road);
    if (!nearby.size) return;
    scratch.fill(0);
    // Side streets always retain their own part of the junction, regardless of feature order.
    for (const main of [true,false]) for (const road of nearby) if (road.main===main) stripe(road,left,top,metres/n,n,scratch);
    // Paths have no edge decal. Keep their actual painted width below the old carriageway.
    for (const path of paths) if (!path.level) stripe(path,left,top,metres/n,n,scratch,0);
    for (let k=0;k<alpha.length;k++) if (scratch[k]) alpha[k]=0;
  }
  // Match a verge to the closest actual edge. The round cap in the ground
  // picture at a junction can cover a different street's edge as well.
  function owner(x:number,z:number,intoX:number,intoZ:number) {
    let best=Infinity,street:"main"|"side"|undefined;
    for (const {a,b,half,main} of grid.get(key(x,z,size)) ?? []) {
      const dx=b.x-a.x,dz=b.y-a.y,length=Math.hypot(dx,dz);
      if (!length) continue;
      const along=((x-a.x)*dx+(z-a.y)*dz)/length;
      const past=Math.max(0,-along,along-length);
      const across=Math.abs((x-a.x)*dz-(z-a.y)*dx)/length;
      if (past*past+across*across>(half+PHOTO)**2) continue;
      // U crosses the verge at right angles to its kerb. Where two kerbs
      // intersect, count the drift along each road over that strip width.
      const drift=(intoX*dx+intoZ*dz)/length;
      const distance=past*past+(across-half)**2+drift*drift;
      if (distance<best || distance===best && !main) {
        best=distance;
        street=main ? "main" : "side";
      }
    }
    return street;
  }
  // A block straddling a verge can contain asphalt even when its centre misses
  // the stripe. Never widen into a side street or beyond the indexed margin.
  const picture=(x:number,z:number,radius=0)=>at(x,z,Math.min(WHEEL,PHOTO+radius),PHOTO) ?? undefined;
  const wheel=(x:number,z:number)=>at(x,z,WHEEL) ?? undefined;
  // A junction is excluded from the moving road, but is still a bad source of grass.
  const bare=(x:number,z:number)=>at(x,z,WHEEL)===undefined;
  return {picture,wheel,bare,bankMargin:WHEEL,owner,pictureAreas,clearPicture};
}
export type Footprint=ReturnType<typeof roadFootprint>;

/** Strip the independent road from the initial land once. Both halves of a cell
 * use the generator's sample location. Only asphalt changes, never an elevation. */
export function underRoad(tiles:HeightTile[],mask:Footprint) {
  const squares=new Map<number,HeightTile>();
  // Match the footprint of an original detailed tile, including the tile across the road.
  const metres=256;
  for (const tile of tiles) if (tile.across) squares.set(key(tile.x,tile.z,metres),tile);
  function sample(x:number,z:number):Grip|undefined {
    const tile=squares.get(key(x,z,metres));
    if (!tile) return;
    const dx=(x-tile.x)/tile.step,dz=(z-tile.z)/tile.step,i=Math.floor(dx),j=Math.floor(dz);
    const m=tile.faces[i+j*tile.across];
    const flag=m&3 ? (dx-i+dz-j<=1 ? 1 : 2) : (dx-i>=dz-j ? 4 : 8);
    if (m&flag) return ((m>>gripShift(flag))&3) as Grip;
  }
  function replacement(x:number,z:number):Grip {
    const own=mask.wheel(x,z);
    if (!own) return 1;
    // Sample the nearest bank first, up to three two-metre cells away.
    // A broad paved square beyond that is no evidence for a particular verge.
    for (const side of [1,-1]) for (let n=.5;n<=6;n++) {
      const reach=side*(own.half+WHEEL+n);
      const g=sample(own.x+own.nx*reach,own.z+own.nz*reach);
      if (g!==undefined && g!==1) return g;
    }
    return 0;
  }
  const changes:{bytes:Uint8Array; result:Uint8Array}[]=[];
  for (const {x,z,across,step,faces,edges:p,triangles:t,edgeGrip} of tiles) {
    let result:Uint8Array|undefined;
    for (let i=0;i<faces.length;i++) {
      const cell=faces[i];
      if (!(cell&0x50)) continue;
      const g=replacement(x+(i%across+.5)*step,z+(Math.floor(i/across)+.5)*step);
      if (g===1) continue;
      let value=cell;
      if (cell&16) value=value&~16|g<<4;
      if (cell&64) value=value&~64|g<<6;
      (result ??= faces.slice())[i]=value;
    }
    if (result) changes.push({bytes:faces,result});
    if (edgeGrip) for (let i=0;i<edgeGrip.length;i++) if (edgeGrip[i]===1) {
      const a=3*t[3*i],b=3*t[3*i+1],c=3*t[3*i+2];
      edgeGrip[i]=replacement((p[a]+p[b]+p[c])/3,(p[a+2]+p[b+2]+p[c+2])/3);
    }
  }
  // Samples always see the unmodified neighbours, even across a tile border.
  for (const {bytes,result} of changes) bytes.set(result);
}
