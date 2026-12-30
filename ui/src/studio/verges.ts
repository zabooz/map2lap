import {worlds} from "../designCatalog";
import type {Shell} from "./designShells";
import type {EdgeSurface,SidewalkStyle} from "./edges";
import {isEarth} from "./landscape";
import type {Paint,Part,Surface} from "./model";
import rules from "./songRules.json";
import type {GroundPoint} from "./terrainField";
import {normals,type TerrainSkin} from "./terrainSkin";
import {atRow,CURB,type VergePlan,type VergeRow} from "./vergePlan";

type Vertex=(row:VergeRow,i:number)=>GroundPoint;
type MapUV=(row:VergeRow,p:GroundPoint,j:number,i:number)=>[number,number];
type Active=(a:VergeRow,b:VergeRow,i:number)=>boolean;
type Draw=(name:string,finish:Paint,inside:Vertex,outside:Vertex,tex:MapUV,
  surface?:Surface|"wall",active?:Active)=>void;

/** The outside seam of one band is also the inside seam of the next. At a
 * pinch one triangle can disappear. Do not send zero-area contacts to AC. Pure. */
function band(rows:VergeRow[],side:number,material:Paint,a:Vertex,b:Vertex,uvAt:MapUV,active?:Active):Part {
  const position=new Float32Array(rows.length*6),uv=new Float32Array(rows.length*4);
  const faces:number[]=[];
  function face(i:number,j:number,k:number) {
    const x=position[3*j]-position[3*i],z=position[3*j+2]-position[3*i+2],h=position[3*j+1]-position[3*i+1];
    const u=position[3*k]-position[3*i],v=position[3*k+2]-position[3*i+2],w=position[3*k+1]-position[3*i+1];
    if (Math.max(Math.abs(z*u-x*v),Math.abs(h*u-x*w),Math.abs(z*w-h*v))<1e-8) return;
    if (side) faces.push(i,j,k); else faces.push(i,k,j);
  }
  for (let i=0;i<rows.length;i++) {
    const r=rows[i];
    for (let j=0;j<2;j++) {
      const p=(j ? b : a)(r,i),k=6*i+3*j;
      position[k]=p.x; position[k+1]=p.h; position[k+2]=p.z;
      const [u,v]=uvAt(r,p,j,i);
      uv[4*i+2*j]=u; uv[4*i+2*j+1]=v;
    }
    if (i===0 || active && !active(rows[i-1],r,i)) continue;
    const k=2*(i-1);
    face(k,k+1,k+2);
    face(k+2,k+1,k+3);
  }
  const indices=Uint32Array.from(faces);
  return {position,uv,indices,normal:normals(position,indices),material};
}

export const asphalt=(family:VergePlan["family"]):Paint=>({name:family+"_shoulder",texture:family+"_shoulder",
  emissive:family==="cassette" ? [.42,.42,.55] : undefined});
const kerbed=(a?:VergeRow,b?:VergeRow)=>!!a?.kerb && !!b?.kerb && a.edge?.kerb!==false;

/** The surface that the author chose for the stretch after this row, or undefined where the design decides.
 * Without automatic strips, and on bridges and in tunnels, a strip of unnamed surface is asphalt. Pure. */
function paved({world,auto}:VergePlan,{edge,bridge,tunnel}:VergeRow):EdgeSurface|undefined {
  if (bridge || tunnel) return edge?.surface ?? "asphalt";
  // These decks have no automatic runoff. The base added for a wide panel needs a surface of its own.
  if (edge?.barrierType && (world==="city" || world==="space")) return edge.surface ?? "asphalt";
  return edge && (edge.surface ?? (!auto || edge.width!==undefined && (world==="city" || world==="space" || world==="touge") ? "asphalt" : undefined));
}

/** Whether the first ground of a design is green. */
const meadow=(world?:VergePlan["world"])=>!!world && isEarth(world) && worlds[world].road.gravel!=="sand";

