import {validColour} from "./landscape";
import {parted,PLAIN_LANES,validLanes,type MostLanes} from "./layout";
import type {FastDesign} from "./fastDesign";
import type {Kit,Part} from "./model";
import {rowWidth,STRIPS} from "./pavement";
import {channels,parsed,tinted} from "./terrainPalette";
import type {RoadTile} from "./terrainSkin";
import {paintLine} from "./measured/roadPaint";
import {streetPictures} from "./measured/roadPictures";
import type {RoadFaces} from "./measured/roadMesh";

/** What the road can be paved with. The grip stays that of asphalt. */
export const PAVES=["asphalt","dark","racing","bleached","patched","cracked","concrete","setts","gravel","dirt"] as const;
export type Pave=typeof PAVES[number];
/** The mean colour of each scan. */
const means:Record<Pave,number>={asphalt:0x5a5956,dark:0x3b3b39,racing:0x474747,bleached:0x696459,patched:0x615c52,cracked:0x565553,concrete:0x716d62,
  setts:0x6a645b,gravel:0x8e877a,dirt:0x79684d};
const EDGES=["none","solid","dashed"] as const,CENTRES=["none","dashed","solid","double"] as const,COLOURS=["white","yellow"] as const;
export interface RoadLines {edge:typeof EDGES[number]; centre:typeof CENTRES[number]; edgeColour:typeof COLOURS[number]; centreColour:typeof COLOURS[number]}
export const DEFAULT_LINES:RoadLines={edge:"solid",centre:"dashed",edgeColour:"white",centreColour:"white"};
const BARE:readonly Pave[]=["setts","gravel","dirt"];
/** The lines that show: those that the author chose, else what is usual on the surface. Pure. */
export const linesOf=({surface="asphalt",lines}:RoadLook={}):RoadLines=>lines ?? (BARE.includes(surface) ? {...DEFAULT_LINES,edge:"none",centre:"none"} : DEFAULT_LINES);
/** surface: without it a design paves the road and paints its lines, and without a design it is asphalt. colour: tints the surface. */
export interface SectionLook {surface?:Pave; colour?:`#${string}`; lines?:RoadLines}
export interface RoadLook extends SectionLook {lanes?:number}

/** Pure. */
export const validLook=(look:RoadLook)=>!!look && typeof look==="object" && !Array.isArray(look) && !("sections" in look) &&
  (look.surface===undefined || PAVES.includes(look.surface)) && (look.colour===undefined || validColour(look.colour)) &&
  (look.lanes===undefined || typeof look.lanes==="number" && validLanes(look.lanes)) &&
  (look.lines===undefined || !!look.lines && EDGES.includes(look.lines.edge) && CENTRES.includes(look.lines.centre) && COLOURS.includes(look.lines.edgeColour) && COLOURS.includes(look.lines.centreColour));
/** Only the track or its points carry lanes. A tint belongs to a chosen surface. Pure. */
export const validSectionLook=(look:SectionLook)=>validLook(look) && !("lanes" in look) && (!look.colour || !!look.surface);
/** Whether the surface and lines of the author show, not those of a design. Pure. */
export const ownRoad=(design:FastDesign|undefined,look:RoadLook|undefined)=>!design || !!look?.surface;
/** The colour of the road from afar. Pure. */
export const roadColour=({surface="asphalt",colour}:RoadLook={})=>colour ? parsed(colour) : means[surface];

/** The road of a design. Its picture shows two lanes with their lines. Where the road has another number there is the same asphalt without any, as wide as
 * two lanes, on which Studio draws the lines. Neon lines shine as part of their picture, so there is one for each number: that of the most lanes, of which a
 * narrower section shows the middle. Pure. */
function designRoad(tile:RoadTile,{left,wide,plain}:MostLanes):RoadTile {
  if (plain) return tile;
  const {bare,counts,...rest}=tile;
  return counts ? {...rest,texture:counts[wide] ?? tile.texture,span:[left,wide]} : bare ? {...rest,...bare,span:[1,2]} : tile;
}

const pictureLines=(look:RoadLook|undefined,lanes:MostLanes)=>look?.lines ?? (lanes.plain ? undefined : DEFAULT_LINES);

/** Selecting or undoing just the markings does not rebuild the terrain. Use the
 * current setting with the last finished paving, retaining a design's baked lines. Pure. */
export function visibleLines(tile?:RoadTile,look?:RoadLook,lanes=PLAIN_LANES) {
  if (tile?.pictures) return pictureLines(look,lanes);
  return tile?.span ? tile.lines : tile?.lines && linesOf(look);
}

