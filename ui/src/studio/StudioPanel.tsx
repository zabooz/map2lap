import {type ReactNode,useMemo} from "react";
import {Seg} from "../components/Seg";
import {add, applyCurve, blank, closable, next as nextPoint, reverse, setClosed, type Layout} from "./layout";
import {setLevel} from "./profile";
import {Icon} from "./StudioIcons";
import {AutoNumbers, NumberBox, Slider} from "./StudioFields";
import {BaseGround, Cliffs} from "./BaseGround";
import {LandscapePicker} from "./LandscapePicker";
import {OpenDialog} from "./files/OpenDialog";
import {ExportDialog, type Installation} from "./ExportDialog";
import {TrackGenerator} from "./TrackGenerator";
import {DesignPicker} from "./DesignPicker";
import type {FastDesign} from "./fastDesign";
import {LaneFields} from "./LaneFields";
import {seasonOf,withSeason} from "./season";
import {SeasonChoice} from "./SeasonChoice";
import {SceneryControls} from "./SceneryControls";
import {DEFAULT_TERRAIN,chooseWorld,generatedTerrain,LANDSCAPES,measuredTerrain,setGeneration,TERRAIN_LIMITS,worldLimits,type TerrainSettings} from "./landscape";
import {measuredWidth} from "./measured/map";
import {roadBoundary} from "./terrainField";
import {stands,worlds} from "../designCatalog";
import {FINISH_ROAD} from "./objects/ObjectControls";
import {BrushControls} from "./brush/BrushControls";
import {KerbControls,BarrierControls} from "./BarrierControls";
import {GroundControls} from "./ground/GroundControls";
import {ObjectControls} from "./objects/ObjectControls";
import {SculptControls} from "./sculpt/SculptControls";
import {BOXES, closeCircuit, columnsOf, GAP, fitStart, gridOf, joinedPit, SLOTS, type Grid} from "./startPit";
import {GATE_STYLES,PIT_STYLES,STAND_STYLES,type Looks} from "./looks";
import {useShortcuts} from "./useShortcuts";
import {type Studio, type Tool} from "./useStudio";
import styles from "./StudioPanel.module.css";

const workspaces = [["layout","Layout"],["design","Design"],["fast","Fast Design"]] as const;
const terrainModes = [["keep","Keep terrain"],["generate","Generate terrain"]] as const;
const tools = [
  ["select","Select","V","Click to select. Drag the road to bend it. To split, double-click or click and press T"],
  ["move","Move","M","Drag a whole section without bending it (also Shift-drag)"],
  ["start","Start line","","Click to lay the start of a new track: line, grid and pits. On a road that is there, click where the start line should be"],
  ["points","Points","P","Click to place points"],
  ["freehand","Freehand","H","Drag to sketch the road"],
  ["split","Split","C","Click to add a point. Pick two spots on one section to select the road between them"],
] as const;
export const shapes = [
  ["auto", "Auto", "M2 16C8 16 7 4 14 4S21 16 28 16"],
  ["line", "Straight","M2 16 28 4"],
  ["bezier","Bézier","M2 16C3 -2 27 22 28 4 M2 16 3 3 M28 4 27 17"],
  ["arc","Arc","M2 16A13 13 0 0 1 28 16"],
  ["spiral","Spiral","M2 17C2 4 17 0 24 6S25 19 19 16Q15 14 18 11"],
] as const;

/** One titled group of controls, as in the Editor's sidebar. It always keeps its place. While it does not apply it is off. */
export function Group({title,label,actions,off=false,children}: {title:ReactNode; label:string; actions?:ReactNode; off?:boolean; children:ReactNode}) {
  return <section className={styles.block} aria-label={label}>
    <div className={styles.row}><h3>{title}</h3>{actions}</div>
    <fieldset disabled={off} className={styles.fields}>{children}</fieldset>
  </section>;
}

