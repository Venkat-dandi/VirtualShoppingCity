import React from "react";
import {CuboidCollider,RigidBody} from "@react-three/rapier";
import {Sign} from "./StreetShop.jsx";
import {deliveryPickup, deliveryStops} from "./deliveryRoute.js";

// Each station faces the pavement. The ground ring marks the accessible side.
function Station({place,index}){
  const pickup=index===0;
  const direction=index===2 ? -1 : 1;
  return <group position={[place.x,0,place.z]} rotation-y={direction===1?0:Math.PI} name={place.name+" courier station"}>
    <mesh rotation-x={-Math.PI/2} position-y={.108}><ringGeometry args={[.68,.72,30]}/><meshBasicMaterial color="#c77642"/></mesh>
    <group position={[0,0,-.85]}>
      <RigidBody type="fixed" colliders={false}><CuboidCollider position={[0,.5,0]} args={[.46,.42,.26]}/></RigidBody>
      <mesh position-y={.48}><boxGeometry args={[.82,.76,.48]}/><meshStandardMaterial color="#26594c"/></mesh>
      <mesh position-y={.89}><boxGeometry args={[.94,.07,.54]}/><meshStandardMaterial color="#cfa16d"/></mesh>
      <Sign text={pickup ? "COFFEE RUN" : "COFFEE DROP"} position={[0,.62,.245]} width={.71} height={.12}/>
      {pickup && [-.2,.2].map(x=><group key={x} position={[x,.935,0]}>
        <mesh position-y={.145}><cylinderGeometry args={[.113,.083,.29,12]}/><meshStandardMaterial color="#f4dfb1"/></mesh>
        <mesh position-y={.14}><cylinderGeometry args={[.104,.097,.102,12]}/><meshStandardMaterial color="#ac653c"/></mesh>
        <mesh position-y={.30}><cylinderGeometry args={[.116,.12,.032,12]}/><meshStandardMaterial color="#3d4137"/></mesh>
      </group>)}
    </group>
  </group>;
}

export default function DeliveryMarkers(){
  return <group name="Coffee courier route">{[deliveryPickup,...deliveryStops].map((place,index)=>
    <Station key={place.id} place={place} index={index}/>)}</group>;
}
