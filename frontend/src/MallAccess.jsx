import React,{useLayoutEffect,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {RigidBody,CuboidCollider} from "@react-three/rapier";
import {Color,Object3D} from "three";
import {lifts,tilt,length,deck,liftSolids,beltSpeed} from "./mallAccess.js";
import {StaticSigns} from "./StreetShop.jsx";

const brass="#d6a464", rail="#183336", steel="#949e9d", mint="#8effca", red="#ff8869";
const parts=[],glass=[],signs=[],steps=[],directions=[];
const box=(x,y,z,w,h,d,color,a=0)=>parts.push({x,y,z,w,h,d,color,a});
const panel=(x,y,z,w,h,d,a=0)=>glass.push({x,y,z,w,h,d,color:"#84daca",a});
const pitch=.375;
for(const x of lifts){
  const front=x<0?-1:1;
  const height=x<0?1.55:6.7;
  const center=x-1.56;
  const offset=front*3.5;
  // Side-mounted wayfinding faces the main entrance and the atrium.
  box(center,height,offset,.08,.54,3.75,rail);
  directions.push({text:x<0?"←  UP   /   FOOD COURT":"DOWN   /   EXIT  →",
    position:[offset,height,-center+.043],width:3.48,height:.4,color:mint});
  // Each tread has its own contrasting safety nosing.
  for(let i=0;i<32;i++){
    steps.push({x,w:2.4,h:.21,d:pitch-.005,color:i%2?"#445253":"#374649"});
    steps.push({x,w:2.4,h:.014,d:.035,color:"#ffc348"});
  }
  box(x,2.87,0,2.62,.36,length,steel,tilt);
  panel(x,6.61,-7,3.1,1.04,.045);
  box(x,7.16,-7,3.2,.08,.085,brass);
  for(const side of [-1,1]){
    const sx=x+side*1.32;
    panel(x+side*1.54,6.61,0,.04,1.04,14);
    box(x+side*1.54,7.16,0,.085,.08,14,brass);
    box(x+side*1.54,6.11,0,.1,.09,14,steel);
    for(let z=-7;z<=7;z+=2)box(x+side*1.54,6.6,z,.06,1.08,.06,brass);
    box(sx,3.1,0,.24,.4,length,steel,tilt);
    box(sx,3.32,0,.23,.03,length,mint,tilt);
    panel(sx,3.69,0,.075,.83,length,tilt);
    box(sx,4.16,0,.18,.1,length,rail,tilt);
    for(const end of [-1,1]){
      const z=end*6.5,y=deck(z);
      box(sx,y+1.41,z,.17,2.82,.17,rail);
      box(sx,y+1.05,z,.18,.11,1,rail);
      box(sx,y+.48,z,.2,1,1,steel);
      box(sx,y+.6,end*7.01,.16,.28,.04,x*end>0?mint:red);
    }
  }
  for(const end of [-1,1]){
    const z=end*6.5,y=deck(z),entry=x*end>0;
    box(x,y-.095,z,end===1?3.2:2.5,.2,1,steel);
    for(let i=-12;i<=12;i++)box(x+i*.098,y+.012,z,.022,.01,.87,rail);
    box(x,y+2.8,z,2.85,.48,.16,rail);
    box(x,y+2.54,z,2.85,.045,.165,entry?mint:red);
    const text=entry?(x<0?"↑   01   FOOD COURT":"↓   G   MAIN EXIT"):"EXIT ONLY";
    signs.push({text,position:[x,y+2.8,z+end*.083],width:2.64,height:.34,color:entry?mint:red,facing:end});
  }
}

function Elements({items,clear=false,moving=false}){
  const mesh=useRef();
  useLayoutEffect(()=>{
    const part=new Object3D(),color=new Color();
    items.forEach(({x,y=0,z=0,w,h,d,color:tint,a=0},i)=>{
      part.position.set(x,y,z);
      part.scale.set(w,h,d);
      part.rotation.x=a;
      part.updateMatrix();
      mesh.current.setMatrixAt(i,part.matrix);
      mesh.current.setColorAt(i,color.set(tint));
    });
    mesh.current.instanceColor.needsUpdate=true;
    mesh.current.instanceMatrix.needsUpdate=true;
  },[items]);
  useFrame(({clock,camera})=>{
    if(!moving)return;
    mesh.current.visible=Math.abs(camera.position.z-110)<60 && Math.abs(camera.position.x-100)<75;
    if(!mesh.current.visible)return;
    const matrix=mesh.current.instanceMatrix;
    const phase=clock.elapsedTime*beltSpeed%pitch;
    for(let i=0;i<items.length;i+=2){
      const z=-6+((i/2%32)*pitch+(items[i].x<0?phase:pitch-phase))%12;
      const y=deck(z),offset=i*16;
      matrix.array[offset+13]=y-.105;
      matrix.array[offset+14]=z;
      matrix.array[offset+29]=y+.007;
      matrix.array[offset+30]=z-pitch/2+.022;
    }
    matrix.needsUpdate=true;
  });
  return <instancedMesh ref={mesh} args={[undefined,undefined,items.length]} frustumCulled={!moving}>
    <boxGeometry/>
    <meshStandardMaterial transparent={clear} opacity={clear ? .32 : 1} depthWrite={!clear} roughness={.38} metalness={.2}/>
  </instancedMesh>;
}

export default function MallAccess(){
  return <>
    <Elements items={parts}/><Elements items={glass} clear/><Elements items={steps} moving/>
    <StaticSigns signs={signs}/>
    <group rotation-y={-Math.PI/2}><StaticSigns signs={directions}/></group>
    <RigidBody type="fixed" colliders={false}>
      {liftSolids.map(({half,position,angle},i)=><CuboidCollider key={i} friction={0} args={half} position={position} rotation={[angle,0,0]}/>)}
    </RigidBody>
  </>;
}
