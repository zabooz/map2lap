import {useMemo, type ReactNode} from "react";
import {WidthControls} from "./references/WidthControls";
import {Seg} from "../components/Seg";
import {CLEARS, crossings, setStructure} from "./bridges";
import {deckValues} from "./decks";
import {CLEAR} from "./road";
import {cornerInfo, CORNER_RADIUS, makeCorner} from "./corners";
import {fitArc, twoRadii} from "./arcs";
import {curveAt, distance, manual, PHI} from "./curves";
import {applyCurve, crossSection,sectionAtPoint, movePoint, next, patchPoint, patchSection, LANES, type Layout} from "./layout";
import {SHOULDER_WIDTH, SIDEWALK, SIDEWALKS, SIDEWALK_WIDTH, type Edge, type SidewalkStyle} from "./edges";
import {EdgeSwitch, SideChoice, useChosenEdge} from "./EdgeControls";
import {hasSidewalk} from "./dress";
import {laneAt, laneLimits, setLanes, setLaneWidth, type Place} from "./lanes";
import {BANK, CORNER} from "./project";
import {edgeWorld} from "./roadEdges";
import {worlds} from "../designCatalog";
import {gradeText, selectionInfo, trackInfo} from "./selectionInfo";
import {boundaryRange,slideBoundary} from "./sectionBoundary";
import {heightText} from "./heightMap";
import type {P3, PitDeck} from "./startPit";
import {setLength, setRadius} from "./sizes";
import {Pick, Reset, Shape, shapes} from "./StudioPanel";
import {NumberBox} from "./StudioFields";
import {Icon} from "./StudioIcons";
import {canReshape, requestRadius, reshape, toCorner, toCurve} from "./useShapeKeys";
import {laneDeck, laneModel} from "./laneModel";
import {type Studio} from "./useStudio";
import styles from "./SelectionPanel.module.css";

const surfaces = [["auto","Auto"],["asphalt","Asphalt"],["gravel","Gravel"],["grass","Grass"]] as const;
const structures = [["ground","Ground","The ground follows the road"],["bridge","Bridge","The road runs on a bridge and the ground stays below"],
  ["tunnel","Tunnel","The road runs in a tunnel and the ground stays above"]] as const;

const pickHint = "Click the road to select a section or a point";
/** A titled group of fields. While it is off it says how to turn it on. */
function Block({title,off=false,className,children}: {title:string; off?:boolean; className?:string; children:ReactNode}) {
  return <section className={styles.block} aria-label={title}><h3>{title}</h3>
    <fieldset disabled={off} title={off ? pickHint : undefined} className={styles.fields+(className ? " "+className : "")}>{children}</fieldset></section>;
}
const Tiles = ({rows}: {rows:readonly (readonly [string,string])[]}) => <dl className={styles.tiles}>
  {rows.map(([label,value],i)=><div key={i}><dt>{label}</dt><dd title={value}>{value}</dd></div>)}</dl>;
/** A name with its field. Two of them share a line. */
const Field = ({name,off,title,children}: {name:string; off?:boolean; title?:string; children:ReactNode}) =>
  <fieldset className={styles.field} disabled={off} title={title}><span>{name}</span>{children}</fieldset>;