/** The scan of the road. A design still decides whether it is wet and what its pit lane looks like. Pure. */
export function roadTile(kit:Pick<Kit,"surfaces"|"roads">,design:FastDesign|undefined,look:RoadLook|undefined,lanes=PLAIN_LANES):RoadTile|undefined {
  const {surfaces,roads}=kit;
  const theirs=design && roads?.[design.world];
  if (!ownRoad(design,look)) return theirs && designRoad(theirs,lanes);
  const pave=look?.surface ?? "asphalt",tile=surfaces?.[pave];
  const pictures=streetPictures(kit,design,look);
  if (pictures) return {...tile ?? {texture:"road",metres:12},pictures,lines:pictureLines(look,lanes)};
  return tile && {...tinted(tile,means[pave],look?.colour),mean:channels(means[pave]),lines:linesOf(look),wet:theirs?.wet,pit:theirs?.pit};
}

/** Metres: the width of a line, from the edge of the road to it, and between the two of a double one. As the lines of the pit lane (pitWays.ts). */
const LINE=.16,INSET=.18,APART=.14;
/** Below the starting places and the start line, which lie three centimetres high and may cross it. */
const LIFT=.02;
/** Metres painted and metres from one dash to the next. */
const DASH={centre:[4,12],edge:[3,6],lane:[3,8]} as const;
export const MARKING={width:LINE,edge:INSET+LINE/2,double:(APART+LINE)/2,dash:DASH};
/** How far a line may leave the road between two of its points, and how long it may go on without one. Metres. */
const SAG=.004,REACH=8;
const paints={white:{name:"White line",colour:[.80,.80,.78,1]},yellow:{name:"Yellow line",colour:[.73,.35,.025,1]}};

/** The rows that a line needs: most of the road's rows lie on a straight between their neighbours. Pure. */
function needed(p:Float32Array,first:number,end:number,s:Float32Array,split?:Float32Array) {
  const columns=[0,STRIPS/2,STRIPS],kept=[first],stride=3*(STRIPS+1);
  const fits=(a:number,b:number)=>{
    for (let r=a+1;r<b;r++) for (const j of columns) {
      const t=(s[r]-s[a])/(s[b]-s[a] || 1);
      // Where lanes open their lines bend. A hundredth of a lane is four centimetres.
      if (split && [0,1].some(k=>Math.abs(split[2*r+k]-split[2*a+k]-t*(split[2*b+k]-split[2*a+k]))>.01)) return false;
      let off=0;
      for (let k=0;k<3;k++) { const c=3*j+k; off+=(p[r*stride+c]-p[a*stride+c]-t*(p[b*stride+c]-p[a*stride+c]))**2; }
      if (off>SAG**2) return false;
    }
    return true;
  };
  for (let r=first+1;r<end;r++) {
    const from=kept.at(-1)!;
    if (r===end-1) kept.push(r);
    else if (s[r+1]-s[from]>REACH || !fits(from,r+1)) kept.push(r);
  }
  return kept;
}

/** The painted lines of the road, one part per colour. The line of the middle parts the two directions. Lines between lanes of one direction are dashed.
 * lap: the road has no ends, so the dashes come out even. gone: the sections that are not drawn. split: the lanes in each row, see roadMesh. Pure. */
