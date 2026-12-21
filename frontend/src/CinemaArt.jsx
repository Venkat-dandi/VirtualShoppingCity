import React,{useLayoutEffect,useRef} from "react";
import BlenderShopShell from "./BlenderShopShell.jsx";
import {useFrame} from "@react-three/fiber";
import {cinemaSite} from "./cinemaSite.js";
import cinemaUrl from "../../blender/output/meridian-cinema.glb?url";

export default function CinemaArt({room,children}){
  const building=useRef(null), batches=useRef([[],[],[]]), lastRoom=useRef(null);
  useLayoutEffect(()=>{
    const rooms=[[],[],[]];
    building.current.traverse(object=>{
      const match=/^Meridian_Room_([012])(?:[ _]|$)/.exec(object.name);
      if(match)rooms[Number(match[1])].push(object);
    });
    batches.current=rooms;
    lastRoom.current=null;
  },[]);
  useFrame(({camera})=>{
    // A third-person camera can remain in the foyer after the avatar crosses
    // the doorway. Keep all portal views until the camera is inside too.
    const {x,y,z}=camera.position;
    const localX=x-cinemaSite.x, localZ=z-cinemaSite.z;
    const cameraRoom=Math.floor((localX+21)/14);
    const inside=room===cameraRoom && cameraRoom>=0 && cameraRoom<3 &&
      y>0 && y<6.9 && localZ>-12.8 && localZ<5.7 ? cameraRoom : null;
    if(inside===lastRoom.current)return;
    lastRoom.current=inside;
    for(let i=0;i<3;i++){
      for(const object of batches.current[i])object.visible=inside===null || inside===i;
    }
  });
  return <group ref={building} name="Meridian Picture Palace"><BlenderShopShell url={cinemaUrl}/>
    {children}
  </group>;
}
