import * as THREE from "three";
import type {Pose} from "../../studio/references/reference";

/** A 4.5 m × 1.8 m hatchback in metres, nose along +x. Preview only, outside the terrain and picking trees. */
export function referenceCar() {
  const group=new THREE.Group(), paint=0xff9d16, dark=0x17232b, glass=0x254556;
  const positions:number[]=[], colours:number[]=[];
  type Point=[number,number,number];
  const face=(colour:number,a:Point,b:Point,c:Point,d:Point)=>{
    const tint=new THREE.Color(colour);
    for (const p of [a,b,c,a,c,d]) { positions.push(...p); colours.push(tint.r,tint.g,tint.b); }
  };
  // Each cross section gives longitudinal position, half-width at waist and roof, sill and roof height.
  const body=(colour:number,rows:[number,number,number,number,number][])=>{
    let last:Point[]=[];
    for (const [x,w,v,y,h] of rows) {
      const row:Point[]=[[x,y,-w],[x,y,w],[x,h,v],[x,h,-v]];
      if (!last.length) face(colour,row[0],row[3],row[2],row[1]);
      else row.forEach((p,i)=>face(colour,last[i],last[(i+1)%4],row[(i+1)%4],p));
      last=row;
    }
    face(colour,last[0],last[1],last[2],last[3]);
  };
  body(dark,[[-2.23,.66,.74,.24,.35],[-2.08,.72,.83,.17,.34],[2.08,.72,.83,.17,.34],[2.24,.67,.73,.23,.35]]);
  body(paint,[[-2.25,.73,.72,.32,.78],[-2.17,.82,.81,.29,.86],[-1.99,.86,.82,.26,.92],[-1.42,.87,.84,.23,.96],
    [.99,.87,.84,.23,.85],[1.84,.86,.82,.24,.79],[2.16,.81,.78,.27,.68],[2.25,.73,.71,.32,.61]]);
  body(glass,[[-1.96,.79,.78,.89,.94],[-1.18,.83,.65,.9,1.39],[-.4,.84,.66,.87,1.43],
    [.39,.83,.65,.84,1.39],[1.19,.8,.8,.82,.85]]);
  body(paint,[[-1.35,.67,.64,1.345,1.4],[-.57,.69,.66,1.4,1.47],[.42,.67,.64,1.37,1.42]]);
  body(dark,[[-1.43,.67,.67,1.335,1.36],[-1.16,.68,.65,1.36,1.395]]);
  const rear=(tint:number,x:number,low:number,high:number,w:number)=>{
    face(tint,[x,low,-w],[x,low,w],[x,high,w],[x,high,-w]);
  };
  rear(0xff3722,-1.431,1.338,1.36,.26);
  rear(dark,-2.251,.6,.75,.72);
  rear(0x30363b,-2.251,.39,.56,.295);
  rear(0xe4e9e9,-2.252,.42,.535,.26);
  rear(0x1e333e,-2.252,.63,.715,.08);
  rear(0xddd9c3,-2.253,.65,.695,.05);
  for (const side of [-1,1]) {
    const z=(v:number)=>v*side;
    face(paint,[-1.98,.92,z(.73)],[-1.98,.92,z(.8)],[-1.2,1.39,z(.67)],[-1.2,1.39,z(.61)]);
    face(paint,[-1.98,.92,z(.8)],[-1.41,.94,z(.835)],[-1.05,1.4,z(.67)],[-1.2,1.39,z(.67)]);
    face(dark,[-.39,.9,z(.85)],[-.28,.9,z(.85)],[-.28,1.44,z(.67)],[-.39,1.44,z(.67)]);
    face(paint,[.37,1.41,z(.66)],[.44,1.41,z(.66)],[1.22,.84,z(.82)],[1.09,.84,z(.82)]);
    face(0xfffbe0,[2.251,.55,z(.36)],[2.251,.55,z(.71)],[2.12,.7,z(.74)],[2.14,.695,z(.38)]);
    face(0xa61b20,[-2.252,.61,z(.3)],[-2.252,.61,z(.72)],[-2.252,.74,z(.72)],[-2.252,.74,z(.22)]);
    face(0xff4332,[-2.254,.68,z(.32)],[-2.254,.65,z(.72)],[-2.254,.735,z(.72)],[-2.254,.735,z(.25)]);
    face(0xe62514,[-2.252,.61,z(.72)],[-2.16,.65,z(.83)],[-2.11,.78,z(.83)],[-2.252,.74,z(.72)]);
    face(0xc23219,[-2.251,.36,z(.5)],[-2.251,.36,z(.67)],[-2.251,.39,z(.67)],[-2.251,.39,z(.5)]);
    face(dark,[-1,.22,z(.875)],[1,.22,z(.875)],[.86,.28,z(.875)],[-.86,.28,z(.875)]);
    for (const x of [-1.4,1.4]) {
      const wheel=(radius:number,depth:number,offset:number,colour:number)=>{
        const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,depth,20),new THREE.MeshStandardMaterial({color:colour}));
        mesh.rotation.x=Math.PI/2;
        mesh.position.set(x,.335,z(offset));
        group.add(mesh);
      };
      wheel(.335,.22,.78,0x14191c);
      wheel(.21,.02,.89,0xb6c4ce);
      wheel(.12,.022,.89,0x33404a);
    }
  }
  face(dark,[2.251,.34,-.53],[2.251,.34,.53],[2.251,.52,.45],[2.251,.52,-.45]);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colours,3));
  geometry.computeVertexNormals();
  group.add(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide})));
  // Fade a contact shadow at the car's footprint. No shadow map or texture download for a measuring aid.
  const patch=new THREE.PlaneGeometry(4.5,1.8,12,8), rgba:number[]=[];
  const uv=patch.getAttribute("uv");
  for (let i=0;i<uv.count;i++) {
    const edge=Math.max(Math.abs(2*uv.getX(i)-1),Math.abs(2*uv.getY(i)-1));
    rgba.push(0,0,0,.68*(1-edge**5));
  }
  patch.setAttribute("color",new THREE.Float32BufferAttribute(rgba,4));
  const shadow=new THREE.Mesh(patch,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.005;
  group.add(shadow);
  return {group,place({position,direction,h,grade,bank}:Pose) {
    const forward=new THREE.Vector3(direction.x,grade,direction.y).normalize();
    const right=new THREE.Vector3(-direction.y,-Math.tan(bank),direction.x);
    const up=right.clone().cross(forward).normalize();
    group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(forward,up,forward.clone().cross(up)));
    group.position.set(position.x,h+.02,position.y);
  },dispose() {
    group.removeFromParent();
    for (const part of group.children) if (part instanceof THREE.Mesh) {
      part.geometry.dispose();
      part.material.dispose();
    }
  }};
}
