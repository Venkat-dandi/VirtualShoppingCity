import React, {Suspense,useMemo,useState} from "react";
import {CuboidCollider,RigidBody} from "@react-three/rapier";
import {Batch} from "./MarketStreet.jsx";
import {Sign,StaticSigns} from "./StreetShop.jsx";
import {arcades} from "./arcades.js";
import TradeSigns from "./TradeSigns.jsx";
import {useLoader} from "@react-three/fiber";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import gramophone from "../../blender/output/needle-gramophone.glb?url";
import {TextureLoader,SRGBColorSpace} from "three";
import {merchants} from "./assortment.js";
import {products} from "./catalog.js";
import {photo} from "./StoreCatalog.jsx";
import SpecialtyProduct from "./SpecialtyProduct.jsx";

const shopSigns = arcades.flatMap(({x,z,name,facing})=>[
  {text:name.toUpperCase(),position:[x,2.80,z+3.11*facing],width:5.85,height:.40,facing,serif:true},
  {text:name,position:[x,2.48,z-2.60*facing],width:4.2,height:.35,facing,serif:true}
]);

function architecture(){
  const parts=[], solids=[];
  for(const [i,s] of arcades.entries()){
    const h=3.45+s.levels*1.85, f=s.facing;
    const trim=["#f3dcaa","#dcc9b4","#e0ba96"][i%3];
    const box=(x,y,z,w,b,d,color)=>{
      const part={position:[s.x+x,y,s.z+z*f],scale:[w,b,d],color};
      parts.push(part);
      return part;
    };
    const solid=(...args)=>solids.push(box(...args));
    solid(0,(h+3)/2,0,6.85,h-3,5.8,s.color);
    solid(0,1.5,-2.82,6.85,3,.16,s.color);
    for(const side of [-1,1]){
      solid(side*3.35,1.5,0,.15,3,5.8,s.color);
      solid(side*2.25,1.28,2.85,2.25,2.56,.15,s.color);
      box(side*2.25,.43,2.94,2.25,.72,.14,trim);
    }
    box(0,.1,0,6.55,.08,5.65,"#ad916d");
    solid(0,.53,-2,5.85,.9,1.05,trim);
    box(0,2.65,-2.65,5.9,.06,.15,"#f8dca1");
    for(const x of [-2.25,2.25]){
      box(x,1.58,2.94,1.83,1.52,.12,"#425c61");
      box(x,1.55,3.015,.065,1.55,.03,trim);
      box(x,1.13,3.04,1.9,.09,.18,trim);
    }
    // Stock silhouettes in the ground floor display, lit behind the glass.
    for(const x of [-2.85,-2.25,-1.65,1.65,2.25,2.85])box(x,1.29,3.06,.29,.31,.11,trim);
    box(0,2.80,3,6.7,.59,.19,"#303e43");
    for(let k=0;k<13;k++) box((k-6)*.50,2.44,3.29,.505,.11,.7,k%2?s.color:trim);
    for(let j=0;j<s.levels;j++){
      for(let k=0;k<4;k++){
        const x=(k-1.5)*1.52,y=4.06+j*1.85;
        box(x,y,2.94,1.03,1.20,.12,trim);
        box(x,y,3.015,.85,1.01,.05,(i+k+j)%3?"#6b8184":"#e8bd78");
        box(x,y,3.05,.055,1.04,.035,trim);
        box(x,y-.64,3.06,1.22,.12,.25,trim);
      }
      box(0,4.94+j*1.85,2.94,6.94,.1,.18,trim);
    }
    solid(0,h+.08,0,6.98,.17,6.05,trim);
    if(i%3===0){solid(-1.3,h+.42,-.5,2.5,.70,2.1,s.color);solid(-1.3,h+.82,-.5,2.68,.14,2.23,trim);}
    else if(i%3===1){for(const x of [-2,2])solid(x,h+.43,-1,.60,.86,.62,trim);}
    else {solid(0,h+.22,.7,5.5,.42,2,s.color);solid(0,h+.53,.7,4.15,.24,1.7,trim);}
  }
  return {parts,solids};
}
function SamplePhoto({id}){
  const texture=useLoader(TextureLoader,photo(id));
  texture.colorSpace=SRGBColorSpace;
  return <mesh position-z={.047}><planeGeometry args={[1.14,1.14]}/><meshBasicMaterial map={texture} toneMapped={false}/></mesh>;
}
function SampleCard({id,x,onInspect}){
  const signature=arcades.some(shop=>shop.id===id);
  const [hot,setHot]=useState(false);
  return <group position={[x,1.63,-2.1]} name={"Sample "+id}
    onPointerOver={e=>{e.stopPropagation();setHot(true);}} onPointerOut={()=>setHot(false)}
    onClick={e=>{if(e.delta<5 && !document.pointerLockElement){e.stopPropagation();onInspect(id);}}}>
    {signature ? <>
      <mesh position={[0,-.56,.12]}><cylinderGeometry args={[.51,.54,.16,40]}/><meshStandardMaterial color={hot?"#b78749":"#6c5541"} roughness={.48}/></mesh>
      <mesh position={[0,-.47,.12]}><cylinderGeometry args={[.49,.50,.025,40]}/><meshStandardMaterial color={hot?"#ffe2a5":"#e7ce9e"}/></mesh>
      <SpecialtyProduct id={id} position={[0,-.454,.12]} rotation-y={-.14} />
      <mesh position={[0,-.08,.12]}><boxGeometry args={[1.10,1.06,1.08]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh>
    </> : <>
      <mesh><boxGeometry args={[1.24,1.24,.08]}/><meshStandardMaterial color={hot?"#f3cd83":"#65513d"}/></mesh>
      <SamplePhoto id={id}/>
    </>}
    <Sign text={products[id].name} position={[0, signature ? -.55 : -.74, signature ? .69 : .12]} width={1.26} height={.15}/>
  </group>;
}
export default function CityArcades({zone,onInspect}){
  const {parts,solids}=useMemo(architecture,[]);
  const {scene}=useLoader(GLTFLoader,gramophone);
  return <><TradeSigns/><primitive object={scene} position={[-17,9.22,1.15]} scale={1.35}/><Batch parts={parts}><boxGeometry/></Batch><RigidBody type="fixed" colliders={false}>
    {solids.map(({position,scale},i)=><CuboidCollider key={i} position={position} args={scale.map(n=>n/2)}/>)}
  </RigidBody>{arcades.map(s=><group key={s.id} position={[s.x,0,s.z]} rotation-y={s.facing===1?0:Math.PI}>
    {zone===s.name && <Suspense fallback={null}>{merchants.find(m=>m.id===s.id).items.map((id,i)=>
      <SampleCard key={id} id={id} x={(i-1.5)*1.44} onInspect={onInspect}/>)}</Suspense>}
  </group>)}<StaticSigns signs={shopSigns}/></>;
}

