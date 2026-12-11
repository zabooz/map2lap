// Exercise inspector request lifetimes without waiting for a track or a WebGL renderer.
import {useState} from "react";
import {createRoot} from "react-dom/client";
import {Inspector} from "../src/editor/inspector/Inspector";
import {SceneryControls} from "../src/editor/inspector/SceneryControls";
import {TrackEdits, type EditState} from "../src/editor/state/edits";
import type {Hovered, Picked} from "../src/editor/types";
import {objectsOf} from "../src/editor/scene/view.fixture";
import type {TrackView} from "../src/editor/scene/view";

const surfaces = [{mesh: 0, u: .25, v: -.5, revision: "source"}];
const hovered: Hovered = {id: null, kind: "Ground", sort: null, object: "1GRASS_ground_0_0", physics: "Grass",
  material: "gc_meadow", shader: "ksPerPixel", texture: "meadow.dds", textureBytes: 4096, vertices: 4, triangles: 2,
  triangle: 0, uv: [.25, -.5], shownTo: 1000, at: [64, 0, -128], tile: [0, 0], route: null,
  latLon: null, distance: 100};
const picked: Picked = {id: null, kind: "Ground", sort: null, position: hovered.at, left: true,
  road: null, afterBuild: false, all: [], surface: surfaces[0], inspection: {
    revision: "source", texture: 0, hovered, listed: false,
  }};
const state = {placed: [], keptRevision: "source", save: "saved"} as unknown as EditState;
const ignore = () => {};
const view = {textures: {version: () => "displayed"}, setClock: ignore, setWeather: ignore, setSurface: async (selection: unknown) => {
  if (selection) await new Promise<void>(() => {}); // The overlay is deliberately slower than selection metadata.
}} as unknown as TrackView;

function Harness() {
  const [revision, update] = useState(0);
  return <><button id="progress" onClick={() => update(v => v + 1)}>Progress {revision}</button>
    <Inspector name="alpha" picked={picked} surfaces={surfaces} marked={[]} view={view} state={state}
      onSurface={ignore}
      onMaterialOpen={ignore} textureRevision={revision} /></>;
}

function SceneryHarness() {
  const [progress, update] = useState(0);
  const [edits] = useState(() => new TrackEdits("alpha"));
  const [objects] = useState(() => {
    const index = objectsOf({});
    index.countTrees = () => {
      document.body.dataset.scans = String(Number(document.body.dataset.scans ?? 0) + 1);
      return index.countsRevision() + 2;
    };
    return index;
  });
  return <><button id="progress" onClick={() => update(n => n + 1)}>Progress {progress}</button>
    <button id="trees" onClick={() => objects.countsChanged()}>Change tree stock</button>
    <SceneryControls kind="trees" name="alpha" state={edits.state()} edits={edits} objects={objects} selection={() => []} /></>;
}

createRoot(document.getElementById("root")!).render(location.hash === "#scenery" ? <SceneryHarness /> : <Harness />);