/** What carries the selected section. */
function Carrier({model,on,lane}: {model:Studio; on:boolean; lane?:{deck?:PitDeck}}) {
  const {plan,road,elevation,surface,section:i,selectedNode:point,change} = model, p = plan.nodes[point];
  // The pit lane finds its heights by itself. They can be changed where it crosses the road.
  const kind = on && !p ? plan.nodes[i].structure : undefined, built = lane && !lane.deck ? undefined : kind;
  const drawn = useMemo(()=>built && !lane ? deckValues(plan,road,elevation,i,crossings(surface)) : null,[built,lane,plan,road,elevation,i,surface]), deck = built && lane?.deck || drawn;
  const most = plan.maxGrade ?? 25, off = built ? undefined : lane && kind ? "For a piece that crosses the road" : "For a bridge or a tunnel";
  const high = built==="tunnel" || built && lane, clear = built && lane?.deck ? lane.deck.clear : built==="tunnel" ? surface.parts[i].clear : CLEAR;
  const field = (name:string,label:string,hint:string,value:number,[min,max]:readonly [number,number],suffix:string,key:"slope"|"ramps") =>
    <Field name={name} off={!built} title={off ?? hint}><NumberBox label={label} value={Number(value.toFixed(1))} min={min} max={max} step={.5} suffix={suffix}
      set={v=>model.reshapeDeck(i,{[key]:v})}/></Field>;
  return <Block title="Structure" off={!on}>
    <fieldset className={styles.thirds} disabled={!!p} title={p ? "For a section" : undefined}>
      {structures.map(([value,name,hint])=><Pick key={value} name={name} title={hint} on={on && !p && (plan.nodes[i].structure ?? "ground")===value}
        onClick={()=>value==="ground" ? change(setStructure(plan,i,undefined)) : model.build(i,value)}/>)}
    </fieldset>
    <div className={styles.two}>
      <Field name="Height" off={!high} title={built==="tunnel" ? "Free height inside the tunnel" : lane ? off ?? "Free height below the bridge" : "For a tunnel. Raise a bridge with Section below the elevation graph"}>
        <NumberBox label={lane && built==="bridge" ? "Bridge height" : "Tunnel height"} value={clear} min={CLEARS[0]} max={CLEARS[1]} step={.5} suffix="m" set={v=>model.resizeTube(i,v)}/></Field>
      {field("Slope","Structure slope","Climb from one end to the other in driving direction. Below zero it falls",deck?.slope ?? 0,[-most,most],"%","slope")}
      {field("Ramps","Ramp grade",lane ? "Steepest grade of the lane up to it and down again. More makes the ramps shorter. For less, draw the lane longer"
        : "Steepest grade of the road up to it and down again. Less makes the ramps longer",deck?.ramps ?? 0,[0,most],"%","ramps")}
      <Field name={built==="tunnel" ? "Below road" : "Above road"} off={deck?.apart==null} title="Height between both road surfaces where it crosses the road">
        <output>{deck?.apart==null ? "–" : deck.apart.toFixed(1)+" m"}</output></Field>
    </div>
  </Block>;
}

/** The lanes and their width, of the selected point or section and else of the whole track. */
function Road({model,on,free}: {model:Studio; on:boolean; free:boolean}) {
  const {plan,section:i,selectedNode:point,change} = model, p = plan.nodes[point];
  const {bank} = !on ? {bank:0} : p ? sectionAtPoint(plan,point) : crossSection(plan,i,.5);
  const entered = (key:"width"|"lanes") => on && (p ? p[key]!==undefined : key==="width" && plan.nodes[i].span?.width!==undefined || [i,next(plan,i)].some(k=>plan.nodes[k][key]!==undefined));
  const patch = (value:{width?:number; bank?:number}) => change(p ? patchPoint(plan,point,value) : patchSection(plan,i,value));
  const place:Place|undefined = !on ? undefined : p ? {point} : {section:i}, here = free || on, hint = here && !on ? "Of the whole track. Select a section or a point to change only that" : undefined;
  const {lanes,width:wide} = laneAt(plan,place), [min,max] = laneLimits(lanes);
  return <Block title="Road" off={!here}>
    <div className={styles.row} title={hint ?? "Lanes open and close over the section beside it. Traffic in Assetto Corsa drives on them"}><span className={styles.name}>Lanes</span>
      <Reset title="Use the lanes of the whole track" disabled={!entered("lanes")} onClick={()=>change(setLanes(plan,undefined,place))}/>
      <NumberBox label="Lanes" value={lanes} min={LANES[0]} max={LANES[1]} step={1} suffix="" set={v=>change(setLanes(plan,Math.round(v),place))}/></div>
    <div className={styles.row} title={hint}><span className={styles.name}>Lane width</span>
      <Reset title="Use the lane width of the whole track" disabled={!entered("width")} onClick={()=>change(setLaneWidth(plan,undefined,place))}/>
      <NumberBox label="Lane width" value={wide} min={min} max={max} step={.25} suffix="m" set={v=>change(setLaneWidth(plan,v,place))}/></div>
    <WidthControls model={model}/>
    <Bank on={on} bank={bank} set={v=>patch({bank:v})}/>
  </Block>;
}