/** One button of a group, with its picture and the key that presses it. */
export function Pick({name,icon,shortcut,on,title,...rest}: {name:string; icon?:ReactNode; shortcut?:string; on?:boolean; title?:string; disabled?:boolean; onClick:()=>void}) {
  return <button type="button" aria-pressed={on} title={title && shortcut ? title+" ("+shortcut+")" : title} {...rest}>
    {icon}<span>{name}</span>{shortcut && <kbd aria-hidden="true">{shortcut}</kbd>}
  </button>;
}
/** A small button that returns a value to the default. */
export const Reset = ({title,disabled,onClick}: {title:string; disabled:boolean; onClick:()=>void}) =>
  <button type="button" className={styles.small} title={title} disabled={disabled} onClick={onClick}>Reset</button>;

export const Shape = ({path}: {path:string}) =>
  <svg viewBox="0 0 30 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d={path}/></svg>;

function FastDesignControls({model}:{model:Studio}) {
  const {plan,change}=model;
  const active=plan.fastDesign;
  const generating=!!generatedTerrain(active);
  const apply=(fastDesign?:FastDesign,live=false)=>change({...plan,fastDesign},live);
  return <section className={styles.block} aria-label="Fast Design">
    <div className={styles.row}>
      <h3>Fast Design</h3>
      {active && <button className={styles.small} aria-label="Remove design" onClick={()=>apply()}>
        <Icon name="trash" size={14}/>Remove</button>}
    </div>
    <DesignPicker world={active?.world} choose={world=>{
      if (world===active?.world) return;
      const next=chooseWorld(active,world);
      apply(!active && !model.road.length && !plan.terrain ? setGeneration(next,true) : next);
    }}/>
    {active ? <>
      <div role="group" aria-label="Terrain source" className={styles.stack}>
        <Seg choices={terrainModes} value={generating ? "generate" : "keep"} className={styles.terrainMode}
          onChoose={mode=>{
            const enabled=mode==="generate";
            if (enabled!==generating) apply(setGeneration(active,enabled));
          }}/>
        <p className={styles.note}>{LANDSCAPES[active.world].feature}.
          {!!model.road.length && (generating ? " Your original terrain is saved." : " Generate around your existing road.")}</p>
      </div>
      <SceneryControls design={active} apply={apply} road={<LaneFields model={model}/>}/>
    </> : <p className={styles.note}>{model.road.length
      ? "Choose a design, then keep your terrain or generate a landscape around your road."
      : "Choose a design before or after generating your layout."}</p>}
    <p className={styles.note}>{FINISH_ROAD}</p>
  </section>;
}

/** The styles of the gates and the pit buildings, each on its own. Where they stand is set in Layout, and Fast Design shows or hides them. */
export function LookControls({model}:{model:Studio}) {
  const {plan,change}=model,{looks={},fastDesign:design,pit}=plan;
  const hidden=(layer:"gates"|"pits")=>!!design && (!design.roadside || !!design.hidden?.includes(layer));
  const laid=pit!=="none" && !!(pit || design);
  const pick=(key:"gate"|"pit"|"stand",name:string,list:readonly (readonly [string,string])[],standard:string|undefined,off:boolean)=>{
    const usual=key==="gate" && looks.originalGate && !design ? "Original" : list.find(([style])=>style===standard)?.[1] ?? "None";
    return <label className={styles.row}><span className={styles.name}>{name}</span>
      <select className={styles.look} value={key==="stand" && looks.noStand ? "none" : looks[key] ?? ""} disabled={off} onChange={e=>{
        const style=e.target.value || undefined;
        const next=(key!=="stand" ? {...looks,[key]:style} : style==="none" ? {...looks,noStand:true} : {...looks,stand:style,noStand:undefined}) as Looks;
        change({...plan,looks:Object.values(next).some(v=>v) ? next : undefined});
      }}>
        <option value="">{(design ? "Design" : "Default")+" ("+usual+")"}</option>
        {list.map(([style,label])=><option key={style} value={style}>{label}</option>)}
        <option value="none">None</option>
      </select></label>;
  };
  const recipe=worlds[design?.world ?? "grandprix"];
  const note=hidden("gates") || hidden("pits") ? "Some of it is switched off in Fast Design."
    : !laid ? "This track has no pit lane. Add one in Layout under Start & pit." : "The style of the start and finish, of the garages and the pit wall, and of the grandstand across from them.";
  return <Group title="Start & pit" label="Start & pit style">
    {pick("gate","Gate",GATE_STYLES,recipe.gate,hidden("gates"))}
    {pick("pit","Pit",PIT_STYLES,recipe.pit,!laid || hidden("pits"))}
    {/* Space has no ground beside the road that could carry one. */}
    {pick("stand","Stand",STAND_STYLES,design && STAND_STYLES.find(([style])=>stands[style]===recipe.stand)?.[0],!laid || hidden("pits") || design?.world==="space")}
    <p className={styles.note+" "+styles.steady}>{note}</p>
  </Group>;
}

