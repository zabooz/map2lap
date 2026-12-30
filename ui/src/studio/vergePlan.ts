import {worlds,type SongDesign} from "../designCatalog";
import {clamp} from "./curves";
import {besidePit,pitSide,roadAt,type Course} from "./designCourse";
import {BARRIER_ROOM,dressed,dressOf,hasSidewalk,type Dress} from "./dress";
import {edgeOf,PLAIN_WIDTH,type Edge,type Edges,type Sides} from "./edges";
import type {FastDesign} from "./fastDesign";
import type {Layout} from "./layout";
import {generatedTerrain,smooth} from "./landscape";
import rules from "./songRules.json";
import type {GroundPoint,edgeField} from "./terrainField";

type Nearest=ReturnType<typeof edgeField>;
/** The road that the verges run along. Without a design it has no world and no structures. */
export interface VergeSite extends Pick<Course,"guide"|"open"|"pit"|"spans"|"start"|"barriers"> {world?:SongDesign}
export interface VergeOptions {
  beside?:(Edges|undefined)[]; // entered edges of the stretch that starts at each row
  auto?:boolean;               // the design adds its own strips where nothing is entered
  bridge?:boolean[];           // whether the stretch that starts at each row is a bridge
  tunnel?:boolean[];           // the same for a tunnel
  deck?:Nearest;               // distance to the edges of the bridges alone
  tube?:Nearest;               // and to those of the tunnels
  painted?:(x:number,z:number)=>boolean; // ground that was painted, where the strips end at the shoulder
  cleared?:(x:number,z:number)=>boolean; // where the author erased the runoff
  rails?:boolean;              // guard rails stand along the outside instead of a plain wall
  dress?:Dress;                // what applies to the whole road
  room?:(k:number,p:GroundPoint,ux:number,uz:number,span:number,edge?:Edge)=>number;
}
/** Height of a sidewalk in metres, that of Map2Lap's other roads (`CURB_H` in engine/sidewalks.py). A wheel climbs it. */
export const CURB=.15;
/** Thickness of the walls that Favelas has at its lookouts and Morocco along the quay. */
const PARAPET={favelas:.19,morocco:.34};
/** How far from the road painted ground is followed to its outside. Beyond that a barrier would stand out of sight, so there is none. */
const FOLLOW=60;
/** Worlds whose strip ends in a wall of its own instead of guard rails. */
export const walled=(world?:SongDesign)=>world==="city" || world==="favelas" || world==="morocco";
const CONCRETE=.24; // thickness of the plain barrier in metres
export const DECK_SHOULDER=1; // metres beside the road of a bridge or tunnel, where every metre has to be built
const DECK_WALK=1.2;
export type VergePlan=ReturnType<typeof vergePlan>;
export type VergeRow=VergePlan["rows"][number];

/** Market fronts, the width of the stone pavement and the sheltered bay share
 * the same quarters even when the two kerbs have different lengths. Pure. */
export function markets(length:number,count=Math.max(1,Math.round(length/1620))) {
  const span=length/count,street=Math.min(720,.72*span,Math.max(230,.39*span));
  return Array.from({length:count},(_,i)=>{
    const start=i*span+(span-street)/2;
    return {start,end:start+street,approach:i*span};
  });
}

/** Signed curvature over one 10 m window. Use distances along the guide so an
 * extra elevation key cannot turn a small kink into a racing bend. Pure. */
export function curvature(guide:Course["guide"]) {
  return guide.map(({s})=>{
    const a=roadAt(guide,s-5).right,b=roadAt(guide,s+5).right;
    return Math.atan2(a[0]*b[2]-a[2]*b[0],a[0]*b[0]+a[2]*b[2])/10;
  });
}

/** Whether a design paints kerbs of its own at the bends of a lap. Pure. */
export const racing=(world?:SongDesign)=>!(walled(world) || world && world in rules.coasts || world==="redwood" || world==="touge" || world==="space");

