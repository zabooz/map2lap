import {Seg} from "../components/Seg";
import {EdgeSwitch, SideChoice, useChosenEdge} from "./EdgeControls";
import {BARRIERS, type Barrier} from "./edges";
import {Group, Pick} from "./StudioPanel";
import type {Studio} from "./useStudio";
import panel from "./StudioPanel.module.css";
import styles from "./BarrierControls.module.css";

const modes = [["section", "Section"], ["along", "Follow road"], ["free", "Freehand"]] as const;
const lines: Record<Barrier, string> = {
  rail: "M2 5h28v6H2z M2 8h28 M6 11v6h2v-6 M24 11v6h2v-6",
  concrete: "M2 17v-4l2-4V4h24v5l2 4v4z M2 13h28 M4 9h24 M16 4v13",
  tyres: "M2 6q0-2 6-2t6 2v3q-6 2-12 0z M2 6q6 2 12 0 M2 9v4q6 2 12 0V9 M2 13v3q6 2 12 0v-3 M18 10q0-2 6-2t6 2v3q-6 2-12 0z M18 10q6 2 12 0 M18 13v3q6 2 12 0v-3",
  fence: "M3 17V4L5 1 M16 17V4l2-3 M29 17V4l2-3 M3 4h26 M3 12h26 M3 16h26 M3 4l13 8 13-8 M3 12l13-8 13 8",
};

export function KerbControls({model}: {model: Studio}) {
  const {on, state, set, changed} = useChosenEdge(model,"kerb");
  return <Group title="Kerbs" label="Kerbs" off={!on}
    actions={<span className={panel.metrics}>{on ? "Section "+(model.section+1) : "Select a section"}</span>}>
    <SideChoice model={model} group="kerb"/>
    <EdgeSwitch name="Kerb" hint="Red and white racing kerb along the asphalt" value={state("kerb",false)} changed={changed("kerb")}
      set={kerb=>set({kerb})}/>
  </Group>;
}

/** A palette shared by the road selection, the line being drawn and the selected stroke. */
export function BarrierControls({model}: {model: Studio}) {
  const {railBrush: brush, railPoints, plan, section, tool} = model;
  const {stroke, stretch, look} = brush;
  const {on, state, set, changed, edge, mixed} = useChosenEdge(model,"barrier");
  const mode = stroke?.kind ?? (tool==="brush" && model.brush===brush ? brush.mode : "section");
  const segment = mode==="section";
  const {fastDesign: design, resources} = plan, structure = plan.nodes[section]?.structure;
  const barrier = state("barrier",structure==="bridge" || (design ? design.roadside && !design.hidden?.includes("barriers") : resources?.scenery ? null : false));
  const inherited = !changed("barrier");
  const original = inherited && !design && !!resources?.scenery;
  const type = !segment ? look.fill : !barrier || mixed("barrierType") ? undefined :
    edge.barrierType ?? (original ? undefined : design?.edges?.barrier ?? (!design || structure==="bridge" ? "concrete" : undefined));
  const selectMode = (next: typeof modes[number][0]) => {
    if (next==="section") {
      model.setTool("select");
      if (!on) model.select(null);
    } else {
      if (segment && type) brush.setLook({fill:type});
      model.paintWith("guardrail",next);
    }
  };
  const choose = (kind:Barrier) => {
    brush.setLook({fill:kind});
    if (segment) set({barrier:true,barrierType:kind});
  };
  const count = railPoints.length;
  const info = segment ? on ? "Section "+(section+1) : "" :
    stretch ? Math.round(stretch.to-stretch.from)+" m selected" : stroke ? "Freehand selected" : count ? count+" points" : "";
  const note = segment ? !on ? structure==="tunnel" ? "The tunnel has its own walls." : "Click a road section or choose a drawing tool." :
    barrier===null || mixed("barrierType") ? "Different settings on each side." :
    original && barrier ? "Original barrier. Choose a type to replace it." :
    design ? "Reset follows Fast Design on this side." : resources?.scenery ? "Reset restores the original barrier." :
    "Choose a type to place it on the selected side." :
    stroke ? mode==="free" ? "Drag a point to move it. Choose a type to change this line." : "Pull either end or drag the line to adjust its offset." :
    mode==="free" ? "Drag or click points. Double-click to finish. Backspace removes a point." :
    "Drag beside a road edge to set the start and end.";
  return <Group title="Barriers" label="Barriers" actions={<span className={panel.metrics}>{info}</span>}>
    <Seg choices={modes} className={styles.modes} value={mode==="erase" ? null : mode} onChoose={selectMode}/>
    <fieldset className={panel.stack} disabled={segment && !on}>
      <div role="group" aria-label="Barrier type" className={panel.picker+" "+styles.types}>
        {BARRIERS.map(([key,label])=><Pick key={key} name={label} on={key===type}
          icon={<svg width="30" height="20" viewBox="0 0 32 20" fill="none" stroke="currentColor"
            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={lines[key]}/></svg>}
          onClick={()=>choose(key)}/>)}
      </div>
    </fieldset>
    {segment ? <fieldset className={panel.stack} disabled={!on}>
      <SideChoice model={model} group="barrier"/>
      <EdgeSwitch name="Barrier" hint="Barrier along the selected road section" value={barrier} changed={!inherited}
        set={v=>set({barrier:v})}/>
    </fieldset> : <div className={panel.picker}>
      <Pick name="Finish barrier" shortcut="Enter" disabled={count<2} onClick={()=>model.finishRail()}/>
      <Pick name="Delete barrier" shortcut="X" disabled={!stroke} onClick={model.erase}/>
    </div>}
    <p className={panel.note}>{note}</p>
  </Group>;
}