/** The land as a whole, first in the right panel of Design. action: the button of the panel, which has no title of its own. */
export function TerrainControls({model,action}:{model:Studio; action:ReactNode}) {
  const {plan,terrain,change,surface}=model;
  const generated="enabled" in terrain;
  const map=measuredTerrain(plan);
  const full=useMemo(()=>map && measuredWidth(map,roadBoundary(surface,surface.pits?.yard).points) || undefined,[map,surface]);
  const deck=terrain.form==="space", flat=terrain.form==="flat";
  const limits=generated ? worldLimits(terrain.form) : TERRAIN_LIMITS;
  const labels=generated ? LANDSCAPES[terrain.form] : undefined;
  const own=plan.fastDesign ? "From design" : undefined;
  const update=(patch:Partial<Omit<TerrainSettings,"form"|"widthEdited">>,preview=false)=>{
    if (generated) change({...plan,fastDesign:{...plan.fastDesign!,generated:{...terrain,...patch}}},preview);
    else {
      const next={...terrain,...patch};
      if (patch.width!==undefined) {
        if (patch.width===full) {
          // At the last stop keep even a fractional outer triangle, also after moving the road.
          delete next.widthEdited;
          next.width=DEFAULT_TERRAIN.width;
        } else next.widthEdited=true;
      }
      change({...plan,terrain:next},preview);
    }
  };
  const dimension=(key:"width"|"relief"|"scale"|"blend",label:string)=>{
    const [low,high]=limits[key];
    const extent=key==="width" ? full : undefined;
    const max=extent ?? high,min=Math.min(low,max);
    const value=extent && !generated && !terrain.widthEdited ? extent : Math.min(max,terrain[key]);
    const set=(value:number,live=false)=>update({[key]:value},live);
    return <div className={styles.stack}>
      <div className={styles.row}>{label}
        <NumberBox label={label} value={value} min={min} max={max} step={1} suffix="m" set={set}/>
      </div>
      <Slider label={"Adjust "+label.toLowerCase()} min={min} max={max} value={value} set={set}/>
    </div>;
  };
  return <>
    <section className={styles.block} aria-label="Terrain">
      <div className={styles.row}>
        <h3>{generated ? worlds[terrain.form].name+(deck ? " deck" : " terrain") : "Terrain"}</h3>
        {action}
      </div>
      {!generated && <LandscapePicker value={terrain.form}
        choose={form=>{if (terrain.form!==form) change({...plan,terrain:{...terrain,form}});}}/>}
      {dimension("width",deck ? "Deck shoulder" : "Terrain width")}
      {deck && dimension("blend","Deck depth")}
      <p className={styles.note}>{deck ? "The shoulder extends past each road edge. Depth sets the thickness of the deck."
        : full ? "Width is measured from the road edges. The maximum keeps all available terrain."
        : "Width extends past the road on both sides."}</p>
      {!deck && <>
        <BaseGround value={plan.terrain?.cover} choose={(cover,preview)=>update({cover},preview)} own={own}/>
        <Cliffs value={plan.terrain?.cliff} choose={(cliff,preview)=>update({cliff},preview)} own={own}/></>}
      <SeasonChoice plan={plan} choose={season=>{if (season!==seasonOf(plan)) change(withSeason(plan,season));}}/>
    </section>
    <Group title={deck ? "Asteroid belt" : "Relief"} label="Landform" off={flat} actions={<>
      <button className={styles.icon} aria-label="Previous variation" disabled={flat} onClick={()=>update({seed:terrain.seed===1 ? TERRAIN_LIMITS.seed[1] : terrain.seed-1})}>
        <Icon name="left"/></button>
      <span className={styles.metrics}>Variation {terrain.seed}</span>
      <button className={styles.icon} aria-label="Next variation" disabled={flat} onClick={()=>update({seed:terrain.seed%TERRAIN_LIMITS.seed[1]+1})}>
        <Icon name="right"/></button></>}>
      {dimension("relief",labels?.height ?? "Hill height")}
      {dimension("scale",labels?.spacing ?? "Hill size")}
      {!deck && dimension("blend","Distance to hills")}
      {!deck && <p className={styles.note}>{flat ? "Only for Hills and Ridges." : "A small distance lets the hills begin close to the road. Land shaped by hand stays as it is."}</p>}
    </Group>
  </>;
}