function Bank({on,bank,set}: {on:boolean; bank:number; set:(value:number)=>void}) {
  return <fieldset disabled={!on} title={on ? "Above zero the left side is higher in driving direction, below zero the right side" : pickHint} className={styles.row}>
      <span className={styles.name}>Bank</span>
      <svg className={styles.tilt} viewBox="0 0 44 24" aria-hidden="true"><path d="M4 12H40"/><path d="M4 12H40M22 12V6" transform={"rotate("+bank+" 22 12)"}/></svg>
      <NumberBox label="Bank angle" value={bank} min={-BANK} max={BANK} step={.5} suffix="°" set={v=>set(v || 0)}/></fieldset>;
}

function SectionShape({model,on}: {model:Studio; on:boolean}) {
  const {plan,section:i,road,surface,change} = model, part = road.sections[i];
  const shape = on ? plan.nodes[i].curve : undefined;
  const bent = shape?.kind==="arc" || shape?.kind==="spiral" ? shape : null, spiral = shape?.kind==="spiral" ? shape : null;
  const straight = shape?.kind==="line", radius = on ? surface.parts[i].radius : 0;
  const turn = (value:number) => {
    if (!bent) return;
    if (bent.kind==="spiral") return void change(applyCurve(plan,i,{...bent,sweep:value}));
    const free = fitArc(applyCurve(plan,i,{kind:"arc",sweep:value,fit:{ratio:1}}),i).nodes[i].curve;
    change(applyCurve(plan,i,"sweep" in free && Math.abs(free.sweep-value)<1e-6 ? free : {kind:"arc",sweep:value}));
  };
  const opening = !!spiral && spiral.ratio>1, factor = spiral ? opening ? spiral.ratio : 1/spiral.ratio : PHI;
  const wind = (ratio:number) => spiral && change(applyCurve(plan,i,{...spiral,ratio}));
  const golden = !!spiral && Math.abs(factor-PHI)<1e-6;
  const resize = (step:(plan:Layout,i:number,v:number)=>Layout | null) => (v:number) => { const done = step(plan,i,v); if (done) change(done); };
  return <Block title="Shape" off={!on} className={styles.shape}>
    <fieldset className={styles.shapes}>{shapes.map(([kind,name,path],k)=><Pick key={kind} name={name} icon={<Shape path={path}/>}
      disabled={!canReshape(plan,i,kind)} title={!on || canReshape(plan,i,kind) ? name+" ("+(k+1)+")" : "Use Split to isolate the section you want to reshape"}
      on={!!shape && (kind==="bezier" ? manual(shape) : shape.kind===kind)} onClick={()=>reshape(model,kind)}/>)}</fieldset>
    <div className={styles.two}>
      {straight ? <Field name="Length"><NumberBox label="Section length" value={part.length} min={1} max={1e5} step={1} suffix="m" set={resize(setLength)}/></Field> :
        <Field name={bent && twoRadii(bent,part) ? "Start radius" : bent || !on ? "Radius" : "Min radius"} off={!bent} title={bent ? undefined : "Can be set for Arc and Spiral"}>
          <NumberBox label="Section radius" value={bent ? curveAt(part,0).radius : Number.isFinite(radius) && radius<1e5 ? radius : 0} min={1} max={1e5} step={1} suffix="m"
            set={resize(setRadius)}/></Field>}
      <Field name="Sweep" off={!bent} title={bent ? undefined : "For Arc and Spiral"}>
        <button type="button" className={styles.icon} title="Flip bend" aria-label="Flip bend" onClick={()=>bent && turn(-bent.sweep)}><Icon name="flip" size={15}/></button>
        <NumberBox label="Sweep angle" value={Math.abs(bent?.sweep ?? 90)} min={1} max={330} step={1} suffix="°" set={v=>turn(v*Math.sign(bent!.sweep))}/></Field>
    </div>
    <fieldset className={styles.row} disabled={!spiral} title={spiral ? undefined : "For Spiral"}>
      <div className={styles.pair}>
        <Pick name="Tighten" on={!!spiral && !opening} onClick={()=>wind(1/factor)}/>
        <Pick name="Open out" on={opening} onClick={()=>wind(factor)}/></div>
      <button type="button" className={styles.icon} aria-label="Golden spiral" aria-pressed={golden} title="Golden spiral" onClick={()=>wind(opening ? PHI : 1/PHI)}>φ</button>
      <NumberBox label="Radius factor" value={factor} min={1.01} max={3} step={.001} suffix="×" set={v=>wind(opening ? v : 1/v)}/>
    </fieldset>
  </Block>;
}

