import React,{useEffect,useMemo,useState} from "react";
import {useFrame} from "@react-three/fiber";
import {PlaneGeometry} from "three";
import {Projection} from "./Cinema.jsx";
import {bowlFloor} from "./bowlLayout.js";

export function BowlScreens({cinema,controls}){
  const [inside,setInside]=useState(false);
  useFrame(()=>{
    const current=!!controls.current.bowling;
    if(inside!==current)setInside(current);
  });
  const geometry=useMemo(()=>new PlaneGeometry(4.8*16/9,4.8),[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return inside && [3,4].map(room=><group key={room} position={[room===3?94.35:105.65,bowlFloor+4.94,95.65]}>
    <mesh position-z={-.15}><boxGeometry args={[8.92,5.18,.14]}/><meshBasicMaterial color={room===3?"#56eadd":"#ffb561"} toneMapped={false}/></mesh>
    <mesh position-z={-.06}><boxGeometry args={[8.84,5.1,.08]}/><meshBasicMaterial color="#060e16"/></mesh>
    <Projection flat active room={room} screen={cinema.screens[room]} geometry={geometry}/>
  </group>);
}