function TrackGroup({model}: {model:Studio}) {
  const {plan,change,select} = model;
  const close = () => {
    const closed = !plan.closed;
    if (change(closed ? closeCircuit(plan) : setClosed(plan,false)) && closed) model.setTool("select");
    select(null);
  };
  return <Group title="Track" label="Track">
    <div className={styles.picker}>
      <Pick name={plan.closed ? "Open circuit" : "Close circuit"} icon={<Icon name={plan.closed ? "split" : "cycle"} size={16}/>} disabled={!plan.closed && !closable(plan)}
        title={plan.closed ? "Make it a road from start to finish" : "Lead the road back to its start. While drawing, a click on the first point does the same"} onClick={close}/>
      <Pick name="Reverse" icon={<Icon name="reverse" size={16}/>} title="Reverse driving direction" disabled={!model.road.length}
        onClick={()=>{change(reverse(plan));select(null);}}/>
    </div>
  </Group>;
}

const gridColumns = [["1","1"],["2","2"],["3","3"],["4","4"]] as const;
const pitSides = [["auto","Auto"],["left","Left"],["right","Right"],["none","None"]] as const;

/** The start line, the starting places and the pits. The last line says what is missing, in the order it is best solved. */
function StartGroup({model}: {model:Studio}) {
  const {plan,road,tool,start,pit,change} = model, on = !!road.length, grid = gridOf(plan,road);
  // The grid can insert a point before the selection, or split its section in two.
  const fit = (draft: Layout) => {
    const next = fitStart(plan,draft), {selection,select} = model;
    if (!change(next) || !selection || next.nodes === plan.nodes) return;
    const find = (i:number) => next.nodes.findIndex(p=>p.id===plan.nodes[i].id);
    if ("point" in selection) {
      const point = find(selection.point);
      select(point<0 ? null : {point});
    } else if ("section" in selection) {
      const section = find(selection.section);
      select(section>=0 && find(nextPoint(plan,selection.section))===nextPoint(next,section) ? {...selection,section} : null);
    }
  };
  const setGrid = (value:Partial<Grid>) => fit({...plan,grid:{...grid,...value}});
  const choose = (side:typeof pitSides[number][0]) => {
    fit(side==="auto" ? {...plan,pit:undefined} : side==="none" ? {...plan,pit:"none"} : pit ? {...plan,pit:{...pit,side}} : joinedPit(plan,side));
  };
  const problem = start?.problems[0], step = "Click where the start line should be. Grid and pits come with it.";
  const note = model.pen ? "Click to draw the pit "+model.pen+" point by point. Click the road to connect it." : tool==="start" ? on ? "Click the road where the start line should be." : step : problem?.text ??
    (pit ? "Click a piece of the lane for its shape, a bridge or a tunnel. Drag it to bend it." : plan.pit==="none" ? "This track has no pits." : "Auto: a design adds pits where they fit.");
  return <Group title="Start & pit" label="Start & pit">
    <div className={styles.picker}>
      <Pick name="Start line" icon={<Icon name="start" size={16}/>} title={tools.find(([value])=>value==="start")![3]} on={tool==="start"}
        disabled={model.reading} onClick={()=>model.setTool(tool==="start" && on ? "select" : "start")}/>
    </div>
    <fieldset className={styles.stack} disabled={!on}>
      <div className={styles.row}>Grid places <NumberBox label="Grid places" value={grid.slots} min={SLOTS[0]} max={SLOTS[1]} step={1} suffix="" set={v=>setGrid({slots:Math.round(v)})}/></div>
      <div className={styles.row} role="group" aria-label="Grid columns" title="How many cars stand side by side">Grid columns <Seg className={styles.sides} choices={gridColumns}
        value={on ? String(columnsOf(grid)) as "1" : null} onChoose={n=>setGrid({columns:Number(n)})}/></div>
      <div className={styles.row} title="From one row to the next">Row spacing <NumberBox label="Row spacing" value={grid.gap} min={GAP[0]} max={GAP[1]} step={.5} suffix="m" set={gap=>setGrid({gap})}/></div>
      <div className={styles.row} role="group" aria-label="Pit lane">Pit lane <Seg className={styles.sides} choices={pitSides} value={!on ? null : plan.pit==="none" ? "none" : pit?.side ?? "auto"} onChoose={choose}/></div>
    </fieldset>
    <fieldset className={styles.stack} disabled={!on || !pit} title={pit ? undefined : "For a pit lane on the left or right"}>
      <div className={styles.row}><span className={styles.name}>Pit boxes</span>
        <Reset title="As many as there are grid places" disabled={pit?.count===undefined} onClick={()=>pit && fit({...plan,pit:{...pit,count:undefined}})}/>
        <NumberBox label="Pit boxes" value={pit?.count ?? grid.slots} min={BOXES[0]} max={BOXES[1]} step={1} suffix="" set={v=>pit && fit({...plan,pit:{...pit,count:Math.round(v)}})}/></div>
      <div className={styles.row}><span className={styles.name}>Box position</span>
        <Reset title="Back beside the start line" disabled={!pit?.place} onClick={()=>pit && fit({...plan,pit:{...pit,place:undefined}})}/>
        <span className={styles.metrics}>{pit?.place ? "Moved" : "At the start line"}</span></div>
    </fieldset>
    <p className={styles.note+" "+styles.steady} data-warning={tool!=="start" && !model.pen && !!problem || undefined}>{note}</p>
  </Group>;
}

