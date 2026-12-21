import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { tablePosition } from "./breakfast.js";

function Disc({x=0,y,z=0,r,h,color}) {
  return <mesh position={[x,y,z]} receiveShadow><cylinderGeometry args={[r,r,h,20]}/><meshStandardMaterial color={color}/></mesh>;
}

function Service({packed}) {
  const group = useRef(null);
  useFrame((_,dt) => {
    if (group.current.position.y > 0) group.current.position.y = Math.max(0,group.current.position.y - Math.min(dt,.05)*.8);
  });
  return <group ref={group} position-y={.35}>
    {[-.32,.32].map(x=><group key={x} position-x={x}>
      <Disc y={.89} r={.21} h={.025} color="#e8debf"/>
      <Disc y={.96} z={-.22} r={.093} h={.14} color={packed.includes("decaf")?"#934452":"#427463"}/>
      <Disc y={1.032} z={-.22} r={.077} h={.006} color="#392619"/>
      {packed.includes("sourdough-loaf") && <mesh position={[0,.925,.02]} scale={[.15,.055,.087]}><icosahedronGeometry args={[1,1]}/><meshStandardMaterial color="#ca8a4a" flatShading/></mesh>}
      {packed.includes("red-apples") && <mesh position={[.08,.95,.13]} scale={[.062,.068,.06]}><icosahedronGeometry args={[1,1]}/><meshStandardMaterial color="#b74438" flatShading/></mesh>}
    </group>)}
  </group>;
}

export default function BreakfastTable({outing}) {
  const [x,z] = tablePosition;
  return <group position={[x,0,z]}>
    <Disc y={.83} r={.72} h={.08} color="#af825b"/>
    <Disc y={.47} r={.075} h={.70} color="#375847"/>
    <Disc y={.14} r={.34} h={.08} color="#375847"/>
    {[-1,1].map(side=><group key={side} position-x={side*.89}>
      <Disc y={.48} r={.22} h={.09} color="#69846c"/>
      <Disc y={.28} r={.055} h={.33} color="#40584b"/>
    </group>)}
    <RigidBody type="fixed" colliders={false}><CuboidCollider position={[0,.47,0]} args={[.64,.38,.56]}/></RigidBody>
    {outing.phase === "served" && <Service packed={outing.packed}/>}
  </group>;
}
