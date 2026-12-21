import React, {Suspense, useLayoutEffect, useRef, useState} from "react";
import {Canvas, useFrame, useThree} from "@react-three/fiber";
import LoomGarment from "./LoomGarment.jsx";
import FittingMirror from "./FittingMirror.jsx";
import "./loomShowcase.css";

const circle=Math.PI*2;
function angleTo(from,to) {
  return Math.atan2(Math.sin(to-from),Math.cos(to-from));
}

function Turntable({colors,selected,onSelect,turn,bindRedraw,reduced}) {
  const {camera,size,invalidate}=useThree();
  const mounts=useRef([]), phase=useRef(selected*circle/colors.length);
  useLayoutEffect(()=>{
    camera.zoom=Math.min(size.width/1.62,size.height/.99);
    camera.updateProjectionMatrix();
    bindRedraw.current=invalidate;
    invalidate();
    return ()=>{bindRedraw.current=null;};
  },[camera,size,invalidate,bindRedraw]);
  useFrame((_,dt)=>{
    const target=selected*circle/colors.length;
    const delta=angleTo(phase.current,target);
    const step=reduced ? 1 : 1-Math.exp(-9*Math.min(dt,.055));
    phase.current+=Math.abs(delta)<.001 ? delta : delta*step;
    let moving=Math.abs(delta)>.001;
    mounts.current.forEach((mount,i)=>{
      if(!mount)return;
      const theta=i*circle/colors.length-phase.current, depth=(Math.cos(theta)+1)*.5;
      mount.position.set(.87*Math.sin(theta),-.01-(1-depth)*.055,.52*Math.cos(theta));
      mount.scale.setScalar(.69+.31*depth);
      const yaw=i===selected ? turn.current : -.2*Math.sin(theta);
      const difference=angleTo(mount.rotation.y,yaw);
      mount.rotation.y+=Math.abs(difference)<.002 ? difference : difference*step;
      moving ||= Math.abs(difference)>.002;
    });
    if(moving && !reduced)invalidate();
  });
  return <>
    <hemisphereLight intensity={1.55} color="#fff5e4" groundColor="#ab9482"/>
    <directionalLight position={[-2.2,2.1,1.8]} intensity={2.3} color="#fff2da"/>
    <directionalLight position={[1.4,.9,-1.4]} intensity={1.8} color="#fff7ef"/>
    {colors.map((color,i)=><group key={color.name} name={color.name+" inspection hanger"} ref={el=>{mounts.current[i]=el;}}
      onClick={e=>{e.stopPropagation();if(e.delta<5 && selected!==i)onSelect(i);}}>
      <LoomGarment color={color.hex}/>
    </group>)}
  </>;
}

export default function LoomShowcase({product,color,size,appearance,onColor}) {
  const [mirror,setMirror]=useState(false);
  const selected=Math.max(0,product.colors.findIndex(c=>c.name===color));
  const turn=useRef(.15),pointer=useRef(null),redraw=useRef(null);
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function spin(angle){turn.current+=angle;redraw.current?.();}
  function select(index){
    const next=(index+product.colors.length)%product.colors.length;
    turn.current=.15;
    onColor(product.colors[next]);
    redraw.current?.();
  }
  return <section className="loom-gallery" aria-label="Garment preview">
    <div className="loom-gallery-modes" role="group" aria-label="Preview mode">
      <button type="button" aria-pressed={!mirror} onClick={()=>setMirror(false)}>Garment</button>
      <button type="button" aria-pressed={mirror} onClick={()=>setMirror(true)}>Try on avatar</button>
    </div>
    {mirror ? <FittingMirror appearance={appearance} size={size} color={color}/> : <>
      <div className="loom-stage" role="group" aria-label={"3D preview of the tee in "+color}
        onPointerDown={e=>{if(e.button===0)pointer.current={id:e.pointerId,x:e.clientX};}}
        onPointerMove={e=>{
          if(pointer.current?.id!==e.pointerId)return;
          const dx=e.clientX-pointer.current.x;
          if(dx && e.buttons===1){
            e.currentTarget.setPointerCapture(e.pointerId);
            pointer.current.x=e.clientX;
            spin(dx*.018);
          }
        }}
        onPointerUp={()=>{pointer.current=null;}} onPointerCancel={()=>{pointer.current=null;}}
        onLostPointerCapture={()=>{pointer.current=null;}}>
        <Canvas orthographic camera={{position:[0,.40,3],rotation:[0,0,0],near:.05,far:10,zoom:240}}
          dpr={[1,1.5]} frameloop="demand" gl={{alpha:true,antialias:true}}>
          <Suspense fallback={null}>
            <Turntable colors={product.colors} selected={selected} onSelect={select} turn={turn} bindRedraw={redraw} reduced={reduced}/>
          </Suspense>
        </Canvas>
      </div>
      <div className="loom-stage-controls">
        <button type="button" aria-label="Previous colourway" onClick={()=>select(selected-1)}>←</button>
        <span aria-live="polite"><i style={{background:product.colors[selected].hex}}/>{color}</span>
        <button type="button" aria-label="Next colourway" onClick={()=>select(selected+1)}>→</button>
      </div>
      <div className="loom-turn-help"><span>Drag to rotate</span><button type="button" onClick={()=>spin(Math.PI)}>Turn 180°</button></div>
    </>}
  </section>;
}
