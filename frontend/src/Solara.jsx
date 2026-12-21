import PulseVenue from "./PulseVenue.jsx";
import Bowling from "./Bowling.jsx";
import ArcadeCabinets from "./ArcadeCabinets.jsx";
import TrampolinePark from "./TrampolinePark.jsx";
import MallFixtures from "./MallFixtures.jsx";
import React,{Suspense,useMemo,useRef} from "react";
import {useFrame,useLoader} from "@react-three/fiber";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {RigidBody,CuboidCollider,CylinderCollider,TrimeshCollider} from "@react-three/rapier";
import url from "../../blender/output/solara.glb?url";
import MallAccess from "./MallAccess.jsx";
import MallCrowd from "./MallCrowd.jsx";
import MallShops from "./MallShops.jsx";
import {mallSite} from "./mallSite.js";

const walls=[];
function radial(angle,r,y,d,h,w){
  walls.push({position:[r*Math.cos(angle),y,r*Math.sin(angle)],rotation:[0,-angle,0],args:[d/2,h/2,w/2]});
}
for(let j=0;j<16;j++){
  const a=Math.PI+j*Math.PI/8;
  if(j)radial(a,39,6.1,.36,12,15.52);
  else{
    radial(a,39,9.1,.36,6,15.52);
    for(const sign of [-1,1])walls.push({position:[-39,3.1,sign*5.52],args:[.16,3,2.23]});
  }
  radial(a+Math.PI/16,34.14,6.1,11.32,12,.18);
  radial(a+Math.PI/16,27.95,6.1,.86,12,.86);
}
for(let j=0;j<64;j++)radial(j*Math.PI/32,14.04,6.7,.15,1.2,1.39);
for(const z of [-5,5])walls.push({position:[-43,3.55,z],args:[.275,3.5,.275]});
const palms=[[-54,-8],[-54,8],[-45,-8],[-45,8]];
for(let i=1;i<16;i+=4){
  const a=Math.PI+(i+.5)*Math.PI/8;
  palms.push([24*Math.cos(a),24*Math.sin(a)]);
}
// Prepare shaders incrementally during the approach, before the atrium
// becomes visible. Instanced vertex colours require a separate variant.
function useWarmup(shell,fittings,ready){
  const warm=useRef(null);
  useFrame(({camera,gl,scene},dt)=>{
    if(!ready || dt>.075 || !fittings.current || document.hidden)return;
    if(!warm.current){
      const programs=new Map(),textures=new Set();
      const collect=m=>{
        if(!m.isMesh || !m.material)return;
        const mat=m.material;
        const signature=[mat.type,mat.transparent,!!mat.map,!!m.isInstancedMesh,!!m.instanceColor,m.receiveShadow].join("/");
        programs.set(signature,m);
        if(mat.map)textures.add(mat.map);
      };
      shell.traverse(collect);
      fittings.current.traverse(collect);
      warm.current={pending:false,programs:gl.extensions.has("KHR_parallel_shader_compile")?[...programs.values()]:[],textures:[...textures]};
    }
    const work=warm.current;
    if(work.pending)return;
    if(work.textures.length){gl.initTexture(work.textures.pop());return;}
    if(work.programs.length){
      work.pending=true;
      gl.compileAsync(work.programs.pop(),camera,scene)
        .catch(()=>{work.programs.length=0;})
        .finally(()=>{work.pending=false;});
    }
  });
}