/** Meadow or stones from the design's own ground where it has them, else the Alpine scans. Pure. */
export function ground(type:"gravel"|"grass",{world}:Pick<VergePlan,"world">,skin?:TerrainSkin):{paint:Paint;repeat:number} {
  const tile=skin?.layers[0],green=meadow(world);
  const own=world && tile && world!=="city" && world!=="space" && world!=="ice" && (type==="grass")===green;
  if (own) return {repeat:tile.metres,paint:{name:world+"_runoff",texture:tile.texture,normalMap:tile.normal}};
  return type==="grass" ? {repeat:3,paint:{name:"edge_grass",texture:"alpine_meadow",normalMap:"Grass004_nm"}}
    : {repeat:7,paint:{name:"edge_gravel",texture:"alpine_scree",normalMap:"Ground112_nm"}};
}

const distance=(r:VergeRow,p:GroundPoint)=>Math.hypot(p.x-r.p.x,p.z-r.p.z);
/** Where the kerb ends, inside or beyond the shoulder. */
const kerbEnd=(r:VergeRow)=>Math.min(r.rim,rules.kerbWidth*r.cosine);
/** The shoulder scan is as wide as the automatic shoulder. A narrower one shrinks it, a wider one repeats it. Pure. */
const across:MapUV=(r,p)=>[distance(r,p)/(Math.min(r.shoulder,rules.shoulder*r.cosine)||1),r.s/3.6];

/** Three facets form the four-centimetre kerb crown. Rise only between two
 * active intervals. Both transverse seams are in the banked shoulder plane. */
function shoulders(draw:Draw,rows:VergeRow[],plan:VergePlan,skin?:TerrainSkin) {
  const edge:Vertex=r=>atRow(r,r.shoulder);
  // Every surface has a mesh of its own, since its name decides the grip in Assetto Corsa.
  const parts=(["asphalt","gravel","grass"] as const).filter(type=>type==="asphalt" || rows.some(r=>r.paving===type)).map(type=>{
    const {paint,repeat}=type==="asphalt" ? {paint:asphalt(plan.family),repeat:0} : ground(type,plan,skin);
    const uv:MapUV=(r,p,j,i)=>repeat ? [p.x/repeat,p.z/repeat] : across(r,p,j,i);
    const own:Active=a=>(a.paving ?? "asphalt")===type;
    return (a:Vertex,b:Vertex,active?:Active)=>draw(type==="asphalt" ? "shoulder" : "shoulder_"+type,paint,a,b,uv,type==="asphalt" ? "road" : type,
      (p,q,i)=>own(p,q,i) && (!active || active(p,q,i)));
  });
  const lay=(a:Vertex,b:Vertex,active?:Active)=>parts.forEach(part=>part(a,b,active));
  if (!rows.some(r=>r.kerb)) {
    lay(r=>r.p,edge);
    return;
  }
  const race={name:"Racing kerb",texture:"mars_kerb"};
  const steps=[0,.3,.7,1];
  const crown:Vertex[]=steps.map(t=>(r,i)=>{
    const up=t>0 && t<1 && kerbed(rows[i-1],r) && kerbed(r,rows[i+1]),width=kerbEnd(r);
    return atRow(r,t*width,up ? .04*width/rules.kerbWidth : 0);
  });
  // Beside a kerb the shoulder shares its stations.
  const flat:Vertex[]=steps.map(t=>r=>atRow(r,Math.min(t*kerbEnd(r),r.shoulder)));
  const plain:Active=(a,b)=>!kerbed(a,b);
  for (let j=0;j<3;j++) {
    draw("kerb",race,crown[j],crown[j+1],(r,_,k)=>[r.s/rules.kerbPair,.51+.1*steps[j+k]],"kerb",kerbed);
    lay(flat[j],flat[j+1],plain);
  }
  lay(flat[3],edge,plain);
  lay(crown[3],r=>atRow(r,Math.max(kerbEnd(r),r.shoulder)),kerbed);
}

/** The strips that the texture brush can paint. The shoulder belongs to the road, and a drain is wet. */
const PAINTABLE=["asphalt","gravel","grass","runoff"];

/** Everything between the shoulder and the rim. A kerb wider than the shoulder covers the beginning. */
function runoff(draw:Draw,name:string,finish:Paint,uv:MapUV,surface:Surface,active:Active) {
  const start:Vertex=r=>atRow(r,Math.max(kerbEnd(r),r.shoulder));
  draw(name,finish,r=>atRow(r,r.shoulder),start,uv,surface,(a,b,i)=>active(a,b,i) && !kerbed(a,b));
  draw(name,finish,start,r=>atRow(r,r.rim),uv,surface,active);
}

