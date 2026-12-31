import {handlePair, manual, type Vec} from "./curves";
import {drawStroke} from "./drawing";
import {closable, cornerOf, crossSection, sectionAtPoint, trace, type Layout} from "./layout";
import {MAX_NODES} from "./project";
import {lean} from "./selectionInfo";
import type {P3, PitEnd, PitPart, StartShape} from "./startPit";
import type {Studio} from "./useStudio";
import styles from "./PlanMarks.module.css";

/** Where a view draws things of a fixed size on the screen. s is the distance along the road that gives a place its height.
 * Without one it lies on the ground. */
export interface Placing {
  place: (p: Vec, s?: number) => string | undefined; // SVG transform, or undefined out of sight
  trail: (points: Vec[], s?: number) => string;      // points of an SVG polyline
  path: (points: P3[]) => string;                    // the same, each point at its own height
  pin: (p: P3) => string | undefined;                // SVG transform at that height
}

/** The line being sketched and the points it will become. */
export function Sketch({plan,ink,smoothing,view}: {plan:Layout; ink:{stroke:Vec[]; zoom:number}; smoothing:number; view:Placing}) {
  const draft = drawStroke(plan,ink.stroke,ink.zoom,smoothing,false);
  const added = draft.nodes.length<=MAX_NODES ? draft.nodes.slice(plan.nodes.length) : [];
  const parts = added.length ? trace(draft).sections.slice(Math.max(0,plan.nodes.length-1)) : [];
  return <g className={styles.ink}>
    <polyline points={view.trail(ink.stroke)} className={styles.stroke} vectorEffect="non-scaling-stroke"/>
    {parts.map((p,i)=><polyline key={i} points={view.trail(p.samples)} vectorEffect="non-scaling-stroke"/>)}
    {added.map(p=>{
      const at = view.place(p);
      return at && <circle key={p.id} data-testid="studio-sketch-node" r={4} transform={at}/>;
    })}
  </g>;
}

/** The two handles of the selected Bézier section. */
export function Handles({model,view}: {model:Studio; view:Placing}) {
  // A handle on a straight Bézier can sit exactly where the next split belongs.
  if (model.tool==="split") return null;
  const part = model.road.sections[model.section], node = model.plan.nodes[model.section];
  const controls = part && manual(node.curve) && !node.gap && handlePair(part);
  return controls && <g className={styles.arms}>
    {controls.map((p,i) => {
      const s = i ? part.s+part.length : part.s, at = view.place(p,s);
      return at && <g key={i}>
        <polyline points={view.trail([i ? part.b : part.a,p],s)} vectorEffect="non-scaling-stroke"/>
        <g transform={at}>
          <rect x={-5} y={-5} width={10} height={10} rx={2}/>
          <circle r={10} data-testid="studio-handle" data-handle={i ? "in" : "out"} className={styles.hit}/>
        </g>
      </g>;
    })}
  </g>;
}

/** The first point names a start at the lap seam. A timing line elsewhere carries its own label. */
export function Points({model,view}: {model:Studio; view:Placing}) {
  const {plan,road,closed,selectedNode,issues,tool,drawGap} = model, drawing = (tool === "points" || tool === "freehand") && !model.pen;
  const begins = !model.start || (closed && !model.start.line) ? "Start" : drawing && closable(plan) ? "Close" : null;
  const close = drawing && drawGap!==undefined ? (drawGap+1)%plan.nodes.length : -1;
  return plan.nodes.map((node,i) => {
    const corner = cornerOf(plan,i);
    if (corner >= 0 && corner !== i) return null;
    const at = view.place(node.curve.kind === "corner" && corner === i ? node.curve.at : node,road.sections[i]?.s ?? road.length);
    if (!at) return null;
    const first = i === 0, last = !closed && !first && i === plan.nodes.length-1;
    const label = i===close ? "Close" : first ? begins : last ? "Finish" : null;
    return <g key={node.id} transform={at} className={styles.node} data-end={label}
      data-warning={issues.some(p=>p.kind==="kink" && p.point===i) || undefined}>
      {selectedNode === i && <circle className={styles.halo} r={11}/>}
      {corner === i ? <rect className={styles.anchor} x={-5} y={-5} width={10} height={10}/>
        : <circle className={styles.anchor} r={label ? 6.5 : 5}/>}
      {label && <text x={0} y={-14} textAnchor="middle">{label}</text>}
      <circle r={10} data-testid="studio-point" data-node={i} className={styles.hit}/>
    </g>;
  });
}

