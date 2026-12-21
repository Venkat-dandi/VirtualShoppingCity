import React,{useEffect,useMemo,useRef,useState} from "react";
import {useFrame} from "@react-three/fiber";
import {CanvasTexture,SRGBColorSpace} from "three";
import {Sign} from "./StreetShop.jsx";
import {newRoofRun,roofGates,roofTime,stepRoofRun} from "./rooftopRelay.js";

const mint="#a5f4cc", gold="#ffd482";

function Gate({index,next}){
  const gate=roofGates[index],sign=useRef(null);
  const active=index===next;
  useFrame(({camera})=>{sign.current.quaternion.copy(camera.quaternion);});
  return <group name={"Relay checkpoint "+gate.name} position={[gate.x,gate.y+.025,gate.z]}>
    <mesh rotation-x={-Math.PI/2}>
      <ringGeometry args={[1.88,2.03,36]}/><meshBasicMaterial color={active?gold:mint}/>
    </mesh>
    <group ref={sign} position={[0,1.45,0]}>
      <mesh><planeGeometry args={[2.6,.62]}/><meshBasicMaterial color={active?"#73482e":"#294b47"}/></mesh>
      <Sign text={["START • LOOM","2 • ORCHARD","3 • ARCADE","FINISH • CIRCUIT"][index]} position={[0,0,.014]}
        width={2.38} height={.30} color={active?gold:mint}/>
    </group>
  </group>;
}

function makeBoard(){
  const canvas=document.createElement("canvas");canvas.width=640;canvas.height=320;
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  return {ctx:canvas.getContext("2d"),map,key:null};
}
function paintBoard(board,lines){
  const key=lines.join("\n");
  if(key===board.key)return;
  board.key=key;
  const {ctx}=board;
  ctx.fillStyle="#203f3a";ctx.fillRect(0,0,640,320);
  ctx.fillStyle=gold;ctx.fillRect(0,0,12,320);
  ctx.font="bold 44px sans-serif";ctx.fillText("ROOFTOP RELAY",36,57);
  ctx.fillStyle="#b4cfbf";ctx.fillRect(36,78,564,2);
  lines.forEach((s,i)=>{
    ctx.fillStyle=i===0?"#ffe1a2":"#e8f4e8";ctx.font=(i===0?"bold ":"")+"31px sans-serif";
    ctx.fillText(s,36,123+i*48,566);
  });
  board.map.needsUpdate=true;
}
export default function RooftopRelay({playerBody,multiplayer,onNotice}){
  const run=useRef(newRoofRun()),[next,setNext]=useState(0),board=useMemo(makeBoard,[]);
  const elapsed=useRef(.15),feet=useRef({x:0,y:0,z:0});
  useEffect(()=>()=>board.map.dispose(),[board]);
  useFrame((_,dt)=>{
    const p=playerBody.current?.translation();
    if(!p)return;
    const now=performance.now(),r=run.current;
    feet.current.x=p.x;feet.current.y=p.y-.81;feet.current.z=p.z;
    const event=stepRoofRun(r,feet.current,now);
    if(event){
      setNext(r.next);
      if(event==="reset")onNotice("Back on the street · Restart on Loom Studio");
      else if(event==="finish")onNotice("Rooftop finish · "+roofTime(r.last)+" · Best "+roofTime(r.best));
      else onNotice((event==="start"?"Rooftop timer started":"Checkpoint "+r.next+" of 4")+" · Land on "+roofGates[r.next].name);
    }
    elapsed.current+=dt;
    if(elapsed.current<.15 && !event)return;
    elapsed.current=0;
    const scores=multiplayer?.current?.roofStandings??[];
    const lines=[r.next ? roofTime(now-r.start)+"   →   "+roofGates[r.next].name
      : r.best?"Your best   "+roofTime(r.best):"Land on the Loom Studio ring"];
    if(scores.length){
      for(const [i,s] of scores.slice(0,3).entries())lines.push((i+1)+".  "+s.name+"   "+roofTime(s.ms));
    }else lines.push("Loom → Orchard → Arcade → Circuit","Stay above the street","Fastest clean run wins");
    paintBoard(board,lines);
  });
  return <group name="Rooftop Relay">
    {roofGates.map((g,i)=><Gate key={g.name} index={i} next={next}/>)}
    {[roofGates[0],roofGates.at(-1)].map(g=><group key={g.name} position={[g.x,g.y,g.z-2.48]}>
      {[-1.36,1.36].map(x=><mesh key={x} position={[x,.85,0]}><boxGeometry args={[.065,1.70,.065]}/><meshStandardMaterial color="#5b6356"/></mesh>)}
      <mesh position-y={1.54}><boxGeometry args={[3.76,1.90,.075]}/><meshStandardMaterial color="#315048"/></mesh>
      <mesh position={[0,1.54,.046]}><planeGeometry args={[3.68,1.84]}/><meshBasicMaterial map={board.map}/></mesh>
    </group>)}
  </group>;
}
