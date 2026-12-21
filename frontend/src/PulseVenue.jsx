import React,{useState} from "react";
import {useFrame} from "@react-three/fiber";
import {RigidBody,CuboidCollider} from "@react-three/rapier";
import PulseHall from "./PulseHall.jsx";
import {floor} from "./pulse.js";

export default function PulseVenue({controls}){
  const [inside,setInside]=useState(false);
  useFrame(()=>{if(!!controls.current.pulse!==inside)setInside(!inside)});
  return <group position={[0,floor,22]}>
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[18,.2,8]} position={[0,-.2,-8]}/>
      {[-1,1].map(s=><CuboidCollider key={s} args={[.2,3,8]} position={[17.65*s,3,-8]}/>)}
      <CuboidCollider args={[18,3,.15]} position={[0,3,0]}/>
      <CuboidCollider args={[18,3,.15]} position={[0,3,-15.6]}/>
    </RigidBody>
    {inside && <PulseHall controls={controls}/>}
  </group>
}
