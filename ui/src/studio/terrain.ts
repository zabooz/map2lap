import Delaunator from "delaunator";
import {projectGate} from "./looks";
import {terrainGrid} from "./alpine";
import {coastline,seaMesh} from "./coast";
import {generatedHeights} from "./worldRelief";
import {planetColours} from "./planetColours";
import {deckRing,spaceDeck} from "./spaceDeck";
import {shoulder} from "./songRules.json";
import {edgeSite} from "./roadEdges";
import type {FastDesign} from "./fastDesign";
import {clamp} from "./curves";
import {isEarth,reliefAt,smooth,type TerrainOptions} from "./landscape";
import type {RoadGuide} from "./road";
import {bridgeRuns,bridgeShells} from "./bridgeDeck";
import {ROOF,TUBE} from "./bridges";
import {clearances,coverHeight} from "./terrainClearance";
import {mouths,tunnelCovers,tunnelShells} from "./tunnelTube";
import {steepness} from "./rockEdge";
import {carveCliffs,type ShapedLand} from "./terrainCliffs";
import {boundary,edgeField, joinedField, paintedField, regionalHeight, type Field, type GroundPoint, type roadBoundary} from "./terrainField";
import {standGround} from "../designCatalog";
import {apron,standSite,type Course} from "./designCourse";
import {beside,edgesOf,laneLines,pitMesh,stripMesh,type PitWay} from "./pitWays";
import {dressOf} from "./dress";
import {markets,vergePlan,walled,type VergeOptions} from "./vergePlan";
import {vergeMeshes,type WalkPaint} from "./verges";
import {areaField,type Area} from "./brush/area";
import {fittedLines} from "./brush/guardrails";
import {LAYERS} from "./brush/layers";
import {liftPaint} from "./paintedGround";
import {coastPaving,forestZones,paving,regionalPaving} from "./streetPaving";
import {beach,harbour,water} from "./harbour";
import {layerWeights,normals,type TerrainSkin} from "./terrainSkin";
import {liftOf,type Sculpted} from "./sculpt/painter";
import {finePoints,placeOf,reader,TILE,type Relief} from "./sculpt/relief";
import {footprint} from "./footprint";
import {measuredGround,surveyedHeight} from "./measured/ground";
import type {HeightMap} from "./measured/map";

/** Distribute a staggered lattice inside the outer ring. Keep density bounded for imported tracks. Pure. */
function landscapePoints(points:GroundPoint[],width:number,detailed:boolean,add:(x:number,z:number,rim:boolean)=>void) {
  const {corners,bounds}=footprint(points,width);
  const {x0,z0,x1,z1}=bounds, w=x1-x0, h=z1-z0;
  // The limestone steps need two samples per 10 m riser. Bound the interactive mesh
  // on long passes while keeping the existing spacing of manual terrain unchanged.
  const step=detailed ? Math.max(5,Math.ceil(Math.sqrt(w*h/120000)),Math.ceil(Math.max(w,h)/1000))
    : Math.max(4,Math.ceil(Math.sqrt(w*h/32000)),Math.ceil(Math.max(w,h)/400));
  // Keep the staggered rows clear of horizontal wall segments just as we do on the left and right.
  const first=Math.ceil(z0/step+.4), last=Math.floor(z1/step-.4);
  // Keep sampling the rim even when no complete grid row fits beside a long straight.
  const rows=Math.max(0,last-first+1);
  const left=new Float64Array(rows).fill(Infinity);
  const right=new Float64Array(rows).fill(-Infinity);
  for (let i=0;i<corners.length;i++) {
    const a=corners[i], b=corners[(i+1)%corners.length], dx=b.x-a.x, dz=b.z-a.z;
    const count=Math.ceil(Math.hypot(dx,dz)/step);
    for (let j=0;j<count;j++) add(a.x+dx*j/count,a.z+dz*j/count,true);
    if (!dz) continue;
    const start=Math.max(first,Math.ceil(Math.min(a.z,b.z)/step));
    const end=Math.min(last,Math.floor(Math.max(a.z,b.z)/step));
    for (let j=start;j<=end;j++) {
      const x=a.x+dx*(j*step-a.z)/dz;
      left[j-first]=Math.min(left[j-first],x);
      right[j-first]=Math.max(right[j-first],x);
    }
  }
  for (let j=first;j<=last;j++) {
    const shift=(j&1)*.5;
    const from=Math.ceil(left[j-first]/step-shift+.4), to=Math.floor(right[j-first]/step-shift-.4);
    for (let i=from;i<=to;i++) add((i+shift)*step,j*step,false);
  }
  return bounds;
}

/** How a road or a way of the pit lane stands on the ground. guide and points: its rows with the outer edge on both sides, behind all strips. space: decks
 * without ground, which no tunnel could open. The ground runs on below a bridge and above a tunnel. Those rows keep their places in the lists but shape and join nothing. Pure. */
