import {dimensions} from "../designCatalog";
import {clamp} from "./curves";
import {barrierModel} from "./dress";
import {besidePit,pitDistance,pitSide,roadAt,type Course,type Frame} from "./designCourse";
import {occupied} from "./designStructures";
import {braking} from "./grandprix";
import {smooth} from "./landscape";
import type {Landscape,Placement} from "./scenery";
import {accessRail,railOptions,SCENERY} from "./sceneryCatalog";
import {placementRandom} from "./scenerySites";
import rules from "./songRules.json";
import type {GroundPoint} from "./terrainField";
import {atRow,type VergeRow} from "./vergePlan";

/** From the road to the foot of a lamp where nothing lies beside the road, in metres. */
const LAMP_ROOM=1.95;
/** Grass between an authored outer edge and the inner face of a fitted rail. */
export const RAIL_SETBACK=.72;
/** A panel contact starts ten centimetres below its fitted feet to keep a tyre from slipping underneath. */
export const GUARD_TOE=.1;

interface Foot extends GroundPoint {up:number[];across:number[];rise:number;half:number;height:number;uphill?:true}
export interface GuardLink {a:Foot;b:Foot}

/** Interpolate the actual outside of the pit and its shoulder chords, including
 * both narrowing access roads. Positive offsets always point away from traffic. Pure. */
function socket({sites}:Landscape,f:Frame,side:number,offset:(r:VergeRow)=>number) {
  const verges=sites.sockets!;
  const k=2*f.row+side;
  const point=(r:VergeRow)=>atRow(r,offset(r));
  const a=point(verges.rows[k]),b=point(verges.rows[k+2]);
  return {x:a.x+(b.x-a.x)*f.t,z:a.z+(b.z-a.z)*f.t,h:a.h+(b.h-a.h)*f.t};
}

/** Equal intervals between fixed portal ribs. Leave one rib free for the
 * portal frame and alternate the City arms so their warm pools meet. Pure. */
function cityLights({guide,spans}:Course) {
  const result:number[]=[];
  let start=0;
  function row(end:number) {
    const n=Math.ceil((end-start)/36);
    for (let j=1;j<n;j++) {
      const s=start+(end-start)*j/n;
      if (s-start>=dimensions.tunnel.bay && end-s>=dimensions.tunnel.bay) result.push(s);
    }
  }
  for (const span of spans) { row(span.from); start=span.to; }
  row(guide.at(-1)!.s);
  return result;
}

function posts(scene:Landscape,put:(p:Placement)=>void,standWidth:number) {
  const {sites,ground,bank,design}=scene,course=sites.course!;
  const {world,guide,pit}=course,key=SCENERY[world].lamp;
  if (!key) return;
  const length=guide.at(-1)!.s,roll=placementRandom(design.seed+351);
  function post(s:number,side:number,offset:number) {
    if (occupied(course,s,side,4)) return;
    if (sites.forest.some(z=>s>=z.start-6 && s<=z.end+6)) return;
    const f=roadAt(guide,s);
    // On bare terrain a lamp stands behind the rail at the edge of the strip.
    const p=socket(scene,f,side,r=>!sites.sockets!.auto ? r.outer+2
      // Where the road has no strips, a lamp keeps its distance from the asphalt and leaves room for a barrier.
      : r.reach*r.cosine+offset<LAMP_ROOM ? LAMP_ROOM : r.rim+offset);
    // A lamp is taller than the road over it, and has no foundation on a deck.
    if (course.blocked?.(f.x,f.z)) return;
    const h=ground(p.x,p.z);
    if (h===null || sites.nearest(p.x,p.z).d<rules.shoulder || !scene.reserve.free(p.x,p.z,.32)) return;
    const sign=side ? 1 : -1,angle=Math.atan2(sign*f.right[0],sign*f.right[2]);
    // The local X axis of the sodium arm projects into the road. Its pivot
    // is at the shoe, 1.76 m from the centre of the model's bounding box.
    const yaw=angle-(world==="city" ? Math.PI/2 : 0),c=Math.cos(yaw),v=Math.sin(yaw);
    const [a,b,d]=bank[key!].origin ?? [0,0,0];
    const x=p.x+a*c+d*v,z=p.z-a*v+d*c;
    scene.reserve(p.x,p.z,.32,undefined,true);
    put({key:key!,x,z,h:h+b,yaw,scale:1});
  }
  if (world==="city") {
    const half=standWidth/2+1;
    cityLights(course).forEach((s,i)=>{
      if (pit && pitDistance(pit,s)<half) return;
      const side=pit && besidePit(pit,s,2) ? 1-pitSide(pit) : i%2;
      post(s,side,.54);
    });
  } else if (world==="touge") {
    // The village occupies the last 290 m of a stage, halfway round a lap.
    // Outside the village and the pit the pass has one lamp per 300 m.
    const village=course.open ? course.finish-20 : length/2;
    let last=-Infinity;
    for (let s=20;s<length-10;s+=7) {
      const busy=s>village-305 && s<village+55 || besidePit(pit,s);
      if (s-last<=(busy ? 39 : 300)) continue;
      post(s,occupied(course,s,0,4) ? 1 : 0,.8);
      last=s;
    }
  } else if (world==="norway") {
    // The small Norwegian ports alternate the street lights across the road.
    const spacing=rules.coasts.norway.lampGap;
    for (let s=8,i=0;s<length-5;s+=spacing,i++) post(s,i%2,.75);
  } else for (const side of [0,1]) {
    // Rio's staggered 20–32 m poles leave a 45 cm shoe clear of the kerb.
    for (let s=3+22*roll();s<length-2;s+=20+12*roll()) post(s,side,world==="favelas" ? .49 : .73);
  }
}

