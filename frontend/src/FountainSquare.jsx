import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CylinderCollider, CuboidCollider, RigidBody } from "@react-three/rapier";
import { Object3D } from "three";
import ShopkeeperModel from "./ShopkeeperModel.jsx";
import { Sign } from "./StreetShop.jsx";

export const square = {id:"square", name:"Fountain Square", x:26, z:1, color:"#438982"};

function Disc({y,r,h,color}) {
  return <mesh position-y={y} receiveShadow><cylinderGeometry args={[r,r,h,24]}/><meshStandardMaterial color={color}/></mesh>;
}

function Fountain() {
  const drops = useRef(null);
  const transform = useMemo(()=>new Object3D(),[]);
  useFrame(({clock})=>{
    for (let i=0;i<48;i++) {
      const angle = Math.floor(i/8)*Math.PI/3;
      const t = (clock.elapsedTime*.85 + i%8/8)%1;
      transform.position.set(Math.cos(angle)*t*1.27,.84+2.8*t*(1-t)-.47*t,Math.sin(angle)*t*1.27);
      transform.scale.set(.038,.065,.038);
      transform.updateMatrix();
      drops.current.setMatrixAt(i,transform.matrix);
    }
    drops.current.instanceMatrix.needsUpdate = true;
  });
  return <group position={[square.x,0,square.z]}>
    <Disc y={.24} r={1.66} h={.28} color="#bd9b76"/>
    <Disc y={.389} r={1.49} h={.035} color="#53a6a2"/>
    <Disc y={.58} r={.25} h={.39} color="#d7bb91"/>
    <Disc y={.79} r={.44} h={.13} color="#c6aa83"/>
    <instancedMesh ref={drops} args={[undefined,undefined,48]} frustumCulled={false}><icosahedronGeometry args={[1,0]}/><meshBasicMaterial color="#c4efec"/></instancedMesh>
    <RigidBody type="fixed" colliders={false}><CylinderCollider position={[0,.24,0]} args={[.14,1.66]}/></RigidBody>
  </group>;
}

export default function FountainSquare({playerBody,controls,onReply}) {
  const wave = useRef(-1), seen = useRef(null);
  useFrame((_,dt)=>{
    const gesture = controls.current.gesture;
    if (gesture !== seen.current) {
      seen.current = gesture;
      const p = playerBody.current?.translation();
      if (gesture?.name === "wave" && p && Math.hypot(p.x-29,p.z+1.8)<4) {
        wave.current=0;
        onReply("The flower seller waves back.");
      }
    }
    if (wave.current >= 0) wave.current = wave.current >= 1 ? -1 : Math.min(1,wave.current+Math.min(dt,.1)/1.65);
  },-1);
  return <>
    <Fountain/>
    <group position={[29,.1,-1.8]}><ShopkeeperModel wave={wave}/></group>
    <Sign text="SQUARE FLOWERS" position={[29,2.04,-1.0]} width={2.42} height={.23}/>
    <RigidBody type="fixed" colliders={false}><CuboidCollider position={[29,.53,-1.14]} args={[1.42,.42,.42]}/>
      <CuboidCollider position={[29,.92,-1.85]} args={[.32,.82,.29]}/>
    </RigidBody>
  </>;
}