function standing({guide,open,off,bridge,tunnel,clear}:Pick<ReturnType<typeof roadBoundary>,"guide"|"open"|"off"|"bridge"|"tunnel"|"clear">,points:GroundPoint[],space:boolean,base?:HeightMap) {
  const end=guide.length-1,over=(i:number)=>!!off?.[i];
  const before=(i:number)=>i ? over(i-1) : open || over(end-1),after=(i:number)=>i<end ? over(i) : open || over(0);
  const floating=(i:number)=>!!off && before(i) && after(i);
  const mouth=tunnel && !space ? mouths(guide,points,tunnel,{open,before,after,clear,ground:base && surveyedHeight(base)}) : undefined;
  /** The outline of the road on the ground, open towards every tunnel. bare: rows that leave the ground alone. */
  const outline=(at:GroundPoint[],bare=off)=>{
    const {edges:own}=boundary(at,bare);
    if (!mouth) return own;
    return own.filter(edge=>!edge.cap || !mouth.rows.includes(edge.row)).concat(mouth.edges);
  };
  const alone=(rows:boolean[]|undefined,at:GroundPoint[])=>rows && boundary(at,rows.map(on=>!on)).edges;
  // The field of the tunnels tells the height of their roofs. A row at the end of one belongs to the stretch before it.
  const roof=(i:number)=>Math.max(...[i-1,i].map(k=>tunnel?.[k] ? clear[k]+ROOF : 0)) || TUBE;
  const deck=alone(bridge,points),tube=space ? undefined : alone(tunnel,tunnel ? points.map((p,k)=>({...p,h:p.h+roof(k>>1)})) : points);
  return {over,before,after,floating,mouth,outline,deck:deck && edgeField(deck),tube:tube && edgeField(tube),structures:{deck,tube}};
}

/** Lay the ways of the pit lane beside the paved road. ground: the outline of everything on the ground. Pure. */
function laneSides(ways:PitWay[],paved:Field,ground:Field,space:boolean,base?:HeightMap) {
  return ways.flatMap(way=>beside(way,paved)).map(strip=>{
    const {rows:guide,clear}=strip,own=edgesOf(guide),some=(list:boolean[])=>list.some(Boolean) ? list : undefined;
    const bridge=some(strip.bridge),tunnel=some(strip.tunnel),off=some(strip.bridge.map((on,i)=>on || strip.tunnel[i]));
    const alone=(rows?:boolean[])=>rows && edgeField(boundary(own,rows.map(on=>!on)).edges);
    // Only a bridge or a tunnel has strips and walls of its own. On the ground the lane ends at its edge.
    const verges=off && vergePlan({guide,open:true,world:undefined,pit:undefined,spans:[],start:0,barriers:true},own,ground,[],{bridge,tunnel,deck:alone(bridge),tube:alone(tunnel)});
    const points=verges?.outer ?? own,stand=standing({guide,open:true,off,bridge,tunnel,clear},points,space,base);
    return {strip,guide,open:true,own,points,bridge,tunnel,off,clear,verges,...stand,edges:stand.outline(points)};
  });
}
export type LaneSide=ReturnType<typeof laneSides>[number];

type RoadSpace=(points:GroundPoint[])=>VergeOptions["room"];

/** The road with its strips, pits, bridges and tunnels, and the outline that it leaves on the ground, whatever land lies around it. whole: as for edgeSite. Pure. */
export function roadside(surface:RoadGuide,width:number,design?:FastDesign,whole=surface,heightMap?:HeightMap,spaceAt?:RoadSpace) {
  const {course,facilities,pit,generated,driving,roadField,groundField,vergeField,deckField,tubeField,site}=edgeSite(surface,design,whole);
  const {open,guide,beside:entered,bridge,tunnel,off}=driving;
  const space=generated?.form==="space";
  // These gaps also separate the houses and lamp posts on an existing hillside.
  const forest=design?.world==="favelas" ? forestZones(guide,open,generated?.seed ?? 1,course?.pit) : [];
  const coast=generated && coastline(generated.form,guide,driving.points,open);
  const streets=generated?.form==="favelas" ? paving(guide,open,forest,generated.seed,course?.pit)
    : generated && (generated.form==="norway" || generated.form==="redwood" || generated.form==="grandprix") ? regionalPaving(guide,generated.seed,generated.form)
    : generated && coast ? coastPaving(guide,open,markets(guide.at(-1)!.s),generated.seed,course?.pit) : undefined;
  // The posts belong to their own layer. Keep their longitudinal stations
  // and lateral offsets even when the terrain reaches all the way to the road.
  const automatic=generated && course,dress=automatic ? dressOf(design!) : undefined;
  const rails=!!automatic && (!dress!.ownWall || !walled(design!.world));
  const paint=surface.paint?.length ? areaField(surface.paint) : undefined,painted=paint && ((x:number,z:number)=>paint(x,z).d<0);
  const gone=surface.cleared?.length ? areaField(surface.cleared) : undefined,cleared=gone && ((x:number,z:number)=>gone(x,z).d<0);
  const options={beside:entered,bridge,tunnel,deck:deckField,tube:tubeField,rails,painted,cleared,room:spaceAt?.(driving.points)};
  const fitted=automatic && vergePlan(course,driving.points,vergeField,forest,{...options,auto:true,dress});
  // Entered edges and the shoulders of bridges and tunnels are part of the road. They stay without a design.
  // Only actual strips move the triangulation boundary. On a bare road the
  // same rows still locate lamps and rail panels just beyond the pavement.
  const authored=()=>vergePlan(site,driving.points,vergeField,forest,options);
  const verges=fitted ? fitted.rows.some(r=>r.outer>0) ? fitted : undefined : (entered || off) && authored();
  const sockets=fitted ?? (course ? verges ?? authored() : undefined);
  // Triangulate up to the outside of the runoff. Placement and clearance
  // still refer to the actual edge of the road or the pit apron.
  const points=verges?.outer ?? driving.points;
  const bay=generated?.form==="morocco" ? harbour(guide,points,width) : undefined;
  const base=generated ? undefined : heightMap;
  const stand=standing(driving,points,space,base),edges=verges ? stand.outline(points) : driving.edges,own=edgeField(edges);
  const lanes=laneSides(surface.pits?.ways ?? [],own,vergeField,space,base),fields=(key:"deck"|"tube")=>[stand[key],...lanes.map(l=>l[key])].flatMap(f=>f ?? []);
  const nearest=lanes.length ? joinedField(own,lanes.map(l=>edgeField(l.edges))) : verges ? own : groundField;
  const [deck,tube]=(["deck","tube"] as const).map((key):Field|undefined=>{ const [first,...rest]=fields(key); return first && joinedField(first,rest); });
  const structures=[stand,...lanes].map(l=>l.structures);
  return {...stand,course,facilities,pit,generated,driving,roadField,groundField,site,space,forest,coast,streets,paint,sockets,verges,points,bay,edges:edges.concat(...lanes.map(l=>l.edges)),nearest,deck,tube,lanes,structures};
}
export type Roadside=ReturnType<typeof roadside>;

