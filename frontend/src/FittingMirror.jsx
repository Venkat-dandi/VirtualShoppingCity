import React, {useRef, useState} from "react";
import { Canvas } from "@react-three/fiber";
import Avatar from "./Avatar.jsx";
import "./mirror.css";

export default function FittingMirror({color,size,appearance="boy"}) {
  const [side,setSide] = useState(0);
  const speed = useRef(0);
  const views = ["Front","Profile","Back"];
  return <section className="fitting-frame" aria-label="Fitting mirror">
    <div className="fitting-glass" role="img" aria-label={views[side] + " view of your " + appearance + " avatar in the " + color + " tee, size " + size}>
      <Canvas dpr={[1,1.5]} frameloop="demand" camera={{position:[0,.91,3.25], rotation:[0,0,0], fov:37}}>
        <color attach="background" args={["#ddd5c5"]}/>
        <hemisphereLight intensity={2} color="#fff8eb" groundColor="#a59c87"/>
        <directionalLight position={[2,3,4]} intensity={1.9}/>
        <group rotation-y={Math.PI + side*Math.PI/2}><Avatar appearance={appearance} speed={speed} walkSpeed={2.05} outfit={{size,color}}/></group>
        <mesh position={[0,-.016,0]}><cylinderGeometry args={[.56,.59,.045,40]}/><meshStandardMaterial color="#a18d73"/></mesh>
      </Canvas>
    </div>
    <div className="mirror-caption"><strong>{color} · {size}</strong><button type="button" onClick={()=>setSide((side+1)%views.length)} aria-label={"Turn avatar. Current view: "+views[side]}>{views[side]} ↻</button></div>
  </section>;
}
