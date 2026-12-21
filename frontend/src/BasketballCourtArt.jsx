import React, {useEffect, useMemo, useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Float32BufferAttribute, SRGBColorSpace} from "three";
import {Batch} from "./MarketStreet.jsx";

// The texture is painted in court metres, with the camera-facing baseline at +Z.
function makeCourtPaint() {
  const canvas = document.createElement("canvas");
  canvas.width = 832;
  canvas.height = 1280;
  const ctx = canvas.getContext("2d");
  ctx.scale(64,64);
  ctx.translate(6.5,10);
  ctx.fillStyle = "#174d50";
  ctx.fillRect(-6.5,-10,13,20);
  ctx.fillStyle = "#548c86";
  ctx.fillRect(-5.9,-9.2,11.8,18.4);
  ctx.lineWidth = .065;
  ctx.strokeStyle = "#fff0cb";
  for (const rotation of [0,Math.PI]) {
    ctx.save();
    ctx.rotate(rotation);
    ctx.fillStyle = "#327274";
    ctx.beginPath();
    ctx.moveTo(-5.45,-9.2);
    ctx.lineTo(-5.45,-8.7);
    ctx.arc(0,-8.7,5.45,Math.PI,0,true);
    ctx.lineTo(5.45,-9.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#b6684d";
    ctx.fillRect(-1.65,-9.2,3.3,4.4);
    ctx.strokeRect(-1.65,-9.2,3.3,4.4);
    ctx.beginPath();
    ctx.arc(0,-4.8,1.65,0,Math.PI);
    ctx.stroke();
    ctx.setLineDash([.17,.17]);
    ctx.beginPath();
    ctx.arc(0,-4.8,1.65,Math.PI,Math.PI*2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0,-8.7,.95,0,Math.PI);
    ctx.stroke();
    ctx.fillStyle="#ffedcd";
    for (const x of [-1.65,1.65]) {
      for (const z of [-7.3,-6.68,-6.06]) ctx.fillRect(x<0 ? x-.20:x,z,.20,.07);
    }
    ctx.restore();
  }
  ctx.strokeRect(-5.9,-9.2,11.8,18.4);
  ctx.beginPath();
  ctx.moveTo(-5.9,0);ctx.lineTo(5.9,0);ctx.stroke();
  ctx.beginPath();
  ctx.arc(0,0,1.57,0,Math.PI*2);
  ctx.fillStyle="#184e51";ctx.fill();ctx.stroke();
  // A sunset and a row of rooflines form the painted centre-court badge.
  ctx.save();
  ctx.beginPath();ctx.arc(0,0,1.34,0,Math.PI*2);ctx.clip();
  ctx.beginPath();ctx.arc(.18,-.24,.78,0,Math.PI*2);
  ctx.fillStyle="#edaf67";ctx.fill();
  ctx.fillStyle="#da8160";
  for (const [x,top,width] of [[-1.38,.17,.47],[-.92,-.08,.38],[-.53,.22,.34],[-.18,-.38,.43],[.27,-.12,.38],[.68,.13,.36],[1.06,-.02,.4]]) {
    ctx.fillRect(x,top,width,1.36);
  }
  ctx.fillStyle="#164e51";ctx.fillRect(-1.34,.48,2.68,.45);
  ctx.restore();
  ctx.font="bold .24px Arial,sans-serif";
  ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#fff2cc";
  ctx.fillText("MARKET STREET",0,.72);

  // Tiny fixed flecks break up the broad blocks of outdoor acrylic paint.
  let seed=27;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  ctx.fillStyle="rgba(255,239,207,.13)";
  for(let i=0;i<9200;i++) ctx.fillRect(random()*13-6.5,random()*20-10,.012+random()*.015,.016);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function courtFixtures() {
  const boxes=[],rope=[],ropeColors=[];
  const cream="#f5dfac", steel="#344e50", pad="#376b68";
  function box(x,y,z,w,h,d,color){boxes.push({position:[x,y,z],scale:[w,h,d],color});}
  function wire(a,b,color) {
    rope.push(...a,...b);
    const rgb=new Color(color);
    ropeColors.push(rgb.r,rgb.g,rgb.b,rgb.r,rgb.g,rgb.b);
  }
  box(0,.065,0,13,.106,20,"#365e5c");
  for(const end of [-1,1]){
    function part(x,y,z,w,h,d,color){box(x,y,end*z,w,h,d,color);}
    const front=9.245;
    part(0,1.79,9.74,.14,3.34,.16,steel);
    part(0,.76,9.74,.24,1.28,.27,pad);
    part(0,.18,9.74,.45,.12,.44,steel);
    part(0,3.50,9.54,.13,.14,.5,steel);
    for(const x of [-.91,.91]) part(x,3.51,9.285,.055,1.1,.07,cream);
    for(const y of [2.975,4.045]) part(0,y,9.285,1.87,.055,.07,cream);
    for(const x of [-.30,.30]) part(x,3.29,front,.033,.45,.014,"#fff6dd");
    for(const y of [3.075,3.51]) part(0,y,front,.63,.033,.014,"#fff6dd");
    part(0,3.05,9.105,.12,.052,.31,"#cf582d");

    // Twelve knotted diamonds taper into an open mouth below each iron rim.
    const rows=4, count=12;
    function knot(row,index) {
      const angle=(index+row*.5)*Math.PI*2/count;
      const radius=[.302,.282,.235,.194,.185][row];
      return [Math.cos(angle)*radius,3.035-row*.115,end*(8.7+Math.sin(angle)*radius)];
    }
    for(let row=0;row<rows;row++) for(let i=0;i<count;i++) {
      const color=row===3?"#e9b78d":"#fff2d6";
      wire(knot(row,i),knot(row+1,i),color);
      wire(knot(row,i),knot(row+1,i-1),color);
    }
    for (const x of [-6,6]) {
      part(x,2.15,9.6,.10,4.05,.10,steel);
      part(x,4.15,9.4,.58,.12,.44,steel);
      part(x,4.077,9.38,.48,.035,.34,"#fbe6ae");
    }
  }
  const lines = new BufferGeometry();
  lines.setAttribute("position",new Float32BufferAttribute(rope,3).setUsage(DynamicDrawUsage));
  lines.setAttribute("color",new Float32BufferAttribute(ropeColors,3));
  // The active hoop is generated first. Keep just its net's resting shape.
  return {boxes,lines,rest:new Float32Array(rope.slice(0,rope.length/2))};
}

export default function BasketballCourtArt({netHit}){
  const paint=useMemo(makeCourtPaint,[]);
  const {boxes,lines,rest}=useMemo(courtFixtures,[]);
  const moving=useRef(false);
  useFrame(()=>{
    const elapsed=(performance.now()-(netHit?.current ?? -Infinity))*.001;
    const position=lines.attributes.position;
    if(elapsed>=.95 || elapsed<0) {
      if(moving.current) {
        position.array.set(rest);
        position.needsUpdate=true;
        moving.current=false;
      }
      return;
    }
    moving.current=true;
    for(let i=0;i<rest.length;i+=3){
      const depth=Math.max(0,(3.035-rest[i+1])/.46);
      const phase=Math.max(0,elapsed-depth*.055);
      // A downward pulse travels from the rim to the mouth, then rebounds.
      const pulse=Math.sin(phase*16)*Math.exp(-phase*6)*depth*(1-elapsed/.95);
      position.array[i]=rest[i]*(1+pulse*.58);
      position.array[i+1]=rest[i+1]-.19*pulse;
      position.array[i+2]=-8.7+(rest[i+2]+8.7)*(1+pulse*.58)-.045*pulse;
    }
    position.needsUpdate=true;
  });
  useEffect(()=>()=>{paint.dispose();lines.dispose();},[paint,lines]);
  return <group name="Market Street basketball court">
    <Batch parts={boxes}><boxGeometry/></Batch>
    <mesh position-y={.12} rotation-x={-Math.PI/2} receiveShadow>
      <planeGeometry args={[13,20]}/><meshStandardMaterial map={paint} roughness={.97}/>
    </mesh>
    {[-1,1].map(end=><group key={end}>
      <mesh position={[0,3.51,end*9.28]}>
        <boxGeometry args={[1.78,1.02,.06]}/><meshStandardMaterial transparent opacity={.48} color="#a8d9d3" roughness={.34} depthWrite={false}/>
      </mesh>
      <mesh position={[0,3.05,end*8.7]} rotation-x={Math.PI/2}>
        <torusGeometry args={[.31,.027,7,40]}/><meshStandardMaterial color="#eb602e" roughness={.55}/>
      </mesh>
    </group>)}
    <lineSegments geometry={lines}><lineBasicMaterial vertexColors/></lineSegments>
  </group>;
}