/** Metres of level ground around a grandstand. The land has a point only every few metres, and the triangle at its corner must not rise yet. */
const LEVEL_AROUND=4;
/** The ground of a grandstand that the author chose. Hills begin right beside a road, and without level ground it would find no place on most of them.
 * That of a design keeps to the land as it is. Pure. */
function standArea(looks:RoadGuide["looks"],course:Course|undefined,nearest:(x:number,z:number)=>{d:number}):Pick<Area,"loops">[] {
  if (!looks?.stand || !course?.stand) return [];
  const size=standGround[looks.stand],site=standSite(course,nearest,size),[w,d]=[size[0]/2+LEVEL_AROUND,size[1]/2+LEVEL_AROUND];
  return site ? [{loops:[[[-w,-d],[w,-d],[w,d],[-w,d]].map(([along,across])=>{ const {x,z}=site.at(along,across); return {x,y:z}; })]}] : [];
}

/** Triangulate the shared land once for a road footprint and margin. Keep the samples for
 * subsequent hill, scale and slope edits, which only move vertices vertically. sculpt: the land shaped by hand. Pure. */
export function terrainSites(surface:RoadGuide,width:number,design?:FastDesign,sculpt?:Relief,heightMap?:HeightMap,widthEdited=false,spaceAt?:RoadSpace) {
  const {course,facilities,generated,driving,roadField,groundField,space,forest,coast,streets,paint,sockets,verges,points,bay,floating,over,before,after,mouth,outline,edges,nearest,deck,tube,lanes,pit,structures}=roadside(surface,width,design,surface,heightMap,spaceAt);
  const {open,guide,bridge,tunnel,clear,off}=driving, end=guide.length-1;
  // The roof of a banked tunnel is higher in the middle than over its lower edge.
  const lean=[{guide,tunnel},...lanes].reduce((h,l)=>l.tunnel ?
    l.guide.reduce((m,r,i)=>l.tunnel![i] ? Math.max(m,Math.abs(r.rise)) : m,h) : h,0);
  const measured=generated ? undefined : heightMap;
  const coords:number[]=[], edgeHeight:number[]=[], distances:number[]=[];
  function push(x:number,z:number,h:number,d:number) {
    coords.push(x,z);
    edgeHeight.push(h);
    distances.push(d);
  }
  // Keep the bed attached to the original road and pit. Widening a twisting
  // banked bed across both footways can lift its diagonal through the asphalt.
  if (verges) for (const p of driving.points) push(p.x,p.z,p.h,0);
  const outerStart=distances.length;
  points.forEach((p,i)=>push(p.x,p.z,floating(i>>1) ? nearest(p.x,p.z).h : p.h,0));
  // The corners of a mouth, except those that the road on the ground already has.
  const shared=new Set(points.filter((_,i)=>!floating(i>>1)));
  for (const p of mouth?.corners ?? []) if (!shared.has(p)) push(p.x,p.z,p.h,0);
  // The ways of the pit lane, with the place of each of their edge points in the lists. Below a bridge and above a tunnel they have none.
  const placed=lanes.map(({points:at,floating:free,mouth:portal})=>{
    const index=at.map((p,i)=>{
      if (free(i>>1)) return -1;
      // Both edges are one point where the lane leaves the road.
      if (i&1 && Math.hypot(p.x-at[i-1].x,p.z-at[i-1].z)<1e-4) return distances.length-1;
      push(p.x,p.z,p.h,0);
      return distances.length-1;
    });
    const own=new Set(at.filter((_,i)=>index[i]>=0));
    for (const p of portal?.corners ?? []) if (!own.has(p)) push(p.x,p.z,p.h,0);
    return index;
  });
  const closeTo=lanes.length ? edgeField(lanes.flatMap(l=>l.edges)) : undefined;
  // Sample the end caps too. Otherwise the triangulation cuts across wide, banked finishes.
  const spacing=Math.max(3.2,surface.length/20000);
  for (const {a,b,dx,dz,length2,cap,row,pitch} of edges) {
    // Two outlines side by side need points closer together than the gap between them.
    const tight=closeTo && Math.abs(closeTo((a.x+b.x)/2,(a.z+b.z)/2,false,Math.sqrt(length2)+4).d)<Math.sqrt(length2)/2+3;
    const n=Math.ceil(Math.sqrt(length2)/(pitch ?? (tight ? .6 : spacing)));
    for (let j=1;j<n;j++) push(a.x+dx*j/n,a.z+dz*j/n,a.h+(b.h-a.h)*j/n,0);
    // A rapid change of width can put the next rim inside the diametral
    // circle of a cap interval. Split at its projection so the triangulation
    // keeps the bridge end instead of cutting diagonally across the asphalt.
    if (!measured && cap && bridge) {
      const j=bridge[row] ? row-1 : row+1;
      if (j>=0 && j<=end) for (const p of [points[2*j],points[2*j+1]]) {
        const u=((p.x-a.x)*dx+(p.z-a.z)*dz)/length2;
        if (u<=0 || u>=1) continue;
        const x=a.x+dx*u,z=a.z+dz*u;
        if ((x-p.x)**2+(z-p.z)**2<length2/(4*n*n)) push(x,z,a.h+(b.h-a.h)*u,0);
      }
    }
    // The outline of painted ground meets the road in a point of its own.
    if (paint) for (let j=0;j<n;j++) {
      const on=(t:number)=>paint(a.x+dx*t,a.z+dz*t).d<0;
      let low=j/n,high=(j+1)/n;
      const start=on(low);
      if (start===on(high)) continue;
      for (let k=0;k<8;k++) { const mid=(low+high)/2; if (on(mid)===start) low=mid; else high=mid; }
      if ((low-j/n)*n>.05 && ((j+1)/n-low)*n>.05) push(a.x+dx*low,a.z+dz*low,a.h+(b.h-a.h)*low,0);
    }
  }
  const contact=distances.length;
  // Lay the outline of painted ground into the land, close enough together that no other edge cuts across it.
  if (!measured && surface.paint) for (const {loops} of surface.paint) for (const loop of loops) loop.forEach((p,i)=>{
    const q=loop[(i+1)%loop.length],n=Math.max(1,Math.ceil(Math.hypot(q.x-p.x,q.y-p.y)/2.5));
    for (let k=0;k<n;k++) {
      const x=p.x+(q.x-p.x)*k/n,z=p.y+(q.y-p.y)*k/n,{d,h}=nearest(x,z,true);
      if (d>.4 && d<width-2) push(x,z,h,d);
    }
  });
  const crowded=(x:number,z:number)=>!!paint && Math.abs(paint(x,z).d)<1.6;
  // A narrow shoulder retains detail along the pavement even on a large, coarse landscape.
  if (!measured) for (let i=0;i<points.length;i+=2) {
    if (floating(i/2)) continue;
    const a=points[i], b=points[i+1], dx=a.x-b.x, dz=a.z-b.z;
    const offset=2/(Math.hypot(dx,dz)||1);
    for (const sign of [-1,1]) {
      const p=sign===1 ? a : b, x=p.x+sign*dx*offset, z=p.z+sign*dz*offset;
      const {d,h}=nearest(x,z,true);
      if (d>1 && !crowded(x,z)) push(x,z,h,d);
    }
  }
  // The same detail beside the pit lane, at every fourth of its close rows.
  if (!measured) for (const {points:at,floating:free} of lanes) for (let i=0;i<at.length;i+=8) {
    if (free(i/2)) continue;
    const a=at[i],b=at[i+1],dx=a.x-b.x,dz=a.z-b.z,offset=2/(Math.hypot(dx,dz)||1);
    for (const [p,sign] of [[a,1],[b,-1]] as const) {
      const x=p.x+sign*dx*offset,z=p.z+sign*dz*offset,{d,h}=nearest(x,z,true);
      if (d>1 && !crowded(x,z)) push(x,z,h,d);
    }
  }
  // The bank under a bridge and the cover of a tunnel are steep and can be narrower than the landscape grid.
  if (!space && !measured) for (const line of [{guide,points,bridge,off,over},...lanes]) if (line.off) alongside(line);
  function alongside({guide,points,bridge,over}:Pick<LaneSide,"guide"|"points"|"bridge"|"over">) {
    const pitch=Math.max(3,surface.length/4000),margin=2.5;
    const cross=(i:number,s:number,short=false)=>{
      const t=clamp((s-guide[i].s)/(guide[i+1].s-guide[i].s),0,1);
      const mix=(k:number,axis:"x"|"z")=>points[k][axis]+(points[k+2][axis]-points[k][axis])*t;
      const x=mix(2*i,"x"),z=mix(2*i,"z"),u=mix(2*i+1,"x")-x,v=mix(2*i+1,"z")-z,width=Math.hypot(u,v)||1;
      const n=Math.max(3,Math.ceil((width+6)/(short ? 1 : 4)));
      for (let j=0;j<=n;j++) {
        const f=(-3+(width+6)*j/n)/width,X=x+u*f,Z=z+v*f,{d,h}=nearest(X,Z,true);
        if (d>(short ? 0 : margin) && !crowded(X,Z)) push(X,Z,h,d);
      }
    };
    let next=0;
    for (let i=0;i<guide.length-1;i++) {
      for (;over(i) && next<guide[i+1].s;next+=pitch) cross(i,next);
      next=Math.max(next,guide[i+1].s);
    }
    // When the two abutments leave less than a sampling interval, no row may
    // survive the margins. A one-metre row separates their road-height caps.
    for (const [a,b] of bridgeRuns(bridge,guide.length)) if (guide[b].s-guide[a].s<2*margin+pitch) {
      const mid=(guide[b].s+guide[a].s)/2;
      let i=a;
      while (i+1<b && guide[i+1].s<mid) i++;
      cross(i,mid,true);
    }
  }
  const rim:number[]=[];
  const remaining=space && verges?.auto ? width-shoulder : width;
  if (space) deckRing(edges,remaining,(x,z)=>{
    const {d,h}=nearest(x,z,true);
    if (d>2.5) push(x,z,h,d);
  });
  const perimeter=space || measured ? footprint(points,remaining) : undefined;
  const limit=measured && widthEdited ? perimeter : undefined;
  const bounds=perimeter?.bounds ?? landscapePoints(points,width,!!generated,(x,z,outer)=>{
    const {d,h}=nearest(x,z,true);
    if (outer) rim.push(distances.length);
    if (outer || d>2.5 && !crowded(x,z)) push(x,z,h,d);
  });
  if (sculpt && !space && !measured) {
    const {inside}=footprint(points,width);
    for (const [x,z] of finePoints(sculpt)) if (inside(x,z)) {
      const {d,h}=nearest(x,z,true);
      if (d>2.5 && !crowded(x,z)) push(x,z,h,d);
    }
  }
  const grid=generated && !space ? terrainGrid(bounds,off?.slice(0,end).every(Boolean) ? roadField : groundField,driving.points,!!coast) : undefined;
  const datum=generated || measured ? undefined : regionalHeight(bounds,nearest);
  const base=datum ? Float32Array.from(distances,(_,i)=>datum(coords[i*2],coords[i*2+1])) : new Float32Array();
  const indices:number[]=[];
  // Triangulate the ground alone. Without a bridge or tunnel that is every vertex after the bed.
  const kept=!measured && off && Array.from({length:distances.length-outerStart},(_,i)=>i+outerStart)
    .filter(i=>i>=outerStart+points.length || !floating((i-outerStart)>>1));
  const plane=measured ? new Float64Array() : kept ? Float64Array.from(kept.flatMap(i=>[coords[2*i],coords[2*i+1]])) : new Float64Array(coords).subarray(2*outerStart);
  const t=plane.length<6 ? new Uint32Array() : new Delaunator(plane).triangles;
  const vertex=(i:number)=>kept ? kept[i] : i+outerStart;
  for (let i=0;i<t.length;i+=3) {
    const a=vertex(t[i]), b=vertex(t[i+1]), c=vertex(t[i+2]);
    // Interpolation along straight boundaries leaves sub-micrometre rounding errors in plan.
    // Those triangles become tall vertical fins when their vertices are lifted onto hills.
    const dx=coords[2*b]-coords[2*a], dz=coords[2*b+1]-coords[2*a+1];
    const ex=coords[2*c]-coords[2*a], ez=coords[2*c+1]-coords[2*a+1];
    if (Math.abs(dx*ez-dz*ex)<1e-7*Math.max(Math.abs(dx),Math.abs(dz),Math.abs(ex),Math.abs(ez))) continue;
    if (a<contact && b<contact && c<contact) {
      const x=(coords[2*a]+coords[2*b]+coords[2*c])/3;
      const z=(coords[2*a+1]+coords[2*b+1]+coords[2*c+1])/3;
      if (nearest(x,z).d<0) continue;
    }
    indices.push(a,b,c);
  }
  // Keep the bed coarse. A 12 cm pavement normally suffices. For a short dip, bound how
  // far the cubic profile can fall below its chord with t*(1-t) <= 1/4 at both ends.
  const bed=distances.length, bedStart=indices.length;
  const drop=new Float64Array(guide.length).fill(.12);
  for (let j=1;j<guide.length;j++) {
    const a=guide[j-1], b=guide[j], ds=b.s-a.s, dh=b.h-a.h;
    const sag=Math.max(dh-ds*a.grade,ds*b.grade-dh)/4;
    // Leave two centimetres of clearance even at the bottom of the dip.
    drop[j-1]=Math.max(drop[j-1],sag+.02);
    drop[j]=Math.max(drop[j],sag+.02);
  }
  driving.points.forEach((p,i)=>{
    // The measured pavement may dip between the two rims. Use the same
    // clearance below every facet of the incoming and outgoing spans.
    const j=i>>1,low=Math.min(guide[j].rim?.low ?? Infinity,guide[j+1]?.rim?.low ?? Infinity);
    push(p.x,p.z,Math.min(p.h-drop[j],low-.02),-1);
  });
  for (let i=0;i<points.length-2;i+=2) {
    if (over(i/2)) continue;
    const a=bed+i;
    // The lower diagonal of a twisting quad stays below the fine driving surface.
    if (guide[(i>>1)+1].crossSlope>guide[i>>1].crossSlope) indices.push(a,a+1,a+3,a,a+3,a+2);
    else indices.push(a,a+1,a+2,a+2,a+1,a+3);
    indices.push(i,i+2,a,i+2,a+2,a, i+1,a+1,i+3,i+3,a+1,a+3);
  }
  lanes.forEach(({guide:rows,own,over:above},k)=>{
    const top=placed[k],low=distances.length;
    own.forEach(p=>push(p.x,p.z,p.h-.12,-1));
    for (let i=0;i<own.length-2;i+=2) {
      if (above(i/2)) continue;
      const a=low+i;
      if (rows[(i>>1)+1].crossSlope>rows[i>>1].crossSlope) indices.push(a,a+1,a+3,a,a+3,a+2);
      else indices.push(a,a+1,a+2,a+2,a+1,a+3);
      const [l,r,m,n]=top.slice(i,i+4);
      if (Math.min(l,r,m,n)>=0) indices.push(l,m,a,m,a+2,a, r,a+1,n,n,a+1,a+3);
    }
  });
  // Close the bed at both ends of a route and of every bridge and tunnel.
  for (let k=0;k<=end;k++) {
    const i=2*k;
    if (before(k) && !after(k)) indices.push(i,i+bed,i+1,i+1,i+bed,i+bed+1);
    if (after(k) && !before(k)) indices.push(i,i+1,i+bed,i+1,i+bed+1,i+bed);
  }
  // Woods and houses may stand on top of a tunnel.
  const clearOf=(points:GroundPoint[],tunnel?:boolean[],portal?:typeof mouth)=>edgeField(boundary(points,tunnel).edges.concat(portal?.edges ?? []));
  const treeless=tunnel ? joinedField(clearOf(driving.points,tunnel,mouth),lanes.map(l=>clearOf(l.own,l.tunnel,l.mouth))) : roadField;
  // Painted ground lies level with the road unless it is draped over the land. Trees and houses keep clear of it as they do of the road, and the slope begins behind it.
  const apart=paint ? paintedField(treeless,paint) : treeless;
  const levelled=[...surface.paint?.filter(a=>!a.drape) ?? [],...standArea(surface.looks,facilities,apart)],level=levelled.length ? areaField(levelled) : undefined;
  const data=measured ? measuredGround(measured,{coords,edgeHeight,distances,indices,bed},edges,nearest,sculpt,limit,surface.paint,
    tunnelCovers([{points,off,mouth},...lanes])) : {
    bounds,coords:new Float64Array(coords),edgeHeight:new Float32Array(edgeHeight),base,bedStart,
    distances:new Float32Array(distances),triangles:new Uint32Array(indices),rim:new Uint32Array(rim),grip:undefined,tileEnds:undefined,pieces:undefined};
  const banks=level && data.distances.map((d,i)=>d>0 ? Math.max(0,Math.min(d,level(data.coords[2*i],data.coords[2*i+1]).d)) : d);
  return {width,sculpt,world:design?.world,course,facilities,nearest:apart,paint:paint && {at:paint,areas:surface.paint!},banks,outside:nearest,road:groundField,deck,tube,lean,lanes,placed,pit,bridge,tunnel,clear,off,outline,open,contact,points:driving.points,guide,sockets,verges,outerStart,forest,streets,bay,coast,
    grid,...data,limit,structures,rails:fittedLines(surface,open,verges),survey:measured,measured:!!measured,originalGate:!design && projectGate(surface.looks)};
}

