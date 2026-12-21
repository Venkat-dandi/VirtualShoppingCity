import React,{useEffect,useRef,useState} from "react";
import {useFrame} from "@react-three/fiber";
import BlenderShopShell from "./BlenderShopShell.jsx";
import studioUrl from "../../blender/output/loom-studio.glb?url";
import LoomGarment from "./LoomGarment.jsx";
import ShowroomContents from "./ShowroomContents.jsx";
import {MirrorGlass,Sign,ToteDisplay} from "./StreetShop.jsx";
import {loomRail,loomTote} from "./loomLayout.js";
import {products} from "./catalog.js";

function RailDisplay({slot,active,hovered,highlight,inspect}){
  const accent=useRef(null);
  const color=products[slot.id].colors.find(option=>option.name===slot.color);
  useFrame((_,dt)=>{
    const mat=accent.current;
    if(mat)mat.opacity+=((active && hovered ? .98 : .22)-mat.opacity)*(1-Math.exp(-12*dt));
  });
  return <group position={[slot.x,0,slot.z]} name={slot.color+" tee display"}
    onPointerOver={active ? e=>{e.stopPropagation();highlight(slot.color);} : undefined}
    onPointerOut={active ? ()=>highlight(current=>current===slot.color?null:current) : undefined}
    onClick={active ? e=>{if(e.delta<5 && !document.pointerLockElement){e.stopPropagation();inspect(slot.color);}} : undefined}>
    <LoomGarment color={color.hex} position={[0,1.24,0]}/>
    <mesh position={[0,1.57,0]}>
      <boxGeometry args={[.84,.81,.11]}/><meshBasicMaterial visible={false}/>
    </mesh>
    <mesh position={[0,.96,0]}><boxGeometry args={[.73,.19,.045]}/><meshStandardMaterial color="#342e29"/></mesh>
    <Sign text={slot.color.toUpperCase()} position={[0,.97,.027]} width={.63} height={.125}/>
    <mesh position={[0,.881,.031]}><planeGeometry args={[.7,.018]}/>
      <meshBasicMaterial ref={accent} color="#f6ca84" transparent depthWrite={false}/>
    </mesh>
  </group>;
}

export default function LoomStudio({shop,active,inspect,preview}){
  const [hover,setHover]=useState(null);
  useEffect(()=>{
    if(!active)setHover(null);
    if(!active || !hover)return;
    const canvas=document.querySelector(".world canvas");
    if(!canvas)return;
    const cursor=canvas.style.cursor;canvas.style.cursor="pointer";
    return ()=>{canvas.style.cursor=cursor;};
  },[active,hover]);
  return <group name="Loom Studio showroom">
    <BlenderShopShell url={studioUrl}/>
    <ShowroomContents shop={shop} active={active}>
      {loomRail.map(slot=><RailDisplay key={slot.color} slot={slot} active={active} hovered={hover===slot.color} highlight={setHover} inspect={inspect}/>)}
      <group position={[loomTote.x,-.05,loomTote.z]}><ToteDisplay preview={preview}/></group>
    </ShowroomContents>
    {active && <MirrorGlass position={[-3.285,1.43,-3]} yaw={Math.PI/2}/>}
  </group>;
}