/** An instanced panel joins two posts in 3D. Share its end points with the
 * continuous AC envelope. Bank and vertical taper are separate from length. Pure. */
export function panel(key:string,a:Foot,b:Foot,side:number,length:number,origin:number):Placement {
  const sign=side ? 1 : -1;
  const axis=[b.x-a.x,b.h-a.h,b.z-a.z].map(v=>sign*v/length);
  const up=a.up.map((v,i)=>(v*a.rise+b.up[i]*b.rise)*.5);
  const across=a.across.map((v,i)=>sign*(v+b.across[i])*.5);
  const x=(a.x+b.x)*.5+up[0]*origin,h=(a.h+b.h)*.5+up[1]*origin,z=(a.z+b.z)*.5+up[2]*origin;
  return {x,h,z,key,yaw:Math.atan2(-axis[2],axis[0]),scale:1,guard:{a,b},
    pose:[...axis,0,...up,0,...across,0,x,h,z,1]};
}

/** Both sides change style at the same stations. Song leaves a full
 * 300–1000 m run between changes and keeps the pit clear. Studio can start
 * right beside the pit, so also allow the first change after the exit. Pure. */
function sections({guide,world,pit}:Course,seed:number) {
  const length=guide.at(-1)!.s,options=railOptions(world),roll=placementRandom(seed);
  const result=[];
  let start=0,kind=Math.floor(roll()*options.length);
  while (options.length>1 && length-start>1000) {
    let end=start+300+roll()*Math.min(700,length-start-600);
    if (pit && end>=pit.start-rules.panelCap && end<=pit.end+rules.panelCap) end=pit.end+rules.panelCap;
    if (end>length-300) break;
    result.push({start,end,style:options[kind]});
    start=end;
    kind=(kind+1)%options.length;
  }
  result.push({start,end:length,style:options[kind]});
  return result;
}

/** Choose a retaining wall only when its buried back meets the finished hill.
 * The Song sockets sample the rises 10, 14 and 17 m behind the barrier. Pure. */