export type TerrainSites=ReturnType<typeof terrainSites>;

/** A falling hillside starts at the foot of the masonry. Use that lower
 * contour for every nearby sample, including interpolated edge points.
 * The top of the runoff and the road bed keep their authored heights. Pure. */
function retainingBase(sites:TerrainSites,height:(x:number,z:number,d:number,i:number)=>number) {
  const {verges,course,outside}=sites;
  if (!verges || !course) return;
  const end=course.guide.at(-1)!.s;
  let lowered=false;
  const feet=verges.outer.map((point,i)=>{
    if (sites.off?.[i>>1] || sites.off?.[(i>>1)-1]) return point;
    const {ux,uz,outer,s,reach,cosine,walk}=verges.rows[i],{x,z,h}=point;
    // Sample one runoff width downhill. A metre of fill needs no wall.
    // Leave half the drop to the graded bank, up to two storeys of masonry.
    const a=x+ux*12,b=z+uz*12;
    const fill=h-height(a,b,outer+12,sites.outerStart+i);
    if (fill<=1 || outer<=2) return point;
    // Close the wall gently at an open end and before the next hairpin.
    const room=Math.min(outside(a,b).d,course.open ? Math.min(s,end-s) : Infinity);
    // Taper only where the verge is squeezed. The complete Redwood section is
    // just 2.4 m across and can still carry the full wall down to the bank.
    const taper=Math.min(2,reach*cosine+walk-2);
    const drop=Math.min(8,(fill-1)*.5)*smooth(clamp(room/12,0,1))*smooth(clamp((outer-2)/taper,0,1));
    if (!drop) return point;
    // A wall at an upper runoff can cross a tunnel obliquely. Stop its foot
    // in the soil over the lining, without raising the upper verge itself.
    const bottom=sites.tube ? Math.max(h-drop,coverHeight(sites.tube(x,z),sites.lean)) : h-drop;
    if (bottom>=h) return point;
    lowered=true;
    return {x,z,h:bottom};
  });
  return lowered ? joinedField(edgeField(sites.outline(feet)),sites.lanes.map(l=>edgeField(l.edges))) : undefined;
}

