import React, {useEffect, useLayoutEffect, useMemo, useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {DataTexture, LinearFilter, Object3D, RepeatWrapping, SRGBColorSpace} from "three";
import {courtContact} from "./activityAudio.js";
import {ballRadius, createShot, defaultAim, launch, physicsStep, previewPoint, shotSpots, stepShot} from "./basketballShot.js";

// Spherical channels and leather grain are baked once into a small shared map.
function basketballLeather() {
  const w=256, h=128, data=new Uint8Array(w*h*4);
  for (let row=0;row<h;row++) {
    const phi=Math.PI*(row+.5)/h;
    for (let col=0;col<w;col++) {
      const theta=2*Math.PI*(col+.5)/w;
      const x=Math.cos(theta)*Math.sin(phi), y=Math.cos(phi), z=Math.sin(theta)*Math.sin(phi);
      const channel=Math.min(Math.abs(y),Math.abs(x),Math.abs(Math.abs(z)-.42-.26*x*x));
      const ink=Math.min(1,Math.max(0,(channel-.019)/.015));
      const grain=((row*193+col*73)%19)/19;
      const i=4*(row*w+col);
      data[i]=47+ink*(161+grain*24);
      data[i+1]=31+ink*(55+grain*20);
      data[i+2]=25+ink*(7+grain*15);
      data[i+3]=255;
    }
  }
  const texture=new DataTexture(data,w,h);
  texture.colorSpace=SRGBColorSpace;
  texture.wrapS=RepeatWrapping;
  texture.magFilter=LinearFilter;
  texture.minFilter=LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

const dotCount=15;
export default function BasketballBall({active,input,onBasket,onReady,room,netHit}) {
  const ball=useRef(null), dots=useRef(null), shadow=useRef(null);
  const flight=useRef(null), remainder=useRef(0), observedShot=useRef(0);
  const dot=useMemo(()=>new Object3D(),[]);
  const remote=useRef(), flights=useRef(new Map());
  const texture=useMemo(basketballLeather,[]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  useLayoutEffect(()=>{
    flight.current=null;
    remainder.current=0;
    observedShot.current=input.current.shotId;
    ball.current.position.set(launch.x,launch.y,launch.z);
    shadow.current.position.set(launch.x,.131,launch.z);
    shadow.current.scale.setScalar(1);
    dots.current.visible=false;
  },[active,input]);
  useFrame((_,delta)=>{
    let count=0;
    const now=performance.now();
    for(const [playerId,packet] of room.current.courtShots){
      const age=(now-packet.started)/1000;
      if(age>3.8){room.current.courtShots.delete(playerId);flights.current.delete(playerId);continue;}
      let entry=flights.current.get(playerId);
      if(entry?.id!==packet.id){
        entry={id:packet.id,shot:createShot(packet.aim,packet.spot)};
        flights.current.set(playerId,entry);
      }
      const shot=entry.shot, wasMade=shot.made;
      while(shot.age+physicsStep<=age && !shot.done)stepShot(shot,physicsStep,age-shot.age<.08 ? courtContact : undefined);
      if(shot.made && !wasMade)netHit.current=now;
      if(shot.done)continue;
      dot.position.set(shot.x,shot.y,shot.z);dot.rotation.x=age*5.6;dot.scale.setScalar(1);dot.updateMatrix();
      remote.current.setMatrixAt(count++,dot.matrix);
    }
    for(const id of flights.current.keys())if(!room.current.courtShots.has(id))flights.current.delete(id);
    remote.current.count=count;
    if(count)remote.current.instanceMatrix.needsUpdate=true;
    if (!active) return;
    const {aim=defaultAim,dragging,shotId,spot=0}=input.current;
    const origin=shotSpots[spot];
    if (shotId!==observedShot.current) {
      observedShot.current=shotId;
      if (!flight.current) flight.current=createShot(aim,spot);
    }
    const shot=flight.current;
    dots.current.visible=Boolean(dragging && !shot);
    if (dots.current.visible) {
      const trajectory=createShot(aim,spot);
      for (let i=0;i<dotCount;i++) {
        previewPoint(trajectory,(i+1)*.067,dot.position);
        dot.scale.setScalar(1-i*.034);
        dot.updateMatrix();
        dots.current.setMatrixAt(i,dot.matrix);
      }
      dots.current.instanceMatrix.needsUpdate=true;
    }
    if (!shot) {
      ball.current.position.set(origin.x,origin.y,origin.z);shadow.current.position.set(origin.x,.131,origin.z);
      return;
    }
    remainder.current+=Math.min(delta,.12);
    while (remainder.current>=physicsStep && !shot.done) {
      const wasMade=shot.made;
      stepShot(shot,physicsStep,courtContact);
      if (!wasMade && shot.made) onBasket?.();
      remainder.current-=physicsStep;
    }
    ball.current.position.set(shot.x,shot.y,shot.z);
    ball.current.rotation.x+=Math.min(delta,.12)*5.6;
    shadow.current.position.set(shot.x,.131,shot.z);
    shadow.current.scale.setScalar(.75+shot.y*.18);
    if (shot.done) {
      flight.current=null;
      remainder.current=0;
      ball.current.position.set(launch.x,launch.y,launch.z);
      shadow.current.position.set(launch.x,.131,launch.z);
      shadow.current.scale.setScalar(1);
      onReady?.();
    }
  });
  return <><instancedMesh ref={remote} args={[undefined,undefined,24]} frustumCulled={false}>
    <sphereGeometry args={[ballRadius,20,14]}/><meshStandardMaterial map={texture} roughness={.86}/>
  </instancedMesh><group name="Free throw ball and aiming dots" visible={active}>
    <mesh ref={ball} position={[launch.x,launch.y,launch.z]}><sphereGeometry args={[ballRadius,28,20]}/>
      <meshStandardMaterial map={texture} roughness={.86}/></mesh>
    <mesh ref={shadow} rotation-x={-Math.PI/2}><circleGeometry args={[.155,24]}/>
      <meshBasicMaterial color="#192d2a" transparent opacity={.33} depthWrite={false}/></mesh>
    <instancedMesh ref={dots} args={[undefined,undefined,dotCount]} frustumCulled={false}>
      <sphereGeometry args={[.035,8,6]}/><meshBasicMaterial color="#ffe398" toneMapped={false}/>
    </instancedMesh>
  </group></>;
}
