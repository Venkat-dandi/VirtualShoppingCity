import React,{useRef} from "react";
import {useFrame} from "@react-three/fiber";

// All four showroom shells have solid roofs and side/rear walls. Their only
// street-facing sightline to merchandise is through the glazed front at z=3.
export default function ShowroomContents({shop,active,children}){
  const contents=useRef(null);
  const facing=Math.cos(shop.rotation);
  useFrame(({camera})=>{
    const x=Math.abs(camera.position.x-shop.x);
    const z=(camera.position.z-shop.z)*facing;
    // Pad the shell bounds and allow the widest possible sightline through
    // either front corner to the nearest display (over 3 metres behind it).
    const beyondFront=Math.max(0,z-2.7);
    contents.current.visible=active || (z>=-9.1 && x<=4.5+3*beyondFront);
  });
  return <group ref={contents}>{children}</group>;
}
