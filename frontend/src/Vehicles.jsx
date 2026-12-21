import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {useFrame} from "@react-three/fiber";
import {CuboidCollider,RigidBody} from "@react-three/rapier";
import VehicleArt from "./VehicleArt.jsx";
import Avatar from "./Avatar.jsx";
import ChatBubble from "./ChatBubble.jsx";
import {roleFor,freePassenger,occupants,busSeats,canBoard,exitPosition,findRide,seatPosition,vehicleAirborne} from "./vehicles.js";

const surface=.10;
const stopped={current:0};
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

function Vehicle({v,appearance,outfit,localRole,multiplayer}) {
  const group=useRef(null),rigid=useRef(null),motion=useRef(v);
  motion.current=v;
  const rider=useRef({vehicleRole:localRole,vehicleKind:v.kind});
  rider.current.vehicleRole=localRole;
  const transform=useMemo(()=>({x:0,y:.52,z:0}),[]);
  const rotation=useMemo(()=>({x:0,y:0,z:0,w:1}),[]);
  // The rider shares the visual transform exactly, even between network updates.
  const anchor=localRole ? seatPosition({...v,x:0,z:0,yaw:0,height:0},localRole) : null;
  useFrame(()=>{
    const height=v.height??0;
    group.current.position.set(v.x,surface+height,v.z);
    group.current.rotation.y=v.yaw;
    if(v.kind==="bike")group.current.rotation.z=.20*v.steer*Math.min(1,Math.abs(v.speed)/9);
    if(rigid.current){
      transform.x=v.x; transform.y=.52+height; transform.z=v.z;
      rotation.y=Math.sin(v.yaw/2);rotation.w=Math.cos(v.yaw/2);
      rigid.current.setNextKinematicTranslation(transform);
      rigid.current.setNextKinematicRotation(rotation);
    }
  },-2);
  return <>
    <group ref={group} name={"Street vehicle "+v.kind}>
      <VehicleArt kind={v.kind} motion={motion}/>
      {anchor && <group position={[anchor.x,anchor.y-surface,anchor.z]} name={"Local "+localRole}>
        <Avatar appearance={appearance} outfit={outfit} controls={rider} speed={stopped} walkSpeed={8}/>
        <ChatBubble session={multiplayer} height={1.87}/>
      </group>}
    </group>
    <RigidBody ref={rigid} type="kinematicPosition" position={[v.x,.52,v.z]} rotation={[0,v.yaw,0]} colliders={false}>
      <CuboidCollider args={v.kind==="bus"?[1.12,1.23,3.37]:v.kind==="car"?[.87,.41,1.72]:[.25,.40,.91]} position={[0,v.kind==="bus"?.84:0,0]} friction={.2}/>
    </RigidBody>
  </>;
}