function tougeSections(scene:Landscape,side:number,start:number,count:number,step:number) {
  const {sites,ground}=scene,course=sites.course!,sign=side ? 1 : -1;
  const cuts=Array.from({length:count},(_,j)=>{
    const s=start+(j+.5)*step,f=roadAt(course.guide,s);
    if (occupied(course,s,side,step)) return "rail";
    const p=socket(scene,f,side,r=>r.rim);
    const n=Math.hypot(f.right[0],f.right[2]) || 1;
    const rise=(d:number)=>{
      const x=p.x+sign*d*f.right[0]/n,z=p.z+sign*d*f.right[2]/n;
      // A neighbouring hairpin must not be used as the back of a wall.
      if (sites.nearest(x,z).d<d) return -Infinity;
      return (ground(x,z) ?? -Infinity)-p.h;
    };
    if (rise(10)<1) return "rail";
    if (rise(17)>rules.touge.frame) return "frame";
    return rise(14)>rules.touge.wall ? "wall" : "rail";
  });
  for (let i=0;i<cuts.length;) {
    let end=i+1;
    while (end<count && cuts[end]===cuts[i]) end++;
    if ((end-i)*step<rules.touge.run) cuts.fill("rail",i,end);
    i=end;
  }
  return cuts;
}

/** The boards stand between the shoulder and the guard, with their local -Z facing approaching cars. */
function boards(scene:Landscape,marks:ReturnType<typeof braking>["boards"],put:(p:Placement)=>void) {
  const {sites,ground}=scene,course=sites.course!;
  for (const {key,s,side} of marks) {
    const f=roadAt(course.guide,s);
    const at=course.pit && side===pitSide(course.pit) && besidePit(course.pit,s) ? 1-side : side;
    const row=sites.sockets!.rows[2*f.row+at];
    // Without a built runoff the post stands on the grass behind the rail.
    // On a generated strip leave a metre before the outside barrier.
    const inset=sites.sockets!.auto && row.reach-row.apron>=2;
    if (row.bridge || row.tunnel || row.covered || inset && row.rim-row.shoulder<2 || occupied(course,s,at,1)) continue;
    const p=socket(scene,f,at,r=>inset ? Math.min(r.shoulder+rules.grandprix.out,r.rim-1) : r.outer+rules.grandprix.out);
    const h=ground(p.x,p.z);
    if (h===null || sites.nearest(p.x,p.z).d<1 || course.blocked?.(p.x,p.z)) continue;
    const yaw=Math.atan2(f.forward[0],f.forward[2]),c=Math.cos(yaw),v=Math.sin(yaw);
    scene.reserve(p.x,p.z,.6,undefined,true);
    put({...p,h,key,yaw,scale:1,pose:[c,0,-v,0,0,1,0,0,v,0,c,0,p.x,h,p.z,1]});
  }
}

/** Reserve an uninterrupted row for each access arm. Regular modules run
 * along the outside of the runoff, never in the first metre of asphalt. */
