import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AnimationClip, AnimationMixer, NumberKeyframeTrack, MathUtils, Vector3 } from "three";

import { fitScale, teeColor } from "./wardrobe.js";
import { gestureSeconds } from "./avatarMotion.js";
import { fallAngle } from "./knockdown.js";

function Block({ size, color, position }) {
  return <mesh position={position} castShadow>
    <boxGeometry args={size}/><meshStandardMaterial color={color} flatShading/>
  </mesh>;
}

const armDown=new Vector3(0,-1,0);
function ease(value,start,end) {
  const t=MathUtils.clamp((value-start)/(end-start),0,1);
  return t*t*(3-2*t);
}

// Both right hands aim at the line between the two players. Bend the elbow
// outwards so that the wrist can turn inward without passing through the chest.
function DapArm({fit,fabric,controls}){
  const rig=useRef(),upper=useRef(),lower=useRef(),fist=useRef();
  const [hand,axis,elbow,bend]=useMemo(()=>Array.from({length:4},()=>new Vector3()),[]);
  useFrame(()=>{
    const dap=controls?.current.dap;
    const phase=dap?(performance.now()-dap.started)/(dap.durationMs||1250):-1;
    rig.current.visible=phase>=0 && phase<1;
    if(!rig.current.visible)return;
    const ready=ease(phase,0,.24)*(1-ease(phase,.72,1));
    const reach=ease(phase,.23,.48)*(1-ease(phase,.59,.81));
    const spacing=dap.distance ?? .94;
    hand.set(.035*ready,-.465+.30*ready,-.14*ready);
    hand.x+=(-.25*fit-hand.x)*reach;
    hand.y+=(-.13-hand.y)*reach;
    hand.z+=(-Math.min(.37,spacing/2)+.055-hand.z)*reach;
    const length=hand.length();
    axis.copy(hand).normalize();
    bend.set(1,-.35,.28).addScaledVector(axis,-axis.dot(bend)).normalize();
    elbow.copy(hand).multiplyScalar(.5).addScaledVector(bend,Math.sqrt(Math.max(0,.235**2-length**2/4)));
    upper.current.quaternion.setFromUnitVectors(armDown,axis.copy(elbow).normalize());
    lower.current.position.copy(elbow);
    lower.current.quaternion.setFromUnitVectors(armDown,axis.copy(hand).sub(elbow).normalize());
    fist.current.position.copy(hand);
    fist.current.rotation.y=-.28*ready;
  });
  return <group ref={rig} name="Dap arm" visible={false} position={[.25*fit,.23,0]}>
    <group ref={upper}><Block size={[.145*fit,.235,.19*fit]} position={[0,-.115,0]} color={fabric}/></group>
    <group ref={lower}><Block size={[.105,.23,.126]} position={[0,-.113,0]} color="#c59873"/></group>
    <group ref={fist} name="Dap fist"><Block size={[.122,.118,.113]} position={[0,0,0]} color="#c59873"/></group>
  </group>;
}