/** Drawing new road, and below it what can be done with the road that is there. The note of the tool in hand stands last, so nothing moves. */
function Tools({model}: {model:Studio}) {
  const {plan,tool} = model;
  const empty = !plan.nodes.length;
  const off = (value:Tool) => value==="split" ? !model.road.length : model.reading && (value==="points" || value==="freehand");
  const take = (value:Tool) => {
    if (off(value)) return;
    // The same key or button puts a tool down again.
    model.setTool(value===tool && !empty ? "select" : value);
    if (value==="split") model.select(null);
  };
  useShortcuts(model.active,{...Object.fromEntries(tools.filter(([,,key])=>key).map(([value,,key])=>[key.toLowerCase(),()=>take(value)])),j:model.canMerge && model.join});
  const pick = (...names:Tool[]) => tools.filter(([value]) => names.includes(value)).map(([value,name,key,hint]) =>
    <Pick key={value} name={name} icon={<Icon name={value} size={16}/>} shortcut={key} title={hint}
      on={tool===value} disabled={off(value)} onClick={()=>take(value)}/>);
  const note = model.drawGap!==undefined && !model.pen && (tool==="points" || tool==="freehand") ?
    "Draw into the gap. Click the point marked Close to join the road again." :
    tool === "freehand" ? "Drag to sketch. Release to turn your line into editable points. Click the first point to close the circuit." :
    tool === "points" ? "Click to place points. Click the first one to close the circuit, or press Esc when you are done." :
    tool === "split" ? "Drag a point to move it. Click two spots on one section to select the road between them." :
    tool === "move" ? "Drag a section to move it with both its points." : empty && "Choose Start line, Points or Freehand to draw.";
  return <><Group title="Draw" label="Draw">
    <div className={styles.picker}>{pick("points","freehand")}</div>
    <fieldset className={styles.stack} disabled={tool!=="freehand"} title={tool==="freehand" ? "Simplifies the next line when you release the mouse. Higher leaves fewer points" : "For Freehand"}>
      <div className={styles.row}>Freehand smoothing <span className={styles.metrics}>{model.smoothing}</span></div>
      <Slider label="Freehand smoothing" value={model.smoothing} min={1} max={16} set={model.setSmoothing}/>
    </fieldset>
  </Group>
  <Group title="Edit" label="Edit">
    <div className={styles.picker}>
      {pick("select","move","split")}
      <Pick name="Merge" icon={<Icon name="merge" size={16}/>} shortcut="J" disabled={!model.canMerge} onClick={model.join}
        title="Join sections at a point, merge the selected section with the next one, or close a gap"/>
      <Pick name="Delete" icon={<Icon name="trash" size={16}/>} shortcut="X" disabled={!model.erasable} onClick={model.erase}
        title="Delete the selected section or point"/>
    </div>
    {note && <p className={styles.note}>{note}</p>}
  </Group></>;
}