/** The higher edge of the selected section or point, with the banking there. */
export function BankMark({model,view}: {model:Studio; view:Placing}) {
  const {plan,surface,section,selectedNode:point} = model, rows = surface.parts[section]?.rows;
  if (!rows?.length || surface.parts[section].gap) return null;
  const {bank} = point>=0 ? sectionAtPoint(plan,point) : crossSection(plan,section,.5);
  // The last point of a route is the end of its last section.
  const row = point<0 ? rows[rows.length>>1] : point===section ? rows[0] : rows.at(-1)!;
  const at = bank && view.place(bank>0 ? row.left : row.right,row.s);
  return at ? <g transform={at} className={styles.bank} data-testid="studio-bank"><path d="M-7 0H7L0 -10Z"/><text x={11} y={0}>{lean(bank)}</text></g> : null;
}

/** What a drag of the pits needs to know about the place it begins at. */
const grip = (part: PitPart, {x,y,h}: P3) => ({"data-pit":part,"data-x":x,"data-y":y,"data-h":h});

/** The start line, the starting places and the pit lane with its boxes. Loose ends stand out until they are on the road. */
export function StartMarks({shape,view,pen,lane,named}: {shape:StartShape; view:Placing; pen:PitEnd|null; lane:{end:PitEnd; piece:number}|null; named:boolean}) {
  const {across,slots,pit} = shape, label = (named || shape.line>0) && view.pin(across[0]), bad = (...kinds: string[]) => shape.problems.some(p=>kinds.includes(p.kind)) || undefined;
  const centre = pit?.row[pit.row.length>>1];
  return <g className={styles.start}>
    <g className={styles.grid} data-testid="studio-grid-slots" data-warning={bad("grid")}>
      {slots.map((corners,i)=><polygon key={i} points={view.path(corners)} vectorEffect="non-scaling-stroke"/>)}</g>
    <polyline points={view.path(across)} className={styles.line} data-testid="studio-start-line" vectorEffect="non-scaling-stroke"/>
    {label && <g transform={label} className={styles.node} data-end="Start"><text x={0} y={-10} textAnchor="middle">Start</text></g>}
    {pit && centre && <g data-testid="studio-pit" data-warning={bad("order","room")}>
      <polygon points={view.path([...pit.left,...[...pit.right].reverse()])} className={styles.lane} vectorEffect="non-scaling-stroke"/>
      {pit.pieces.map(({end,piece,structure,left,right})=>{
        const chosen = lane?.end===end && lane.piece===piece, sides = [left,right].map(p=>view.path(p));
        return (chosen || structure) && <g key={end+piece} className={styles.piece} data-structure={structure} data-active={chosen || undefined} data-testid={structure && "studio-pit-"+structure}>
          {chosen && <polygon points={view.path([...left,...[...right].reverse()])}/>}
          {sides.map((points,i)=><polyline key={i} points={points} vectorEffect="non-scaling-stroke"/>)}</g>;
      })}
      {(["entry","exit"] as const).flatMap(name=>pit.ways[name].map((piece,i)=><polyline key={name+i} points={view.path(piece)} className={styles.way} data-way={name} data-piece={i}
        data-h={piece[piece.length>>1].h} vectorEffect="non-scaling-stroke"><title>Click to choose its shape, a bridge or a tunnel. Drag to bend it. Double-click to add a point. X deletes the chosen piece</title></polyline>))}
      <g className={styles.boxes} data-warning={bad("boxes")}>
        {pit.boxes.map((corners,i)=><polygon key={i} points={view.path(corners)} vectorEffect="non-scaling-stroke"/>)}
        <polyline points={view.path(pit.row)} className={styles.way} data-testid="studio-pit-boxes" {...grip("boxes",centre)} vectorEffect="non-scaling-stroke"><title>Drag the boxes along the road or to its other side</title></polyline>
        {pit.boxes.map((corners,i)=><polygon key={i} points={view.path(corners)} className={styles.catch} {...grip("boxes",centre)}/>)}
      </g>
      {pit.via.map(({part,p})=>{ const at = view.pin(p); return at && <g key={part} transform={at} className={styles.node}>
        <circle className={styles.anchor} r={4}/><circle r={10} className={styles.hit} data-testid="studio-pit-point" {...grip(part,p)}><title>Drag to shape the lane. Right-click to remove</title></circle></g>; })}
      {(["entry","exit"] as const).map(name=>{
        const {p,on,needed} = pit.ends[name], at = view.pin(p);
        return at && <g key={name} transform={at} className={styles.node} data-warning={!on && needed || undefined} data-loose={!on || undefined} data-pen={pen===name || undefined}>
          {pen===name && <circle className={styles.halo} r={11}/>}
          <circle className={styles.anchor} r={5.5}/><text x={0} y={20} textAnchor="middle">{name==="entry" ? "Pit entry" : "Pit exit"}</text>
          <circle r={11} className={styles.hit} data-testid={"studio-pit-"+name} {...grip(name,p)}><title>{on ? "Drag along the road. Right-click to take it off the road" : "Click to draw on from here like the road, or drag it onto the road. Right-click to go back one point"}</title></circle></g>;
      })}
    </g>}
  </g>;
}
