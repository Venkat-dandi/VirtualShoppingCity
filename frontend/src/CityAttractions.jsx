import React, {useEffect, useMemo, useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {CuboidCollider, CylinderCollider, RigidBody} from "@react-three/rapier";
import {Batch} from "./MarketStreet.jsx";
import {Sign} from "./StreetShop.jsx";
import {createSoundOutput} from "./citySound.js";
import {attractions, createAttractionState, gates, notes, stepChimes, stepRace, tunes} from "./cityAttractions.js";

const brass = "#c49b56", dark = "#384846";
const [track, garden, court] = attractions;

function fixtures(kind) {
  const parts = {box:[], disc:[], post:[], walls:[]};
  function add(shape, x, y, z, width, height, depth, color) {
    parts[shape].push({position:[x,y,z], scale:[width,height,depth], color});
  }
  function wall(x,y,z,w,h,d,color) {
    add("box",x,y,z,w,h,d,color);
    parts.walls.push({pos:[x,y,z],half:[w/2,h/2,d/2]});
  }
  // Flush paving retains the shared city floor collider.
  add("box",0,.104,0,9.6,.02,14.8,kind === "clockwork" ? "#bd9978" : kind === "chimes" ? "#b1bd9f" : "#aba8b0");
  for (const side of [-1,1]) {
    add("box",side*4.54,.12,0,.09,.01,14.45,brass);
    add("box",0,.12,side*7.15,9.15,.01,.09,brass);
  }
  wall(0,1.76,-6.7,5.6,1.0,.20,kind === "clockwork" ? "#824b3c" : kind === "chimes" ? "#365c54" : "#46465f");
  for(const side of [-1,1]) wall(side*2.40,.71,-6.7,.14,1.4,.14,dark);
  if(kind === "clockwork") {
    for (const [i,[x,z]] of gates.entries()) {
      const paint = ["#aa6247","#657d71","#4b718a","#91536b"][i];
      for(const side of [-1,1]) {
        wall(x+side*1.09,1.30,z,.19,2.45,.23,paint);
        add("box",x+side*1.09,.5,z,.22,.2,.25,brass);
      }
      wall(x,2.54,z,2.44,.40,.25,paint);
      for(let j=0;j<7;j++) add("box",x+(j-3)*.28,.129,z,.25,.014,.24,j%2 ? dark : "#f4e6cc");
    }
  } else if (kind === "chimes") {
    for(const note of notes) {
      add("disc",note.x,.14,note.z,1.73,.04,1.73,brass);
      add("disc",note.x,.173,note.z,1.52,.035,1.52,note.color);
    }
    // The instrument's graduated brass pipes sit behind its playable pads.
    for(let i=0;i<9;i++) {
      const x=(i-4)*.47, h=1.08+i*.20;
      add("post", x,.36+h/2,-5.4,.29,h,.29,brass);
      add("post", x,.37+h,-5.4,.20,.014,.20,dark);
    }
    wall(0,.27,-5.4,4.45,.32,.66,"#535f4f");
  } else {
    add("disc",0,.23,0,3.30,.24,3.30,"#747380");
    add("disc",0,.52,0,2.34,.36,2.34,dark);
    add("post",0,1.18,0,.29,1.05,.29,brass);
    for (let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      add("disc",Math.sin(a)*3.4,.127,Math.cos(a)*3.4,.17,.018,.17,"#ece2bb");
    }
  }
  return parts;
}

function Plaza({place,instruction,children}) {
  const parts = useMemo(() => fixtures(place.id),[place]);
  return <group name={place.name} position={[place.x,0,place.z]}>
    {parts.box.length > 0 && <Batch parts={parts.box}><boxGeometry/></Batch>}
    {parts.disc.length > 0 && <Batch parts={parts.disc}><cylinderGeometry args={[.5,.5,1,24]}/></Batch>}
    {parts.post.length > 0 && <Batch parts={parts.post}><cylinderGeometry args={[.5,.5,1,10]}/></Batch>}
    <RigidBody type="fixed" colliders={false}>
      {parts.walls.map(({pos,half},i) => <CuboidCollider key={i} position={pos} args={half}/>)}
      {place === court && <CylinderCollider position={[0,.70,0]} args={[.60,1.62]}/>}
    </RigidBody>
    <Sign text={place.name.toUpperCase()} width={5.10} height={.46} position={[0,1.94,-6.59]}/>
    <Sign text={instruction} width={5.12} height={.26} position={[0,1.51,-6.59]}/>
    {children}
  </group>;
}

function Marker({marker,radius}) {
  return <mesh ref={marker} rotation-x={-Math.PI/2}>
    <ringGeometry args={[radius-.065,radius,32]}/>
    <meshBasicMaterial color="#fff0ac" toneMapped={false}/>
  </mesh>;
}

function Orrery({armature}) {
  return <group ref={armature} position-y={2.08} rotation-z={.25}>
    <mesh><icosahedronGeometry args={[.49,1]}/><meshStandardMaterial color="#ddac4d" roughness={.54}/></mesh>
    {[.85,1.36,1.87].map((r,i) => <group key={r} rotation={[.40+i*.38,i*1.6,.35*i]}>
      <mesh rotation-x={Math.PI/2}><torusGeometry args={[r,.027,5,44]}/><meshStandardMaterial color={brass}/></mesh>
      <mesh position={[r,0,0]}><icosahedronGeometry args={[.16+i*.075,1]}/><meshStandardMaterial color={["#69b2b0","#c9795b","#8298c1"][i]}/></mesh>
    </group>)}
  </group>;
}

function chime(audio, output, hz) {
  if (audio?.state !== "running" || !output) return;
  for(const [multiple,volume] of [[1,.13],[2.01,.028]]) {
    const oscillator=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime;
    oscillator.frequency.value=hz*multiple;
    gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(volume,t+.015);
    gain.gain.exponentialRampToValueAtTime(.001,t+.8);
    oscillator.connect(gain).connect(output.node);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    oscillator.start(t); oscillator.stop(t+.82);
  }
}

export default function CityAttractions({playerBody,controls,onNotice}) {
  const progress = useRef(null);
  if (!progress.current) progress.current = createAttractionState();
  const nextGate = useRef(null), nextNote = useRef(null), armature = useRef(null);
  const audio = useRef(null), previousGesture = useRef(null), spin = useRef(0);
  const output = useRef(null);
  useEffect(() => {
    function unlock(event) {
      const p = playerBody.current?.translation();
      if (!p || controls.current.paused || Math.hypot(p.x-garden.x,p.z-garden.z)>13 ||
          event.target.closest?.("input,textarea,[contenteditable=true]")) return;
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try {
        audio.current ??= new Audio();
        output.current ??= createSoundOutput(audio.current);
        if (audio.current.state === "suspended") audio.current.resume().catch(()=>{});
      } catch { /* Note names and the lit pad also show the tune visually. */ }
    }
    window.addEventListener("keydown",unlock);
    window.addEventListener("pointerdown",unlock);
    return () => {
      window.removeEventListener("keydown",unlock);
      window.removeEventListener("pointerdown",unlock);
      output.current?.dispose();
      output.current=null;
      audio.current?.close().catch(()=>{});
      audio.current=null;
    };
  },[playerBody,controls]);
  useFrame((_, dt) => {
    const p=playerBody.current?.translation();
    if (!p || controls.current.paused || document.hidden) return;
    const s=progress.current;
    const notice=stepRace(s,p.x-track.x,p.z-track.z,dt<.5 ? dt : 0);
    if (notice) onNotice(notice);
    const hit=stepChimes(s,p.x-garden.x,p.z-garden.z);
    if(hit){chime(audio.current,output.current,notes[hit.note].hz);onNotice(hit.notice);}
    const gate=gates[s.nextGate], note=notes[tunes[s.tune][s.noteIndex]];
    nextGate.current.position.set(gate[0],.15,gate[1]);
    nextNote.current.position.set(note.x,.21,note.z);
    const gesture=controls.current.gesture;
    if(previousGesture.current!==gesture && gesture?.name==="wave" && Math.hypot(p.x-court.x,p.z-court.z)<5.2){
      spin.current=8;
      onNotice("The brass planets whirl into orbit!");
    }
    previousGesture.current=gesture;
    if(Math.hypot(p.x-court.x,p.z-court.z)<55) {
      armature.current.rotation.y+=Math.min(dt,.1)*(.12+.24*spin.current);
      spin.current=Math.max(0,spin.current-dt);
    }
  });

  return <>
    <Plaza place={track} instruction="CROSS THE NUMBERED GATES IN ORDER">
      {gates.map(([x,z],i) => <Sign key={i} text={String(i+1)} position={[x,2.55,z+.13]} width={.45} height={.34}/>)}
      <Marker marker={nextGate} radius={.86}/>
    </Plaza>
    <Plaza place={garden} instruction="STEP ON THE LIT PADS TO PLAY A MELODY">
      {notes.map(note => <group key={note.name} rotation-x={-Math.PI/2} position={[note.x,.197,note.z]}>
        <Sign text={note.name} position={[0,0,0]} width={.67} height={.59}/>
      </group>)}
      <Marker marker={nextNote} radius={.83}/>
    </Plaza>
    <Plaza place={court} instruction="WAVE TO SET THE PLANETS IN MOTION"><Orrery armature={armature}/></Plaza>
  </>;
}
