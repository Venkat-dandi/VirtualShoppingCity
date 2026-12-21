import React, {useEffect, useLayoutEffect, useMemo} from "react";
import {useLoader} from "@react-three/fiber";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import teeUrl from "../../blender/output/loom-tee.glb?url";

// Geometry and cloth maps are shared across the shop. Only dye varies per hanger.
export default function LoomGarment({color, ...groupProps}) {
  const {scene}=useLoader(GLTFLoader,teeUrl);
  const {model,dyes}=useMemo(()=>{
    const model=scene.clone(true), dyes=new Map();
    function garmentMaterial(source) {
      if(!source.name.startsWith("Cotton"))return source;
      if(!dyes.has(source))dyes.set(source,source.clone());
      return dyes.get(source);
    }
    model.traverse(part=>{
      if(!part.isMesh)return;
      part.material=Array.isArray(part.material) ? part.material.map(garmentMaterial) : garmentMaterial(part.material);
      part.castShadow=true;
      part.receiveShadow=true;
    });
    return {model,dyes};
  },[scene]);
  useLayoutEffect(()=>{
    for(const [original,material] of dyes){
      if(color)material.color.set(color);
      else material.color.copy(original.color);
    }
  },[color,dyes]);
  useEffect(()=>()=>{for(const material of dyes.values())material.dispose();},[dyes]);
  return <group {...groupProps} dispose={null}><primitive object={model}/></group>;
}
