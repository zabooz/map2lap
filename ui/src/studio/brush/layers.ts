import {BRUSH_SIZE} from "./size";
import {BARRIERS} from "../edges";

/** What a brush can lay. The brush itself knows nothing of runoff: another thing to paint is another entry here, and whoever builds it
 * asks for the areas of its layer. */
export interface BrushLayer {
  title: string;
  fills: readonly {id: string; label: string; colour: number}[];
  width: readonly [number, number]; // metres from the road for Along road
}
export const LAYERS = {
  // The beam and its posts need clearance to the outside of the shoulder.
  guardrail: {title: "Barrier", width: [.75, 40], fills: BARRIERS.map(([id,label]) => ({id, label, colour: 0xc3d3de}))},
  runoff: {title: "Runoff", width: [1, 40], fills: [{id: "asphalt", label: "Asphalt", colour: 0x67757c}, {id: "gravel", label: "Gravel", colour: 0xbfa470},
    {id: "grass", label: "Grass", colour: 0x64964c}]},
} as const satisfies Record<string, BrushLayer>;
export type LayerId = keyof typeof LAYERS;
export const layerOf = (id: LayerId): BrushLayer => LAYERS[id];
/** Width counts from the road for Along road and across the brush for free strokes and erasing. Pure. */
export function widthLimits(id: LayerId, kind: "along" | "free", fill?: string): readonly [number, number] {
  if (kind === "free") return id === "guardrail" ? [1, 1] : BRUSH_SIZE;
  const width = layerOf(id).width;
  if (id !== "guardrail" || !fill || fill === "rail") return width;
  // Half a metre of clearance plus half the model depth, rounded up to the next quarter metre.
  // Tyre stacks are 1.71 m deep, the wall and fence are 0.70 and 0.59 m deep.
  return [fill === "tyres" ? 1.5 : 1, width[1]];
}
