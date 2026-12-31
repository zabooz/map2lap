import {useMemo, useRef} from "react";
import {ToolAction, ToolOptions, ToolValue} from "../editor/tools/ToolOptions";
import {cornerInfo, CORNER_RADIUS} from "./corners";
import {clamp, curveAt} from "./curves";
import {cornerAtFold, fixBend} from "./bends";
import {foldHere} from "./warnings";
import {smoothJoint} from "./joints";
import {WIDTH, crossSection, sectionAtPoint, patchPoint, patchSection, pointNumber, setStart, trace, type Layout, type Structure} from "./layout";
import {BANK, CORNER} from "./project";
import type {WheelKeys} from "../editor/types";
import {lean, problemText} from "./selectionInfo";
import {setLength, setRadius} from "./sizes";
import {Icon} from "./StudioIcons";
import {gridOf} from "./startPit";
import {laneModel} from "./laneModel";
import {requestRadius, useShapeKeys} from "./useShapeKeys";
import {useBarWheel, useShortcuts} from "./useShortcuts";
import {notice, type Studio} from "./useStudio";
import styles from "./LayoutBar.module.css";

/** The key that does the same, beside a button's label. */
const Key = ({children}: {children:string}) => <kbd className={styles.key} aria-hidden="true">{children}</kbd>;

/** One notch of the wheel, onto whole steps. Pure. */
const stepped = (value:number,by:number,step:number,[min,max]:readonly number[]) => clamp((Math.round(value/step+by*1e-6)+by)*step,min,max);
const METRES = [1,1e5] as const, TILT = [-BANK,BANK] as const;

/** Turn one size of the selected point or section by one notch.
 * Null if this selection has no such size. */
export function turned(plan:Layout, at:{point:number; section:number}, keys:WheelKeys, by:number): Layout | null {
  const {point,section:i} = at;
  if (keys==="ctrlAlt") return null;
  if (point>=0) {
    const p = plan.nodes[point];
    if (keys==="ctrl") return patchPoint(plan,point,{width:stepped(sectionAtPoint(plan,point).width,by,.5,WIDTH)});
    if (keys==="alt") return patchPoint(plan,point,{bank:stepped(sectionAtPoint(plan,point).bank,by,.5,TILT)});
    return p.curve.kind==="corner" ? requestRadius(plan,point,stepped(p.curve.radius,by,.5,CORNER)) : null;
  }
  const {width,bank} = crossSection(plan,i,.5), {kind} = plan.nodes[i].curve;
  if (keys==="ctrl") return patchSection(plan,i,{width:stepped(width,by,.5,WIDTH)});
  if (keys==="alt") return patchSection(plan,i,{bank:stepped(bank,by,.5,TILT)});
  const part = trace(plan).sections[i];
  if (kind==="line") return setLength(plan,i,stepped(part.length,by,1,METRES));
  return kind==="arc" || kind==="spiral" ? setRadius(plan,i,stepped(curveAt(part,0).radius,by,1,METRES)) : null;
}

const MergeAction = ({model}: {model:Studio}) => <ToolAction label="Merge" shortcut="J" disabled={!model.canMerge} onClick={model.join}
  hint="Join the two sections that meet here into one, or close a gap (J)"/>;

/** The road passes over itself here. A bridge or a tunnel solves that, and brings the height that is missing. */
function useCrossing(model: Studio, i:number) {
  const {issues,active,solve} = model;
  const issue = issues.find(p=>p.kind==="crossing" && (p.section===i || p.other===i));
  const crossing = issue?.kind==="crossing" ? issue : undefined;
  const build = (structure:Structure) => solve(c=>c.upper.section===crossing!.section && c.upper.t===crossing!.t,structure);
  const repair = () => build(crossing!.buried ? "tunnel" : "bridge");
  useShortcuts(active,{b:!!crossing && (crossing.bridged ? repair : ()=>build("bridge"))});
  if (!crossing) return null;
  return <span className={styles.group}>
    <span className={styles.warning} title="A bridge needs 5.7 m between the two road surfaces and a tunnel 6.5 m, more where the road is banked">
      {problemText(model,crossing)}</span>
    {crossing.bridged ? <button type="button" className={styles.fix} title="Change its height by what is missing (B)" onClick={repair}>
      {crossing.buried ? "Lower it" : "Raise it"}<Key>B</Key></button> : <>
      <button type="button" className={styles.fix} title="Lead the upper road over the other one, as high as it takes (B)" onClick={()=>build("bridge")}>
        Make bridge<Key>B</Key></button>
      <button type="button" className={styles.fix} title="Lead the lower road below the other one, as deep as it takes"
        onClick={()=>build("tunnel")}>Make tunnel</button></>}
  </span>;
}

function PointActions({model}: {model:Studio}) {
  const {plan,road,closed,change,select,selectedNode:i} = model;
  const corner = cornerInfo(plan,i);
  const smooth = () => {
    const next = smoothJoint(plan,i);
    if (next) change(next);
    else notice("This joint cannot be smoothed","Move the points further apart, or make it a corner.");
  };
  const crossing = useCrossing(model,corner ? corner.index : -1);
  const kinked = model.issues.find(p=>p.kind==="kink" && p.point===i);
  useShortcuts(model.active,{r:!!kinked && smooth});
  return <>
    {kinked && <span className={styles.group}>
      <span className={styles.warning}>{problemText(model,kinked)}</span>
      <button type="button" className={styles.fix} title="Let the road continue through this point without a change of direction"
        onClick={smooth}>Smooth<Key>R</Key></button>
    </span>}
    {crossing}
    {corner?.reduced && <span className={styles.warning}>{wanted(model)} m needs longer legs</span>}
    <span className={styles.group}>
      <MergeAction model={model}/>
      {closed && i>0 && <ToolAction label="Set start" hint="Put the timing line here" onClick={()=>{
        change(setStart({...plan,grid:gridOf(plan,road)},i));
        select({point:0});
      }}/>}
      <button type="button" className={styles.icon} title="Delete point (X or Delete)" aria-label="Delete point" onClick={model.erase}>
        <Icon name="trash" size={16}/><Key>X</Key></button>
    </span>
  </>;
}