function racingKerbs(course:VergeSite) {
  const {guide,open,world,pit,spans}=course,n=guide.length,length=guide[n-1].s;
  const mask=new Uint8Array(n);
  if (open || !racing(world)) return mask;
  const bends=curvature(guide);
  const clear=(s:number)=>s>course.start+12 && s<length-12 && !besidePit(pit,s) &&
    !spans.some(({from,to})=>s>=from-20 && s<=to+20);
  // As in songmars.kerbs, clip short wiggles, paint the apex and the exit on
  // the other side. The last two car lengths remain clear after a bend.
  for (let a=0;a<n;) {
    if (Math.abs(bends[a])<=1/rules.bendRadius) { a++; continue; }
    let b=a,peak=0,total=0;
    while (b<n && Math.abs(bends[b])>1/rules.bendRadius) {
      peak=Math.max(peak,Math.abs(bends[b]));
      total+=bends[b++];
    }
    const end=guide[b-1].s,span=end-guide[a].s;
    if (span>=10) {
      const side=total<0 ? 1 : 2;
      for (let i=a;i<n && guide[i].s<=end+10;i++) if (clear(guide[i].s)) {
        if (i<b && bends[i]*Math.sign(total)>=.75*peak) mask[i]|=side;
        if (guide[i].s>=end-span/4) mask[i]|=3-side;
      }
    }
    a=b;
  }
  return mask;
}

/** The quay narrows between towns, the Rio sidewalk at forest clearings.
 * Pit garages use the additional apron and never share it with a sidewalk. Pure. */
type Zone={start:number;end:number};
function profile(world:SongDesign|undefined,s:number,zones:Zone[]) {
  if (world==="touge") return {field:rules.touge.gutter,walk:rules.touge.shelf,rise:0};
  if (world==="redwood") return {field:rules.redwood.verge,walk:0,rise:0};
  if (world==="favelas") {
    // Keep a broad landing at the houses, a narrow coping in a clearing.
    const gap=Math.max(0,...zones.map(z=>Math.min(s-z.start,z.end-s)));
    const forest=smooth(clamp((gap-4)/6,0,1));
    return {field:rules.gutter+1.55*smooth(clamp(gap/30,0,1)),walk:5.72-5.22*forest,rise:.57*forest};
  }
  if (world==="morocco") {
    const gap=Math.min(...zones.map(z=>Math.max(z.start-s,s-z.end)));
    return {field:2+(rules.field-2)*smooth(clamp(gap/55,0,1)),walk:.34+6*smooth(clamp((9-gap)/8,0,1)),rise:0};
  }
  // The concrete city deck has no gravel. Jungle stilt houses need an
  // unobstructed strip immediately beyond the village's five-metre verge.
  if (world==="city") return {field:0,walk:.9,rise:0};
  if (world==="space") return {field:0,walk:0,rise:0};
  return {field:world==="jungle" ? 5 : rules.field,walk:0,rise:0};
}

/** Reserve wall thickness before the clear walking width. A freestanding rail has its own posts in the runoff. Pure. */
function wallWidth(world:SongDesign|undefined,rise:number,edge:Edge,{auto,rails,dress}:VergeOptions,bridge:boolean) {
  if (edge.barrierType) return 0;
  if (!(edge.barrier ?? dress?.wall ?? true)) return 0;
  if (auto && dress?.ownWall!==false) {
    if (world==="morocco") return PARAPET.morocco;
    if (world==="favelas" && rise) return PARAPET.favelas;
    if (world==="city") return CONCRETE;
  }
  return bridge || edge.barrier && !rails && !(auto && world==="favelas") ? CONCRETE : 0;
}

/** Width of the asphalt shoulder, the runoff behind it, the footway and its rise beside one stretch. Entered values replace
 * those of the design, and without a design there is nothing until something is entered. Pure. */
