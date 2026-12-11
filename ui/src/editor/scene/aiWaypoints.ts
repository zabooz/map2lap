import * as THREE from "three";
import type {AiAnchor, AiCorrection, AiRedraw, TrackEdits} from "../state/edits";
import {at, type Checked, type MoveGuide, type Row} from "./aiGuide";
import {disposeStroke, previewBand, PREVIEW_LIFT, previewColour} from "./aiPreviewBand";
import {redrawMarkers} from "./redrawMarkers";
import {waypointSection} from "./aiWaypoint";
import {screenPoint} from "./pointer";

const lift = PREVIEW_LIFT;
type Section = {item: AiRedraw; line: ReturnType<typeof stroke>; markers: THREE.Group; controls: number[][];
  indices: number[]; basis?: number[][]; error?: string; start: number; end: number};
function anchor(guide: MoveGuide, row: Row): AiAnchor {
  const metre = guide.closed ? row[3] % guide.length : Math.min(guide.length, row[3]);
  const context = [-5,0,5].map(d => at(guide, metre+d));
  const [[ax,az],[cx,cz],[bx,bz]] = context;
  const dx = bx-ax, dz = bz-az, len = Math.hypot(dx,dz);
  const fx = -row[5], fz = row[4];
  return {metre, level: row[1], context, origin: guide.origin, route: guide.key,
    lateral: ((row[0]-cx)*dz-(row[2]-cz)*dx)/len,
    along: ((row[0]-cx)*dx+(row[2]-cz)*dz)/len, after: Math.max(0,row[3]-guide.length),
    angle: Math.atan2(fx*dz-fz*dx,fx*dx+fz*dz)};
}

function stroke(points: number[][], error?: string) {
  const positions = points.flatMap(p => [p[0],p[1]+lift,p[2]]);
  const colors = points.flatMap(p => (error ? new THREE.Color(0xff3939) : previewColour(p[3])).toArray());
  const g = new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(positions,3))
    .setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  const line = new THREE.Line(g, new THREE.LineBasicMaterial({vertexColors:true}));
  const band = !error && points.length > 1 && points.every(p => p.length === 10) ? previewBand(points) : null;
  if (band) line.add(band);
  line.renderOrder = 13;
  return Object.assign(line, {bandEnds:band?.ends ?? []});
}

/** Stored pins and their measured replacement sections, shared with the Move overlay. */
export class Waypoints {
  private sections = new Map<string,Section>();
  private active = false;
  private free = true;
  private drag: {section: Section; control: number; pointer: number; point?: number[]} | null = null;
  private ghost: THREE.Line | null = null;
  constructor(private el: HTMLCanvasElement, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera,
    private guide: MoveGuide, private corrections: AiCorrection[], private ground: (p:THREE.Vector2)=>THREE.Vector3|null,
    private depth:(p:THREE.Vector2)=>number, private edits: TrackEdits, private note:(s:string)=>void,
    private redraw:()=>void) {}

