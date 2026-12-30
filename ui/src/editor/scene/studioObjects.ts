import * as THREE from "three";
import type {Scans} from "../../studio/pictures";
import {fittedKey, type ModelBank} from "../../studio/model";
import type {LayerMask, SceneryPacket} from "../../studio/sceneryBatches";
import type {Pace} from "./studioPace";
import {studioPicker, type Pickable, type Shape} from "./studioPicker";
import {studioScenery} from "./studioScenery";

/** What the worker made of the author's objects, also of those that are not drawn. turn: the request that it answers. models, scans: only
 * those not sent before. */
export interface OwnObjects extends Pickable {turn: number; packet: SceneryPacket; layers?: LayerMask[]; models: ModelBank; shapes: Record<string, Shape>; scans: Scans}

/** The author's objects in the view: drawing, clicking and outlining them. */
export function studioObjects(renderer?: THREE.WebGLRenderer, pace?: Pace) {
  const scenery = studioScenery(renderer, pace), group = new THREE.Group(), {lines, learn, show, dispose, ...picker} = studioPicker();
  group.add(scenery.group, lines);
  let plants=true, current:OwnObjects | null=null;
  let pending: Pick<OwnObjects, "models" | "shapes"> | undefined;
  const plantIds=new Set<number>();
  const refresh=()=>{
    scenery.hide(plants ? [] : ["vegetation"]);
    show(current, plants ? undefined : i=>plantIds.has(current!.ids[i]));
  };
  return {
    ...picker, group, follow: scenery.follow, night: scenery.night, season: scenery.season, bare: scenery.bare,
    plantIds,
    vegetation(visible:boolean) {
      if (plants===visible) return;
      plants=visible;
      refresh();
    },
    get count() {
      return current?.layers?.reduce((sum,l)=>sum+(plants || l.layer!=="vegetation" ? l.count : 0),0) ?? current?.packet.count ?? 0;
    },
    /** The design's vegetation setting never hides the author's plants. */
    shadows(size:number) {
      return current?.layers?.flatMap(({shade,layer})=>shade?.length===size && (plants || layer!=="vegetation") ? [{shade,trees:0,count:0}] : []) ?? [];
    },
    /** A skipped placement can be the only delivery of a model. Keep its assets without
     * replacing the geometry of a fitted object that is still drawn and clickable. */
    defer({models, shapes, scans}: OwnObjects) {
      scenery.paints.load(scans);
      pending ??= {models: {}, shapes: {}};
      Object.assign(pending.models, models);
      Object.assign(pending.shapes, shapes);
    },
    show(next: OwnObjects) {
      if (pending) {
        // Fitted shapes are sent on every use. A cut absent now is no longer needed.
        for (const key of Object.keys(pending.shapes)) if (fittedKey(key) && !next.shapes[key]) {
          delete pending.shapes[key];
          delete pending.models[key];
        }
        next = {...next, models: Object.assign(pending.models, next.models), shapes: Object.assign(pending.shapes, next.shapes)};
        pending = undefined;
      }
      scenery.load(next.models, next.scans, undefined, next.shapes);
      learn(next.shapes, next.models);
      scenery.place(next.packet);
      current=next;
      plantIds.clear();
      const keys=new Set(next.packet.batches.filter(b=>b.layer==="vegetation").map(b=>b.key));
      if (keys.size) next.ids.forEach((id,i)=>{ if (keys.has(next.names[next.keys[i]])) plantIds.add(id); });
      refresh();
    },
    dispose() { scenery.dispose(); dispose(); group.removeFromParent(); },
  };
}
