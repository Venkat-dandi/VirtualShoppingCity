import {ambientView} from "./ambientView.js";
import React, {useMemo, useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {Color, DynamicDrawUsage, Object3D} from "three";
import {avenues, blocks, crossStreets} from "./cityExpansion.js";
import {harborAvenues, harborStreets, harborHalfWidth} from "./harbor.js";
import {advancePedestrian, createPedestrianState} from "./pedestrianRoute.js";

// These short stretches keep shoppers on the pavement between crossings.
const paths = [
  [-34, 5.2, -17, 5.2], [-17, 14.7, -33, 14.7],
  [5, 15.5, 14, 15.5], [20.8, 14.6, 39, 14.6],
  [14.1, -4, 14.1, 4], [20.4, 16, 20.4, 28],
  [-86, 4.3, -72, 4.3], [-65, 4.2, -50, 4.2],
  [-50, 15.7, -66, 15.7], [-73, 15.7, -87, 15.7],
];
for (const {row, col, activity} of blocks) {
  // The existing town-square pedestrians already patrol the activity blocks.
  if (activity) continue;
  const z = crossStreets[row] - 3.45;
  paths.push([avenues[col]+4.5, z, avenues[col+1]-4.5, z]);
}

const chats = [
  [-25, 15.95], [36, 4.7], [-78, 2.5], [-55, 17.4],
  [-16, -33.65], [5, -58.65], [26, -83.65],
];
const setback = harborHalfWidth+1.2;
for (let row=0; row<harborStreets.length-1; row++) {
  const top=harborStreets[row]+setback, bottom=harborStreets[row+1]-setback;
  for (let i=0; i<harborAvenues.length-1; i++) {
    const left = harborAvenues[i]+setback, right = harborAvenues[i+1]-setback;
    paths.push([left,top+1.3,left,bottom-1.3], [left+1,bottom,right-1,bottom]);
    chats.push([right,(top+bottom)/2,true]);
  }
}
paths.push([-32,153,-12,153], [-9,153,14,153], [16,153,39,153]);
chats.push([-22,151.8], [12,151.8], [31,151.8]);

const palette = shades => shades.map(value=>new Color(value));
const coats = palette(["#ab4d40","#448278","#e1a748","#6c628f","#d58972","#577690","#77934c","#e7d3a3"]);
const skin = palette(["#955c3b","#cc926d","#744730","#edae85","#ad6e4a"]);
const hair = palette(["#382c28","#683a26","#2a2426","#49302a","#9b7952"]);
const trousers = palette(["#344458","#4c4043","#927962","#324d46"]);
const shoes = new Color("#392d2e"), cream = new Color("#fff0cc");

function makeCrowd() {
  const people = [];
  function add(state) {
    const id = people.length;
    people.push({
      state, phase:id*2.4, height:.91+(id*7%15)*.01, style:id%4,
      coat:coats[(id*5)%coats.length], skin:skin[id%skin.length],
      hair:hair[(id*3)%hair.length], pants:trousers[(id+Math.floor(id/4))%4],
    });
  }
  paths.forEach(([x,z,endX,endZ],i)=>{
    const speed = .95 + (i*7%11)*.055;
    const duration = Math.hypot(endX-x,endZ-z)/speed;
    add(createPedestrianState({
      from:[x,z],to:[endX,endZ],speed,pause:1.2+i%4*.45,turn:.85,
      offset:duration*((i*13+5)%19)/19,
    }));
  });
  for (const [x,z,vertical] of chats) {
    for (const side of [-1,1]) {
      const heading = vertical ? (side===1 ? 0 : Math.PI) : side*Math.PI/2;
      add({x:x+Math.sin(heading)*.56,z:z+Math.cos(heading)*.56,heading,speed:0});
    }
  }
  return people;
}

// One set of scratch transforms serves every joint. Only the populated prefix
// of each instance buffer is uploaded, including when the visible crowd shrinks.
function makeBatch() {
  const root = new Object3D(), joint = new Object3D();
  function part(mesh,color,x,y,z,w,h,d,angle=0) {
    joint.position.set(x,y,z);
    joint.scale.set(w,h,d);
    joint.rotation.x=angle;
    joint.updateMatrix();
    joint.matrix.premultiply(root.matrix);
    const index=mesh.count++;
    mesh.setMatrixAt(index,joint.matrix);
    if (color) mesh.setColorAt(index,color);
  }
  return {root,part};
}

function upload(buffer,count) {
  if (!buffer || !count) return;
  buffer.setUsage(DynamicDrawUsage);
  buffer.clearUpdateRanges();
  buffer.addUpdateRange(0,count*buffer.itemSize);
  buffer.needsUpdate=true;
}

export default function StreetCrowd({poseRef,district,visible}) {
  const people=useMemo(makeCrowd,[]);
  const {root,part}=useMemo(makeBatch,[]);
  const boxes=useRef(null), heads=useRef(null), shadows=useRef(null);
  const elapsed=useRef(1/32);
  const view=useMemo(ambientView,[]);
  useFrame(({clock,camera},delta)=>{
    if (!visible || !district.current?.visible) return;
    elapsed.current+=delta;
    if (elapsed.current<1/32) return;
    const dt=Math.min(.15,elapsed.current);
    elapsed.current=0;
    view.update(camera);
    const player=poseRef.current;
    const box=boxes.current, ball=heads.current, shade=shadows.current;
    box.count=ball.count=shade.count=0;
    for (const person of people) {
      const {state,style,height,coat,pants,skin,hair}=person;
      const distanceSq=(player.x-state.x)**2+(player.z-state.z)**2;
      if (distanceSq>48*48) continue;
      if (state.route) advancePedestrian(state,dt,player);
      const time=clock.elapsedTime+person.phase;
      person.phase+=dt*state.speed*4.2;
      if(!view.sees(state.x,state.z,3))continue;
      const swing=Math.sin(person.phase)*state.speed*.32;
      const talking=!state.route;
      const nod=talking ? .1*Math.sin(time*1.8) : 0;
      const lift=.006*Math.sin(time*2)+Math.abs(swing)*.042;
      root.position.set(state.x,state.x < -46 ? .126 : .10,state.z);
      root.rotation.y=state.heading+nod;
      root.scale.setScalar(height);
      root.updateMatrix();
      part(shade,null,0,.008,0,.33,.23,1,-Math.PI/2);
      part(box,coat,0,.98+lift,0,.44,.58,.29);
      part(ball,skin,0,1.47+lift,-.02,.40,.45,.39,nod);
      part(ball,hair,0,1.59+lift,.015,.435,.285,.43);
      const close=distanceSq<26*26;
      for (let side=-1;side<=1;side+=2) {
        const leg=side*swing;
        const arm=talking && side===1 ? .58+.27*Math.sin(time*2.5) : -leg;
        const footZ=-.63*Math.sin(leg);
        part(box,pants,.112*side,(close ? .4 : .36)+lift,footZ*.5,.19,close ? .65 : .72,.22,leg);
        part(box,coat,.28*side,1.15+lift-.18*Math.cos(arm),-.18*Math.sin(arm),.135,.4,.22,arm);
        if (!close) continue;
        part(box,style===0?cream:shoes,.112*side,.055+lift,footZ-.04,.19,.11,.29,leg);
        part(box,skin,.28*side,1.15+lift-.46*Math.cos(arm),-.46*Math.sin(arm),.12,.23,.155,arm);
        part(box,shoes,side*.076,1.47+lift,-.204,.027,.032,.026);
      }
      if (!close) continue;
      if (style===0) {
        part(ball,cream,0,1.65+lift,0,.46,.22,.46);
        part(box,cream,0,1.61+lift,-.21,.33,.035,.2);
      } else if (style===1) {
        part(ball,hair,0,1.62+lift,.21,.24,.25,.24);
      } else if (style===2) {
        part(box,cream,0,1.04+lift,.19,.32,.39,.18);
        part(box,pants,0,1.01+lift,.29,.24,.13,.055);
      } else {
        part(box,cream,0,1.21+lift,0,.46,.065,.31);
      }
    }
    for(const mesh of [box,ball,shade]){
      upload(mesh.instanceMatrix,mesh.count);
      upload(mesh.instanceColor,mesh.count);
    }
  });
  return <group name="Street life" visible={visible}>
    <instancedMesh ref={boxes} args={[undefined,undefined,people.length*13]} frustumCulled={false}>
      <boxGeometry/><meshLambertMaterial/>
    </instancedMesh>
    <instancedMesh ref={heads} args={[undefined,undefined,people.length*3]} frustumCulled={false}>
      <icosahedronGeometry args={[.5,1]}/><meshLambertMaterial/>
    </instancedMesh>
    <instancedMesh ref={shadows} args={[undefined,undefined,people.length]} frustumCulled={false}>
      <circleGeometry args={[1,10]}/><meshBasicMaterial color="#332e26" transparent opacity={.19} depthWrite={false}/>
    </instancedMesh>
  </group>;
}