  get engaged() { return !!this.drag; }
  setMode(active:boolean, free:boolean) {
    if (this.active!==active) this.cancelDrag();
    this.active=active; this.free=free;
    for (const s of this.sections.values()) s.markers.visible=active;
  }
  private clear() {
    for (const s of this.sections.values()) { disposeStroke(s.line); disposeStroke(s.markers); }
    this.sections.clear();
  }
  dispose() { this.cancelDrag(); this.clear(); }
  covers(m:number) {
    for (const s of this.sections.values()) if (s.start<m && m<=s.end) return true;
    return false;
  }
  bandSpans() {
    return Array.from(this.sections.values(),s=>s.line.bandEnds.length ? s.line.bandEnds : [s.controls[0],s.controls.at(-1)!]);
  }
  private localControls(item:AiRedraw) {
    if (item.anchor.route!==this.guide.key || item.end.route!==this.guide.key) return;
    const endpoint=(a:AiAnchor) => {
      const [[ax,az],[x,z],[bx,bz]]=a.context, len=Math.hypot(bx-ax,bz-az);
      const dx=(bx-ax)/len, dz=(bz-az)/len, offset=a.lateral ?? 0, along=a.along ?? 0;
      return [x+along*dx+offset*dz,a.level,z+along*dz-offset*dx];
    };
    return [endpoint(item.anchor),...item.points,item.tail ?? endpoint(item.end)];
  }
  showSaved(answer:Partial<Checked>) {
    if (this.drag) return;
    this.clear();
    for (const item of this.corrections) {
      if (item.kind!=="redraw") continue;
      const controls=answer.controls?.[item.id] ?? this.localControls(item);
      if (!controls?.length) continue;
      const error=answer.skipped?.[item.id], line=stroke(answer.ink?.[item.id] ?? controls,error);
      // A legacy section can have no interior controls. Its ends still let the user remove it.
      const indices=item.pins?.filter(i=>Number.isInteger(i) && i>=0 && i<item.points.length).map(i=>i+1) ?? controls.map((_,i)=>i);
      const markers=redrawMarkers(indices.map(i=>controls[i]));
      markers.visible=this.active;
      this.scene.add(line,markers);
      this.sections.set(item.id,{item,controls,indices,line,markers,basis:answer.toStored?.[item.id],error,
        start:answer.centres?.[item.id] ?? item.anchor.metre,end:item.tail ? Infinity : answer.ends?.[item.id] ?? item.end.metre});
    }
  }
  private hit(e:PointerEvent) {
    const mouse=screenPoint(e,this.el), box=this.el.getBoundingClientRect();
    let closest=10**2, hit: {section:Section;control:number}|null=null, limit:number|undefined;
    for (const section of this.sections.values()) for (const control of section.indices) {
      const [x,y,z]=section.controls[control], p=new THREE.Vector3(x,y+lift,z);
      const distance=p.distanceTo(this.camera.position);
      p.project(this.camera);
      const d=((p.x-mouse.x)*box.width/2)**2+((p.y-mouse.y)*box.height/2)**2;
      if (p.z>=-1 && p.z<=1 && d<closest && distance<=(limit ??= this.depth(mouse)+.7)) {
        closest=d; hit={section,control};
      }
    }
    return hit;
  }
  private stored(section:Section, p:number[]) {
    const basis=section.basis;
    return basis ? basis[0].map((n,i)=>n+p[0]*basis[1][i]+p[1]*basis[2][i]+p[2]*basis[3][i]) : p;
  }
  private remove(section:Section, control:number) {
    const {item,controls}=section;
    if (control===0 || control===controls.length-1 || item.pins?.length===1) this.edits.removeAiCorrection(item.id);
    else this.edits.addAiCorrection({...item,points:item.points.filter((_,i)=>i!==control-1),
      ...(item.pins && {pins:item.pins.filter(i=>i!==control-1).map(i=>i>=control ? i-1 : i)})});
  }
  private place(point:number[], replace?:AiRedraw) {
    if (!this.guide.rows.some(r=>r[3]>=0 && r[3]<=this.guide.length)) return;
    const {start,end,points,pin}=waypointSection(this.guide,point,this.edits.state().stitches);
    if (end[3]<=start[3] || Math.min(...[start,end].map(r=>Math.hypot(r[0]-point[0],r[2]-point[2])))<.01) {
      this.note("Place the waypoint between two distinct positions on the driving route."); return;
    }
    const existing=[...this.sections.values()].find(s=>s.item.id!==replace?.id && start[3]<s.end && end[3]>s.start);
    if (existing?.item.pins && !replace) {
      // Insert between neighbouring controls in driving order, preserving earlier pins and stitch controls.
      const controls=existing.controls;
      let after=0, best=Infinity, fraction=0;
      const q=new THREE.Vector3().fromArray(point);
      for (let i=1;i<controls.length;i++) {
        const leg=new THREE.Line3(new THREE.Vector3().fromArray(controls[i-1]),new THREE.Vector3().fromArray(controls[i]));
        const t=leg.closestPointToPointParameter(q,true), d=leg.at(t,new THREE.Vector3()).distanceToSquared(q);
        if (d<best) { best=d; after=i-1; fraction=t; }
      }
      if ((after>0 || fraction>0) && (after<controls.length-2 || fraction<1)) {
        const item=existing.item, merged=[...item.points];
        const indices=item.pins!;
        const close=[after,after+1].find(i=>i>0 && i<controls.length-1 && q.distanceTo(new THREE.Vector3().fromArray(controls[i]))<1);
        if (close!==undefined && !indices.includes(close-1)) {
          merged[close-1]=this.stored(existing,point);
          this.edits.addAiCorrection({...item,points:merged,pins:[...indices,close-1].sort((a,b)=>a-b)});
        } else {
          merged.splice(after,0,this.stored(existing,point));
          this.edits.addAiCorrection({...item,points:merged,pins:[...indices.map(i=>i>=after ? i+1 : i),after].sort((a,b)=>a-b)});
        }
        return;
      }
    }
    if (existing) { this.note("This section already has a correction. Move or remove its pin first."); return; }
    this.edits.addAiCorrection({kind:"redraw",id:replace?.id ?? crypto.randomUUID(),free:replace?.free ?? this.free,
      anchor:anchor(this.guide,start),end:anchor(this.guide,end),points,pins:[pin]});
  }
  press(e:PointerEvent) {
    if (!this.active || (e.button!==0 && e.button!==2)) return false;
    const target=this.hit(e);
    if (target) {
      const {section,control}=target;
      if (e.button===2) this.remove(section,control);
      else if (control>0 && control<section.controls.length-1) {
        this.drag={...target,pointer:e.pointerId};
        this.el.setPointerCapture(e.pointerId);
      }
    } else if (e.button===0) {
      const q=this.ground(screenPoint(e,this.el));
      if (q) this.place(q.toArray());
    } else return false;
    e.preventDefault(); e.stopImmediatePropagation(); return true;
  }
  hover(e:PointerEvent) {
    if (!this.active) return false;
    if (!this.drag) {
      this.el.title=this.hit(e)?.section.error ?? "";
      return true;
    }
    const q=this.ground(screenPoint(e,this.el));
    if (q) {
      const {section,control}=this.drag;
      this.drag.point=q.toArray();
      if (this.ghost) disposeStroke(this.ghost);
      this.ghost=stroke(section.controls.map((p,i)=>i===control ? q.toArray() : p));
      this.scene.add(this.ghost); this.redraw();
    }
    return true;
  }
  release(e:PointerEvent) {
    if (!this.drag || e.pointerId!==this.drag.pointer) return false;
    const {section,control,point}=this.drag;
    this.cancelDrag();
    if (point) {
      const q=this.ground(screenPoint(e,this.el))?.toArray() ?? point;
      if (section.item.pins?.length===1) this.place(q,section.item);
      else this.edits.addAiCorrection({...section.item,points:section.item.points.map((p,i)=>i===control-1 ? this.stored(section,q) : p)});
    }
    return true;
  }
  cancelDrag() {
    if (this.drag && this.el.hasPointerCapture(this.drag.pointer)) this.el.releasePointerCapture(this.drag.pointer);
    this.drag=null;
    if (this.ghost) { disposeStroke(this.ghost); this.ghost=null; this.redraw(); }
  }
}