/** What a brush needs once cliffs are carved into the land: the land before, and the height of each vertex without what was shaped by hand. Pure. */
function onCliffs(state:Sculpted,top:ShapedLand,land:ShapedLand,read:ReturnType<typeof reader>):Sculpted {
  if (land===top) return state;
  const bed=top.distances.indexOf(-1),limit=(list:Float32Array|undefined,none:number)=>list && land.distances.map((_,i)=>i<bed ? list[i] : none);
  const base=land.distances.map((_,i)=>{
    if (i<bed) return state.base[i];
    const h=land.positions[3*i+1],[d,w]=read(land.positions[3*i],land.positions[3*i+2]);
    return w<.99 ? (h-d)/(1-w) : h;
  });
  return {banks:land.distances.map((d,i)=>i<bed ? state.banks[i] : d),base,floor:limit(state.floor,-Infinity),roof:limit(state.roof,Infinity),
    cut:{positions:top.positions,triangles:top.triangles.subarray(0,top.bedStart),banks:state.banks,base:state.base}};
}
/** The painted lines of the pit lane, and the strips, slabs, piers and tubes of the bridges and tunnels of the pit lane. land: the shaped ground, or nothing in space. Pure. */
function laneShells(sites:TerrainSites,land?:Parameters<typeof bridgeShells>[1]) {
  return sites.lanes.flatMap((lane,i)=>{
    const own=lane.verges && {...lane,verges:lane.verges,outside:sites.outside,contact:sites.contact};
    return [...laneLines(lane.strip),...own ? [...vergeMeshes(own.verges),...bridgeShells(own,land),...tunnelShells(own)] : []].map(shell=>({...shell,name:"pit_"+i+"_"+shell.name}));
  });
}