export default function Vehicles({traffic,vehicleCommand,onVehicle,controls,body,multiplayer,poseRef,appearance,outfit,onAction,playingHoops,sun}){
  const fleetView=useRef({owner:null,vehicles:[]});
  const [models,setModels]=useState([]);
  const ride=useRef(null), pending=useRef(false), lastHud=useRef("");
  const input=useRef({code:"",at:0,pending:0,revision:0,retryAt:0});
  const shadowAt=useRef(0);
  const [occupant,setOccupant]=useState(null);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);

  function nearest(fleet,p) {
    let best=null, dist=Infinity;
    for(const v of fleet) {
      const d=Math.hypot(v.x-p.x,v.z-p.z);
      if(!canBoard(v,p))continue;
      const full=Boolean(v.driver && !freePassenger(v)), bestFull=Boolean(best?.driver && !freePassenger(best));
      if(!best || (bestFull && !full) || (bestFull===full && d<dist)){dist=d;best=v;}
    }
    return best;
  }
  function placeOnFoot(exit) {
    if(!exit || !body.current)return;
    body.current.setTranslation({x:exit.x,y:exit.y+.82,z:exit.z},true);
    body.current.setLinvel({x:0,y:0,z:0},true);
  }
  async function toggle(requested){
    const p=body.current?.translation(), c=controls.current;
    if(!p || c.wheel || playingHoops || c.paused || c.downUntil>performance.now() || pending.current)return;
    const room=multiplayer?.current;
    if(!room?.vehicles || !room.selfId)return;
    const fleet=room.vehicles, me=room.selfId;
    const current=findRide(fleet,me);
    const v=current ?? nearest(fleet,{x:p.x,y:p.y-.81,z:p.z});
    if(!v)return;
    const role=current ? (v.driver===me?"driver":"passenger") : requested;
    if(!current && (role!=="driver" && role!=="passenger" || (role==="driver"?v.driver:!freePassenger(v)))) return;
    pending.current=true;
    try{
      const result=await room.vehicleAction(current ? {type:"exit",vehicle:v.id} : {type:"board",vehicle:v.id,seat:role});
      if(current && result?.exit && mounted.current && room.selfId===me){
        if(ride.current)ride.current.exit=result.exit;
        else placeOnFoot(result.exit);
      }
    }catch(error){if(mounted.current)onAction(error.message || "Unable to change seats");}
    finally{pending.current=false;}
  }
  useLayoutEffect(()=>{
    vehicleCommand.current={toggle,jump(){
      const driver=ride.current;
      if(driver?.role==="driver" && !controls.current.paused && !driver.v.airborne)driver.jumpSeq++;
    }};
    return ()=>{vehicleCommand.current=null;};
  });

  useFrame((_,dt)=>{
    const rb=body.current;
    if(!rb)return;
    const c=controls.current, room=multiplayer?.current;
    const me=room?.vehicles ? room.selfId : null;
    const fleet=me ? room.vehicles : [];
    const previousFleet=fleetView.current.vehicles;
    if(fleetView.current.owner!==me){
      // Seed the visuals at the room's current positions, including occupied seats.
      const vehicles=fleet.map(v=>({...v}));
      fleetView.current={owner:me,vehicles};
      setModels(vehicles);
      input.current={code:"",at:0,pending:0,revision:0,retryAt:0};
    }
    const shown=fleetView.current.vehicles;
    const own=findRide(fleet,me), role=own ? roleFor(own,me) : null;
    const keys=c.keys;
    const throttle=c.paused?0:Number(keys.has("KeyW")||keys.has("ArrowUp"))-Number(keys.has("KeyS")||keys.has("ArrowDown"));
    const turn=c.paused?0:Number(keys.has("KeyA")||keys.has("ArrowLeft"))-Number(keys.has("KeyD")||keys.has("ArrowRight"));
    if(own && role==="driver"){
      const nitro=!c.paused && (keys.has("ShiftLeft") || keys.has("ShiftRight"));
      const jumpSeq=ride.current?.id===own.id && ride.current.role==="driver" ? ride.current.jumpSeq : 0;
      const now=performance.now(), transmission=input.current, code=[own.id,throttle,turn,nitro,jumpSeq].join(",");
      // The relay discards stale sequence numbers. Send releases without waiting for a round trip.
      if(transmission.pending<3 && now-transmission.at>=38 && now>=transmission.retryAt && (code!==transmission.code || (throttle||turn) && now-transmission.at>270)){
        const revision=++transmission.revision;
        transmission.pending++; transmission.code=code;transmission.at=now;
        room.vehicleAction({type:"drive",vehicle:own.id,throttle,turn,nitro,jumpSeq}).catch(()=>{
          if(revision!==transmission.revision)return;
          transmission.code="";transmission.retryAt=performance.now()+300;
        }).finally(()=>{transmission.pending--;});
      }
    }else input.current.code="";
    // Save the old seat before applying a replacement fleet on reconnect.
    if(!own && ride.current && !ride.current.exit){
      ride.current.exit=exitPosition(ride.current.v,ride.current.role,previousFleet);
    }
    const blend=1-Math.exp(-18*Math.min(.2,dt));
    let moving=false;
    for(const v of shown){
      const raw=fleet.find(vehicle=>vehicle.id===v.id);
      if(!raw)continue;
      const gap=Math.hypot(raw.x-v.x,raw.z-v.z);
      const height=raw.height??0, oldHeight=v.height??0;
      moving ||= gap>.003 || Math.abs(height-oldHeight)>.005 || v.driver!==raw.driver || v.passenger!==raw.passenger;
      const t=gap>5 ? 1 : blend;
      v.x+=(raw.x-v.x)*t;v.z+=(raw.z-v.z)*t;v.yaw+=angleDelta(raw.yaw,v.yaw)*t;
      v.speed=raw.speed;
      v.steer+=(raw.steer-v.steer)*t;
      v.distance+=(raw.distance-v.distance)*t;
      v.height=height===0 && oldHeight<.025 ? 0 : oldHeight+(height-oldHeight)*t;
      v.nitro=Boolean(raw.nitro);
      v.airborne=vehicleAirborne(raw);
      v.supportHeight=raw.supportHeight??0;
      v.verticalSpeed=raw.verticalSpeed??0;
      v.driver=raw.driver;v.passenger=raw.passenger;
      if(v.kind==="bus")for(const key of busSeats)v[key]=raw[key];
    }
    const now=performance.now();
    if(moving && sun.current && now>=shadowAt.current){
      sun.current.shadow.needsUpdate=true;shadowAt.current=now+85;
    }
    const v=own && shown.find(vehicle=>vehicle.id===own.id);
    const previous=ride.current;
    if(v){
      if(!previous || previous.id!==v.id || previous.role!==role){
        setOccupant({id:v.id,role});
        c.yaw=v.yaw;c.pitch=.28;c.gesture=c.seated=null;c.jump=c.seatRequest=false;
        ride.current={id:v.id,role,v,lastYaw:v.yaw,jumpSeq:0};
      }else c.yaw+=angleDelta(v.yaw,previous.lastYaw);
      ride.current.lastYaw=v.yaw;
      c.vehicleRole=role;c.vehicleKind=v.kind;
    }else if(previous){
      // The shared seat can disappear on a disconnect as well as a normal exit.
      placeOnFoot(previous.exit ?? exitPosition(previous.v,previous.role,shown));
      setOccupant(null); c.vehicleRole=null;c.vehicleKind=null;
      c.keys.clear(); c.jump=c.seatRequest=false;
      ride.current=null;
    }
    traffic.current={fleet:shown,ride:ride.current};
    poseRef.current.vehicles=shown;
    const p=rb.translation();
    const near=!v && !c.seated && !playingHoops && nearest(fleet,{x:p.x,y:p.y-.81,z:p.z});
    // Only the dashboard needs this reading. Publishing every km/h through
    // the top-level Game state reconciles the entire city during acceleration.
    poseRef.current.vehicleSpeedKmh=Math.round(Math.abs(v?.speed??0)*3.6);
    const hud={near:near?.kind??null,role,kind:v?.kind??null,driverAvailable:!!near && !near.driver,
      seats:(v||near)?.kind==="bus"?occupants(v||near).length:null,passengerAvailable:!!near && !!freePassenger(near),reverse:(v?.speed??0)<-.1,
      nitro:!!v?.nitro,airborne:!!v?.airborne,blocked:role==="driver" && throttle ? own?.blocked : null,backing:throttle<0};
    const key=[hud.near,hud.seats,role,hud.kind,hud.driverAvailable,hud.passengerAvailable,hud.nitro,hud.airborne,hud.blocked,hud.reverse,hud.blocked && hud.backing].join("|");
    if(key!==lastHud.current){lastHud.current=key;onVehicle(hud);}
  },-3);
  return models.map(v=><Vehicle key={v.id} v={v} localRole={occupant?.id===v.id?occupant.role:null}
    multiplayer={multiplayer} appearance={appearance} outfit={outfit}/>);
}