function rails(scene:Landscape,side:number,put:(p:Placement,fixed?:boolean)=>void,standWidth:number,speed?:number[]) {
  const {sites,bank,ground,design}=scene,course=sites.course!;
  const {guide,pit,world}=course;
  // A chosen kind stands on the whole track. Without one, the walls of City and Morocco already have both faces.
  const kind=design.edges?.barrier,chosen=kind && barrierModel(kind,world);
  const walled=!chosen && !!sites.verges?.auto;
  if (world==="city" && walled) return;
  const roll=placementRandom(design.seed+side*339);
  const length=guide.at(-1)!.s;
  const rowAt=(s:number)=>sites.sockets!.rows[2*roadAt(guide,s).row+side],edgeAt=(s:number)=>rowAt(s).edge;
  /** Painted ground without a far side in reach stays open. */
  const open=(s:number)=>{
    const {rows}=sites.sockets!,k=2*roadAt(guide,s).row+side;
    return rows[k].beyond===Infinity || rows[k+2]?.beyond===Infinity;
  };
  /** In the streets of Favelas the sidewalk runs up to the houses, and its lookouts have a wall. Only a section can ask for a rail there. */
  const street=(r:VergeRow)=>walled && world==="favelas" && r.walk>0 && (r.edge?.barrier!==true || r.rise>.02);
  function run(start:number,end:number,style:string[],access:boolean,previous?:Foot) {
    const {size:[w,h,d],bottom,origin}=bank[style[0]];
    const cap=style.length>1 ? Math.min(rules.panelCap,bank[style[3]].size[0]) : 0;
    const from=start+(start>0 ? cap : 0),to=end-(end<length ? cap : 0);
    const count=Math.max(1,Math.round((to-from)/(cap ? rules.panelBay : w)));
    function post(s:number):Foot|undefined {
      if (!access && occupied(course,s,side,w*.55)) return;
      const f=roadAt(guide,s),own=edgeAt(s);
      if (!access && (own?.barrier===false || own?.barrierType || rowAt(s).bridge || rowAt(s).tunnel || open(s) || street(rowAt(s)))) return;
      // A manually entered barrier has its own wall on retained ground.
      if (!sites.sockets!.auto && own?.barrier!==undefined) return;
      // Without strips the rail stands right beside the road.
      const beside=d/2+.55,strip=(r:VergeRow)=>r.reach*r.cosine<d+.55 ? beside : Math.max(r.rim-Math.max(rules.inset,d/2)*r.cosine,r.own ? beside : -Infinity);
      const inside=(r:VergeRow)=>{
        // With no automatic shoulder leave the posts and 72 cm of grass
        // beyond the entire entered strip, including along the pit taper.
        if (!sites.sockets!.auto) return r.outer+RAIL_SETBACK+d/2;
        // An entered strip can end at the road. Its rail still needs room for the posts.
        if (r.own && !access) return strip(r);
        if (access || !chosen && !r.edge?.width && (world==="ocean" || world==="space"))
          return r.apron*r.cosine<beside+rules.inset ? beside : Math.max(0,r.shoulder-rules.inset*r.cosine);
        const outer=strip(r);
        if (!standWidth || !pit || side===pitSide(pit)) return outer;
        // The seating begins five metres off the road. Ease in over one
        // pit approach so a beam never passes through a grandstand column.
        const gap=pitDistance(pit,s)-standWidth/2-w;
        const inner=Math.min(outer,(4-d/2)*r.cosine);
        return inner+(outer-inner)*smooth(clamp(gap/dimensions.pitTaper,0,1));
      };
      // Around painted ground it stands behind the far side.
      const p=socket(scene,f,side,r=>access || !r.beyond ? inside(r) : Math.max(inside(r),r.beyond+d/2+.15));
      if (!access && sites.paint && sites.paint.at(p.x,p.z).d<0) return;
      const y=ground(p.x,p.z);
      if (y===null || sites.road(p.x,p.z).d<d/2+.5) return;
      const edge=Math.min(s-start,end-s);
      const rise=access ? .02+.98*smooth(clamp(edge/rules.ramp,0,1)) : 1;
      const height=h+bottom+(origin?.[1] ?? 0);
      // Compare with this post's own banked rim. The nearest edge can belong
      // to another leg of a hairpin, several metres below the one we protect.
      const foot:Foot={...p,h:y-.02,up:f.up,across:f.right,rise,half:d/2,height};
      if (!access && foot.h>p.h+height) foot.uphill=true;
      return foot;
    }
    let a=previous ?? post(start);
    function join(station:number,key:string,pitch:number) {
      const b=post(station);
      if (a && b) {
        const span=Math.hypot(b.x-a.x,b.z-a.z);
        const mid=sites.road((a.x+b.x)/2,(a.z+b.z)/2);
        // An inner return can fold an offset line back on itself. Leave
        // a real gap instead of stretching a panel across the other lane.
        if (span>pitch*.42 && span<pitch*1.65 && mid.d>d/2+.4 &&
            ground((a.x+b.x)/2,(a.z+b.z)/2)!==null) {
          if (speed && !access && !chosen) {
            const s=station-pitch/2,r=rowAt(s);
            if (pit && side!==pitSide(pit) && besidePit(pit,s)) key="grandprix:wall";
            else if (r.edge?.surface==="gravel" && r.rim-r.shoulder>rules.grandprix.bed) key="grandprix:tyres";
            // As in songgpside, a close barrier above 50 m/s (180 km/h) gets a catch fence.
            else if (speed[roadAt(guide,s).row]>50 && r.rim-r.shoulder<=rules.grandprix.near) key="grandprix:fence";
          }
          const model=bank[key];
          const link=panel(key,a,b,side,model.size[0],model.origin?.[1] ?? 0);
          if (!chosen && (world==="touge" && !access || speed)) {
            // The broad back of a framed cut extends outward from Z=0.
            // Keep the collision line at its front even on a steep bank.
            const m=link.pose!,out=(model.origin?.[2] ?? 0)-(speed ? d/2 : 0);
            link.x=m[12]+=out*m[8];
            link.h=m[13]+=out*m[9];
            link.z=m[14]+=out*m[10];
          }
          put(link,!access && !!edgeAt(station-pitch/2)?.barrier);
        }
      }
      a=b;
    }
    const step=(to-from)/count;
    if (world==="touge" && !access && !chosen) {
      const cuts=tougeSections(scene,side,from,count,step);
      for (let j=0;j<count;) {
        const s=from+j*step,role=cuts[j];
        const left=roadAt(guide,s).right,right=roadAt(guide,s+2*step).right;
        // Two four-metre bays leave the road edge by less than 10 cm
        // above a radius of 90 m. Shorter bays follow the tight corners.
        const turn=Math.abs(left[0]*right[2]-left[2]*right[0]);
        const long=role===cuts[j+1] && turn<2*step/90 && !occupied(course,s+step,side,step*1.5);
        j+=long ? 2 : 1;
        join(from+j*step,"touge:"+role+(long ? "long" : ""),step*(long ? 2 : 1));
      }
      return a;
    }
    if (start<from) join(from,style[3],cap);
    for (let j=1;j<=count;j++) {
      const key=cap ? style[Math.floor(3*roll())] : style[0];
      join(from+j*(to-from)/count,key,(to-from)/count);
    }
    if (to<end) join(end,style[3],cap);
    return a;
  }
  // Square ground has a pit lane of its own that leaves the road elsewhere.
  if (pit && !pit.square && side) {
    const beam=[accessRail(world)];
    run(pit.start,pit.start+dimensions.pitTaper,beam,true);
    run(pit.end-dimensions.pitTaper,pit.end,beam,true);
  }
  if (walled && world==="morocco") return;
  if (chosen) return void run(0,length,[chosen],false);
  let previous:Foot|undefined;
  for (const {start,end,style} of sections(course,design.seed)) previous=run(start,end,style,false,previous);
}