function strip(world:SongDesign|undefined,s:number,zones:Zone[],edge:Edge|undefined,{auto,rails,dress}:VergeOptions,bridge=false,tunnel=false) {
  const base=auto ? {shoulder:rules.shoulder,...profile(world,s,zones)} : {shoulder:0,field:0,walk:0,rise:0};
  const street=auto && hasSidewalk(world),kind=edge?.barrierType,wall=!kind && (edge?.barrier ?? dress?.wall ?? true);
  const paved=!tunnel && (edge?.sidewalk!==undefined ? edge.sidewalk>0 : !!street && dress?.sidewalk!==false);
  // The level ledge of Touge belongs to its gutter.
  if (world==="touge" && dress?.edge?.width===0) base.walk=0;
  // Without its sidewalk a design still has the wall that stands before it.
  if (street && !paved) base.walk=dress?.ownWall!==false && wall && (world==="morocco" || base.rise) ? PARAPET[world as "favelas"|"morocco"] : 0;
  // An entered width measures the clear pavement behind the wall. Existing design profiles include the wall.
  const offset=edge?.sidewalk && paved ? wallWidth(world,base.rise,edge,{auto,rails,dress},bridge) : 0;
  if (edge?.sidewalk && paved) base.walk=edge.sidewalk+offset;
  if (bridge || tunnel) {
    // Neither has a free runoff. A deck has a parapet unless the author takes it off, a tunnel its walls.
    const shoulder=edge?.shoulder ?? (auto ? base.shoulder : DECK_SHOULDER);
    // A bridge has no ground beyond its edge. Its own panel needs the full base on the deck.
    const field=Math.max(edge?.width ?? (edge?.surface ? 2 : 0),bridge && kind ? BARRIER_ROOM[kind]-shoulder : 0);
    const deck=auto && walled(world) ? Math.max(Math.min(base.walk,DECK_WALK),edge?.barrier===false ? 0 : CONCRETE) : CONCRETE;
    const walk=tunnel || (kind || edge?.barrier===false) && !paved ? 0 : paved && edge?.sidewalk ? base.walk : deck;
    return {shoulder,field:edge?.kerb ? Math.max(field,rules.kerbWidth-shoulder) : field,rise:tunnel ? 0 : base.rise,paved,offset,walk};
  }
  // The barrier stands before the sidewalk, also where neither a shoulder nor a runoff gives it room.
  const stands=!!dress && (edge?.barrier ?? dress.barrier);
  const room=kind ? BARRIER_ROOM[kind] : stands && paved && base.walk && !(dress.ownWall && world==="morocco") ? dress.room : 0;
  // The decks of City and Space and the gutter of Touge have no ground that could carry a deep one.
  const deep=!kind && stands && auto && world!=="city" && world!=="space" && world!=="touge" ? dress.deep : 0;
  const least=(shoulder:number)=>Math.max(deep,room-shoulder);
  if (!edge) return {...base,paved,offset,field:Math.max(base.field,least(base.shoulder))};
  let {field,walk}=base;
  // A chosen surface alone lays a shoulder of the usual width.
  const shoulder=edge.shoulder ?? (base.shoulder || (edge.shoulderSurface ? rules.shoulder : 0));
  if (edge.width!==undefined) field=edge.width;
  else if (edge.surface && field<=0) field=PLAIN_WIDTH;
  if (edge.kerb) field=Math.max(field,rules.kerbWidth-shoulder);
  field=Math.max(field,least(shoulder));
  if (edge.barrier===false && !paved) walk=0;
  else if (edge.barrier && !kind && !walk && !rails) walk=CONCRETE;
  return {shoulder,field,walk,rise:base.rise,paved,offset};
}

/** Whether the author fixed anything about the shoulder itself. Pure. */
export const paves=(edge?:Edge)=>edge?.shoulder!==undefined || !!edge?.shoulderSurface;

/** The width of the runoff that a design has away from its towns and clearings. Pure. */
export const automaticRunoff=(world:SongDesign)=>strip(world,0,[],undefined,{auto:true}).field;

/** The width of the shoulder that a side has while none is entered. Pure. */
export const automaticShoulder=(edge:Edge,world?:SongDesign,bridge=false)=>strip(world,0,[],{...edge,shoulder:undefined},{auto:!!world},bridge).shoulder;

/** The design whose own edges show where nothing is entered. Pure. */
export function edgeWorld(design?:FastDesign) {
  return generatedTerrain(design) && design!.roadside ? design!.world : undefined;
}

