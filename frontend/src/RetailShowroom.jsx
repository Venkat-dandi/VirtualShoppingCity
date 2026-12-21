import React,{useEffect,useState} from "react";
import circuit from "../../blender/output/circuit-showroom.glb?url";
import orchard from "../../blender/output/orchard-showroom.glb?url";
import arcade from "../../blender/output/arcade-showroom.glb?url";
import BlenderShopShell from "./BlenderShopShell.jsx";
import RetailProduct from "./RetailProduct.jsx";
import ShowroomContents from "./ShowroomContents.jsx";
import {Sign} from "./StreetShop.jsx";
import {products} from "./catalog.js";
import {retailDisplays} from "./retailLayout.js";

const shells={electronics:circuit,grocery:orchard,mall:arcade};

function PlinthProduct({slot,active,onInspect}){
  const [hovered,setHovered]=useState(false);
  useEffect(()=>{if(!active)setHovered(false);},[active]);
  return <group name={"Display "+slot.id} position={[slot.x,.93,slot.z]}
    onPointerOver={active ? e=>{e.stopPropagation();setHovered(true);} : undefined}
    onPointerOut={active ? ()=>setHovered(false) : undefined}
    onClick={active ? e=>{if(e.delta<5 && !document.pointerLockElement){e.stopPropagation();onInspect(slot.id);}} : undefined}>
    <RetailProduct id={slot.id}/>
    <mesh position={[0,.35,0]}><boxGeometry args={[1,.8,.85]}/><meshBasicMaterial visible={false}/></mesh>
    <mesh position={[0,.01,0]} rotation-x={-Math.PI/2}><ringGeometry args={[.54,.565,48]}/>
      <meshBasicMaterial color={active && hovered?"#ffe08a":"#ae9971"}/></mesh>
    <mesh position={[0,-.13,.55]}><boxGeometry args={[1.35,.23,.025]}/><meshStandardMaterial color="#28332f"/></mesh>
    <Sign text={products[slot.id].name} position={[0,-.13,.567]} width={1.26} height={.17}/>
  </group>;
}

export default function RetailShowroom({shop,active,onInspect}){
  return <group name={shop.name+" showroom"}>
    <BlenderShopShell url={shells[shop.id]}/>
    <ShowroomContents shop={shop} active={active}>
      {retailDisplays(shop).map(slot=><PlinthProduct key={slot.id} slot={slot} active={active} onInspect={onInspect}/>)}
    </ShowroomContents>
  </group>;
}