export default function Avatar({ speed, walkSpeed, outfit, controls, appearance = "boy" }) {
  const girl = appearance === "girl";
  const hair = girl ? "#49332e" : "#5b4639";
  const trousers = girl ? "#546b77" : "#b49d79";
  const fit = fitScale[outfit?.size] ?? 1;
  const fabric = teeColor(outfit?.color) ?? (girl ? "#548575" : "#35455b");
  const root = useRef();
  const actions = useRef();
  const gestureArm = useRef(), pose = useRef(), last = useRef(null), age = useRef(0);
  const thighs=useRef([]),shins=useRef([]);
  const riderArms=useRef([]);
  const rightArm=useRef();
  const mixer = useMemo(() => new AnimationMixer(), []);
  useEffect(() => {
    const tracks = [];
    for (const [joint, amplitude] of [["leftLeg", .53], ["rightLeg", -.53], ["leftArm", -.38], ["rightArm", .38]]) {
      tracks.push(new NumberKeyframeTrack(joint + ".rotation[x]", [0,.22,.44,.66,.88], [0,amplitude,0,-amplitude,0]));
    }
    const walk = mixer.clipAction(new AnimationClip("Walk", .88, tracks), root.current).play();
    const idle = mixer.clipAction(new AnimationClip("Idle", 2.4, [
      new NumberKeyframeTrack("chest.position[y]", [0,1.2,2.4], [1,1.014,1])
    ]), root.current).play();
    actions.current = { walk, idle };
    const model = root.current;
    return () => { mixer.stopAllAction(); mixer.uncacheRoot(model); };
  }, [mixer]);
  useFrame(({clock}, dt) => {
    if (!actions.current) return;
    const dap=controls?.current.dap;
    const phase=dap?(performance.now()-dap.started)/(dap.durationMs||1250):-1;
    const greeting=phase>=0 && phase<1;
    const weight = greeting?0:MathUtils.clamp(speed.current / 1.6, 0, 1);
    actions.current.walk.setEffectiveWeight(weight);
    actions.current.walk.setEffectiveTimeScale(MathUtils.clamp(speed.current / walkSpeed, 1, 2));
    actions.current.idle.setEffectiveWeight(1-weight);
    mixer.update(Math.min(dt,.08));
    const gesture=controls?.current.gesture;
    if (last.current !== gesture) { last.current=gesture; age.current=0; }
    const t=age.current;
    age.current+=Math.min(dt,.1);
    const pulse=(duration)=>t<duration ? Math.sin(Math.PI*t/duration) : 0;
    const punch=gesture?.name==="punch" ? pulse(gestureSeconds.punch) : 0;
    const wave=gesture?.name==="wave" ? pulse(gestureSeconds.wave) : 0;
    const hop=gesture?.name==="jump" ? pulse(gestureSeconds.jump) : 0;
    gestureArm.current.rotation.set(1.65*punch+.42*hop,0,wave*(2.4+.28*Math.sin(19*t)));
    pose.current.rotation.y=-.32*punch;
    const park=controls?.current.parkGame;
    if(park?.spin)pose.current.rotation.y+=Math.PI*2*Math.min(1,(park.time-park.spin.start)/.43);
    const role=controls?.current.vehicleRole, bike=role && controls.current.vehicleKind==="bike";
    const seated=Boolean(controls?.current.seated || controls?.current.bowling?.sitting || role), dancing=!seated && gesture?.name==="dance";
    const beat=clock.elapsedTime*5.24;
    const fall = fallAngle(controls?.current.downUntil ?? 0);
    pose.current.rotation.x=fall-.12*hop-(bike ? .10 : 0);
    pose.current.rotation.z=dancing ? .12*Math.sin(beat):0;
    pose.current.position.y=.19*Math.abs(Math.sin(fall))+(seated?-.29:dancing ? .065*Math.abs(Math.sin(beat)):0);
    const swing=controls?.current.bowling?.swing;
    if(swing && !seated){gestureArm.current.rotation.x=1.35*swing-1.22*Math.sin(Math.PI*swing);pose.current.rotation.x=-.45*swing;}
    if(dancing){pose.current.rotation.y=.34*Math.sin(beat);gestureArm.current.rotation.z=1.1+.56*Math.sin(beat);}
    rightArm.current.visible=!greeting;
    const approach=greeting?ease(phase,.04,.46)*(1-ease(phase,.61,.98)):0;
    const step=greeting?Math.max(0,(dap.distance??.94)/2-.37):0;
    pose.current.position.z=-step*approach;
    if(greeting)pose.current.rotation.set(0,0,0);
    for(let i=0;i<2;i++){
      const side=i===0?-1:1;
      thighs.current[i].rotation.x=seated?(bike?1.03:1.42):dancing ? .35*Math.sin(beat+i*Math.PI):0;
      thighs.current[i].rotation.z=bike?side*.28:0;
      shins.current[i].rotation.x=seated?(bike?-1.62:-1.48):0;
      riderArms.current[i].rotation.x=role==="driver" ? (bike ? .97 : 1.12) : bike ? .61 : 0;
      if(swing && !seated)thighs.current[i].rotation.x=side*.45*Math.sin(3*Math.PI*swing);
      if(greeting){
        thighs.current[i].rotation.x=side*.28*Math.sin(approach*Math.PI);
        riderArms.current[i].rotation.x=-.17*approach;
      }
    }
  });
  return <group name={girl ? "Girl avatar" : "Boy avatar"} ref={root}><group ref={pose}>
    <group name="chest" position-y={1}>
      <Block size={[.43*fit,.54*fit,.27*fit]} position={[0,.29-.27*fit,0]} color={fabric}/>
      {outfit && <Block size={[.145,.036,.018]} position={[0,.26,-.136*fit]} color="#ddcfb2"/>}
      <mesh position={[0,.52,0]} castShadow><icosahedronGeometry args={[.235,1]}/><meshStandardMaterial color="#c59873" flatShading/></mesh>
      <mesh position={[0,.61,.025]} scale={[1,.79,1]} castShadow><icosahedronGeometry args={[.25,1]}/><meshStandardMaterial color={hair} flatShading/></mesh>
      {girl && <group name="Tied ponytail">
        <mesh position={[.10,.626,-.145]} rotation-z={-.46} scale={[.13,.055,.075]} castShadow>
          <icosahedronGeometry args={[1,1]}/><meshStandardMaterial color={hair} flatShading/>
        </mesh>
        <mesh position={[0,.565,.249]} scale={[.085,.072,.074]} castShadow>
          <icosahedronGeometry args={[1,1]}/><meshStandardMaterial color="#e8b454" flatShading/>
        </mesh>
        <mesh position={[0,.44,.285]} rotation-x={-.27} scale={[.107,.166,.093]} castShadow>
          <icosahedronGeometry args={[1,1]}/><meshStandardMaterial color={hair} flatShading/>
        </mesh>
      </group>}
      {[-1,1].map(s=><Block key={s} size={[.032,.030,.024]} position={[s*.082,.52,-.202]} color="#46392e"/>)}
      <Block size={[.064,.055,.066]} position={[0,.478,-.209]} color="#bb8c66"/>
      <DapArm fit={fit} fabric={fabric} controls={controls}/>
      {[-1,1].map((s,i)=><group key={s} ref={i ? rightArm : undefined} name={i ? "rightArm":"leftArm"} position={[s*.25*fit,.23,0]}>
        <group ref={node=>{riderArms.current[i]=node;}}><group ref={i ? gestureArm : undefined}><Block size={[.145*fit,.23*fit,.19*fit]} position={[0,-.10*fit,0]} color={fabric}/>
        <Block size={[.115,.28,.14]} position={[0,-.34,0]} color="#c59873"/></group></group>
      </group>)}
    </group>
    {[-1,1].map((s,i)=><group key={s} name={i ? "rightLeg":"leftLeg"} position={[s*.108,.77,0]}>
      <group ref={node=>{thighs.current[i]=node;}}><Block size={[.19,.34,.21]} position={[0,-.15,0]} color={trousers}/>
        <group position-y={-.31} ref={node=>{shins.current[i]=node;}}><Block size={[.19,.35,.21]} position={[0,-.16,0]} color={trousers}/>
          <Block size={[.19,.13,.29]} position={[0,-.39,-.035]} color="#4b463f"/>
        </group></group>
    </group>)}
  </group></group>;
}


