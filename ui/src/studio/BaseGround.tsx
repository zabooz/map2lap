import {useId, useRef, type ReactNode} from "react";
import {GarageColour} from "../components/GarageColour";
import {coverOf, DEFAULT_CLIFF, type CliffSettings, type Cover, type Ground, type Rock} from "./landscape";
import {Pick} from "./StudioPanel";
import panel from "./StudioPanel.module.css";
import {groundColour, landColours, rockColour} from "./terrainPalette";
import styles from "./BaseGround.module.css";

export type Colour = `#${string}`;
export const css = (colour: number) => "#"+colour.toString(16).padStart(6,"0") as Colour;
/** One of the ready choices, with its shades from top to bottom. */
export interface Ready {name: string; on: boolean; shades: string[]; pick: () => void}
export const Swatch = ({shades}: {shades: string[]}) => <i className={styles.swatch} style={{background: `linear-gradient(${shades.join()})`}}/>;

/** One button in the panel, and the window it opens. face: what the button shows. own: why there is no choice. */
export function ChoiceWindow({title, hint, face, own, reset, children}: {title: string; hint: string; face: ReactNode; own?: string; reset?: ReactNode; children: ReactNode}) {
  const id = useId();
  return <div className={panel.stack+" "+styles.choice}>
    <div className={panel.row}><span className={panel.name}>{title}</span>{reset}
      <button type="button" className={styles.open} disabled={!!own} aria-haspopup="dialog" popoverTarget={id} title={hint}>{own ?? face}</button></div>
    <div id={id} role="dialog" aria-label={title} popover="auto" className={styles.window}>
      <div className={panel.row}><strong>{title}</strong>
        <button type="button" className={panel.small} popoverTarget={id} popoverTargetAction="hide">Done</button></div>
      {children}
    </div>
  </div>;
}

/** Any colour. What it paints follows while a colour is dragged or typed, and letting go makes it one step for Undo. */
export function OwnColour({colour, paint, className, title}: {colour: string; paint: (colour: Colour, preview: boolean) => void; className?: string; title?: string}) {
  const picked = useRef<Colour | null>(null);
  const settle = () => { if (picked.current) paint(picked.current, false); picked.current = null; };
  return <div role="group" aria-label="Own colour" className={className} title={title} onPointerUp={settle} onClick={settle} onKeyUp={settle} onBlur={settle}>
    <GarageColour color={colour.toUpperCase()} set={hex => { picked.current = hex.toLowerCase() as Colour; paint(picked.current, true); }}/>
  </div>;
}

/** Such a window with ready choices above any colour. name, shades: what is chosen now.
 * own: why there is no choice, where the land brings its own. */
export function LandChoice({title, hint, note, name, shades, ready, colour, paint, own, reset}: {title: string; hint: string; note: string; name: string; shades: string[];
  ready: Ready[]; reset?: ReactNode; colour: string; paint: (colour: Colour, preview: boolean) => void; own?: string}) {
  return <ChoiceWindow title={title} hint={hint} own={own} reset={reset} face={<><Swatch shades={shades}/>{name}</>}>
      <div className={panel.picker} role="group" aria-label={title+" ready to use"}>{ready.map(r =>
        <Pick key={r.name} name={r.name} on={r.on} icon={<Swatch shades={r.shades}/>} onClick={r.pick}/>)}</div>
      <p className={panel.note}>{note}</p>
      <OwnColour colour={colour} paint={paint}/>
  </ChoiceWindow>;
}

export const covers: Record<Ground, string> = {grass: "Grass", dry: "Dry grass", earth: "Earth", sand: "Sand", stone: "Gravel", snow: "Snow"};
/** The shades of a ground, high ones at the top as on a hill. */
export const hill = (cover: Cover) => { const [low, high] = landColours(undefined, {cover}); return [css(high), css(low)]; };

/** What the whole land starts as, before the brush paints on it. A colour tints the chosen ground. */
export function BaseGround({value = "grass", choose, own}: {value?: Cover; choose: (cover: Cover, preview: boolean) => void; own?: string}) {
  const {ground, colour} = coverOf(value);
  return <LandChoice title="Base ground" hint="Choose what all land starts as" note="All land starts with it. Paint on it with Ground textures. A colour tints the chosen ground." own={own}
    name={covers[ground]} shades={hill(value)} colour={css(groundColour(value))} paint={(tint, preview) => choose(`${ground}${tint}`, preview)}
    ready={(Object.keys(covers) as Ground[]).map(key => ({name: covers[key], on: key === ground && !colour, shades: hill(key),
      pick: () => { if (key !== ground || colour) choose(key, false); }}))}/>;
}

const names: Record<Rock, string> = {grey: "Grey rock", rugged: "Rugged", limestone: "Limestone", dark: "Dark rock", sandstone: "Sandstone", red: "Red layers", lava: "Lava", ice: "Ice"};
const plain = (cliff: CliffSettings) => { const c = css(rockColour(cliff)); return [c, c]; };

/** The rock of all steep land. A colour tints the chosen rock. */
export function Cliffs({value = DEFAULT_CLIFF, choose, own}: {value?: CliffSettings; choose: (cliff: CliffSettings, preview: boolean) => void; own?: string}) {
  const {rock, colour} = value;
  return <LandChoice title="Cliffs" hint="Choose the rock of steep land" note="It covers everything that is steep. A colour tints the chosen rock." own={own}
    name={names[rock]} shades={plain(value)} colour={css(rockColour(value))} paint={(tint, preview) => choose({rock, colour: tint}, preview)}
    ready={(Object.keys(names) as Rock[]).map(key => ({name: names[key], on: key === rock && !colour, shades: plain({rock: key}),
      pick: () => { if (key !== rock || colour) choose({rock: key}, false); }}))}/>;
}
