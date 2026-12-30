import {Seg} from "../components/Seg";
import {worlds} from "../designCatalog";
import {ChoiceWindow, css, LandChoice} from "./BaseGround";
import {count} from "./layout";
import {linesOf, PAVES, roadColour, type Pave, type RoadLines, type RoadLook, type SectionLook} from "./roadLook";
import {repaint, sectionLook} from "./roadSections";
import type {Studio} from "./useStudio";
import panel from "./StudioPanel.module.css";
import styles from "./RoadControls.module.css";

const names: Record<Pave, string> = {asphalt: "Asphalt", dark: "Dark asphalt", racing: "Race track", bleached: "Sun-bleached", patched: "Patched", cracked: "Cracked",
  concrete: "Concrete", setts: "Cobbles", gravel: "Gravel", dirt: "Dirt"};
const plain = (look: RoadLook) => { const c = css(roadColour(look)); return [c, c]; };
const edges = [["none", "None"], ["solid", "Solid"], ["dashed", "Dashed"]] as const;
const centres = [["none", "None"], ["dashed", "Dashed"], ["solid", "Solid"], ["double", "Double"]] as const;
const colours = [["white", "White"], ["yellow", "Yellow"]] as const;
const summary = ({edge, centre}: RoadLines) => edge === "none" ? centre === "none" ? "None" : "Centre" : centre === "none" ? "Edges" : "Edges & centre";

/** In Design a picked section owns just what the author changes. Clearing the selection edits the track defaults. */
export function RoadControls({model}: {model: Studio}) {
  const {plan, change, section, designLines} = model, {fastDesign: design, paving} = plan;
  const local = section>=0 && section<count(plan) && !plan.nodes[section].gap;
  const set = (next: RoadLook, preview = false) => {
    const saved = Object.values(next).some(v=>v!==undefined) ? next : undefined;
    change(local ? repaint(plan, section, saved) : {...plan, paving:saved}, preview);
  };
  return <RoadChoices look={paving} designed={!!design} set={set} designLines={designLines}
    original={!design && !!plan.resources?.road} neon={!!design && worlds[design.world].road.material==="cassette"}
    section={local ? section : undefined} own={local ? plan.nodes[section].paving : undefined}/>;
}

interface Props {
  look?: RoadLook; designed: boolean; original?: boolean; neon?: boolean; designLines?: RoadLines;
  section?: number; own?: SectionLook; set: (look: RoadLook, preview?: boolean) => void;
}

export function RoadChoices({look, designed, original, neon, designLines, section, own, set}: Props) {
  const local=section!==undefined, edited=local ? own : look, shown=sectionLook(look,own);
  const inherited=!shown.surface && (designed ? "From design" : original ? "Original" : undefined);
  const surface=shown.surface ?? "asphalt", lines=designed && !shown.surface && !own?.lines && designLines ? designLines : linesOf(shown);
  const fixed=designed && !shown.surface && !local;
  const draw = (patch: Partial<RoadLines>) => set({...edited,lines:{...lines,...patch}});
  const reset = (field:"surface"|"lines") => local || edited?.[field] ? <button className={panel.small} type="button" disabled={!edited?.[field]}
    aria-label={"Reset "+(local ? "section " : "track ")+field}
    title={local ? "Use the "+field+" of the whole track" : "Restore the default "+field}
    onClick={()=>set(field==="surface" ? {...edited,surface:undefined,colour:undefined} : {...edited,lines:undefined})}>Reset</button> : undefined;
  const source=designed ? "From design" : original ? "Original" : undefined;
  return <section className={panel.block} aria-label="Road">
    <div className={panel.row}><h3>Road</h3><span className={local ? styles.section : panel.metrics}>{local ? "Section "+(section+1) : "Whole track"}</span></div>
    <LandChoice title="Surface" hint="Choose what the road is paved with" note="The grip stays that of asphalt. A colour tints the chosen surface."
      reset={reset("surface")} name={inherited || names[surface]} shades={plain(shown)} colour={css(roadColour(shown))}
      paint={(colour, preview) => set({...edited, surface, colour}, preview)}
      ready={[...source && !local ? [{name:source,on:!!inherited,shades:plain({}),pick:()=>{ if (!inherited) set({...look,surface:undefined,colour:undefined}); }}] : [],
        ...PAVES.map(key => ({name:names[key],on:!inherited && key===surface && !shown.colour,shades:plain({surface:key}),
          pick:()=>{ if (edited?.surface!==key || edited.colour) set({...edited,surface:key,colour:undefined}); }}))]}/>
    <ChoiceWindow title="Lines" reset={reset("lines")} hint={fixed ? "Choose a surface first. The road of a design has its lines in the picture" : "Choose the painted lines"}
      own={fixed ? "From design" : undefined} face={inherited && !own?.lines && (designed || !look?.lines) ? inherited : summary(lines)}>
      {([["Edges", edges, "edge", "edgeColour"], ["Centre", centres, "centre", "centreColour"]] as const).map(([title, kinds, kind, colour]) =>
        <fieldset key={title} className={panel.stack+" "+styles.lines} aria-label={title}>
          <strong>{title}</strong>
          <Seg choices={kinds as readonly (readonly [string, string])[]} value={lines[kind]} onChoose={value => draw({[kind]: value})}/>
          <Seg choices={colours} value={lines[colour]} disabled={lines[kind] === "none"} onChoose={value => draw({[colour]: value})}/>
        </fieldset>)}
      <p className={panel.note}>{neon && !shown.surface ? "Custom lines replace the neon strips on this section. Reset restores them." :
        "Lines keep their width on a road of any width."}</p>
    </ChoiceWindow>
  </section>;
}
