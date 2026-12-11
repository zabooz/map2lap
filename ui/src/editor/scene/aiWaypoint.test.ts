import {expect, test} from "bun:test";
import type {StitchEdit} from "../state/edits";
import type {MoveGuide, Row} from "./aiGuide";
import {waypointSection} from "./aiWaypoint";

function guide(path: number[][]): MoveGuide {
  let m = 0;
  const rows = path.map(([x,z],i) => {
    if (i) m += Math.hypot(x-path[i-1][0],z-path[i-1][1]);
    return [x,0,z,m,0,-1,3,3,0] as Row;
  });
  return {rows,path,origin:[0,0],key:"route",length:m,closed:false,errors:{},tail:[]};
}

test("one pin on a reversed stitch bypasses the whole mapped detour in driving order", () => {
  const route=guide([[-50,0],[-30,0],[-20,0],[-10,0],[-8,10],[0,16],[8,10],[10,0],[20,0],[30,0],[50,0]]);
  const rows: [number,number][] = [[20,0],[10,0],[5,1],[0,1],[-5,1],[-10,0],[-20,0]];
  const stitch: StitchEdit = {id:"s",road_ids:[],rows,width:[6,6],marks:[],heights:rows.map(()=>[0,0,0])};
  const pin = [0,0,2];
  const result = waypointSection(route,pin,[stitch]);
  expect(result.start[3]).toBeLessThan(route.rows[3][3]+1);
  expect(result.end[3]).toBeGreaterThan(route.rows[7][3]-1);
  expect(result.points[result.pin]).toEqual(pin);
  expect(result.points.every(p=>Math.abs(p[2])<=2)).toBe(true);
  expect(result.points.map(p=>p[0])).toEqual(result.points.map(p=>p[0]).sort((a,b)=>a-b));
});

test("on ordinary roads a pin joins locally on both sides without using a stitch overhead", () => {
  const route=guide(Array.from({length:101},(_,i)=>[i,0]));
  const elevated: StitchEdit={id:"bridge",road_ids:[],rows:[[10,0],[90,0]],heights:[[9,9,9],[9,9,9]],width:[8,8],marks:[]};
  const result=waypointSection(route,[50,0,2],[elevated]);
  expect(result.start[3]).toBeGreaterThan(10);
  expect(result.start[3]).toBeLessThan(50);
  expect(result.end[3]).toBeGreaterThan(50);
  expect(result.end[3]).toBeLessThan(90);
  expect(result.points).toEqual([[50,0,2]]);
});

test("the waypoint click hits the stitched deck over the terrain under it", async () => {
  const {TrackView}=await import("./view");
  const THREE=await import("three");
  const camera=new THREE.PerspectiveCamera();
  camera.position.set(0,20,5); camera.lookAt(0,3,0); camera.updateMatrixWorld();
  const floor=(name:string,y:number) => {
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(50,50),new THREE.MeshBasicMaterial());
    mesh.name=name; mesh.rotation.x=-Math.PI/2; mesh.position.y=y; mesh.updateMatrixWorld(); return mesh;
  };
  const meshes=[floor("1ROAD_ground_1",0),floor("1ROAD_stitch_42",3),floor("nocol_stitch_skirt_43",4)];
  const view=Object.assign(Object.create(TrackView.prototype),{camera,picker:new THREE.Raycaster(),meshes});
  expect(view.aiGroundPoint(new THREE.Vector2())?.y).toBeCloseTo(3);
  meshes[1].visible=false;
  expect(view.aiGroundPoint(new THREE.Vector2())?.y).toBeCloseTo(0);
});

test("a stitch across a circuit timing gate cannot replace the rest of the lap", () => {
  const g=guide([[0,0],[4,0],[8,0],[20,0],[70,0],[70,60],[-30,60],[-30,0],[-8,0],[-4,0],[0,0]]);
  g.closed=true;
  const rows: [number,number][]=[[-8,0],[-4,1],[0,2],[4,1],[8,0]];
  const stitch: StitchEdit={id:"s",road_ids:[],rows,width:[6,6],marks:[],heights:rows.map(()=>[0])};
  const section=waypointSection(g,[4,0,1],[stitch]);
  expect(section.end[3]-section.start[3]).toBeLessThan(g.length/2);
});
