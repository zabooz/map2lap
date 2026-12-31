import {expect, test} from "bun:test";
import {Box3, Mesh, Vector3} from "three";
import {referenceCar} from "../../editor/scene/referenceCar";
import {add,blank,patchSection,trace} from "../layout";
import {setLanes} from "../lanes";
import {profile} from "../profile";
import {chaseView,pose,resizeRoad} from "./reference";

test("the car sits on the driving lane, following the height, grade and bank, on either side",()=>{
  const base=add({...blank(),width:8},[{x:0,y:0},{x:100,y:0}]);
  const plan=patchSection({...base,levels:[{node:1,t:0,h:0},{node:2,t:0,h:10}]},0,{bank:10});
  const road=trace(plan), elevation=profile(plan,road);
  const a=pose(plan,road,elevation,50,false)!, b=pose(plan,road,elevation,50,true)!;
  expect(a.centre.x).toBeCloseTo(50);
  expect(a.position.y).toBeCloseTo(2);
  expect(b.position.y).toBeCloseTo(-2);
  expect(a.grade).toBeCloseTo(.1);
  expect(a.h).toBeCloseTo(5-2*Math.tan(Math.PI/18));
  expect(b.h).toBeCloseTo(5+2*Math.tan(Math.PI/18));
  expect(pose(setLanes(plan,1),road,elevation,50,false)?.position.y).toBeCloseTo(0);
  const street=pose(plan,road,elevation,50,null)!;
  expect(street.position).toEqual(street.centre);
  expect(street.h).toBeCloseTo(5);
  expect(pose(blank(),trace(blank()),elevation,10,true)).toBeNull();
});

test("the preview mesh has the same 4.5 x 1.8 metre footprint as the plan and pitches uphill",()=>{
  const car=referenceCar();
  const bounds=new Box3().setFromObject(car.group), size=bounds.getSize(new Vector3());
  expect(size.x).toBeCloseTo(4.5,2);
  expect(size.z).toBeCloseTo(1.8,2);
  expect(bounds.min.y).toBeCloseTo(0,2);
  const shadow=car.group.children.find(o=>o instanceof Mesh && o.material.transparent);
  expect(shadow).toBeDefined();
  const contact=new Box3().setFromObject(shadow!);
  expect(contact.max.y).toBeLessThan(.03);
  expect(contact.min.x).toBeLessThan(-1.4);
  expect(contact.max.x).toBeGreaterThan(1.4);
  car.place({h:40,grade:.1,bank:0,position:{x:1,y:2},direction:{x:0,y:-1},centre:{x:1,y:2}});
  const front=car.group.localToWorld(new Vector3(2,0,0));
  expect(front.x).toBeCloseTo(1);
  expect(front.z).toBeLessThan(1);
  expect(front.y).toBeGreaterThan(40.15);
  car.dispose();
});

test("a width grip changes the selected section symmetrically and respects the layout limits",()=>{
  const plan=add({...blank(),width:7},[{x:0,y:0},{x:100,y:0}]);
  expect(resizeRoad(plan,0,7,1).nodes[0].width).toBe(9);
  expect(resizeRoad(plan,0,7,-9).nodes[0].width).toBe(3);
  expect(resizeRoad(plan,0,7,20).nodes[1].width).toBe(40);
});

test("centring a reference in 3D looks down the road from behind the car, even on a climb",()=>{
  const view=chaseView({x:12,y:10,h:50,direction:{x:1,y:0},grade:.12});
  expect(view.eye.x).toBeLessThan(9);
  // The slight offset shows a flank as well as both edges of the lane.
  expect(Math.abs(view.eye.y-10)).toBeGreaterThan(1);
  expect(Math.abs(view.eye.y-10)).toBeLessThan(3);
  expect(view.eye.h).toBeGreaterThan(50);
  expect(view.aim.x).toBeGreaterThan(12);
  expect(view.aim.h).toBeGreaterThan(50);
});