export function lineStrips({position:p,normal:n,stations:s,ends,split,facets}:{position:Float32Array;normal:Float32Array;stations:Float32Array;ends:readonly number[];split?:Float32Array;facets?:RoadFaces},
                           {edge,centre,edgeColour,centreColour}:RoadLines,lap=false,gone?:readonly boolean[]):Part[] {
  const stride=3*(STRIPS+1),length=s.length ? s[s.length-1] : 0;
  const lists=new Map<RoadLines["edgeColour"],{position:number[];normal:number[];indices:number[]}>();
  /** One row across a line, from a to b metres off a place across the road (0 at its left edge, 1 at its right one), at a share t between two rows. */
  function row(out:{position:number[];normal:number[]},i:number,j:number,t:number,place:number,a:number,b:number) {
    const at=(data:Float32Array,column:number,k:number)=>data[i*stride+3*column+k]*(1-t)+data[j*stride+3*column+k]*t;
    const wide=Math.hypot(at(p,STRIPS,0)-at(p,0,0),at(p,STRIPS,2)-at(p,0,2)) || 1;
    for (const v of [a,b]) {
      const u=Math.max(0,Math.min(STRIPS-1e-6,((place*wide+v)/wide)*STRIPS)),c=Math.floor(u),f=u-c;
      const up=[0,1,2].map(k=>at(n,c,k)*(1-f)+at(n,c+1,k)*f),size=Math.hypot(...up) || 1;
      for (let k=0;k<3;k++) {
        out.position.push(at(p,c,k)*(1-f)+at(p,c+1,k)*f+up[k]/size*LIFT);
        out.normal.push(up[k]/size);
      }
    }
  }
  const sections=facets ? [] : ends.map((end,k)=>({end,first:k ? ends[k-1] : 0,gone:gone?.[k]})).filter(q=>!q.gone && q.end-q.first>1).map(q=>needed(p,q.first,q.end,s,split));
  /** Where the line beside lane k ahead of the middle lies between both edges of a row. Below zero and above one it is not on the road. */
  const between=(k:number)=>(i:number,j:number,t:number)=>{
    if (!split) return (1+k)/2;
    const [left,all]=[0,1].map(q=>split[2*i+q]*(1-t)+split[2*j+q]*t);
    return (left+k)/all;
  };
  const inside=(place:number,row:number)=>{ const off=Math.min(place,1-place)*rowWidth(p,row); return off>INSET+2*LINE; };
  const shows=(k:number|undefined,i:number)=>k!==0 || !split || parted([split[2*i],split[2*i+1]]);
  function lay(colour:RoadLines["edgeColour"],at:number|ReturnType<typeof between>,a:number,b:number,dash?:readonly [number,number],k?:number) {
    if (!lists.has(colour)) lists.set(colour,{position:[],normal:[],indices:[]});
    const out=lists.get(colour)!,period=dash && (lap ? length/Math.max(1,Math.round(length/dash[1])) : dash[1]),on=dash && period!*dash[0]/dash[1];
    if (facets) return paintLine(out,facets,{side:typeof at==="number" ? at : undefined,lane:k ?? 0,a,b,period,on,clearance:INSET+2*LINE,lift:LIFT},gone);
    for (const rows of sections) {
      let open=false;
      const put=(i:number,j:number,t:number)=>{
        const k=out.position.length/3;
        row(out,i,j,t,typeof at==="number" ? at : at(i,j,t),a,b);
        if (open) out.indices.push(k-2,k-1,k,k,k-1,k+1);
        open=true;
      };
      for (let r=1;r<rows.length;r++) {
        const [i,j]=[rows[r-1],rows[r]],from=s[i],to=s[j],span=to-from;
        if (span<=0) continue;
        // A lane that opens at the edge gets its line as soon as that is clear of the one along the edge.
        if (typeof at!=="number" && !(shows(k,i) && shows(k,j) && inside(at(i,j,0),i) && inside(at(i,j,1),j))) { open=false; continue; }
        if (!period) { if (!open) put(i,j,0); put(i,j,1); continue; }
        for (let q=Math.floor(from/period);q*period<to;q++) {
          const start=Math.max(from,q*period),stop=Math.min(to,q*period+on!);
          if (stop-start<1e-4) continue;
          // A dash that began before this row goes on.
          if (start>from || !open) { open=false; put(i,j,(start-from)/span); }
          put(i,j,(stop-from)/span);
          if (stop<to) open=false;
        }
      }
    }
  }
  if (edge!=="none") for (const side of [0,1]) {
    const dash=edge==="dashed" ? DASH.edge : undefined;
    if (!side) lay(edgeColour,side,INSET,INSET+LINE,dash);
    else lay(edgeColour,side,-INSET-LINE,-INSET,dash);
  }
  let most=1;
  if (split) for (let r=0;r<split.length;r+=2) most=Math.max(most,split[r],split[r+1]-split[r]);
  if (centre!=="none") for (let k=1-Math.ceil(most);k<most;k++) {
    const place=between(k);
    if (k) lay(edgeColour,place,-LINE/2,LINE/2,DASH.lane,k);
    else if (centre==="double") for (const a of [-APART/2-LINE,APART/2]) lay(centreColour,place,a,a+LINE,undefined,k);
    else lay(centreColour,place,-LINE/2,LINE/2,centre==="dashed" ? DASH.centre : undefined,k);
  }
  return [...lists].filter(([,q])=>q.indices.length).map(([colour,{position,normal,indices}])=>({position:Float32Array.from(position),normal:Float32Array.from(normal),
    indices:Uint32Array.from(indices),uv:new Float32Array(position.length/3*2),material:paints[colour]}));
}