// Build fixtures over separate frames while approaching from the harbor.
// On a direct arrival, mount everything immediately, before the entrance.
function FitOut({poseRef,controls,onInspect,shell}){
  const fittings=useRef(),gallery=useRef();
  const [stage,setStage]=React.useState(()=>poseRef.current.x>=39?3:0);
  const frames=useRef(0);
  useWarmup(shell,fittings,stage===3);
  useFrame(()=>{
    const p=poseRef.current;
    if(stage<3){
      if(p.x>=39)setStage(3);
      else if(++frames.current%4===0)setStage(stage+1);
    }
    fittings.current.visible=p.x>41 && Math.abs(p.z-110)<45;
    gallery.current.visible=!(controls.current.pulse || controls.current.bowling || controls.current.parkGame);
  });
  return <renderBranch ref={fittings}>
    <PulseVenue controls={controls}/>
    {stage>=2 && <Bowling controls={controls}/>}
    {stage>=3 && <TrampolinePark poseRef={poseRef} controls={controls}/>}
    <renderBranch ref={gallery}>
      <MallAccess/>
      <ArcadeCabinets/>
      <MallCrowd poseRef={poseRef}/>
      {stage>=1 && <MallShops poseRef={poseRef} onInspect={onInspect}/>}
    </renderBranch>
  </renderBranch>;
}

function Architecture({poseRef,onInspect,controls}){
  const {scene}=useLoader(GLTFLoader,url);
  const {shell,deck,interior}=useMemo(()=>{
    const shell=scene.clone(),interior=[];
    shell.updateMatrixWorld(true);
    shell.traverse(o=>{
      o.matrixAutoUpdate=false;
      if(!o.isMesh)return;
      if(/^(Gallery|Concourse|Oasis)_/.test(o.name))interior.push(o);
      if(o.name.startsWith("Plaza_")||o.name==="Concourse_Porcelain"||o.name==="Gallery_Ivory")o.receiveShadow=true;
    });
    const g=shell.getObjectByName("Gallery_Ivory").geometry;
    return {shell,interior,deck:[g.attributes.position.array,new Uint32Array(g.index.array)]};
  },[scene]);
  const wasNear=useRef();
  const [prepareInterior,prepare]=React.useState(()=>poseRef.current.x>=25);
  useFrame(()=>{
    const p=poseRef.current;
    // Harbor visitors can see the exterior but never need the activity halls.
    if(!prepareInterior && p.x>=25)prepare(true);
    const separate=!!(controls.current.pulse || controls.current.bowling || controls.current.parkGame);
    shell.visible=!separate;
    const near=p.x>41 && Math.abs(p.z-110)<45;
    if(wasNear.current!==near){
      wasNear.current=near;
      for(const m of interior)m.visible=near;
    }
  });
  return <>
    <primitive object={shell} dispose={null}/>
    <RigidBody type="fixed" colliders={false}>
      <TrimeshCollider args={deck}/>
      <CylinderCollider position={[0,12.12,0]} args={[.18,40]}/>
      <CylinderCollider position={[0,.36,0]} args={[.28,5]}/>
      {palms.map(([x,z],i)=><CylinderCollider key={i} position={[x,.45,z]} args={[.35,.85]}/>)}
      <CuboidCollider position={[-33,1.42,4.85]} args={[2.32,1.42,.65]}/>
      <MallFixtures boxes={walls}/>
    </RigidBody>
    {prepareInterior && <FitOut poseRef={poseRef} controls={controls} onInspect={onInspect} shell={shell}/>}
  </>;
}

export default function Solara(props){
  const root=useRef();
  useFrame(({camera})=>{
    const {x,z}=camera.position;
    root.current.visible=x>-19 && Math.abs(z-110)<103;
    // The whole shell sits to the east, outside the harbor sightline when facing away.
    if(x<39){
      camera.updateMatrixWorld();
      const m=camera.matrixWorldInverse.elements;
      const nearest=m[14]+m[2]*(m[2]>0?42:145)+m[10]*(m[10]>0?66:154)+Math.min(0,m[6]*19);
      if(nearest>2)root.current.visible=false;
    }
  });
  return <renderBranch ref={root} position={[mallSite.x,0,mallSite.z]}>
    <Suspense fallback={<RigidBody type="fixed" colliders={false}>
      <CuboidCollider position={[-58,4,0]} args={[.15,4,7]}/>
      <mesh position={[-58,1,0]}><boxGeometry args={[.2,2,14]}/><meshStandardMaterial color="#154c50"/></mesh>
    </RigidBody>}>
      <Architecture {...props}/>
    </Suspense>
  </renderBranch>;
}