/** The entered shoulder or its design default. Both sides together show the left one. Pure. */
export function edgeShoulder(plan:Pick<Layout,"nodes"|"fastDesign">,i:number,sides:Sides) {
  const world=edgeWorld(plan.fastDesign),built=!!plan.nodes[i].structure,own=edgeOf(plan,i,sides==="both" ? "left" : sides);
  const edge=dressed(own,world && dressOf(plan.fastDesign!).edge,built) ?? own;
  return edge.shoulder ?? automaticShoulder(edge,world,built);
}

/** Limit the width to our own bank. At a taper a perpendicular is shorter than
 * the cross section, so compare against the projection of the two adjoining
 * chords. Keep a little real terrain between the two verges of a hairpin. Pure. */
function clearance(p:GroundPoint,dx:number,dz:number,span:number,projection:number,nearest:Nearest) {
  if (projection<.1) return 0;
  // Probe just past the requested width by the same tolerance used for
  // curved rims. At an exact fit the two outlines would otherwise coincide
  // and a triangle from the opposite bank could span the whole carriageway.
  const tolerance=.995;
  let low=0,high=span;
  for (let i=0;i<9;i++) {
    const r=i ? (low+high)*.5 : high/tolerance;
    if (nearest(p.x+dx*r,p.z+dz*r).d>=r*projection*tolerance) {
      if (!i) return span;
      low=r;
    } else high=r;
  }
  return .93*low;
}

/** Offset each paired road edge exactly once. Converging cross sections must
 * stop before they cross, even where an inner hairpin has no neighbouring road.
 * Both the triangulation boundary and all fitted strips reuse these rows. Pure. */
