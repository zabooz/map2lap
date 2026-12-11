import type {StitchEdit} from "../state/edits";
import type {MoveGuide, Row} from "./aiGuide";

const distance = (a: number[], b: number[]) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
const nearest = (rows: Row[], p: number[]) => rows.reduce((a,b) => distance(a,p)<=distance(b,p) ? a : b);
const centre = (s: StitchEdit, i: number) => [s.rows[i][0], s.heights[i][s.heights[i].length >> 1], s.rows[i][1]];

/** Find the clicked strip at its own level, including clicks between centreline samples. Pure. */
function onStitch(stitches: StitchEdit[], pin: number[]) {
  let best: {s: StitchEdit; index: number; gap: number} | undefined;
  for (const s of stitches) {
    for (let i=1; i<s.rows.length; i++) {
      const a=centre(s,i-1), b=centre(s,i), dx=b[0]-a[0], dz=b[2]-a[2];
      const t=Math.max(0,Math.min(1,((pin[0]-a[0])*dx+(pin[2]-a[2])*dz)/(dx*dx+dz*dz || 1)));
      const gap=Math.hypot(pin[0]-a[0]-t*dx,pin[2]-a[2]-t*dz);
      const height=Math.abs(pin[1]-a[1]-t*(b[1]-a[1]));
      // Allow the crown and crossfall from the middle to the clicked edge, keeping separate decks distinct.
      const heights=s.heights[t<.5 ? i-1 : i];
      if (height>Math.max(...heights)-Math.min(...heights)+.5) continue;
      const width=s.width[0]+(s.width[1]-s.width[0])*(i-1+t)/(s.rows.length-1);
      const score=Math.hypot(gap,height);
      if (gap<=width/2 && (!best || score<best.gap)) best={s,index:t<.5 ? i-1 : i,gap:score};
    }
  }
  return best;
}

/** Two directed joins and the ground controls through the clicked pin. Pure. */
export function waypointSection(guide: MoveGuide, pin: number[], stitches: StitchEdit[]) {
  const rows=guide.rows.filter(r=>r[3]>=0 && r[3]<=guide.length);
  const near=nearest(rows,pin), strip=onStitch(stitches,pin);
  if (strip) {
    const {s,index}=strip;
    const first=nearest(rows,centre(s,0)), last=nearest(rows,centre(s,s.rows.length-1));
    // Both ends must meet this route. A stitch on a different road can still supply an ordinary ground pin.
    // The exported section is a single increasing interval. At the lap seam keep the pin on its own side of the timing gate.
    const acrossStart = guide.closed && Math.abs(last[3]-first[3]) > guide.length/2;
    if (!acrossStart && first!==last && distance(first,centre(s,0))<=s.width[0] && distance(last,centre(s,s.rows.length-1))<=s.width[1]) {
      const reverse=first[3]>last[3], start=reverse ? last : first, end=reverse ? first : last;
      const points: number[][]=[];
      let pinIndex=0;
      // One car length between shaping controls avoids kinks from sub-metre mesh rows.
      for (let j=0;j<s.rows.length;j++) {
        const i=reverse ? s.rows.length-1-j : j;
        if (i===index) { pinIndex=points.length; points.push(pin); continue; }
        const q=centre(s,i);
        if (distance(q,pin)<4 || distance(q,start)<4 || distance(q,end)<4) continue;
        if (!points.length || distance(q,points[points.length-1])>=4) points.push(q);
      }
      return {start,end,points,pin:pinIndex};
    }
  }
  // Three car lengths of approach on a straight; a larger offset needs a longer turn through the pin.
  const reach=Math.max(15,3*distance(near,pin));
  const rowAt=(m:number)=>rows.reduce((a,b)=>Math.abs(a[3]-m)<=Math.abs(b[3]-m) ? a : b);
  return {start:rowAt(near[3]-reach),end:rowAt(near[3]+reach),points:[pin],pin:0};
}