/** The radius the author asked for, which short legs can hold back. */
function wanted({plan,selectedNode}: Studio) {
  const {curve} = plan.nodes[selectedNode];
  return curve.kind==="corner" ? curve.radius : CORNER_RADIUS;
}

function SectionActions({model}: {model:Studio}) {
  const {plan,section:i,surface,selection,change,divide,select} = model;
  const t = selection && "section" in selection ? selection.t : .5;
  const fold=useMemo(()=>foldHere(surface,i,t),[surface,i,t]);
  const crossing = useCrossing(model,i);
  const fix = (corner:boolean) => {
    if (!fold) return;
    const next = (corner ? cornerAtFold : fixBend)(plan,fold.section,fold.t);
    if (!next) {
      if (corner) notice("No room for a corner here","Try Fix bend or move the adjoining points.");
      else notice("This bend has no room","Move its points further apart, or narrow the road.");
      return;
    }
    if (!change(next)) return;
    const at=next.nodes.findIndex(p=>p.curve.kind==="corner" ? !plan.nodes.some(old=>old.id===p.id && old.curve.kind==="corner")
      : p.curve.kind==="arc" && p.id>=plan.nextId);
    if (at>=0) select(next.nodes[at].curve.kind==="corner" ? {point:at} : {section:at,t:.5});
    else if (!next.nodes[i]) select(null);
  };
  useShortcuts(model.active,{t:()=>divide(i,t),r:!!fold && (()=>fix(false))});
  return <>
    {fold && <span className={styles.group}>
      {!fold.joined && <span className={styles.warning}>{problemText(model,{kind:"fold",section:i,t})}</span>}
      <button type="button" className={styles.fix} title="Widen this bend" onClick={()=>fix(false)}>Fix bend<Key>R</Key></button>
      <button type="button" className={styles.fix} title="Split around this turn and give it an editable inside radius" onClick={()=>fix(true)}>Make corner</button>
    </span>}
    {crossing}
    <span className={styles.group}>
      <MergeAction model={model}/>
      <button type="button" className={styles.icon} title="Delete section (X or Delete)" aria-label="Delete section" onClick={model.erase}>
        <Icon name="trash" size={16}/><Key>X</Key></button>
    </span>
  </>;
}

/** The bar of a selected point or section. Its sizes follow the wheel with the key shown beside them. */
function SelectionBar({model}: {model:Studio}) {
  const {plan,surface,section,selectedNode:point,change} = model;
  const host = useRef<HTMLDivElement>(null), draft = useRef<Layout | null>(null);
  const corner = point>=0 ? cornerInfo(plan,point) : null;
  useBarWheel(host,(keys,by)=>{
    // Notches can arrive faster than React draws. Continue from the last one.
    const before=draft.current ?? plan, next=turned(before,{point,section},keys,by);
    if (next && next!==before && change(next,true)) draft.current=next;
    return !!next;
  },()=>{
    if (draft.current) change(draft.current);
    draft.current = null;
  });
  const {width,bank} = point>=0 ? sectionAtPoint(plan,point) : crossSection(plan,section,.5);
  const title = point<0 ? (surface.parts[section].bridge ? "Bridge " : surface.parts[section].tunnel ? "Tunnel " : "Section ")+(section+1) : (corner ? "Corner " : "Point ")+pointNumber(plan,point);
  return <div ref={host} data-studio-controls="" role="toolbar" aria-label="Selection">
    <ToolOptions wheel title={title} note={model.splitStart!==null ? "Click the road before or after this point to select the stretch in between." : undefined} options={{
      ctrl:<ToolValue label="Width" hint="Road width here, by 0.5 m" value={Number(width.toFixed(2))+" m"}/>,
      alt:<ToolValue label="Bank" hint="Banking here, by 0.5°" value={lean(bank)}/>}}
      actions={point>=0 ? <PointActions model={model}/> : <SectionActions model={model}/>}/>
  </div>;
}

/** A gap has no sizes. All it needs is a road. */
function GapBar({model}: {model:Studio}) {
  useShortcuts(model.active,{r:model.join});
  return <div data-studio-controls="" role="toolbar" aria-label="Selection">
    <ToolOptions title="Gap" actions={<span className={styles.group}>
      <span className={styles.warning}>{problemText(model,{kind:"gap",section:model.section})}</span>
      <button type="button" className={styles.fix} title="Join the two ends with a new piece of road (J or R)" onClick={model.join}>Merge<Key>J</Key></button>
    </span>}/>
  </div>;
}

/** Quick actions and sizes of the selection, at the bottom middle of the view as in the Editor. The left panel has the tools. */
export function LayoutBar({model}: {model:Studio}) {
  const {plan,section,selectedNode} = model;
  useShapeKeys(laneModel(model) ?? model);
  if (section<0 && selectedNode<0) return model.tool!=="split" ? null : <div data-studio-controls="" role="toolbar" aria-label="Split">
    <ToolOptions title="Split" actions={<span className={styles.label}>Click the road to add a point</span>}/>
  </div>;
  return selectedNode<0 && plan.nodes[section].gap ? <GapBar model={model}/> : <SelectionBar model={model}/>;
}
