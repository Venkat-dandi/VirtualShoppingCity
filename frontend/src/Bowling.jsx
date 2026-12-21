import React,{useEffect,useMemo,useRef} from "react";
import {CanvasTexture,SRGBColorSpace} from "three";
import {RigidBody,CuboidCollider} from "@react-three/rapier";
import {useFrame} from "@react-three/fiber";
import BowlingHall from "./BowlingHall.jsx";
import BowlAction from "./BowlAction.jsx";
import {bowlShop,bowlOrigin} from "./bowlLayout.js";

// Shared lightbox artwork and an open, recessed portal in the ground-floor bay.
function frontage(){
  const canvas=document.createElement("canvas");canvas.width=1536;canvas.height=768;
  const c=canvas.getContext("2d");
  const aqua="#5cffee",amber="#ffbd60",ivory="#fffbe4";
  const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const bg=c.createLinearGradient(0,0,0,768);
  bg.addColorStop(0,"#0c1524");bg.addColorStop(.5,"#104052");bg.addColorStop(1,"#061225");
  box(0,0,1536,768,bg);
  const disk=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
  for(const right of [false,true]){
    c.save();if(right){c.translate(1536,0);c.scale(-1,1)}
    for(let i=0;i<4;i++){
      c.beginPath();c.moveTo(0,20+i*35);c.lineTo(125+i*31,92+i*32);c.lineTo(365+i*31,92+i*32);
      c.strokeStyle=i===2?amber:aqua;c.lineWidth=8;c.stroke();
    }
    for(let i=0;i<8;i++){
      c.save();c.translate(0,320+i*61);c.rotate(-.39);box(-30,0,490,18,i===2?amber:"#186473");c.restore();
    }
    for(const i of [-1,1,0]){
      c.save();c.translate(215+i*61,526-Math.abs(i)*24);c.rotate(.45*i);
      const shape=new Path2D("M -22 0 C -63 -85 -5 -99 -15 -170 C -43 -239 43 -239 15 -170 C 5 -99 63 -85 22 0 Z");
      c.fillStyle=ivory;c.fill(shape);c.clip();
      for(const y of [-168,-150])box(-28,y,56,10,"#e66040");
      c.restore();
    }
    const marble=c.createRadialGradient(139,472,5,166,515,100);
    marble.addColorStop(0,ivory);marble.addColorStop(.3,aqua);marble.addColorStop(1,"#036376");
    disk(167,514,100,marble);
    for(const [x,y] of [[181,453],[211,470],[175,490]])disk(x,y,10,"#0a2338");
    box(407,266,10,502,aqua);box(14,265,6,502,amber);
    c.restore();
  }
  box(0,245,1536,8,aqua);box(0,12,1536,6,amber);
  c.textAlign="center";c.fillStyle=ivory;c.font="italic 900 132px Arial";
  c.shadowColor="#00d1bd";c.shadowBlur=19;c.fillText("TIDE LANES",768,153);
  c.shadowBlur=0;c.font="bold 38px Arial";c.fillStyle=amber;
  c.fillText("T E N - P I N    /    B O W L I N G",768,219);
  c.fillText("PRACTICE",210,710);c.fillText("PLAY TOGETHER",1326,710);
  c.clearRect(440,272,656,496);
  const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;return t;
}
function Entrance(){
  const sign=useMemo(frontage,[]);
  useEffect(()=>()=>sign.dispose(),[sign]);
  return <group position={[bowlShop.x,.1,bowlShop.z]} rotation-y={bowlShop.angle}>
    <mesh position={[0,2.75,-2.7]}><boxGeometry args={[11.1,5.5,.15]}/><meshBasicMaterial color="#051823"/></mesh>
    <mesh position={[0,2.75,.13]}><planeGeometry args={[11,5.5]}/><meshBasicMaterial map={sign} alphaTest={.5} toneMapped={false}/></mesh>
    <RigidBody type="fixed" colliders={false}>
      {[-1,1].map(s=><CuboidCollider key={s} position={[4.52*s,2.75,-1.3]} args={[2.2,2.75,1.44]}/>)}
      <CuboidCollider position={[0,2.75,-2.7]} args={[5.55,2.75,.08]}/>
    </RigidBody>
    {[0,1,2,3].map(i=><group key={i} position-z={.15-i*.72}>
      {[-1,1].map(s=><mesh key={s} position={[2.28*s,1.75,0]}><boxGeometry args={[.075,3.5,.08]}/><meshBasicMaterial color={i%2?"#ffb14f":"#26faee"} toneMapped={false}/></mesh>)}
      <mesh position={[0,3.5,0]}><boxGeometry args={[4.6,.06,.09]}/><meshBasicMaterial color="#7fffee"/></mesh>
      <mesh position={[0,.022,.73]}><boxGeometry args={[4.55,.022,.055]}/><meshBasicMaterial color="#ffc55a"/></mesh>
    </group>)}
  </group>;
}
export default function Bowling({controls}){
  const root=useRef();
  useFrame(()=>{root.current.visible=!!controls.current.bowling});
  return <>
    <Entrance/>
    <renderBranch position={bowlOrigin} visible={false} ref={root}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[18,.12,17]} position={[0,-.12,-17]}/>
        <CuboidCollider args={[18,4,.08]} position={[0,4,-12]}/>
        {[-1,1].map(s=><React.Fragment key={s}>
          <CuboidCollider args={[.1,4,17]} position={[18*s,4,-17]}/>
          <CuboidCollider args={[8.28,4,.1]} position={[9.75*s,4,0]}/>
        </React.Fragment>)}
      </RigidBody>
      <BowlingHall controls={controls}/>
      <BowlAction controls={controls}/>
    </renderBranch>
  </>;
}
