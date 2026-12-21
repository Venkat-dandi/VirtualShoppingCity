import React, {useEffect, useMemo} from "react";
import {CuboidCollider, CylinderCollider, RigidBody} from "@react-three/rapier";
import {CanvasTexture, SRGBColorSpace} from "three";
import {Batch} from "./MarketStreet.jsx";
import {Sign} from "./StreetShop.jsx";
import {testDrivePark} from "./testDrivePark.js";

const {radius,roadStart,roadEnd,roadHalfWidth}=testDrivePark;
const roadMid=(roadStart+roadEnd)/2, roadLength=roadEnd-roadStart;
const fullCircle=2*Math.PI;
const paint="#efe7c8", orange="#d97848", green="#377a76";

// Paint in ground metres. All striping, training lines and stencils use one draw call.
function circuitSurface(){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=2048;
  const c=canvas.getContext("2d"), scale=canvas.width/(radius*2);
  c.scale(scale,scale);c.translate(radius,radius);
  c.fillStyle="#555e60";c.fillRect(-radius,-radius,2*radius,2*radius);
  function arc(r,start,end,width,color,dash=[]){
    c.beginPath();c.setLineDash(dash);c.lineWidth=width;c.strokeStyle=color;
    c.arc(0,0,r,start,end);c.stroke();c.setLineDash([]);
  }
  // The apron and loop blend across the full west-side entry, including both lanes.
  c.fillStyle="#697476";c.beginPath();c.arc(0,0,26,0,fullCircle);c.fill();
  const open=.25;
  for(const r of [26,41.2]){
    arc(r,Math.PI+open,3*Math.PI-open,.16,paint);
  }
  arc(33.6,Math.PI+open,3*Math.PI-open,.15,paint,[3.2,3.2]);
  for(let i=0;i<96;i++){
    const a=i*fullCircle/96;
    if(Math.abs(a-Math.PI)<open+.03) continue;
    arc(41.75,a,a+fullCircle/96,.48,i%2?paint:orange);
  }
  // A rolling-start checker spans both lanes. The grids leave the lane centres clear.
  for(let col=0;col<3;col++)for(let row=0;row<20;row++){
    c.fillStyle=(col+row)%2?"#273437":paint;c.fillRect(4+col*.7,-40.5+row*.7,.71,.71);
  }
  for(let row=0;row<2;row++)for(let i=0;i<4;i++){
    const a=4.01+i*.17+row*.045, r=29.7+row*7.3;
    c.save();c.translate(r*Math.cos(a),r*Math.sin(a));c.rotate(a+Math.PI/2);
    c.strokeStyle=paint;c.lineWidth=.14;c.strokeRect(-1.6,-1.08,3.2,2.16);
    c.restore();
  }
  // Two smooth loops cross on the open skid pad. The line is a driving cue.
  c.strokeStyle="#8dbab0";c.lineWidth=.23;c.setLineDash([1.1,.62]);
  c.beginPath();
  for(let i=0;i<=180;i++){
    const t=i*fullCircle/180,x=16*Math.sin(t),z=6*Math.sin(2*t);
    if(i===0)c.moveTo(x,z);else c.lineTo(x,z);
  }
  c.stroke();c.setLineDash([]);
  // Soft rubber traces sit below the markings and catch the eye at road level.
  arc(36.2,3.85,5.13,.23,"#495455");arc(37.65,3.85,5.13,.2,"#495455");
  arc(30.2,.32,1.37,.18,"#4d5758");arc(31.58,.32,1.37,.17,"#4d5758");
  c.fillStyle=paint;c.textAlign="center";c.textBaseline="middle";
  c.font="bold 1.9px Arial, sans-serif";c.fillText("EASTBANK",0,13);
  c.font="bold .9px Arial, sans-serif";c.fillText("MOTOR PARK",0,14.9);
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

function surroundings(){
  const boxes=[],posts=[],trees=[];
  function add(parts,x,y,z,w,h,d,color,angle=0){
    parts.push({position:[x,y,z],scale:[w,h,d],color,angle});
  }
  // Physical scenery stays outside the test area. Drivers can cross the entire apron.
  for(let i=0;i<10;i++){
    const a=i*fullCircle/10;
    if(i===5)continue;
    const x=43.5*Math.cos(a),z=43.5*Math.sin(a);
    add(posts,x,3.35,z,.17,6.5,.17,"#4b5a5c");
    add(boxes,x,6.67,z,1.8,.28,.74,"#344548",-a);
    add(boxes,x,6.50,z,1.58,.065,.64,"#fff1c1",-a);
  }
  // Open spectator stands on the far arc, with a cantilevered roof and low bench rows.
  for(const a of [-.30,0,.30]){
    const ca=Math.cos(a),sa=Math.sin(a);
    function stand(distance,y,tangent,w,h,d,color){
      add(boxes,distance*ca-tangent*sa,y,distance*sa+tangent*ca,w,h,d,color,-a);
    }
    for(let row=0;row<3;row++){
      stand(43.3+row*.78,.15+row*.24,0,.84,.3+row*.48,9.6,"#a5a89b");
      stand(43.47+row*.78,.36+row*.48,0,.42,.15,9.35,row%2?"#bd7454":green);
    }
    for(const t of [-4.25,4.25])stand(45.3,2.3,t,.14,4.4,.14,"#4b5a59");
    stand(44.4,4.55,0,3.7,.17,10.3,green);
    stand(42.6,4.50,0,.12,.35,10.3,orange);
  }
  for(let i=0;i<26;i++){
    const a=i*fullCircle/26;
    if(Math.abs(a-Math.PI)<.32 || Math.cos(a)>.88)continue;
    const r=45+(i%3)*.9,x=r*Math.cos(a),z=r*Math.sin(a),h=3.7+(i%4)*.26;
    add(posts,x,1.54,z,.30,3.08,.30,"#776956");
    add(trees,x,h,z,1.65,2.20,1.62,i%2?"#72957c":"#7d986a",i);
    add(trees,x+.33,h+1.14,z,1.14,1.64,1.1,"#8daa83",i);
  }
  return {boxes,posts,trees};
}

export default function TestDrivePark(){
  const texture=useMemo(circuitSurface,[]), parts=useMemo(surroundings,[]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  const {x,z}=testDrivePark;
  return <group name="Eastbank Motor Park">
    <group position={[x,0,z]}>
      <mesh position-y={.055} rotation-x={-Math.PI/2} receiveShadow>
        <circleGeometry args={[49,128]}/><meshStandardMaterial color="#9da981" roughness={.98}/>
      </mesh>
      <mesh name="Driving loop and figure eight" rotation-x={-Math.PI/2} position-y={.107} receiveShadow>
        <circleGeometry args={[radius,128]}/><meshStandardMaterial map={texture} roughness={.95}/>
      </mesh>
      <Batch parts={parts.boxes}><boxGeometry/></Batch>
      <Batch parts={parts.posts}><cylinderGeometry args={[.5,.5,1,8]}/></Batch>
      <Batch parts={parts.trees}><icosahedronGeometry args={[1,0]}/></Batch>
    </group>
    <mesh position={[roadMid,.103,z]} rotation-x={-Math.PI/2} receiveShadow>
      <planeGeometry args={[roadLength,roadHalfWidth*2]}/><meshStandardMaterial color="#555e60" roughness={.95}/>
    </mesh>
    {[4.25,15.75].map(edge=><mesh key={edge} position={[45.9,.106,edge]} rotation-x={-Math.PI/2}>
      <planeGeometry args={[11.8,.16]}/><meshStandardMaterial color={paint}/>
    </mesh>)}
    {/* A clear-span entrance gantry is visible from Market Street. */}
    <group position={[50,0,10]} rotation-y={-Math.PI/2}>
      {[-6.5,6.5].map(side=><mesh key={side} castShadow position={[side,2.85,0]}>
        <boxGeometry args={[.26,5.5,.4]}/><meshStandardMaterial color={green}/>
      </mesh>)}
      <mesh position={[0,5.46,0]} castShadow><boxGeometry args={[13.44,1.03,.42]}/><meshStandardMaterial color="#284e4f"/></mesh>
      <mesh position={[0,4.99,.01]}><boxGeometry args={[13.44,.11,.44]}/><meshStandardMaterial color={orange}/></mesh>
      <Sign text="EASTBANK MOTOR PARK" position={[0,5.49,.222]} width={10.9} height={.76}/>
    </group>
    <RigidBody type="fixed" colliders={false}>
      <CylinderCollider args={[.25,49]} position={[x,-.15,z]}/>
      <CuboidCollider args={[roadLength/2,.25,roadHalfWidth]} position={[roadMid,-.15,z]}/>
    </RigidBody>
  </group>;
}
