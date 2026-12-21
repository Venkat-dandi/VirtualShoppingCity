import React,{useMemo} from "react";
import {useLoader} from "@react-three/fiber";
import {CuboidCollider,RigidBody} from "@react-three/rapier";
import {Box3,Vector3} from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";

export default function BlenderShopShell({url}){
  const {scene}=useLoader(GLTFLoader,url);
  const {art,colliders}=useMemo(()=>{
    const art=scene.clone(true),colliders=[];
    art.updateMatrixWorld(true);
    art.traverse(obj=>{
      obj.matrixAutoUpdate=false;
      if(!obj.isMesh)return;
      if(obj.name.startsWith("COLLIDER_")){
        const box=new Box3().setFromObject(obj);
        colliders.push({id:obj.uuid,position:box.getCenter(new Vector3()).toArray(),half:box.getSize(new Vector3()).multiplyScalar(.5).toArray()});
        obj.visible=false;
      }else{
        obj.castShadow=!obj.material.transparent;
        obj.receiveShadow=true;
      }
    });
    return {art,colliders};
  },[scene]);
  return <>
    <primitive object={art} dispose={null}/>
    <RigidBody type="fixed" colliders={false}>
      {colliders.map(({id,position,half})=><CuboidCollider key={id} position={position} args={half}/>)}
    </RigidBody>
  </>;
}