/** After crossing streets have cut the runs, a lone panel can hang from a rock
 * face. Both feet must be a whole barrier above their verge and even the buried
 * collision toe must miss the ground at midspan. Retain the site for saved edits. */
function cliffPanels({sites,ground,bank}:Landscape,items:Placement[],from:number) {
  for (let i=from;i<items.length;i++) {
    const p=items[i],guard=p.guard;
    if (p.layer!=="barriers" || !guard?.a.uphill || !guard.b.uphill) continue;
    if (items[i-1]?.guard?.b===guard.a || items[i+1]?.guard?.a===guard.b) continue;
    const {a,b}=guard,x=(a.x+b.x)/2,z=(a.z+b.z)/2;
    if (sites.course?.blocked?.(x,z)) continue;
    const y=ground(x,z);
    if (y===null || y<=sites.outside(x,z).h+Math.max(a.height,b.height)) continue;
    if (y<Math.min((a.h+b.h)/2-GUARD_TOE,p.h+bank[p.key].bottom*p.pose![5])) p.hidden=true;
  }
}

export function streetEquipment(scene:Landscape,budget:number,standWidth:number,items:Placement[]) {
  /** A barrier that the author entered stays when the design hides its own. */
  function put(p:Placement,fixed=false) {
    if (budget<=0) return;
    if (p.guard) {
      const {a,b}=p.guard;
      const w=Math.hypot(b.x-a.x,b.z-a.z)/2;
      const d=p.key.startsWith("touge:") || p.key.startsWith("grandprix:") ? scene.bank[p.key].size[2]/2 : a.half;
      scene.reserve(p.x,p.z,Math.hypot(w,d),{w,d,c:Math.cos(p.yaw),s:Math.sin(p.yaw)},true);
    }
    scene.add(p,fixed);
    budget--;
  }
  posts(scene,put,standWidth);
  const race=scene.design.world==="grandprix" ? braking(scene.sites.course!) : undefined;
  if (race) boards(scene,race.boards,put);
  const first=items.length;
  rails(scene,0,put,standWidth,race?.speed);
  rails(scene,1,put,standWidth,race?.speed);
  cliffPanels(scene,items,first);
}