function PointShape({model}: {model:Studio}) {
  const {plan,road,change,selectedNode:i} = model, p = plan.nodes[i];
  const corner = p.curve.kind==="corner" ? p.curve : null, info = cornerInfo(plan,i), at = corner?.at ?? p, draft = corner ? null : makeCorner(plan,i);
  const h = plan.levels.find(key=>key.node===p.id && !key.t)?.h ?? model.elevation.at(road.sections[i]?.s ?? road.length).height;
  const range=boundaryRange(plan,road,i);
  const resize=(radius:number)=>{
    const next=requestRadius(plan,i,radius);
    if (next!==plan) change(next);
  };
  const move = (x:number,y:number) => change(movePoint(plan,i,{x:p.x+x-at.x,y:p.y+y-at.y}));
  return <Block title="Shape" className={styles.shape}>
    <div className={styles.shapes+" "+styles.kinds}>
      <Pick name="Curve" icon={<Shape path="M3 17C14 17 15 3 27 3"/>} on={!corner} title="The road bends through this point (1)" onClick={()=>toCurve(model)}/>
      <Pick name="Corner" icon={<Shape path="M4 17H17Q21 17 21 13V3"/>} on={!!corner} disabled={!corner && !draft}
        title={corner || draft ? "Turn sharply, as at a street corner (2)" : "A corner needs road on both sides and a turn between 5° and 150°"} onClick={()=>toCorner(model)}/>
    </div>
    <div className={styles.two}>
      <Field name="Elevation"><NumberBox label="Point elevation" value={h} min={-10000} max={10000} suffix="m" set={v=>change(model.raise(i,0,v))}/></Field>
      <Field name="Inside radius" off={!corner} title={corner ? undefined : "For Corner"}><NumberBox label="Inside radius" min={CORNER[0]} max={CORNER[1]} step={.5} suffix="m"
        value={corner ? info?.reduced ? Math.max(0,info.radius) : corner.radius : CORNER_RADIUS} set={resize}/></Field>
      <Field name="X"><NumberBox label="Point X" value={at.x} min={-1e7} max={1e7} suffix="m" set={x=>move(x,at.y)}/></Field>
      <Field name="Y"><NumberBox label="Point Y" value={at.y} min={-1e7} max={1e7} suffix="m" set={y=>move(at.x,y)}/></Field>
    </div>
    <fieldset className={styles.slide} disabled={!range} title={range ? "Slide this boundary along the road between its neighbours" : "Select a point between two sections"}>
      <span>{i===0 && model.closed ? "Move start by" : "Along road"}</span>
      <span className={styles.note}>Shift + drag</span>
      <NumberBox label="Point position along road" value={road.sections[i]?.s ?? road.length} min={range?.min ?? 0}
        max={range?.max ?? road.length} suffix="m" set={s=>change(slideBoundary(plan,road,i,s))}/>
    </fieldset>
  </Block>;
}

/** Where a shoulder gets its defaults, and what moves when its width changes. */
const shoulderNote = ({plan}: Studio) => {
  const world = edgeWorld(plan.fastDesign);
  if (!plan.fastDesign && plan.resources?.scenery) return "Matching sidewalks and rails move with the shoulder.";
  return world ? "Auto follows the "+worlds[world].name+" design." : "Auto uses asphalt. Reset restores the original width.";
};

