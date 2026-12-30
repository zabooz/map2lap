import {clamp} from "./curves";
import {rowBefore,type Pit} from "./designCourse";
import type {Row} from "./road";
import {STRIPS} from "./pavement";
import {placementRandom} from "./scenerySites";
import {roadRepeats} from "./songRules.json";
import {sectionFinish} from "./measured/finishes";
import type {SectionScans} from "./roadSections";

interface Zone {start:number;end:number}
export interface Paving {at:number;finish:number}

/** Alternate whole repeats of plain asphalt with a seal, repair, drift or needles.
 * As in each Song kit's courses, only change material, never the driving mesh. Pure. */
export function regionalPaving(rows:Row[],seed:number,world:keyof typeof roadRepeats) {
  const length=rows.at(-1)!.s,pitch=roadRepeats[world],roll=placementRandom(seed+907);
  const winter=world==="norway",finishes=winter ? [1,2,3,3] : [1,2,3];
  const result:Paving[]=[{at:0,finish:0}];
  let at=0,last=0;
  for (;;) {
    // As in songgproad.courses, six to fourteen plain repeats between paving joints.
    at+=pitch*(world==="grandprix" ? 6+Math.floor(roll()*9) : (winter ? 1 : 2)+Math.floor(roll()*3));
    if (at>=length) break;
    const choices=finishes.filter(n=>n!==last);
    last=world==="grandprix" ? 1 : choices[Math.floor(roll()*choices.length)];
    result.push({at,finish:last});
    at+=pitch;
    if (at<length) result.push({at,finish:0});
  }
  return result;
}

/** The authored grid takes the place of the long Song approach and runout.
 * Keep the whole apron and two to three cars clear of a change of paving. Pure. */
function limits(rows:Row[],open:boolean,pit?:Pit) {
  const length=rows.at(-1)!.s;
  return {low:(pit?.end ?? (open ? 48 : 0))+12,high:length-25};
}

/** The same openings in the street wall govern the drains, trees and patches
 * of old stone. Keep the start, access road and finish in the built-up area. Pure. */
export function forestZones(rows:Row[],open:boolean,seed:number,pit?:Pit) {
  const {low,high}=limits(rows,open,pit);
  const a=low+160,b=high-160;
  if (b-a<140) return [];
  const count=1+Math.floor((b-a)/5500),step=(b-a)/count;
  const length=clamp(step*.15,135,495),roll=placementRandom(seed+238);
  return Array.from({length:count},(_,i)=>{
    const from=a+i*step;
    const start=from+clamp(step*(.39+.27*roll())-length/2,0,step-length);
    return {start,end:start+length};
  });
}

/** As in songasfalto._streets, put roughly one stone block per kilometre on
 * a sustained slope. A sharp crest on its own must not decide a district. Pure. */
export function paving(rows:Row[],open:boolean,zones:Zone[],seed:number,pit?:Pit) {
  const {low,high}=limits(rows,open,pit),roll=placementRandom(seed+923);
  const result:Paving[]=[{at:0,finish:0}];
  if (high<=low) return result;
  const joints:number[]=[],stones:Zone[]=[];
  for (let at=0;at<high;) {
    at+=30+66*roll();
    joints.push(at);
  }
  const climb=new Float64Array(rows.length);
  for (let i=1;i<rows.length;i++) climb[i]=climb[i-1]+Math.abs(rows[i].h-rows[i-1].h);
  function gain(s:number) {
    const a=rowBefore(rows,s),b=a+1;
    const t=(s-rows[a].s)/(rows[b].s-rows[a].s || 1);
    return climb[a]+(climb[b]-climb[a])*t;
  }
  const count=Math.max(1,Math.round((high-low)/1050)),width=(high-low)/count;
  for (let i=0;i<count;i++) {
    const length=Math.min(.4*width,125+92*roll());
    let best=-1,start=0;
    for (let s=low+i*width;s+length<low+(i+1)*width;s+=8) {
      if (zones.some(z=>s<=z.end+8 && s+length>=z.start-8)) continue;
      const grade=(gain(s+length)-gain(s))/length+.012*roll();
      if (grade>best) { best=grade; start=s; }
    }
    if (best>=0) stones.push({start,end:start+length});
  }
  return finishes(low,high,joints,stones,2);
}

/** Song coast roads renew one in three 45–170 m sections and pave village streets
 * across their whole width. Keep both approaches and the pit on normal asphalt. Pure. */
export function coastPaving(rows:Row[],open:boolean,towns:Zone[],seed:number,pit?:Pit) {
  const {low,high}=limits(rows,open,pit),roll=placementRandom(seed+923);
  const joints:number[]=[];
  for (let at=0;at<high;) {
    at+=45+125*roll();
    joints.push(at);
  }
  return finishes(low,high,joints,towns,3);
}

function finishes(low:number,high:number,joints:number[],stones:Zone[],period:number) {
  const result:Paving[]=[{at:0,finish:0}];
  if (high<=low) return result;
  const cuts=[low,...[...joints,...stones.flatMap(z=>[z.start,z.end])].filter(s=>s>low && s<high),high].sort((a,b)=>a-b);
  let joint=0,stone=0;
  for (const at of cuts) {
    while (at>=joints[joint]) joint++;
    while (stone<stones.length && at>=stones[stone].end) stone++;
    const finish=at>=high ? 0 : stone<stones.length && at>=stones[stone].start ? 2 : Number(joint%period===1);
    if (result.at(-1)!.finish!==finish) result.push({at,finish});
  }
  return result;
}

/** Give each 16-strip pavement interval exactly one finish. Section boundaries
 * duplicate a vertex row for independent selection but have no faces. Pure. */
export function roadGroups(stations:Float32Array,ends:number[],runs:Paving[],scans?:SectionScans) {
  const groups:{start:number;count:number;finish:number;first:number;last:number}[]=[];
  let row=0,run=0,start=0;
  for (const [section,end] of ends.entries()) for (;row<end;row++) {
    if (row+1===end) continue;
    const s=(stations[row]+stations[row+1])/2;
    while (run+1<runs.length && s>=runs[run+1].at) run++;
    const finish=sectionFinish(scans,section,runs[run]?.finish ?? 0);
    let group=groups.at(-1);
    if (!group || group.finish!==finish) {
      group={start,count:0,finish,first:row,last:row};
      groups.push(group);
    }
    group.last=row+1;
    group.count+=STRIPS*6;
    start+=STRIPS*6;
  }
  return groups;
}
