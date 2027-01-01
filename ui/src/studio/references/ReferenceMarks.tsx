import {useMemo} from "react";
import {curveAt,mul,plus,point,right,type Vec} from "../curves";
import {planCoords} from "../drawing";
import {crossSection,crossSections} from "../layout";
import type {Studio} from "../useStudio";
import styles from "./ReferenceMarks.module.css";

type View={model:Studio;zoom:number};

/** The two edge handles resize the whole selected section, just like its Lane width field. */
export function WidthGrips({model,zoom}:View) {
  const {plan,road,selection,tool}=model;
  if (model.design || !selection || !("section" in selection) || tool!=="select" && tool!=="move") return null;
  const {section:i,t}=selection, part=road.sections[i];
  if (!part || plan.nodes[i].gap || plan.nodes[i].curve.kind==="corner" || part.length*zoom<65) return null;
  const width=crossSection(plan,i,t).width, half=width*zoom/2;
  if (half<9) return null;
  const at=point(part,t), normal=right(curveAt(part,t).direction);
  const x=normal.x*half,y=normal.y*half;
  const label=half>48 ? 0 : x+normal.x*34, top=half>48 ? 0 : y+normal.y*22;
  return <g transform={"translate("+at.x+" "+at.y+") scale("+1/zoom+")"} className={styles.measure}>
    <path d={"M"+(-x)+" "+(-y)+"L"+x+" "+y} className={styles.halo}/>
    <path d={"M"+(-x)+" "+(-y)+"L"+x+" "+y} className={styles.ruler}/>
    {[-1,1].map(side=><circle key={side} cx={side*x} cy={side*y} r={5} data-width-side={side} data-testid="studio-width-grip"
      className={styles.grip}><title>Drag to resize this road section</title></circle>)}
    <rect x={label-28} y={top-10} width={56} height={20} rx={5} className={styles.background}/>
    <text x={label} y={top+4} className={styles.width}>{width.toFixed(2)} m</text>
  </g>;
}

/** True scale in plan. A larger transparent hit area keeps the car movable at overview zoom. */
export function ReferenceMarks({model,zoom}:View) {
  const {view,target}=model.references;
  if (!target) return null;
  const {position,centre,direction}=target, at=view.car ? position : centre;
  const angle=Math.atan2(direction.y,direction.x)*180/Math.PI;
  const hit=Math.max(1.8,16/zoom), length=Math.max(4.5,hit);
  const selectable=model.tool==="select" || model.tool==="move";
  return <g transform={"translate("+at.x+" "+at.y+") rotate("+angle+")"} pointerEvents="none">
    {view.street && <g transform={"translate("+(view.car ? 2.45 : 0)+" 0) scale("+1/zoom+")"}>
      <path d="M5 0 42 -18 42 18Z" fill="#ffb332" opacity={.32}/>
      <path d="M1 -6 15 0 1 6 4 0Z" className={styles.arrow}/>
    </g>}
    {view.car && <g data-testid="studio-reference-car">
      <path d="M-2.25 -.68Q-2.2 -.9-1.6-.9H1.5Q2.25-.86 2.25-.55V.55Q2.25.86 1.5.9H-1.6Q-2.2.9-2.25.68Z"
        fill="#ffae23" stroke="#432e19" strokeWidth={.055}/>
      <path d="M-1.85-.76H1.1Q1.44 0 1.1.76H-1.85Z" fill="#1e3946"/>
      <path d="M-1.17-.62H.38Q.54 0 .38.62H-1.17Z" fill="#ffc34c"/>
      <path d="M2.04-.73V-.39M2.04.73V.39" stroke="#fff6d8" strokeWidth={.17}/>
      <path d="M-2.12-.76V-.34M-2.12.76V.34" stroke="#e4381e" strokeWidth={.16}/>
    </g>}
    {(!view.car || zoom<2) && <circle r={5/zoom} className={styles.pin} vectorEffect="non-scaling-stroke"/>}
    {selectable && <rect x={-length/2} y={-hit/2} width={length} height={hit} fill="transparent"
      className={styles.hit} data-reference="true"><title>Drag along the road</title></rect>}
  </g>;
}

type Projection=(p:Vec,h:number)=>Vec|null;

/** When the car is hidden, the Street View marker still points down the road in 3D. */
export function StreetDirection({model,project}:{model:Studio;project:Projection}) {
  const {view,target}=model.references;
  if (!target || view.car || !view.street) return null;
  const {centre,direction,h,grade}=target;
  const at=project(centre,h), next=project(plus(centre,direction),h+grade);
  if (!at || !next) return null;
  const angle=Math.atan2(next.y-at.y,next.x-at.x)*180/Math.PI;
  return <g transform={"translate("+at.x+" "+at.y+") rotate("+angle+")"} data-testid="studio-street-direction">
    <path d="M5 0 42 -18 42 18Z" fill="#ffb332" opacity={.32}/>
    <path d="M-6 -8 16 0 -6 8 -2 0Z" className={styles.arrow}/>
  </g>;
}

const edgeStyles:Record<string,string>={accepted:styles.accepted, uncertain:styles.uncertain, locked:styles.locked};

/** Accepted dashes follow the interpolated result. Skipped ones show the raw reading, orange for review or grey for protected. */
export function DetectedEdges({model,project}:{model:Studio;project?:Projection}) {
  const {road,elevation}=model, {review,options}=model.references.detection;
  const visible=options.edges && !model.design && model.preview3D===!!project && model.settled;
  const marks=useMemo(()=>{
    if (!visible || !review) return null;
    const across=crossSections(review.plan);
    return review.items.flatMap(({section,start,end,reading,low,locked,accept})=>{
      const part=road.sections[section], n=Math.ceil((end-start)/2);
      const state=locked || !low && !accept ? "locked" : low ? "uncertain" : "accepted";
      const points=Array.from({length:n+1},(_,k)=>{
        const s=start+(end-start)*k/n, t=s/part.length, pos=point(part,t);
        const {bank,width}=across(section,t), half=(accept ? width : reading.width)/2;
        const {direction,skew=0}=curveAt(part,t), angle=Math.atan2(direction.y,direction.x)+skew;
        const normal=right({x:Math.cos(angle),y:Math.sin(angle)}), h=elevation.at(part.s+s).height;
        return [-half,half].map(d=>({...plus(pos,mul(normal,d)),h:h-d*Math.tan(bank*Math.PI/180)}));
      });
      return [0,1].map(side=>({state,points:points.map(p=>p[side])}));
    });
  },[visible,review,road,elevation]);
  const lines=useMemo(()=>{
    if (!marks) return null;
    const paths:Record<string,string>={};
    for (const {state,points} of marks) {
      let trail="",move=true;
      for (const p of points) {
        const at=project ? project(p,p.h) : p;
        if (at) trail+=(move ? "M" : "L")+planCoords(at);
        move=!at;
      }
      paths[state]=(paths[state] ?? "")+trail;
    }
    return paths;
  },[marks,project]);
  return lines && <g data-testid="studio-detected-edges" className={styles.detection}>
    {Object.entries(lines).map(([state,d])=>d && <g key={state} data-reading={state}>
      <path d={d} className={styles.halo} vectorEffect="non-scaling-stroke"/>
      <path d={d} className={edgeStyles[state]} vectorEffect="non-scaling-stroke"/>
    </g>)}
  </g>;
}