/** The surfaces that the author chose behind the shoulder. Share the stations of the automatic strip,
 * so neighbouring sections meet vertex to vertex. */
function entered(draw:Draw,plan:VergePlan,skin?:TerrainSkin) {
  for (const type of ["asphalt","gravel","grass"] as const) {
    const {paint,repeat}=type==="asphalt" ? {paint:asphalt(plan.family),repeat:0} : ground(type,plan,skin);
    const uv:MapUV=(r,p)=>repeat ? [p.x/repeat,p.z/repeat] : [distance(r,p)/(rules.shoulder*r.cosine),r.s/3.6];
    runoff(draw,type,paint,uv,type==="asphalt" ? "road" : type,a=>paved(plan,a)===type);
  }
}

/** The original Map2Lap sheets for the walking surface and the curb. */
export interface WalkPaint {sidewalk?:Paint;kerbstone?:Paint}

/** The curb leans back up to a bevelled nose and a level top, independent of the banking.
 * A material change divides the faces at the shared cross section. Wheel contacts keep exactly the same profile. */
function sidewalk(draw:Draw,world:VergePlan["world"],rows:VergeRow[],paint?:WalkPaint) {
  const style=(r:VergeRow):SidewalkStyle=>r.own?.sidewalkStyle ?? (world==="morocco" ? "stone" : "paving");
  const step=(across:number,lift:number):Vertex=>r=>atRow(r,Math.min(r.outer,r.rim+r.offset+across),lift*r.lift);
  const face=[step(0,-.16),step(.02,CURB-.025),step(.045,CURB)];
  for (const kind of new Set(rows.filter(r=>r.paved).map(style))) {
    const active:Active=a=>a.paved && style(a)===kind;
    const concrete={name:"paving_concrete",texture:"paving_concrete",normalMap:"paving_concrete_nm"};
    const finish=kind==="concrete" ? paint?.sidewalk ?? concrete :
      kind==="cobbles" ? {name:"favelas_setts_bare",texture:"favelas_setts_bare",normalMap:"favelas_setts_bare_nm"} :
      stone(kind==="stone" ? "morocco" : "favelas");
    const curb=kind==="concrete" ? paint?.kerbstone ?? concrete : finish;
    const repeat=kind==="stone" ? 3 : 4;
    // The generator maps a 45 m slab and 9 m of curb to their own sheets (engine/sidewalks.py).
    const uv:MapUV=(r,p)=>[r.s/(curb===paint?.kerbstone ? 9 : repeat),(p.h-r.p.h)/repeat];
    const slab:MapUV=finish===paint?.sidewalk ? (r,_,j)=>[r.s/45,j ? .005 : .195] : (r,_,j)=>[r.s/repeat,j*(r.outer-r.rim)/repeat];
    for (let k=0;k<2;k++) draw("curb",curb,face[k],face[k+1],uv,"kerb",active);
    draw("pavement",finish,face[2],step(Infinity,CURB),slab,"road",active);
    // Without a retaining wall the back of a raised sidewalk would be open above the land.
    if (!world || !isEarth(world)) draw("pavement_back",curb,step(Infinity,CURB),step(Infinity,0),uv,undefined,active);
  }
}

/** The paving of a street in Favelas or Morocco, which their walls share. */
function stone(world:VergePlan["world"]):Paint {
  const rio=world==="favelas",tile=rio ? "favelas_walk" : world+"_masonry";
  return {name:tile,texture:tile,normalMap:rio ? undefined : tile+"_nm"};
}

/** The wall of the design before the sidewalk: along the quay of Morocco, and at the lookouts of Favelas. One that a section asks for belongs to the
 * road and does not follow the design's Barriers switch. */
function parapet(draw:Draw,{world}:VergePlan) {
  const rio=world==="favelas",repeat=rio ? 4 : 3,finish=stone(world);
  const high=(r:VergeRow)=>(rio ? CURB+r.rise : .64)*r.lift;
  const inner:Vertex=r=>atRow(r,r.rim,high(r)),outer:Vertex=r=>atRow(r,r.cap,high(r));
  const uv:MapUV=(r,p)=>[r.s/repeat,(p.h-r.p.h)/repeat];
  for (const asked of [false,true]) {
    const active:Active=(a,b)=>!a.tunnel && !a.edge?.barrierType && !!a.edge?.barrier===asked && a.edge?.barrier!==false && (!rio || !a.concrete && a.rise+(b?.rise ?? 0)>.02);
    const name=asked ? "wall" : "parapet";
    draw(name,finish,r=>atRow(r,r.rim,-.16*r.lift),inner,uv,"wall",active);
    draw(name+"_top",finish,inner,outer,(r,_,j)=>[r.s/repeat,j*(r.cap-r.rim)/repeat],undefined,active);
    draw(name+"_back",finish,outer,r=>atRow(r,r.cap,r.paved ? CURB*r.lift : 0),uv,undefined,active);
  }
}