/** The asphalt of the boxes and of both ways as one mesh. Undefined without pits. Pure. */
export function pitSurface({pit,course,guide,lanes}:Pick<TerrainSites,"pit"|"course"|"guide"|"lanes">) {
  return pit && pitMesh([apron(course?.guide ?? guide,pit),...lanes.map(l=>stripMesh(l.strip,pit))]);
}

/** The shares of ground and rock per vertex once walls are carved. All that carving adds lies within rock. Pure. */
function blended(steep:Float32Array,before:ShapedLand,after:ShapedLand) {
  const bed=before.distances.indexOf(-1),added=after.distances.length-before.distances.length,weights=new Float32Array(4*after.distances.length);
  for (let i=0;i<after.distances.length;i++) {
    const rock=i<bed ? steep[i] : i<bed+added ? 1 : 0;
    weights[4*i]=1-rock;
    weights[4*i+1]=rock;
  }
  return weights;
}

/** Metres behind a road or level strip that drain away at 2.5%. */
const DRAIN=2;
/** Blend the bank into the surrounding landscape. Manual terrain can extend
 * the transition on a steep climb. Pure. */
function bankHeight(edge:number,natural:number,bank:number,blend:number,extend=false) {
  const low=edge-Math.min(DRAIN,bank)*.025;
  const reach=extend ? Math.max(blend,Math.abs(natural-low)*1.25) : blend;
  return low+(natural-low)*smooth(clamp((bank-DRAIN)/reach,0,1));
}

