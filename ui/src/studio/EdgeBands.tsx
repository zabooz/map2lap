import {memo} from "react";
import type {Vec} from "./curves";
import type {EdgePoint, EdgeStrip} from "./roadEdges";
import styles from "./EdgeBands.module.css";

const line = (points: Vec[]) => points.map(p => p.x.toFixed(3)+","+p.y.toFixed(3)).join(" ");
const lines = (parts: Vec[][]) => parts.map(part => "M"+line(part)).join("");

/** The road edges under the road: the shoulder, that of a design like an entered one, and red where the width does not fit. dressed: also the runoff in the colour of its surface,
 * the kerb and the barrier, which belong to Design. */
export const EdgeBands = memo(function EdgeBands({strips,dressed,barriers}: {strips: EdgeStrip[]; dressed: boolean; barriers?: Vec[][]}) {
  return <g className={styles.bands}>{strips.map(({section,side,surface,shoulderSurface,barrier,inner,shoulder,outer,walk,kerb,tight}) =>
    <g key={section+side} data-testid="studio-edge" data-surface={surface ?? "automatic"} data-shoulder={shoulderSurface ?? "automatic"}>
      <polygon points={line(inner)+" "+line([...shoulder].reverse())} className={styles.shoulder}/>
      {walk && <polygon data-testid="studio-sidewalk" points={line(outer)+" "+line([...walk].reverse())} className={styles.walk} vectorEffect="non-scaling-stroke"/>}
      {dressed && <>
        <polygon points={line(shoulder)+" "+line([...outer].reverse())} className={styles.strip}/>
        {apart(inner,shoulder,.01) && apart(shoulder,outer,.01) && <polyline points={line(shoulder)} className={styles.divide} vectorEffect="non-scaling-stroke"/>}
        {kerb.length>0 && <><path d={lines(kerb)} className={styles.kerb}/><path d={lines(kerb)} className={styles.stripes}/></>}
        {barrier && <polyline points={line(outer)} className={styles.barrier} vectorEffect="non-scaling-stroke"/>}
      </>}
      {tight.length>0 && <path d={lines(tight)} data-testid="studio-edge-tight" className={styles.tight} vectorEffect="non-scaling-stroke"/>}
    </g>)}
    {dressed && barriers?.map((run,i) => <polyline key={i} data-testid="studio-section-barrier" points={line(run)} className={styles.barrier} vectorEffect="non-scaling-stroke"/>)}
  </g>;
});

const apart = (a: Vec[], b: Vec[], by = 1) => a.some((p,i) => Math.hypot(p.x-b[i].x,p.y-b[i].y)>by);
const drawn = (points: EdgePoint[]) => line(points);

/** The outside of the shoulders, which can be pulled. The 3D view projects the lines itself. */
export const EdgeGrips = memo(function EdgeGrips({strips,width,trail=drawn}: {strips: EdgeStrip[]; width: number; trail?: (points: EdgePoint[]) => string}) {
  return strips.flatMap(({section,side,inner,shoulder}) => apart(inner,shoulder) ? [<polyline key={section+side} points={trail(shoulder)} strokeWidth={width}
    className={styles.grip} data-testid="studio-shoulder-grip" data-edge={side} data-strip={section}/>] : []);
});