export function vergePlan(course:VergeSite,points:GroundPoint[],nearest:Nearest,forest:Zone[],options:VergeOptions={auto:true,rails:true}) {
  const {guide,world,open,pit}=course,{auto=false,bridge,tunnel,deck,tube,dress}=options,built=bridge || tunnel;
  const n=guide.length,last=n-1,length=guide[last].s;
  const entered=options.beside,merged=dress?.edge && guide.map((_,i):Edges=>{
    const on=!!(bridge?.[i] || tunnel?.[i]),of=(edge?:Edge)=>dressed(edge,dress.edge,on,DECK_SHOULDER);
    return {left:of(entered?.[i]?.left),right:of(entered?.[i]?.right)};
  });
  const beside=merged ?? entered;
  const kerbs=auto && dress?.kerbs!==false ? racingKerbs(course) : new Uint8Array(n),zones=world==="favelas" ? forest : markets(length);
  const edgeAt=(i:number,side:number)=>beside?.[i]?.[side ? "right" : "left"];
  /** Whether painted ground lies beside a row, right behind the shoulder. */
  const covered=options.painted && points.map((p,k)=>{
    const op=points[k^1],width=Math.hypot(p.x-op.x,p.z-op.z)||1,shoulder=strip(world,guide[k>>1].s,zones,edgeAt(k>>1,k&1),options).shoulder;
    return [1,2.5].some(by=>options.painted!(p.x+(p.x-op.x)/width*(shoulder+by),p.z+(p.z-op.z)/width*(shoulder+by)));
  });
  /** Whether the eraser touched the runoff beside a row. It goes as a whole there, while a wall or a footway behind it stays. */
  const cleared=options.cleared && points.map((p,k)=>{
    const op=points[k^1],i=k>>1,width=Math.hypot(p.x-op.x,p.z-op.z)||1,{shoulder,field}=strip(world,guide[i].s,zones,edgeAt(i,k&1),options,bridge?.[i],tunnel?.[i]);
    // Closer together than the narrowest brush, which is one metre wide.
    const steps=Math.ceil(field/.9);
    return Array.from({length:steps},(_,n)=>shoulder+field*(n+.5)/steps).some(d=>options.cleared!(p.x+(p.x-op.x)/width*d,p.z+(p.z-op.z)/width*d));
  });
  // The timing line and the gate stay free of entered kerbs, and the pit lane has none along its outside.
  if (beside) for (let i=0;i<last;i++) for (const side of [0,1]) if (edgeAt(i,side)?.kerb) for (const j of [i,i+1]) {
    const {s}=guide[j];
    if (s>course.start+12 && s<length-12 && !(pit && side===pitSide(pit) && besidePit(pit,s))) kerbs[j]|=1<<side;
  }
  /** Two stretches meet at the narrower of their strips, so a wider one grows inside its own section.
   * The reach is the shoulder and the runoff together. An entered shoulder is `held`, see below. */
  function target(i:number,side:number) {
    const s=guide[i].s;
    const own=(j:number)=>{
      const edge=edgeAt(j,side),full=strip(world,s,zones,edge,options,bridge?.[j],tunnel?.[j]);
      const over=covered?.[2*i+side] && !bridge?.[j] && !tunnel?.[j],kerb=kerbs[i]&(1<<side) ? Math.max(0,rules.kerbWidth-full.shoulder) : 0;
      // A narrow strip still has room for the kerbs of the design.
      if (edge?.kerb!==false) full.field=Math.max(full.field,kerb);
      const own=over ? {...full,walk:0,field:kerb} : cleared?.[2*i+side] ? {...full,field:Math.min(full.field,kerb)} : full;
      const held=paves(edge) ? own.shoulder : undefined;
      const apron=held===undefined ? own.shoulder : strip(world,s,zones,undefined,options,bridge?.[j],tunnel?.[j]).shoulder;
      return {apron,reach:apron+own.field,walk:own.walk,rise:own.rise,held,paved:own.paved && !over,offset:own.offset};
    };
    const next=own(i<last ? i : open ? last-1 : 0);
    if (!beside && !built && !covered && !cleared) return next;
    const before=own(i ? i-1 : open ? 0 : last-1);
    return {apron:Math.min(before.apron,next.apron),reach:Math.min(before.reach,next.reach),walk:Math.min(before.walk,next.walk),rise:next.rise,
      paved:next.paved,offset:Math.max(before.offset,next.offset),
      held:before.held===undefined ? next.held : Math.max(before.held,next.held ?? 0)};
  }
  const rows=points.map((p,k)=>{
    const i=k>>1,side=k&1,op=points[k^1],s=guide[i].s;
    const dx=p.x-op.x,dz=p.z-op.z,dh=p.h-op.h;
    const width=Math.hypot(dx,dz)||1,ux=dx/width,uz=dz/width;
    const cosine=width/(Math.hypot(width,dh)||1),slope=dh/width;
    let projection=1;
    for (const j of [i-1,i+1]) {
      if (j<0 || j>last) continue;
      const q=points[2*j+side],x=q.x-p.x,z=q.z-p.z;
      const across=(x*uz-z*ux)*(side ? 1 : -1)*Math.sign(j-i);
      projection=Math.min(projection,across/(Math.hypot(x,z)||1));
    }
    // The last row only closes the stretch before it.
    const edge=i<last ? edgeAt(i,side) : undefined,over=i<last && !!bridge?.[i],under=i<last && !!tunnel?.[i];
    // `beyond` is the way to the far side of painted ground, and `own` is what this section itself asks for.
    return {p,ux,uz,s,side,own:i<last ? entered?.[i]?.[side ? "right" : "left"] : undefined,beyond:covered?.[k] ? outside(k,p,ux,uz) : 0,...target(i,side),cosine,slope,projection,limit:0,kerb:!!(kerbs[i]&(1<<side)),edge,bridge:over,tunnel:under,
      // Rails of a design stand in the ground. A bridge has its own parapet instead.
      // Favelas has a wall only at its lookouts, and a chosen barrier takes the place of any wall. Neither stands on a bridge.
      concrete:!under && !edge?.barrierType && (over ? edge?.barrier!==false && !(auto && walled(world) && world!=="favelas" && dress?.ownWall!==false)
        : !!edge?.barrier && !options.rails && !(auto && walled(world))),
      covered:!!covered?.[k],paving:edge?.shoulderSurface,source:-1,support:0,shoulder:0,rim:0,cap:0,outer:0,lift:0,tight:false,room:Infinity};
  });
  if (covered) around();
  /** Metres from the road to the far side of the painted ground beside a row. Infinite where it reaches another stretch of road or too far. */
  function outside(k:number,p:GroundPoint,ux:number,uz:number) {
    const on=(d:number)=>options.painted!(p.x+ux*d,p.z+uz*d),start=strip(world,guide[k>>1].s,zones,edgeAt(k>>1,k&1),options).shoulder+1;
    // The paint can begin a little further out, see `covered`.
    let d=on(start) ? start : start+1.5;
    for (;on(d);d+=.5) if (d>FOLLOW || nearest(p.x+ux*d,p.z+uz*d).d<.6*d) return Infinity;
    return d;
  }
  /** A barrier walks around the ends of painted ground at 45 degrees instead of leaving a gap beside them. */
  function around() {
    const pass=(k:number,j:number)=>{ if (rows[j].beyond<Infinity) rows[k].beyond=Math.max(rows[k].beyond,rows[j].beyond-Math.abs(rows[k].s-rows[j].s)); };
    for (let k=2;k<rows.length;k++) pass(k,k-2);
    for (let k=rows.length-3;k>=0;k--) pass(k,k+2);
  }
  // Entered widths jump from section to section. Ease them before the footway is laid beside them.
  if (beside || built || covered || cleared) {
    taper("reach");
    taper("apron");
    if (rows.some(r=>r.held!==undefined || r.own?.barrierType)) holdWidths();
  }
  const width=(r:typeof rows[number])=>r.reach*r.cosine;
  rows.forEach((r,k)=>{
    const full=width(r)+r.walk;
    // A road passing over or under this one takes no room from it.
    const around=r.bridge && rows[k-2]?.bridge && deck || r.tunnel && rows[k-2]?.tunnel && tube || nearest;
    if (full>0) {
      r.limit=clearance(r.p,r.ux,r.uz,full,r.projection,around);
      if (options.room && (r.held!==undefined || r.source>=0 || r.support || r.own?.sidewalk || r.own?.barrier)) {
        r.room=options.room(k,r.p,r.ux,r.uz,full,r.own);
        r.limit=Math.min(r.limit,r.room);
      }
    }
  });
  for (let k=2;k<rows.length;k++) {
    const a=rows[k-2],b=rows[k],sign=b.side ? 1 : -1;
    const bend=(a.ux*b.uz-a.uz*b.ux)*sign;
    if (bend<=0) continue;
    const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
    // Keep one fifth of the smaller chord at the tip of a tight inner bend.
    a.limit=Math.min(a.limit,.8*Math.max(0,sign*(dx*b.uz-dz*b.ux))/bend);
    b.limit=Math.min(b.limit,.8*Math.max(0,sign*(dx*a.uz-dz*a.ux))/bend);
  }
  // Only a lack of room counts here, not the taper into the next section.
  for (const r of rows) r.tight=r.limit<width(r)+(r.own?.sidewalk ? r.walk : 0)-.05;
  /** An entered shoulder is part of the road, so it has its width on the whole of its section, however short that is. It runs out at
   * 1:3 beside the neighbours. Between two entered ones the wider holds. The runoff behind it only moves outward. */
  function holdWidths() {
    // Reserve the footprint up to both end posts. Otherwise the sidewalk starts to turn in
    // under the last panel before the section ends. The space runs out in the neighbouring section.
    rows.forEach((r,k)=>{
      const kind=r.own?.barrierType;
      if (!kind || r.tunnel) return;
      for (const end of [r,rows[k+2]]) end.support=Math.max(end.support,BARRIER_ROOM[kind]);
    });
    // The widest and narrowest that the held rows allow, and the row that the widest comes from.
    const low=rows.map(r=>r.held ?? 0),high=rows.map(r=>r.held ?? Infinity),from=rows.map((r,k)=>r.held===undefined ? -1 : k);
    const pass=(k:number,j:number)=>{
      const drop=Math.abs(rows[k].s-rows[j].s)/3;
      rows[k].support=Math.max(rows[k].support,rows[j].support-drop);
      if (low[j]-drop>low[k]+1e-9) { low[k]=low[j]-drop; from[k]=from[j]; }
      if (rows[k].held===undefined) high[k]=Math.min(high[k],high[j]+drop);
    };
    const seam=()=>{
      if (!open) for (const a of [0,1]) for (const [k,j] of [[a,2*last+a],[2*last+a,a]]) {
        rows[k].support=Math.max(rows[k].support,rows[j].support);
        if (low[j]>low[k]) { low[k]=low[j]; from[k]=from[j]; }
        high[k]=Math.min(high[k],high[j]);
      }
    };
    for (let round=0;round<(open ? 1 : 2);round++) {
      seam();
      for (let k=2;k<rows.length;k++) pass(k,k-2);
      for (let k=rows.length-3;k>=0;k--) pass(k,k+2);
    }
    seam();
    rows.forEach((r,k)=>{
      const apron=Math.max(low[k],r.held ?? Math.min(high[k],r.apron));
      if (apron>r.apron+1e-9) r.source=from[k];
      // Support is the horizontal depth of the rigid model, even on a bank.
      r.reach=Math.max(r.reach+apron-r.apron,r.support/r.cosine);
      r.apron=apron;
    });
    // Beside the neighbours the end of a shoulder keeps its surface.
    rows.forEach((r,k)=>{
      const j=r.source>=0 ? r.source : rows[k+2]?.source ?? -1;
      if (paves(r.edge) || j<0) return;
      const section=rows[j];
      r.paving=(paves(section.edge) ? section : rows[j-2])?.edge?.shoulderSurface;
    });
  }
  // A 1:3 taper gives the driver time to see the verge run out. Propagate
  // across the start line on a lap, including a pinch at the very last knot.
  function taper(key:"limit"|"reach"|"apron") {
    const seam=()=>{
      if (!open) for (const i of [0,1]) {
        const a=rows[i],b=rows[2*last+i];
        a[key]=b[key]=Math.min(a[key],b[key]);
      }
    };
    for (let pass=0;pass<(open ? 1 : 2);pass++) {
      seam();
      for (let i=2;i<rows.length;i++) {
        const a=rows[i-2],b=rows[i];
        b[key]=Math.min(b[key],a[key]+(b.s-a.s)/3);
      }
      for (let i=rows.length-3;i>=0;i--) {
        const a=rows[i],b=rows[i+2];
        a[key]=Math.min(a[key],b[key]+(b.s-a.s)/3);
      }
    }
    seam();
  }
  // A raised sidewalk can end in one row. The driving surfaces still taper at 1:3.
  // Preserve the actual curve and clearance limits before a neighbour with no sidewalk shortens them.
  const walkLimits=rows.some(r=>r.own?.sidewalk) ? rows.map(r=>r.limit) : undefined;
  taper("limit");
  const outer:GroundPoint[]=rows.map((r,k)=>{
    r.shoulder=Math.min(r.limit,r.apron*r.cosine,width(r));
    r.rim=Math.min(r.limit,width(r));
    r.outer=Math.min(r.own?.sidewalk ? walkLimits![k] : r.limit,r.rim+r.walk);
    const plain=r.concrete || rows[k-2]?.concrete;
    r.cap=Math.min(r.outer,r.rim+(plain ? CONCRETE : world==="morocco" ? PARAPET.morocco : world==="city" ? .24 : PARAPET.favelas));
    r.lift=clamp((r.outer-r.rim)/.19,0,1);
    return atRow(r,r.outer);
  });
  // Even a single bridge needs a verge plan for the whole course. Wherever both
  // endpoints still lie on the road, the ground meets every cut of its real rim.
  for (let k=0;k<rows.length;k++) if (!rows[k].outer) {
    const {previous,capCuts}=points[k];
    if (previous && !rows[k-2]?.outer) outer[k].previous=previous;
    if (capCuts && !rows[k^1].outer) outer[k].capCuts=capCuts;
  }
  const look=world && worlds[world].road;
  return {world,rows,outer,auto,family:look ? look.shoulder ?? look.material : "alpine" as const,barriers:course.barriers,
    sidewalk:rows.some(r=>r.paved),wall:auto && dress?.ownWall!==false};
}

/** A bank continues over the shoulder and runoff. The footway is level across its width. Pure. */
export function atRow(r:{p:GroundPoint;ux:number;uz:number;rim:number;slope:number},d:number,lift=0) {
  return {x:r.p.x+r.ux*d,z:r.p.z+r.uz*d,h:r.p.h+Math.min(r.rim,d)*r.slope+lift};
}