/** Smoothly cut down or fill up from the undisturbed landscape to each banked shoulder. Pure. */
export function shapeTerrain(sites:TerrainSites,settings:TerrainOptions,skin?:TerrainSkin,paint?:WalkPaint) {
  if (settings.form==="space") {
    const land=spaceDeck(sites,settings.width-(sites.verges?.auto ? shoulder : 0),settings.blend);
    const verges=sites.verges ? vergeMeshes(sites.verges,land.positions.subarray(sites.outerStart*3),skin,paint) : [];
    verges.push(...bridgeShells(sites),...tunnelShells(sites),...laneShells(sites));
    const ground=liftPaint(land,sites,skin,land.normal);
    return {...land,...ground.land,verges:[...verges,...ground.meshes],bay:undefined,sea:undefined,seed:settings.seed,sculpted:undefined};
  }
  const bay=settings.relief>0 ? sites.bay : undefined;
  const {coords,edgeHeight,base,distances,triangles,rim,bedStart,outerStart,banks}=sites;
  const positions=new Float32Array(distances.length*3),landform=new Float32Array(distances.length);
  const {height,crest}="enabled" in settings ? generatedHeights(sites.grid!,settings,sites.coast)
    : {height:(x:number,z:number,_d:number,i:number)=>base[i]+reliefAt(x,z,settings),crest:undefined};
  const earth="enabled" in settings && isEarth(settings.form) ? settings.form : undefined;
  const footing=earth ? retainingBase(sites,height) : undefined;
  for (let i=0;i<distances.length;i++) {
    const x=coords[i*2], z=coords[i*2+1], d=distances[i];
    let h=footing && i>=outerStart && d>=0 && d<settings.blend+2 ? footing(x,z,true).h : edgeHeight[i];
    if (d>0) {
      const bank=banks?.[i] ?? d;
      if (!sites.measured) {
        h=bankHeight(h,height(x,z,d,i),bank,settings.blend,!sites.grid);
      } else {
        // A survey already meets the road. Only a closer level strip starts a new bank.
        if (bank<d && bank<settings.blend+DRAIN) {
          const slope=bankHeight(sites.outside(x,z,true).h,h,bank,settings.blend);
          // Keep the drain behind even the narrowest strip. At its ends, fade back
          // to the survey where the unpainted road becomes nearer than the strip.
          const drain=clamp(d-LAYERS.runoff.width[0],0,DRAIN);
          h=slope+(h-slope)*smooth(Math.max(0,bank-drain)/(d-drain));
        }
        if (!("enabled" in settings) && settings.form!=="flat") h+=reliefAt(x,z,settings)*smooth(clamp((bank-DRAIN)/settings.blend,0,1));
      }
    }
    positions[3*i]=x;
    positions[3*i+1]=landform[i]=h;
    positions[3*i+2]=z;
  }
  const beside=banks ?? distances,read=reader(sites.sculpt ?? {tiles:{}});
  if (sites.sculpt) {
    const strokes=Object.keys(sites.sculpt.tiles).map(placeOf);
    for (const {from,to,bounds} of sites.pieces ?? [{from:0,to:distances.length,bounds:undefined}]) {
      // The bilinear brush reads the first node up to a metre outside its square.
      if (bounds && !strokes.some(([x,z])=>bounds.x1>=x-1 && bounds.x0<=x+TILE && bounds.z1>=z-1 && bounds.z0<=z+TILE)) continue;
      for (let i=from;i<to;i++) if (beside[i]>0) {
        const [d,w]=read(coords[i*2],coords[i*2+1]);
        positions[3*i+1]=landform[i]+liftOf(landform[i],beside[i],d,w);
      }
    }
  }
  const {floor,roof}=clearances(sites,landform);
  // What the water, the tunnels and the bridges need holds for shaped land as well.
  if (bay || floor || roof) for (let i=0;i<distances.length;i++) if (distances[i]>0) {
    let h=positions[3*i+1];
    if (bay) h=beach(bay,coords[i*2],coords[i*2+1],h,distances[i]);
    if (floor) h=Math.max(h,floor[i]);
    if (roof) h=Math.min(h,roof[i]);
    positions[3*i+1]=h;
  }
  const top={positions,triangles,distances,rim,bedStart,cliffStart:bedStart,grip:sites.grip,tileEnds:sites.tileEnds};
  // Without a design one rock meets one ground.
  const faces=triangles.subarray(0,bedStart),bare=skin?.base ? steepness(normals(positions,faces),faces,distances.length) : undefined;
  const land=skin?.cliff ? carveCliffs(top,settings.seed,bare) : top;
  // Sample the finished triangles once. Farms, trees, the renderer and both exporters
  // read the very same surface and meadow, rock, scree and forest proportions.
  const biome=earth ?? (sites.world && isEarth(sites.world) ? sites.world : undefined);
  const normal=skin || sites.grid || biome ? normals(land.positions,land.triangles.subarray(0,land.bedStart)) : undefined;
  const weights=normal && (biome || skin?.layers.length===4) ? layerWeights(land,normal,settings.seed,crest,biome) : bare && blended(bare,top,land);
  const tint=normal && "enabled" in settings && skin?.layers.length===1 ? planetColours(land,normal,settings) : undefined;
  const verges=sites.verges ? vergeMeshes(sites.verges,land.positions.subarray(outerStart*3),skin,paint) : [];
  verges.push(...bridgeShells(sites,land),...tunnelShells(sites),...laneShells(sites,land));
  if (bay) verges.push(water(bay));
  const sea=settings.relief>0 ? sites.coast?.sea : undefined;
  const waves=sea!==undefined && earth ? seaMesh(earth,sea,top) : undefined;
  if (waves) verges.push(waves);
  const ground=liftPaint(land,sites,skin,normal);
  verges.push(...ground.meshes);
  return {...land,...ground.land,normal,weights,tint,hull:undefined,verges,bay,sea,seed:settings.seed,sculpted:onCliffs({banks:beside,base:landform,floor,roof},top,land,read) as Sculpted|undefined};
}