/** A small editable course for trying out the layout tools. Pure. */
function example() {
  const plan = add({...blank(), closed:true, name:"Summit loop"}, [
    [-310,170],[180,170],[300,80],[230,-35],[340,-170],[70,-220],[-50,-75],[-180,-130],[-335,-20],
  ].map(([x,y])=>({x,y})));
  return setLevel(setLevel(applyCurve(plan,0,{kind:"line"}),4,.3,28),7,.4,-6);
}

export function StudioPanel({model,...installation}: {model:Studio} & Installation) {
  const {plan, change, begins, workspace} = model;
  return <div className={styles.panel} data-studio-controls="">
    <div className={styles.row}>
      <input type="text" aria-label="Blueprint name" placeholder="Blueprint name" maxLength={120} value={plan.name}
        onChange={e => change({...plan,name:e.target.value},true)}
        onBlur={() => change(plan)} onKeyDown={e => {if (e.key==="Enter") e.currentTarget.blur();}}/>
      <button className={styles.icon} aria-label="New blueprint" title="New blueprint" onClick={() => begins(blank())}><Icon name="new"/></button>
      <OpenDialog model={model}/>
      <button className={styles.icon} aria-label="Save blueprint" title="Save your blueprint (Ctrl+S). Export & install puts it into Assetto Corsa" onClick={model.save}><Icon name="save"/></button>
    </div>
    <ExportDialog model={model} {...installation}/>
    <div className={styles.row}>
      <Seg choices={workspaces} value={workspace} className={styles.steps}
        tabs={{label:"Track Studio tools",buttonPrefix:"studio-tab-",panelPrefix:"studio-tools-"}}
        disabledChoice={model.road.length ? undefined : "design"}
        onChoose={model.switchMode}/>
    </div>
    <div role="tabpanel" className={styles.content} id={"studio-tools-"+workspace}
      aria-labelledby={"studio-tab-"+workspace}>
    <TrackGenerator model={model}/>
    {workspace==="fast" ? <FastDesignControls model={model}/> : workspace==="design" ? <>
      <SculptControls model={model}/><GroundControls model={model}/><ObjectControls model={model}/>
      <BrushControls model={model}/><KerbControls model={model}/><BarrierControls model={model}/>
    </> : <>
    <TrackGroup model={model}/>
    <AutoNumbers value={model}><StartGroup model={model}/></AutoNumbers>
    <Tools model={model}/>
    {!plan.nodes.length && <button type="button" className={styles.example} onClick={() => begins(example())}>
      <svg viewBox="0 0 75 50" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 43H56 Q73 42 61 27 Q56 22 67 15 Q76 6 50 5 C42 5 38 24 29 18 Q13 8 6 26 Q1 43 12 43Z" /></svg>
      <span><b>Try an example</b>Summit loop · Circuit</span><Icon name="right" />
    </button>}
    </>}
    </div>
  </div>;
}