/** Fit the four faces of the Song gutter to the actual bank. At a pinch the
 * channel shrinks in both directions, meeting the same level shelf at the rim. It starts behind a kerb that covers more than the shoulder. */
function gutter(draw:Draw,rim:Vertex,free:Active) {
  const {channel,gutter}=rules.touge;
  const finish={name:"touge_drain",texture:"favelas_drain",wet:true};
  const from=(r:VergeRow)=>r.kerb ? Math.max(kerbEnd(r),r.shoulder) : r.shoulder;
  const lip:Vertex[]=channel.map(([across,depth])=>r=>{
    const fit=(r.rim-from(r))/(r.cosine*gutter);
    // Rotate the cut into the local shoulder plane, with depth along its normal.
    const run=fit*r.cosine*(across-depth*r.slope);
    return atRow(r,from(r)+run,fit*depth/r.cosine);
  });
  lip.push(rim);
  for (let k=0;k<channel.length;k++)
    draw("drain",finish,lip[k],lip[k+1],(r,_,j)=>[(channel[k+j]?.[0] ?? gutter)/gutter,r.s/rules.inlet],"road",free);
  draw("drain",finish,r=>atRow(r,r.shoulder),r=>atRow(r,from(r)),(r,_,j)=>[j,r.s/rules.inlet],"road",(a,b)=>free(a,b,0) && !kerbed(a,b));
  // A bridge has its parapet there and a tunnel its wall.
  draw("service",finish,rim,r=>atRow(r,r.outer),(r,_,j)=>[j,r.s/rules.inlet],"road",a=>!a.bridge && !a.tunnel && !a.paved);
}

/** A 24 cm precast wall. The vertical contact face and visible back stop at the same stations.
 * The City scan has warning stripes and lamps. A plain barrier only shows the bare panel below them. */
function precast(draw:Draw,label:string,plain:boolean,active:Active) {
  const finish={name:"City concrete",texture:"city_concrete"};
  const [top,foot]=plain ? [.74,.98] : [0,1];
  const inner:Vertex=r=>atRow(r,r.rim,rules.barrier*r.lift);
  const outer:Vertex=r=>atRow(r,r.cap,rules.barrier*r.lift);
  draw(label,finish,r=>atRow(r,r.rim,-.4*r.lift),inner,(r,_,j)=>[r.s/4,j ? top : foot],"wall",active);
  draw(label+"_cap",finish,inner,outer,(r,_,j)=>[r.s/4,plain ? .92+j*.05 : .06+j*.1],undefined,active);
  draw(label+"_back",finish,outer,r=>atRow(r,r.cap,-.4*r.lift),(r,_,j)=>[r.s/4,j ? foot : top],undefined,active);
}

/** The City wall stands on the inside of a level service ledge. An entered barrier belongs to the
 * road and does not follow the design's Barriers switch. */
function deckWall(draw:Draw,{barriers,wall}:VergePlan) {
  const finish={name:"City concrete",texture:"city_concrete"};
  if (wall) {
    precast(draw,"concrete",false,a=>a.edge?.barrier===undefined);
    precast(draw,"barrier",false,a=>!!a.edge?.barrier && !a.edge.barrierType);
  }
  // Only an open shoulder needs a tyre surface under the lamps. Behind
  // a wall the Song service ledge is visual, outside the driving corridor.
  draw("service",finish,r=>atRow(r,r.rim),r=>atRow(r,r.outer),(r,_,j)=>[r.s/4,.22+j*.23],barriers && wall ? undefined : "road",a=>!a.paved);
}

/** Reuse the terrain's original sand, ice or meadow scan. The working apron
 * and every runoff have their own physical material, with no grass beneath. land: the shaped ground at the outer edge, for the foot of a wall. Finished
 * land meets the edge itself. Pure. */