/** A raised path outside the shoulder. An imported or designed sidewalk can vary in width. */
function Sidewalk({model,whole}: {model:Studio; whole:boolean}) {
  const {on,edge,mixed,changed,set,state,tight}=useChosenEdge(model,"sidewalk",whole);
  const design=model.plan.fastDesign, imported=!design && !!model.plan.resources?.scenery;
  const base=imported ? null : hasSidewalk(edgeWorld(design)) && !design?.hidden?.includes("sidewalk");
  const value=state("sidewalk",base);
  const width=on && !mixed("sidewalk") ? edge.sidewalk : undefined;
  const original=imported && !changed("sidewalk") && value===true;
  const mixedStyle=mixed("sidewalkStyle") || imported && mixed("sidewalk") && !edge.sidewalkStyle;
  const standard=design?.world==="morocco" ? "stone" : "paving";
  const style=!on || value===null || mixedStyle || original ? "" : edge.sidewalkStyle ?? (imported && !edge.sidewalk ? "concrete" : standard);
  // Keep the existing finish of every side when setting just its width. Old Blueprints with
  // an entered width used the design's paving even on an imported road.
  const widen=(old:Edge,sidewalk:number)=>({sidewalk,...imported && !old.sidewalk && {sidewalkStyle:"concrete" as const}});
  const note=!on && model.plan.nodes[model.section]?.structure==="tunnel" ? "The tunnel walls follow the road." :
    tight && width ? "The sidewalk narrows where space is limited." :
    mixed("sidewalk") || on && value===null && model.edgeState ? "The selection has different sidewalks." :
    imported && !changed("sidewalk") && value ? "Original sidewalk. Set a width or surface to rebuild it." :
    imported ? "Reset restores the original street." :
    base ? "Reset follows the design." : "Outside the shoulder and runoff.";
  return <Block title="Sidewalk" off={!on}>
    <SideChoice model={model} group="sidewalk"/>
    <EdgeSwitch name="Sidewalk" hint="Raised pavement with a curb" value={value} changed={changed("sidewalk")}
      set={v=>set(old=>v ? widen(old,old.sidewalk || SIDEWALK) : {sidewalk:v===false ? 0 : undefined})}/>
    <label className={styles.row}><span className={styles.name}>Surface</span>
      <select className={styles.paving} aria-label="Sidewalk surface" value={style} disabled={value===false}
        onChange={event=>{
          const sidewalkStyle=event.target.value as SidewalkStyle;
          set(old=>({sidewalk:old.sidewalk || SIDEWALK,sidewalkStyle}));
        }}>
        {!style && <option value="" disabled>{original ? "Original" : "Mixed"}</option>}
        {SIDEWALKS.map(([key,label])=><option key={key} value={key}>{key==="concrete" && imported ? "Concrete · Map2Lap" : label}</option>)}
      </select>
    </label>
    <fieldset className={styles.row} disabled={value===false}><span className={styles.name}>Width</span>
      <NumberBox label="Sidewalk width" value={width || (value===false ? SIDEWALK : null)} min={SIDEWALK_WIDTH[0]} max={SIDEWALK_WIDTH[1]}
        empty={value && !changed("sidewalk") ? imported ? "Original" : "Design" : undefined}
        step={.25} suffix="m" set={sidewalk=>set(old=>widen(old,sidewalk))}/></fieldset>
    <p className={styles.note} data-tight={!!width && tight}>{whole && on && "Whole track. "}{note}</p>
  </Block>;
}

/** The strip directly beside the road, with a side of its own to change. */
function Shoulder({model,whole}: {model:Studio; whole:boolean}) {
  const {on,side,edge,mixed,entered,width,set,tight:limited} = useChosenEdge(model,"shoulder",whole);
  const tight = on && model.strips.some(s=>(whole || s.section===model.section) && s.tight.length && (side==="both" || s.side===side));
  return <Block title="Shoulder" off={!on}>
    <SideChoice model={model} group="shoulder"/>
    <div className={styles.row} title="The strip directly beside the road"><span className={styles.name}>Width</span>
      <Reset title="Use the automatic width" disabled={!entered} onClick={()=>set({shoulder:undefined})}/>
      <NumberBox label="Shoulder width" value={width} min={SHOULDER_WIDTH[0]} max={SHOULDER_WIDTH[1]} step={.5} suffix="m" set={v=>set({shoulder:v})}/></div>
    <div className={styles.row} role="group" aria-label="Shoulder surface">
      <span className={styles.name}>Surface</span>
      <Seg className={styles.switch} choices={surfaces} value={!on || mixed("shoulderSurface") ? null : edge.shoulderSurface ?? "auto"}
        onChoose={v=>set({shoulderSurface:v==="auto" ? undefined : v})}/></div>
    <p className={styles.note} data-tight={tight || limited}>{whole && on && "Whole track. "}{tight ? "Too wide in places. It narrows at the red line." :
      limited ? "The road edge narrows where space is limited." : shoulderNote(model)}</p>
  </Block>;
}

