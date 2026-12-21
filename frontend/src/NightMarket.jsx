import React,{Suspense,useMemo,useRef} from "react";
import {useFrame,useLoader} from "@react-three/fiber";
import {CuboidCollider,RigidBody} from "@react-three/rapier";
import {CatmullRomCurve3,Vector3} from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import cartUrl from "../../blender/output/orchard-cart.glb?url";
import Avatar from "./Avatar.jsx";
import {Sign} from "./StreetShop.jsx";

export const marketCart=[22.4,-1.2], stage=[30.1,1.5];
function Cart(){
  const {scene}=useLoader(GLTFLoader,cartUrl);
  return <primitive object={scene} position={[marketCart[0],.1,marketCart[1]]}/>;
}
function Part({p,s,c,round=false,angle=0}){
  return <mesh position={p} scale={s} rotation-z={angle}>{round?<icosahedronGeometry args={[.5,1]}/>:<boxGeometry/>}<meshStandardMaterial color={c} flatShading/></mesh>;
}
function Busker(){
  const arm=useRef(), torso=useRef();
  useFrame(({clock})=>{const t=clock.elapsedTime; arm.current.rotation.x=-.8+.38*Math.sin(t*8.4);torso.current.rotation.z=.04*Math.sin(t*4.2);});
  return <group position={[stage[0],.12,stage[1]]}>
    <Part p={[0,.08,0]} s={[2.3,.16,1.35]} c="#956341"/>
    <group position-y={.15} ref={torso}>
      {[-1,1].map(s=><group key={s}><Part p={[s*.14,.42,0]} s={[.20,.70,.23]} c="#444455"/><Part p={[s*.14,.09,.045]} s={[.23,.15,.35]} c="#533d32"/></group>)}
      <Part p={[0,1.01,0]} s={[.49,.56,.29]} c="#bb6c4c"/>
      <Part p={[0,1.54,0]} s={[.44,.46,.41]} c="#ad7956" round/>
      <Part p={[0,1.73,0]} s={[.57,.095,.49]} c="#423947"/><Part p={[0,1.81,0]} s={[.40,.16,.35]} c="#514253"/>
      <Part p={[.22,1.1,.12]} s={[.14,.36,.14]} c="#bc835c" angle={-.65}/>
      <Part p={[.29,1.04,.22]} s={[.67,.09,.08]} c="#aa885b" angle={.47}/>
      <Part p={[-.12,.94,.21]} s={[.46,.5,.15]} c="#d9a455" round/>
      <Part p={[.04,1.02,.215]} s={[.31,.31,.14]} c="#dcac61" round/>
      <Part p={[-.02,1.01,.289]} s={[.11,.11,.018]} c="#4e3b31" round/>
      <group position={[-.26,1.22,.18]} ref={arm}><Part p={[0,-.15,.04]} s={[.13,.33,.14]} c="#bb855e" angle={.30}/></group>
    </group>
    <Sign text="THE LATE SET" position={[0,.10,.686]} width={1.65} height={.14}/>
  </group>;
}
function Strand({z}){
  const curve=useMemo(()=>new CatmullRomCurve3([new Vector3(20.5,4.5,z),new Vector3(25.7,3.55,z+.45),new Vector3(31.4,4.5,z)]),[z]);
  return <><mesh><tubeGeometry args={[curve,16,.014,4,false]}/><meshBasicMaterial color="#4c4742"/></mesh>
    {[0,1].map((v)=><Part key={v} p={[v?31.4:20.5,2.27,z]} s={[.075,4.48,.075]} c="#87694c"/>)}
    {Array.from({length:9},(_,i)=>{const p=curve.getPoint((i+.5)/9);return <group key={i} position={p}><mesh position-y={-.24} scale={[.19,.25,.19]}><sphereGeometry args={[1,10,7]}/><meshBasicMaterial color={["#ffc673","#f99576","#ffdb99"][i%3]}/></mesh><Part p={[0,-.048,0]} s={[.12,.075,.12]} c="#70533d"/><Part p={[0,-.49,0]} s={[.07,.10,.07]} c="#cf7454"/></group>;})}</>;
}
function Listener({p,color,playerBody,controls}){
  const dance=useRef({gesture:null}),speed=useRef(0),joined=useRef(false);
  useFrame(()=>{
    const body=playerBody.current?.translation();
    const active=controls.current.gesture?.name==="dance" && body && Math.hypot(body.x-p[0],body.z-p[1])<5;
    if(Boolean(active)!==joined.current){joined.current=Boolean(active);dance.current.gesture=active?{name:"dance"}:null;}
  },-1);
  return <group position={[p[0],.1,p[1]]} rotation-y={2.4}><Avatar outfit={{color,size:"M"}} controls={dance} speed={speed} walkSpeed={2}/></group>;
}
export default function NightMarket({playerBody,controls}){
  return <group name="Fountain Square night market">
    <Strand z={-2.8}/><Strand z={3.08}/>
    <Suspense fallback={null}><Cart/></Suspense><Busker/>
    <Listener p={[29,2.8]} color="Indigo" playerBody={playerBody} controls={controls}/>
    <Listener p={[31,3.4]} color="Clay" playerBody={playerBody} controls={controls}/>
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider position={[marketCart[0],.65,marketCart[1]]} args={[1.40,.55,.63]}/>
      <CuboidCollider position={[stage[0],.82,stage[1]]} args={[.34,.72,.26]}/>
    </RigidBody>
  </group>;
}