export function vergeMeshes(plan:VergePlan,land?:Float32Array,skin?:TerrainSkin,paint?:WalkPaint) {
  const {world,auto}=plan,meshes:Shell[]=[];
  for (const side of [0,1]) {
    const rows=plan.rows.filter(r=>r.side===side),built=rows.some(r=>r.bridge || r.tunnel);
    const kind=(r:VergeRow)=>r.bridge ? "bridge_" : r.tunnel ? "tunnel_" : "";
    const draw:Draw=(label,material,a,b,uv,surface,active)=>{
      // Keep the strips of bridges and tunnels apart. The ground there has a height of its own.
      for (const group of built ? ["","bridge_","tunnel_"] : [undefined]) {
        // The walls of a tunnel stand right behind its strips.
        if (group==="tunnel_" && (!surface || surface==="wall")) continue;
        const part=band(rows,side,material,a,b,uv,group===undefined ? active :
          (p,q,i)=>kind(p)===group && (!active || active(p,q,i)));
        if (!part.indices.length) continue;
        const name=(group ?? "")+label+(side ? "_right" : "_left");
        const prior=meshes.find(m=>m.name===name);
        if (prior) prior.parts.push(part);
        else meshes.push({name,parts:[part],collision:surface==="wall",surface:surface==="wall" ? undefined : surface,
          layer:/^(concrete|parapet)/.test(label) ? "barriers" : undefined,
          // Seen from above, a bridge and the ground below it share their places. Paint belongs to the ground.
          paintable:!group && PAINTABLE.includes(label) && !!material.texture || undefined});
      }
    };
    const free:Active=a=>!paved(plan,a);
    shoulders(draw,rows,plan,skin);
    if (built || rows.some(r=>r.edge)) entered(draw,plan,skin);
    if (rows.some(r=>r.concrete)) precast(draw,"barrier",true,a=>a.concrete);
    const rim:Vertex=r=>atRow(r,r.rim);
    if (!auto) { /* The design adds nothing here. */ }
    else if (world==="space") {
      // The visible rim and its outer face share the Song magenta/cyan pair.
      // The shoulder already carries the tyres, so neither glow is collidable.
      const finish={name:side ? "Cyan rim" : "Magenta rim",colour:[1,1,1,1],
        emissive:side ? [.1,3.2,5] : [5,.1,2.3]};
      const lip:Vertex=r=>atRow(r,r.rim,rules.rimLift);
      const inside:Vertex=r=>atRow(r,Math.max(0,r.rim-rules.rimWidth*r.cosine),rules.rimLift);
      draw("rim",finish,inside,lip,(r,_,j)=>[j,r.s/3.6]);
      draw("neon_lip",finish,lip,rim,(r,_,j)=>[j,r.s/3.6]);
    } else if (world==="favelas") {
      runoff(draw,"drain",{name:"favelas_drain",texture:"favelas_drain",wet:true},
        (r,p)=>[(distance(r,p)-r.shoulder)/(r.rim-r.shoulder || 1),r.s/rules.inlet],"road",free);
    } else if (world==="touge") gutter(draw,rim,free);
    else if (world==="city") deckWall(draw,plan);
    else {
      const tile=skin?.layers[0],repeat=tile?.metres ?? 16;
      const finish={name:world+"_runoff",texture:tile?.texture,normalMap:tile?.normal};
      runoff(draw,"runoff",finish,(_,p)=>[p.x/repeat,p.z/repeat],meadow(world) ? "grass" : "gravel",free);
    }
    if (plan.sidewalk) sidewalk(draw,world,rows,paint);
    if (plan.wall && (world==="favelas" || world==="morocco")) parapet(draw,plan);
    if (world && isEarth(world)) {
      const wall=world+"_masonry";
      const top:Vertex=r=>atRow(r,r.outer,r.paved ? CURB*r.lift : 0);
      const foot:Vertex=(r,i)=>({...top(r,i),h:land ? land[3*(2*i+side)+1] : atRow(r,r.outer).h});
      draw("retaining",{name:wall,texture:wall,normalMap:wall+"_nm"},top,foot,
        (r,p)=>[r.s/rules.masonry,-p.h/rules.masonry],undefined,a=>!a.bridge && !a.tunnel);
    }
  }
  return meshes;
}