/** What there is to know about a piece of the pit lane. points: its middle line with the heights it has. Pure. */
function laneFacts(sub:Studio,points:P3[]) {
  const {rows} = selectionInfo(sub), read = (name:string) => rows.find(([label])=>label===name)?.[1] ?? "–";
  const grades = points.slice(1).map((p,i)=>(p.h-points[i].h)/(distance(p,points[i]) || 1));
  return [["Length",read("Length")],["Turn",read("Turn")],["Position","–"],["Height",heightText(points[0].h)+" → "+heightText(points.at(-1)!.h)],
    ["Max climb",gradeText(Math.max(0,...grades))],["Max descent",gradeText(Math.min(0,...grades))]] as const;
}

/** Everything about the selected section or point: its values and the fields that change them. Without a selection the values are those of
 * the whole track, and the fields of a section stay, off. */
export function SelectionPanel({model,collapse}: {model:Studio; collapse:()=>void}) {
  const {plan,road,section,selectedNode:point,level,select} = model, n = road.sections.length;
  const onPoint = !level && point>=0, on = onPoint || !level && section>=0 && !plan.nodes[section].gap;
  const {title,rows} = selectionInfo(model), value = (name:string) => rows.find(([label])=>label===name)?.[1] ?? "–";
  const step = (delta:number) => {
    if (onPoint) return select({point:(point+delta+plan.nodes.length)%plan.nodes.length});
    let k = section<0 && delta<0 ? 0 : section;
    const from = k;
    do k = (k+n+delta)%n; while (k!==from && plan.nodes[k].curve.kind==="corner");
    select({section:k,t:.5});
  };
  const facts = onPoint ? ["Position","Grade",value("Turn")==="–" ? "Kink" : "Turn"] : ["Length","Turn","Position","Height","Max climb","Max descent"];
  const sub = laneModel(model), {lane} = model, free = !level && point<0 && section<0 && !sub;
  const pieces = lane ? model.start!.pit!.ways[lane.end] : [];
  const turn = (delta:number) => lane && select({lane:lane.end,piece:(lane.piece+delta+pieces.length)%pieces.length});
  return <aside aria-label="Selection" className={styles.panel} data-studio-controls="">
    <div className={styles.title}><h2>{level ? "Height mark" : lane ? "Pit "+lane.end+" "+(lane.piece+1)+" / "+pieces.length : free ? "Whole track" : title}</h2>
      <button type="button" className={styles.icon} title="Previous" aria-label="Previous" disabled={!n} onClick={()=>lane ? turn(-1) : step(-1)}><Icon name="left"/></button>
      <button type="button" className={styles.icon} title="Next" aria-label="Next" disabled={!n} onClick={()=>lane ? turn(1) : step(1)}><Icon name="right"/></button>
      <button type="button" className={styles.icon} aria-label="Collapse panel" title="Collapse panel" onClick={collapse}><Icon name="panelClose"/></button></div>
    {sub && lane ? <Tiles rows={laneFacts(sub,pieces[lane.piece])}/> : on ? <Tiles rows={facts.map(name=>[name,value(name)] as const)}/> : free ? <Tiles rows={trackInfo(model)}/> :
      <p className={styles.hint}>{level ? "Set its height above the graph at the bottom." : "The road is missing here. Press J to close the gap."}</p>}
    <Road model={model} on={on} free={free}/>
    <Carrier model={sub ?? model} on={on || !!sub} lane={sub ? {deck:laneDeck(model)} : undefined}/>
    {onPoint ? <PointShape key="point" model={model}/> : <SectionShape key="section" model={sub ?? model} on={on || !!sub}/>}
    <Shoulder model={model} whole={free}/>
    <Sidewalk model={model} whole={free}/>
  </aside>;
}
