import {dressRow, fade} from "../band";
import {clamp, curveAt, point, type Route} from "../curves";
import {crossSections, isLap, next, WIDTH, type Layout} from "../layout";

export interface Reading {width:number; confidence:number}
interface Stretch {section:number; start:number; end:number}
export interface Piece extends Stretch {reading:Reading|null;credits?:string[]}
export interface Batch {section:number; spans:Stretch[]}
export interface Options {section?:number; protect?:boolean; includeUncertain?:boolean; choices?:ReadonlyMap<Piece,boolean>}
export const REVIEW=.7;

/** Only an imported band can hold local widths without changing the course or introducing new knots.
 * Explicit lane transitions own the full width between their endpoints. Pure. */
export function measurable(plan:Layout,road:Route,i:number) {
  const p=plan.nodes[i], part=road.sections[i];
  return !!plan.geo && !!part && part.length>=9 && !p.gap && !p.structure && p.curve.kind==="band" &&
    p.curve.rows.length>=3 && p.curve.rows[0][4]!==undefined && p.lanes===undefined && plan.nodes[next(plan,i)].lanes===undefined;
}

/** About seven 3 m crossings per estimate. Anchor the training windows to the section, independent of selection. Pure. */
export function batches(plan:Layout,road:Route,section?:number):Batch[] {
  const all:Batch[]=[];
  road.sections.forEach(({length},i)=>{
    if (section!==undefined && i!==section || !measurable(plan,road,i)) return;
    const n=Math.max(1,Math.round(length/21));
    for (let k=0;k<n;k+=8) {
      const spans=Array.from({length:Math.min(n-k,8)},(_,j)=>({section:i,start:(k+j)*length/n,end:(k+j+1)*length/n}));
      all.push({section:i,spans});
    }
  });
  return all;
}

/** Local position, unit tangent and current full width of each crossing. Pure. */
export function samples(plan:Layout,road:Route,{section,spans}:Batch) {
  const part=road.sections[section], across=crossSections(plan);
  return spans.map(({start,end})=>{
    const n=clamp(Math.round((end-start)/3),3,8);
    return Array.from({length:n},(_,k)=>{
      const t=(start+(k+.5)*(end-start)/n)/part.length, pos=point(part,t), dir=curveAt(part,t).direction;
      return [pos.x,pos.y,dir.x,dir.y,across(section,t).width].map(x=>Number(x.toFixed(6)));
    });
  });
}

function manual(plan:Layout,i:number) {
  const p=plan.nodes[i], q=plan.nodes[next(plan,i)];
  const before=plan.nodes[i ? i-1 : isLap(plan) ? plan.nodes.length-1 : -1];
  // patchSection sets its two shared endpoints too. Preserve those endpoints without locking both adjoining sections.
  return plan.roadWidthEdited || p.span?.width!==undefined ||
    p.width!==undefined && p.width!==before?.span?.width || q.width!==undefined && q.width!==q.span?.width;
}

type Widths=(number|undefined)[];
/** Join the two measurements smoothly across their shared end. A gap fades back to the untouched road on its own side. Pure. */
function atRow(widths:Widths,before:number|undefined,after:number|undefined,t:number,old:number) {
  const at=t*widths.length, k=Math.min(Math.floor(at),widths.length-1), here=widths[k];
  if (here===undefined) return old;
  const u=at-k-.5, other=u<0 ? k ? widths[k-1] : before : k+1<widths.length ? widths[k+1] : after;
  // Keep the central fifth (about one car length) at the measured width even between sparse rows.
  const blend=Math.max(0,Math.abs(u)-.1)/.4;
  return other===undefined ? old+(here-old)*fade(blend) : here+(other-here)*(1-fade(blend/2));
}

/** Preserve the original bank, terrain samples and measured surface links. Only shared, accepted ends can move. Pure. */
function apply(plan:Layout,road:Route,edits:Map<number,Widths>):Layout {
  if (!edits.size) return plan;
  const across=crossSections(plan), loop=isLap(plan), n=road.sections.length;
  const nodes=plan.nodes.map((node,i)=>{
    const part=road.sections[i], values=edits.get(i), {curve}=node;
    const first=values?.[0], left=edits.get(i ? i-1 : n-1)?.at(-1);
    // Keep an explicit point shared with any unedited neighbour. At open ends only one section owns it.
    const free=(!i && !loop || left!==undefined) && (i===n || first!==undefined);
    const changed=free && node.width!==undefined ? {...node,width:undefined} : node;
    if (!values || curve.kind!=="band" || !("line" in part)) return changed;
    const before=!i && !loop ? first : left, after=i===n-1 && !loop ? values.at(-1) : edits.get(next(plan,i))?.[0];
    const rows=curve.rows.map((row,j)=>{
      const t=part.line.s[j]/part.length;
      const width=atRow(values,before,after,t,across(i,t).width);
      return row[4]===width ? row : dressRow(row,clamp(width,...WIDTH));
    });
    const span=node.span?.bank===undefined ? undefined : {bank:node.span.bank};
    // Keep an existing bank transition across the same distance if the width stops being uniform (or becomes so).
    const bank=node.bank!==undefined || plan.nodes[next(plan,i)].bank!==undefined;
    const uniform=bank && rows.every(r=>r[4]===rows[0][4] && r[5]===rows[0][5]);
    const keepBank=bank && uniform!==part.line.uniform && curve.bankAcross===undefined;
    return {...changed,curve:{...curve,rows,...keepBank && {bankAcross:part.line.uniform}},span};
  });
  return {...plan,nodes};
}

/** Which detected stretches may be applied now. The returned plan is a preview until explicitly committed. Pure. */
export function propose(plan:Layout,road:Route,pieces:Piece[],{section,protect=true,includeUncertain=false,choices}:Options={}) {
  const edits=new Map<number,Widths>();
  let accepted=0, protectedCount=0, uncertain=0, missing=0;
  const items=pieces.flatMap(piece=>{
    const {section:i,reading}=piece;
    if (section!==undefined && section!==i) return [];
    const widths=edits.get(i) ?? [];
    edits.set(i,widths);
    const locked=protect && manual(plan,i), low=!!reading && reading.confidence<REVIEW;
    if (!reading) missing++;
    else if (locked) protectedCount++;
    else if (low) uncertain++;
    const accept=!!reading && !locked && (choices?.get(piece) ?? (!low || includeUncertain));
    if (accept) accepted++;
    widths.push(accept ? reading.width : undefined);
    return reading ? [{...piece,reading,locked,low,accept,piece}] : [];
  });
  for (const [i,widths] of edits) if (!widths.some(w=>w!==undefined)) edits.delete(i);
  const sources=new Set(items.flatMap(r=>r.accept ? r.credits ?? [] : []));
  const result=apply(plan,road,edits);
  if (sources.size && result!==plan) {
    const credits=new Set(plan.credits?.licenses);
    for (const credit of sources) {
      const link=credit.includes("basemap.at") ? " https://basemap.at/ https://creativecommons.org/licenses/by/4.0/" : "";
      credits.add("Road width estimates from aerial photos. "+credit+link);
    }
    result.credits={...plan.credits,licenses:[...credits]};
  }
  return {plan:result,items,accepted,protected:protectedCount,uncertain,missing};
}
