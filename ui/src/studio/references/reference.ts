import {clamp,curveAt,mul,plus,right,sectionAt,type Route,type Vec} from "../curves";
import {crossSection,splitAt,WIDTH,type Layout} from "../layout";
import {lanesAt,setLaneWidth} from "../lanes";
import type {Elevation} from "../profile";

export interface Pose {centre:Vec; position:Vec; direction:Vec; h:number; grade:number; bank:number}

/** A scale view two car lengths behind the reference, with a little headroom and the road in view. Pure. */
export function chaseView({x,y,h,direction,grade}:Vec & {h:number;direction:Vec;grade:number}) {
  const at=(d:number,rise:number)=>({x:x+d*direction.x,y:y+d*direction.y,h:h+d*grade+rise});
  const behind=at(-9,3.8);
  return {eye:{...behind,...plus(behind,mul(right(direction),-1.8))},aim:at(4,.75)};
}

/** Outside lane for the car, centre line for Street View alone. Positive bank falls to the right. Pure. */
export function pose(plan:Layout,road:Route,elevation:Elevation,s:number,left:boolean|null):Pose|null {
  if (!road.length) return null;
  const {i,t,position:centre}=sectionAt(road,s);
  if (plan.nodes[i].gap) return null;
  const {width,bank:degrees}=crossSection(plan,i,t), bank=degrees*Math.PI/180;
  const {direction}=curveAt(road.sections[i],t), {height,grade}=elevation.at(s);
  const across=left===null ? 0 : (left ? -1 : 1)*width*(1-1/splitAt(plan,i,t)[1])/2;
  const position=plus(centre,mul(right(direction),across));
  return {centre,position,direction,h:height-across*Math.tan(bank),grade,bank};
}

/** Pull either road edge outward by delta metres, to the nearest 10 cm of full width. Pure. */
export function resizeRoad(plan:Layout,index:number,width:number,delta:number) {
  const place={section:index}, total=clamp(Math.round((width+2*delta)*10)/10,...WIDTH);
  return setLaneWidth(plan,total/lanesAt(plan,place),place);
}
