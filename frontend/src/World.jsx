import {atWheel,stepWheel,rideCamera} from "./wheel.js";
import {RenderBranch} from "./RenderBranch.js";
import {extend} from "@react-three/fiber";
import {pulseStep,pulseCamera} from "./pulse.js";
import {BowlScreens} from "./BowlScreens.jsx";
import {bowlStep} from "./bowling.js";
import {bowlCamera} from "./bowlCamera.js";
import {bowlDoor} from "./bowlLayout.js";
import CityDetails from "./CityDetails.jsx";
import {parkStep,tuning,park,floorY} from "./trampoline.js";
import {mallZone,mallSite,byArcade,arcadeSite} from "./mallSite.js";
import {mallProduct,mallStoreAt} from "./mallStores.js";
import {rideEscalator} from "./mallAccess.js";
﻿import React, { Suspense, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { CapsuleCollider, CuboidCollider, Physics, RigidBody, useAfterPhysicsStep, useBeforePhysicsStep, useRapier } from "@react-three/rapier";
import { containPlayer, playerSpawn, playerRadius } from "./playerBounds.js";
import { Box3, Frustum, Matrix4, Sphere, Color, FrontSide, Group, InstancedMesh, MathUtils, Quaternion, Euler, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import cafeUrl from "../../blender/output/alder-cafe.glb?url";
import BreakfastTable from "./BreakfastTable.jsx";
import { tablePosition } from "./breakfast.js";
import Avatar from "./Avatar.jsx";
import MultiplayerAvatars from "./MultiplayerAvatars.jsx";
import ChatBubble from "./ChatBubble.jsx";
import {activeDap,dapWeight,nearestDapFriend} from "./dapView.js";
import { gestureSeconds } from "./avatarMotion.js";
import { fallAngle, knockdownMs, punchCooldownMs, punchDistance, recoveryGraceMs } from "./knockdown.js";
import PedestrianModel from "./PedestrianModel.jsx";
import ShopkeeperModel from "./ShopkeeperModel.jsx";
import { createGreetingState, updateGreeting } from "./shopkeeperGreeting.js";
import { pedestrianRoutes, createPedestrianState, advancePedestrian } from "./pedestrianRoute.js";
import FountainSquare, { square } from "./FountainSquare.jsx";
import CityArcades from "./CityArcades.jsx";
import ExpandedStreets from "./ExpandedStreets.jsx";
import CityBlocks from "./CityBlocks.jsx";
import RooftopRelay from "./RooftopRelay.jsx";
import DeliveryMarkers from "./DeliveryMarkers.jsx";
import CityAttractions from "./CityAttractions.jsx";
import { northDistrictAt } from "./cityExpansion.js";
import {arcades,counterAt} from "./arcades.js";
import NightMarket,{marketCart,stage} from "./NightMarket.jsx";
import MarketStreet,{benches} from "./MarketStreet.jsx";
import RetailShowroom from "./RetailShowroom.jsx";
import CinemaArt from "./CinemaArt.jsx";
import CinemaCrowd from "./CinemaCrowd.jsx";
import LocalLights from "./LocalLights.jsx";
import CinemaScreens from "./Cinema.jsx";
import {cinemaSite,cinemaZone} from "./cinemaSite.js";
import CafeProduct from "./CafeProduct.jsx";
import {insideRetail,retailDisplays,cafeDisplays} from "./retailLayout.js";
import {merchants} from "./assortment.js";
import {insideWestMarket,westMarket} from "./westMarket.js";
import LoomStudio from "./LoomStudio.jsx";
import {insideLoom,loomRail,loomTote} from "./loomLayout.js";
import { shops } from "./district.js";
import { advanceLighting, createLightingClock, sampleLighting } from "./lightingCycle.js";
import BasketballCourtArt from "./BasketballCourtArt.jsx";
import {shotSpots,rim} from "./basketballShot.js";
import HorseBoard from "./HorseBoard.jsx";
import BasketballBall from "./BasketballBall.jsx";
import {basketballCourt} from "./basketballCourt.js";
import CitySky from "./CitySky.jsx";
import TestDrivePark from "./TestDrivePark.jsx";
import MayorBanners from "./MayorBanners.jsx";
import {testDrivePark,insideTestDrivePark} from "./testDrivePark.js";
import HarborGardens from "./HarborGardens.jsx";
import {harborSite,harborStart} from "./harbor.js";
import CityTraffic from "./CityTraffic.jsx";
import StreetCrowd from "./StreetCrowd.jsx";
import Vehicles from "./Vehicles.jsx";
import {seatPosition} from "./vehicles.js";

// Fetch and parse the café while Canvas and Rapier initialize. Cafe shares this loader cache.
useLoader.preload(GLTFLoader, cafeUrl);

const Solara=React.lazy(()=>import("./Solara.jsx"));
const walkSpeed = 8; // metres per second
const runSpeed = walkSpeed * 2;

function productInReach(localX, localZ, displays) {
  let selected = null;
  let nearestDistance = 1.35;
  for (const item of displays) {
    // Both packages face the aisle. The back of the counter is staff space.
    if (localZ < item.z) continue;
    const distance = Math.hypot(localX - item.x, localZ - item.z);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      selected = item.id;
    }
  }
  return selected;
}

const premises = [
  { name: "Inside the café", x: 0, z: 0, rotation: 0, halfWidth: 4.42, roofHeight: 3.85, displays: cafeDisplays },
  ...shops.map(shop => ({
    ...shop, halfWidth: 4, roofHeight: shop.kind==="mall" ? 5.75 : 4.1,
    displays: shop.id==="clothing" ? [...loomRail,loomTote] : retailDisplays(shop)
  })),
  ...arcades.map(shop=>({...shop,compact:true,rotation:shop.facing===1?0:Math.PI,roofHeight:3,
    displays:merchants.find(m=>m.id===shop.id).items.map((id,i)=>({id,x:(i-1.5)*1.44,z:-2.1}))}))
].map(shop => ({ ...shop, cos: Math.cos(shop.rotation), sin: Math.sin(shop.rotation) }));

const browsingZones=new Set(premises.map(shop=>shop.name));

function locateShopper(position) {
  for (const shop of premises) {
    if (position.y >= shop.roofHeight) continue;
    const dx = position.x - shop.x;
    const dz = position.z - shop.z;
    const localX = dx * shop.cos - dz * shop.sin;
    const localZ = dx * shop.sin + dz * shop.cos;
    const indoors=shop.id==="clothing" ? insideLoom(localX,localZ) : shop.compact ? Math.abs(localX)<3.35 && Math.abs(localZ)<2.9 :
      shop.id ? insideRetail(localX,localZ) : Math.abs(localX)<shop.halfWidth && Math.abs(localZ)<2.95;
    if (indoors) {
      return {shop,localZ, product: productInReach(localX, localZ, shop.displays)};
    }
  }
  return {shop: null, product: null};
}
function CoffeeDisplay({item,active,onInspect}) {
  return <group position={[item.x, 1.27, item.z]} onClick={e=>{
    if(active && e.delta<5 && !document.pointerLockElement){e.stopPropagation();onInspect(item.id);}
  }}>
    <CafeProduct id={item.id} scale={.53}/>
    <mesh position={[0,.15,0]}><boxGeometry args={[.48,.42,.38]}/><meshBasicMaterial visible={false}/></mesh>
  </group>;
}

function Cafe() {
  const {scene} = useLoader(GLTFLoader, cafeUrl);
  const {renderGroup,shapes} = useMemo(() => {
    scene.updateMatrixWorld(true);
    const shapes = [];
    const batches = new Map();
    const renderGroup = new Group();
    scene.traverse(obj => {
      if (!obj.isMesh) return;
      const key = obj.geometry.uuid + obj.material.uuid;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(obj);
      if (!/^(Rear masonry|Side masonry|Shopfront pier|Display window|Panelled stall riser|Door glass|Bar top|Espresso bar|Cafe table|Stool seat|Planter|Stepped parapet|Fascia|Canvas awning|Retail shelf)/.test(obj.name.replaceAll("_"," "))) return;
      obj.geometry.computeBoundingBox();
      const bounds = obj.geometry.boundingBox;
      const center = obj.localToWorld(bounds.getCenter(new Vector3()));
      const size = bounds.getSize(new Vector3()).multiply(obj.getWorldScale(new Vector3())).multiplyScalar(.5);
      const rotation = new Euler().setFromQuaternion(obj.getWorldQuaternion(new Quaternion()));
      shapes.push({key:obj.uuid,pos:center.toArray(),half:size.toArray(),rot:[rotation.x,rotation.y,rotation.z]});
    });
    // The GLB shares geometry across trim, furnishings and coffee bags.
    for (const batch of batches.values()) {
      const first = batch[0];
      // The GLB's opaque fixtures are closed solids. The thin glass panes
      // already have front and back geometry, so one transparent pass suffices.
      if (first.material.transparent) first.material.forceSinglePass = true;
      else first.material.side = FrontSide;
      const mesh = new InstancedMesh(first.geometry, first.material, batch.length);
      batch.forEach((part,index) => mesh.setMatrixAt(index, part.matrixWorld));
      mesh.castShadow = !first.material.transparent;
      mesh.receiveShadow = true;
      renderGroup.add(mesh);
    }
    return {renderGroup,shapes};
  }, [scene]);
  return <><primitive object={renderGroup}/><RigidBody type="fixed" colliders={false}>
    {shapes.map(s=><CuboidCollider key={s.key} args={s.half} position={s.pos} rotation={s.rot}/>)}
  </RigidBody></>;
}

function Player({onWheel,cinemaSeat,traffic,playingHoops,onNearCourt,onCourtExit,appearance,marketOpen,onBench,onDapFriend,onStage,outfit,onAction,controls,onZone,onProduct,onTable,panel,mapMarker,poseRef,sun,body,multiplayer,destination,bearingLabel}) {
  const model=useRef(), speed=useRef(0), zone=useRef("");
  const courtNear=useRef(false);
  const stageNear=useRef(false);
  const benchState=useRef("");
  const sharedAction = useRef({ source: null, sequence: 0, started: 0 });
  const nearTable = useRef(false);
  const currentProduct = useRef(null);
  const velocity=useRef({x:0,z:0});
  const ridingBody=useRef(false);
  const {world,rapier}=useRapier();
  const target=useMemo(()=>new Vector3(),[]);
  const direction=useMemo(()=>new Vector3(),[]);
  const distance=useRef(3.8),jumpView=useRef(0);
  const lastShadow = useRef({ position: new Vector3(Infinity, 0, 0), heading: 0, fall: 0, visible: true, elapsed: 0 });
  const ray = useMemo(() => new rapier.Ray(target, direction), [rapier, target, direction]);
  const floorRay = useMemo(()=>new rapier.Ray({x:0,y:0,z:0},{x:0,y:-1,z:0}),[rapier]);
  function standingOnSurface(p, v) {
    floorRay.origin.x=p.x; floorRay.origin.y=p.y; floorRay.origin.z=p.z;
    const hit = world.castRayAndGetNormal(floorRay,1.1,true,rapier.QueryFilterFlags.ONLY_FIXED);
    if (!hit || hit.normal.y <= .55) return false;
    const {normal} = hit;
    const surfaceSpeed = v.x*normal.x + v.y*normal.y + v.z*normal.z;
    return hit.timeOfImpact <= .55 + playerRadius/normal.y + .045 && surfaceSpeed <= .5;
  }
  useAfterPhysicsStep(()=>{
    if (body.current && containPlayer(body.current, velocity.current)) {
      const c = controls.current;
      c.jump = c.seatRequest = false;
      c.seated = c.bench = c.gesture = null;
    }
  });
  useBeforePhysicsStep(()=>{
    if (!body.current) return;
    const c=controls.current, keys=c.keys;
    const ride=traffic.current?.ride;
    if(stepWheel(c,body.current,velocity.current,onWheel,Date.now()))return;
    if(Boolean(ride)!==ridingBody.current){
      ridingBody.current=Boolean(ride);
      body.current.collider(0).setEnabled(!ride);
      body.current.setGravityScale(ride?0:1,true);
      velocity.current.x=velocity.current.z=0;
    }
    if(cinemaSeat && !ride){
      if(c.seated!==cinemaSeat){
        body.current.collider(0).setEnabled(false);
        body.current.setGravityScale(0,true);
        body.current.setTranslation({x:cinemaSite.x+cinemaSeat.x,y:1,z:cinemaSite.z+cinemaSeat.z},true);
        body.current.setLinvel({x:0,y:0,z:0},true);
        c.yaw=0;c.pitch=-.12;
      }
      c.seated=cinemaSeat;c.gesture=null;c.jump=false;c.seatRequest=false;
      velocity.current.x=velocity.current.z=0;
      return;
    }
    if(c.seated?.room!=null && !ride){
      const last=c.seated;
      body.current.setTranslation({x:cinemaSite.x+last.x,y:1,z:cinemaSite.z+last.z-.85},true);
      body.current.collider(0).setEnabled(true);body.current.setGravityScale(1,true);c.seated=null;
    }
    if(ride){
      const seat=seatPosition(ride.v,ride.role);
      body.current.setTranslation({x:seat.x,y:seat.y+.81,z:seat.z},true);
      body.current.setLinvel({x:0,y:0,z:0},true);
      return;
    }
    c.downUntil = multiplayer?.current?.downUntil || 0;
    const down = c.downUntil > performance.now();
    if(c.takeFreeThrow){
      c.takeFreeThrow=false;
      const spot=shotSpots[c.hoopsSpot??0];
      body.current.setTranslation({x:basketballCourt.x+spot.x,y:1,z:basketballCourt.z+spot.z+.35},true);
      body.current.setLinvel({x:0,y:0,z:0},true);
      velocity.current.x=velocity.current.z=0;
      c.yaw=Math.atan2(spot.x-rim.x,spot.z-rim.z); model.current.rotation.y=c.yaw;
    }
    if (down) {
      c.seated=null; c.gesture=null; c.jump=false; c.seatRequest=false;
      velocity.current.x=0; velocity.current.z=0;
    }
    const room=multiplayer?.current;
    if(!down && !c.seated && activeDap(room,room?.selfId,performance.now())){
      c.gesture=null;c.jump=c.seatRequest=false;
      velocity.current.x=velocity.current.z=0;
      body.current.setLinvel({x:0,y:body.current.linvel().y,z:0},true);
      return;
    }
    if(pulseStep(body.current,c,velocity.current))return;
    if(bowlStep(body.current,c,velocity.current))return;
    const active=k=>!down && !c.paused && keys.has(k);
    c.yaw += (Number(active("ArrowLeft"))-Number(active("ArrowRight")))*.033;
    const side=Number(active("KeyD"))-Number(active("KeyA"));
    const forward=Number(active("KeyW")||active("ArrowUp"))-Number(active("KeyS")||active("ArrowDown"));
    const running = active("ShiftLeft") || active("ShiftRight");
    if(c.seatRequest){
      c.seatRequest=false;
      if(c.seated) c.seated=null;
      else if(c.bench){
        c.seated=c.bench;
        const [x,z]=c.seated, front=z<10?1:-1;
        body.current.setTranslation({x,y:.92,z:z+front*.77},true);
        c.gesture=null;
        model.current.rotation.y=front>0?Math.PI:0;
      }
    }
    if(c.seated && (side || forward || c.jump)) c.seated=null;
    if((side || forward) && c.gesture?.name==="dance") c.gesture=null;
    const browsing=browsingZones.has(zone.current) || mallZone(body.current.translation());
    const pace=c.parkGame ? (running?tuning.run:tuning.walk) : browsing ? (running?walkSpeed:3.2) : (running?runSpeed:walkSpeed);
    const scale = pace / (Math.hypot(side, forward) || 1);
    const vx=(side*Math.cos(c.yaw)-forward*Math.sin(c.yaw))*scale;
    const vz=(-side*Math.sin(c.yaw)-forward*Math.cos(c.yaw))*scale;
    const v=velocity.current;
    const steering=c.parkGame && c.parkGame.y>.09 ? tuning.air : .24;
    v.x=MathUtils.lerp(v.x,vx,steering); v.z=MathUtils.lerp(v.z,vz,steering);
    if(!down && !c.seated && rideEscalator(body.current,v)){c.jump=false;return;}
    let rise = body.current.linvel().y;
    if(!down && !c.seated && !c.bowling && !c.pulse)rise=parkStep(body.current,v,rise,c);
    if (c.jump) {
      c.jump = false;
      const p = body.current.translation();
      if (!c.paused && standingOnSurface(p, body.current.linvel())) {
        rise=20.6;
        c.gesture={name:"jump"};
        onAction("Jump");
      }
    }
    body.current.setLinvel({x:v.x,y:rise,z:v.z},true);
  });
  useFrame(({camera,size,clock,scene},dt)=>{
    if (!body.current || !model.current) return;
    const ride=traffic.current?.ride;
    const p=body.current.translation(), v=body.current.linvel();
    if(ride){
      const seat=seatPosition(ride.v,ride.role);
      p.x=seat.x;p.y=seat.y+.81;p.z=seat.z;
      model.current.rotation.y=seat.yaw;
    }
    if (scene.fog) {
      const parkView = MathUtils.smoothstep(p.x,testDrivePark.roadStart,testDrivePark.roadEnd);
      scene.fog.near = 27 + 20*parkView;
      // The park needs a long sightline only when it is in view.
      const parkDistance=MathUtils.smoothstep(p.z,52,92);
      const indoor=MathUtils.smoothstep(p.x,52,68)*parkDistance;
      scene.fog.far = 58 + 56*parkView*(1-parkDistance) + 13*indoor;
      // Quantise the camera range beyond opaque fog. The cloud pass draws at clip depth.
      const far=8*Math.ceil((scene.fog.far+5)/8);
      if(camera.far!==far){camera.far=far;camera.updateProjectionMatrix();}
    }
    const k=1-Math.exp(-12*Math.min(dt,.1));
    speed.current=Math.hypot(v.x,v.z);
    if(speed.current>.12){
      const heading=Math.atan2(-v.x,-v.z);
      const delta=heading-model.current.rotation.y;
      model.current.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*k;
    }
    const c=controls.current;
    const seat=c.seated;
    const nearWheel=!ride && !seat && !c.dap && !playingHoops && !(c.downUntil>performance.now()) && atWheel(p) && Math.abs(v.y)<.4;
    if(!c.wheel && c.nearWheel!==nearWheel){c.nearWheel=nearWheel;onWheel(nearWheel?"near":"")}
    if (c.gesture?.name === "punch" && c.gesture !== sharedAction.current.source) {
      model.current.rotation.y = c.yaw;
    }
    const room=multiplayer?.current,now=performance.now();
    const footPose={x:p.x,y:p.y-.81,z:p.z};
    const dap=!ride && !seat && !(c.downUntil>now) && activeDap(room,room?.selfId,now);
    c.dap=dap || null;
    const partner=room?.selfId && !ride && !seat && !playingHoops && !dap && !(c.downUntil>now) && Math.abs(v.y)<.2
      ? nearestDapFriend(room,footPose,now) : null;
    if(c.dapFriend?.id!==partner?.id){c.dapFriend=partner;onDapFriend(partner?.name??"");}
    const game=c.parkGame;
    const compression=game?Math.max(0,1-(game.time-game.landed)/.19):0;
    model.current.scale.y=1-.19*compression;
    model.current.position.x=0;
    model.current.position.z=seat && !cinemaSeat && !c.wheel ? (seat[1]<10?-.77:.77) : 0;
    if(dap){
      const stage=dap.players.find(player=>player.id===room.selfId), blend=dapWeight(dap,now);
      model.current.position.x=(stage.x-p.x)*blend;
      model.current.position.z=(stage.z-p.z)*blend;
      model.current.rotation.y+=Math.atan2(Math.sin(stage.yaw-model.current.rotation.y),Math.cos(stage.yaw-model.current.rotation.y))*k;
    }
    if(seat) model.current.rotation.y=c.wheel?-Math.PI/2:cinemaSeat ? 0 : seat[1]<10?Math.PI:0;
    if(c.pulse && c.entryFacing)model.current.rotation.y=0;
    if(c.bowling && (c.entryFacing || c.bowling.mode!=="walk"))model.current.rotation.y=0;
    if (multiplayer?.current) {
      const source = seat ?? (c.bowling?.sitting ? c.bowling : c.gesture) ?? null;
      const action = seat || c.bowling?.sitting ? "sit" : c.gesture?.name ?? null;
      const shared = sharedAction.current;
      const newGesture = source !== shared.source;
      if (newGesture) {
        shared.source = source;
        shared.sequence++;
        shared.started = clock.elapsedTime;
      }
      const active = clock.elapsedTime - shared.started < (gestureSeconds[action] ?? Infinity);
      multiplayer.current.publishPose({
        x: p.x, y: p.y + model.current.position.y, z: p.z + (seat ? model.current.position.z : 0),
        yaw: model.current.rotation.y, speed: speed.current,
        appearance, outfit: outfit ?? null, action: active ? action : null, actionSeq: shared.sequence
      }, newGesture && action === "punch");
    }
    const byCourt=!ride && Math.abs(p.x-basketballCourt.x)<7.6 && Math.abs(p.z-basketballCourt.z)<10.3 && p.y<2.2;
    if(byCourt!==courtNear.current){courtNear.current=byCourt;onNearCourt(byCourt);}
    if(playingHoops && (c.downUntil>performance.now() || !byCourt))onCourtExit();
    const atStreetLevel = !ride && p.y < 2.25;
    c.bench=atStreetLevel && benches.find(([x,z])=>Math.abs(p.x-x)<1.24 && Math.abs(p.z-z)<1.45);
    const seatLabel=cinemaSeat||c.wheel?"":seat?"Stand up":c.bench?"Sit on bench":"";
    if(seatLabel!==benchState.current){benchState.current=seatLabel;onBench(seatLabel);}
    const atStage=atStreetLevel && marketOpen && Math.hypot(p.x-stage[0],p.z-stage[1])<5.5;
    if(atStage!==stageNear.current){stageNear.current=atStage;onStage(atStage);}
    const {shop,localZ, product: shelf} = p.y>60 ? {} : locateShopper(p);
    const counter=atStreetLevel ? counterAt(p.x,p.z) : null;
    const fruit=atStreetLevel && marketOpen && Math.abs(p.x-marketCart[0])<1.78 && p.z>marketCart[1]+.35 && p.z<marketCart[1]+2.15;
    const inMall=mallZone(p), mx=p.x-mallSite.x,mz=p.z-mallSite.z;
    const boutique=c.pulse ? {name:"Gaming Arcade"} : c.bowling ? bowlDoor : game ? park : inMall && mallStoreAt(mx,p.y,mz);
    const product=p.y>60 ? null : boutique ? mallProduct(mx,p.y,mz) : atStreetLevel ? (shelf ?? counter?.id ?? (fruit?"orchard-fruit-cup":null)) : null;
    const atTable = atStreetLevel && !shop && Math.hypot(p.x-tablePosition[0],p.z-tablePosition[1]) < 1.65;
    if (atTable !== nearTable.current) { nearTable.current = atTable; onTable(atTable); }
    const inside = Boolean(shop || boutique);
    const pose = poseRef.current;
    pose.x = p.x; pose.y = p.y; pose.z = p.z;
    pose.yaw = c.yaw; pose.speed = speed.current; pose.seated = Boolean(seat);
    pose.riding=Boolean(ride);
    pose.inside = inside;
    pose.pulse=c.pulse;pose.parkGame=c.parkGame;pose.bowling=c.bowling;
    pose.grounded = !seat && speed.current > .05 && standingOnSurface(p,v);
    const marker = mapMarker.current;
    if (marker?.closest("details")?.open) {
      const x = p.x.toFixed(2), z = p.z.toFixed(2);
      if (marker.getAttribute("cx") !== x) marker.setAttribute("cx", x);
      if (marker.getAttribute("cy") !== z) marker.setAttribute("cy", z);
    }
    if (destination && bearingLabel.current) {
      const dx = destination.x - p.x, dz = destination.z - p.z;
      const metres = Math.round(Math.hypot(dx,dz));
      const direction = ["N","NE","E","SE","S","SW","W","NW"][(Math.round(Math.atan2(dx,-dz)/(Math.PI/4))+8)%8];
      const label = metres < 6 ? "· Here" : `· ${metres} m ${direction}`;
      if (bearingLabel.current.textContent !== label) bearingLabel.current.textContent = label;
    }
    if (product !== currentProduct.current) {
      currentProduct.current = product;
      onProduct?.(product);
    }
    const location = byArcade(p) ? arcadeSite.name : inMall ? (boutique?.name ?? (p.y>6?"Solara - Gallery & food court":mallSite.name)) : p.z>harborStart ? harborSite.name : insideTestDrivePark(p.x,p.z) ? testDrivePark.name :
      cinemaZone(p.x,p.y,p.z) ?? shop?.name ?? counter?.name ?? (insideWestMarket(p.x,p.z)?westMarket.name:null) ?? northDistrictAt(p.x,p.z) ?? (p.x>=20 && p.z<=6.7 ? square.name : "Market Street");
    if(location!==zone.current){zone.current=location;onZone(location);}
    // Cast from the avatar toward the trailing camera so walls retract the boom.
    const railView=shop?.id && !ride ? 1-MathUtils.smoothstep(localZ,shop.compact?-.4:-3,shop.compact?1.8:-.5) : 0;
    if(ride)target.set(ride.v.x,(ride.v.kind==="bus"?2.45:1.46)+(ride.v.height??0),ride.v.z);
    else target.set(p.x,p.y+(c.bowling?1.18:.49+.21*railView),p.z);
    // Pull the camera up and back smoothly over the pads. Retain mouse orbit
    // and damp vertical motion so the view does not bob with each landing.
    jumpView.current=game?MathUtils.damp(jumpView.current,1,tuning.damping,dt):0;
    const blendJump=jumpView.current;
    if(blendJump>.001 && !ride)target.y=MathUtils.lerp(target.y,floorY+1.9+game.y*.72,blendJump);
    const {yaw}=controls.current;
    const pitch=MathUtils.clamp(controls.current.pitch+.23*blendJump,-1.55,1.55);
    const horizontal=Math.cos(pitch);
    direction.set(Math.sin(yaw)*horizontal,Math.sin(pitch),Math.cos(yaw)*horizontal);
    const length=ride ? (ride.v.kind==="bus"?10.2:ride.v.kind==="car"?6.7:5.2)+Math.min(1.25,Math.abs(ride.v.speed)*.055) : c.bowling?4.55:shop?.id?2.05-1.89*railView:inside?2.25+4.55*blendJump:3.9+.7*blendJump;
    // Scripted cameras replace the boom entirely. Keep the normal boom ready on exit.
    const scripted=c.wheel?.boarded || cinemaSeat || playingHoops || c.bowling?.watch ||
      (c.pulse && c.pulse.mode!=="walk" && c.pulse.mode!=="setup") ||
      (c.bowling && c.bowling.mode!=="walk" && c.bowling.mode!=="setup");
    const hit=scripted?null:world.castRay(ray,Math.max(length,distance.current),true,rapier.QueryFilterFlags.ONLY_FIXED);
    const clearance=hit?Math.max(.10,hit.timeOfImpact-.16):Infinity;
    distance.current=Math.min(clearance,MathUtils.lerp(distance.current,Math.min(length,clearance),k));
    camera.position.copy(target).addScaledVector(direction,distance.current);
    if(c.parkGame){
      camera.position.y=MathUtils.clamp(camera.position.y,floorY+.35,floorY+9.28);
    }
    camera.lookAt(target);
    model.current.visible=!ride && !playingHoops && distance.current>.44;
    if(c.wheel?.boarded)rideCamera(c,camera,model.current,p);
    if(c.pulse)pulseCamera(c.pulse,camera,model.current);
    if(c.bowling)bowlCamera(c.bowling,camera,model.current);
    if(cinemaSeat){
      camera.position.set(p.x,1.34,p.z);
      camera.lookAt(cinemaSite.x+14*(cinemaSeat.room-1),2.8,cinemaSite.z-11);
      model.current.visible=false;
    }
    if(playingHoops){
      const spot=shotSpots[c.hoopsSpot??0];
      const heading=Math.atan2(spot.x-rim.x,spot.z-rim.z);
      camera.position.set(basketballCourt.x+spot.x+4.25*Math.sin(heading),2.38,basketballCourt.z+spot.z+4.25*Math.cos(heading));
      camera.lookAt(basketballCourt.x,2.67,basketballCourt.z-8.7);
    }

    // The avatar is the only moving caster. Its idle breathing is smaller than
    // one texel in the 54-metre sun shadow map; keep the last shadow while idle.
    const shadow = lastShadow.current;
    const fall = fallAngle(c.downUntil);
    shadow.elapsed += dt;
    if (sun.current && shadow.elapsed >= 1/30 &&
        (shadow.position.distanceToSquared(p) > .0004 ||
         Math.abs(model.current.rotation.y - shadow.heading) > .025 ||
         Math.abs(fall-shadow.fall) > .025 || shadow.visible !== model.current.visible)) {
      sun.current.shadow.needsUpdate = true;
      shadow.position.copy(p);
      shadow.heading = model.current.rotation.y;
      shadow.fall = fall;
      shadow.visible = model.current.visible;
      shadow.elapsed = 0;
    }
    if (panel.current?.open && panel.current.classList.contains("floating-product")) {
      camera.updateMatrixWorld();
      target.set(p.x, p.y + 1.05, p.z).project(camera);
      const style = panel.current.style;
      const x = Math.round((target.x + 1) * size.width / 2) + "px";
      const y = Math.round((1 - target.y) * size.height / 2) + "px";
      if (style.getPropertyValue("--head-x") !== x) style.setProperty("--head-x", x);
      if (style.getPropertyValue("--head-y") !== y) style.setProperty("--head-y", y);
    }
  });
  return <RigidBody ref={body} position={playerSpawn} ccd colliders={false} enabledRotations={[false,false,false]} canSleep={false}>
    <CapsuleCollider args={[.55,playerRadius]} friction={0} restitution={0}/>
    <group ref={model} position-y={-.81}>
      <Avatar appearance={appearance} controls={controls} outfit={outfit} speed={speed} walkSpeed={walkSpeed}/>
      <ChatBubble session={multiplayer}/>
    </group>
  </RigidBody>;
}

function Pedestrians({playerBody,controls,district}) {
  const [walkers] = useState(() => pedestrianRoutes.map(route => ({
    id: route.id,
    state: createPedestrianState(route),
    speed: { current: 0 }, downUntil: 0
  })));
  const groups = useRef([]);
  const lastPunch = useRef(null), nextPunchAt = useRef(0);

  useFrame((_, dt) => {
    if(!district.current?.visible)return;
    const shopper = playerBody.current?.translation();
    const now = performance.now(), c = controls.current;
    if (shopper && !c.seated && !c.paused && !(c.downUntil > now) &&
        c.gesture?.name === "punch" && lastPunch.current !== c.gesture) {
      lastPunch.current = c.gesture;
      if (now >= nextPunchAt.current) {
        nextPunchAt.current = now + punchCooldownMs;
        const source = {x:shopper.x, y:shopper.y-.81, z:shopper.z, yaw:c.yaw};
        let nearest, distance = Infinity;
        for (const walker of walkers) {
          if (walker.downUntil && now < walker.downUntil + recoveryGraceMs) continue;
          const gap = punchDistance(source, {x:walker.state.x, y:.10, z:walker.state.z});
          if (gap < distance) { nearest = walker; distance = gap; }
        }
        if (nearest) nearest.downUntil = now + knockdownMs;
      }
    }
    walkers.forEach(({ state, speed, downUntil }, index) => {
      const down = now < downUntil;
      const dancing=controls.current.gesture?.name==="dance" && shopper && Math.hypot(shopper.x-state.x,shopper.z-state.z)<4;
      if(!down && !dancing) advancePedestrian(state, dt, shopper);
      const group = groups.current[index];
      const fall = fallAngle(downUntil, now);
      group.position.set(state.x, .10 + .18*Math.sin(fall) + (dancing && !down ? .065*Math.abs(Math.sin(now*.008)):0), state.z);
      group.rotation.y = state.heading + (dancing ? .36*Math.sin(performance.now()*.004) : 0);
      group.rotation.order = "YXZ";
      group.rotation.x = fall;
      group.rotation.z = dancing && !down ? .16*Math.sin(now*.008) : 0;
      speed.current = down ? 0 : dancing ? 1.6 : state.speed;
    });
  }, -1);

  return walkers.map(({ id, speed }, index) =>
    <group key={id} name={"Market Street pedestrian: " + id}
      ref={node => { groups.current[index] = node; }}>
      <PedestrianModel speed={speed} variant={index}/>
    </group>
  );
}

function CafeShopkeeper({playerBody, onGreeting}) {
  const [greeting] = useState(createGreetingState);
  const wave = useRef(-1);
  useFrame((_, dt) => {
    if (!playerBody.current) return;
    const progress = updateGreeting(greeting, dt, playerBody.current.translation());
    if ((wave.current >= 0) !== (progress >= 0)) onGreeting(progress >= 0);
    wave.current = progress;
  }, -1);

  return <group name="Alder & Ash shopkeeper" position={[3.06,.10,-1.78]}>
    <ShopkeeperModel wave={wave}/>
    <RigidBody type="fixed" colliders={false}>
      <CapsuleCollider position={[0,.82,0]} args={[.58,.24]}/>
    </RigidBody>
  </group>;
}
extend({RenderBranch});
function AdaptiveResolution() {
  const sample = useRef({ seconds: 0, frames: 0, smoothSeconds: 0, dpr: null });
  useFrame(({ viewport, setDpr }, dt) => {
    const stats = sample.current;
    if (document.hidden || dt <= 0 || dt > .75) {
      stats.seconds = stats.frames = stats.smoothSeconds = 0;
      return;
    }
    const ceiling = viewport.initialDpr;
    if (!ceiling) return;
    stats.dpr ??= ceiling;
    stats.seconds += dt;
    stats.frames++;
    if (stats.seconds >= 2) {
      const fps = stats.frames / stats.seconds;
      stats.smoothSeconds = fps >= 57 ? stats.smoothSeconds + stats.seconds : 0;
      if (fps < 48) {
        const step = fps < 30 ? .25 : .125;
        stats.dpr = Math.max(Math.min(.7, ceiling), stats.dpr - step);
      } else if (stats.smoothSeconds >= 12) {
        stats.dpr = Math.min(ceiling, stats.dpr + .1);
        stats.smoothSeconds = 0;
      }
      stats.seconds = stats.frames = 0;
    }
    // Canvas can reapply its initial DPR when the HUD changes. Keep the
    // measured resolution in effect without scaling any HTML controls.
    if (viewport.dpr !== stats.dpr) setDpr(stats.dpr);
  });
  return null;
}
const streetLighting = [
  {
    sky: "#b8d3e0", haze: "#c4d6d8", skyLight: "#fff8e8", groundLight: "#d5c8ae",
    fill: 1.9, sunlight: "#ffffff", intensity: 2.2, position: [-5,9,7], dusk: 0
  },
  {
    sky: "#edb59f", haze: "#dbc1b7", skyLight: "#f3e9eb", groundLight: "#c9bcb4",
    fill: 1.55, sunlight: "#ffd3aa", intensity: 1.35, position: [-29,12,16], dusk: .65
  },
  {
    sky: "#24344f", haze: "#465975", skyLight: "#c2cee4", groundLight: "#9999ac",
    fill: .80, sunlight: "#c9dafe", intensity: .52, position: [6,13,-10], dusk: 1
  },
  {
    sky: "#daaeb4", haze: "#cbb8bc", skyLight: "#f2e2db", groundLight: "#c6b5ad",
    fill: 1.36, sunlight: "#ffdfbd", intensity: 1.13, position: [20,10,13], dusk: .45
  }
].map(frame => ({
  ...frame, position: new Vector3(...frame.position), sky: new Color(frame.sky),
  haze: new Color(frame.haze), skyLight: new Color(frame.skyLight),
  groundLight: new Color(frame.groundLight), sunlight: new Color(frame.sunlight)
}));

function StreetLighting({ mode, sun, dusk, playerBody, auditorium }) {
  const shadowMap = useThree(state => state.gl.shadowMap);
  const lastShadowPass = useRef(-Infinity);
  useLayoutEffect(() => {
    // Vehicles, players, and moving sunlight can all dirty the same map.
    // Submit their updates together; the main view still renders every frame.
    const original = shadowMap.autoUpdate;
    shadowMap.autoUpdate = false;
    shadowMap.needsUpdate = true;
    return () => { shadowMap.autoUpdate = original; shadowMap.needsUpdate = true; };
  }, [shadowMap]);
  useFrame(({clock},dt) => {
    const interval=clock.elapsedTime-lastShadowPass.current;
    if (sun.current.intensity>0 && sun.current.shadow.needsUpdate && interval >= (dt>1/45 ? .1 : 1/15)) {
      shadowMap.needsUpdate = true;
      lastShadowPass.current = clock.elapsedTime;
    }
  });
  const hemisphere = useRef(null);
  const [clock] = useState(createLightingClock);
  const sample = useRef({from: 0, to: 1, blend: 0});
  const roomFade=useRef(0);
  const applied = useRef(-1), shadowElapsed = useRef(1);
  useFrame(({scene}, dt) => {
    advanceLighting(clock, mode, dt);
    // Recenter the same shadow map as the player crosses city blocks.
    const player = playerBody.current?.translation();
    const anchor = sun.current.target;
    const x = player ? Math.round(player.x / 12) * 12 : 0;
    const z = player ? Math.round(player.z / 12) * 12 : 0;
    const moved = anchor.position.x !== x || anchor.position.z !== z;
    const targetFade=auditorium ? 1 : 0;
    const previousFade=roomFade.current;
    roomFade.current=MathUtils.damp(previousFade,targetFade,7,dt);
    if(Math.abs(roomFade.current-targetFade)<.002)roomFade.current=targetFade;
    if (clock.phase === applied.current && !moved && previousFade===roomFade.current) return;
    if (moved) {
      anchor.position.set(x,0,z);
      anchor.updateMatrixWorld();
      sun.current.shadow.needsUpdate = true;
    }
    applied.current = clock.phase;
    sampleLighting(clock.phase, sample.current);
    const {from, to, blend} = sample.current;
    const a = streetLighting[from], b = streetLighting[to];
    scene.background.lerpColors(a.sky, b.sky, blend);
    scene.fog.color.lerpColors(a.haze, b.haze, blend);
    hemisphere.current.color.lerpColors(a.skyLight, b.skyLight, blend);
    hemisphere.current.groundColor.lerpColors(a.groundLight, b.groundLight, blend);
    hemisphere.current.intensity = MathUtils.lerp(MathUtils.lerp(a.fill,b.fill,blend),.65,roomFade.current);
    sun.current.color.lerpColors(a.sunlight, b.sunlight, blend);
    sun.current.intensity = MathUtils.lerp(a.intensity, b.intensity, blend)*(1-roomFade.current);
    sun.current.position.lerpVectors(a.position, b.position, blend).add(anchor.position);
    dusk.current = MathUtils.lerp(a.dusk, b.dusk, blend);
    // A slow-moving sun can reuse its shadow map for several rendered frames.
    shadowElapsed.current += dt;
    if (shadowElapsed.current >= (mode === "auto" ? .24 : .075) || blend === 0) {
      sun.current.shadow.needsUpdate = true;
      shadowElapsed.current = 0;
    }
  }, -2);
  return <>
    <color attach="background" args={["#b8d3e0"]}/><fog attach="fog" args={["#c4d6d8",27,58]}/>
    <hemisphereLight ref={hemisphere}/>
    <directionalLight ref={sun} shadow-autoUpdate={false} shadow-needsUpdate castShadow shadow-mapSize-width={1024}
      shadow-mapSize-height={1024} shadow-camera-left={-27} shadow-camera-right={27}
      shadow-camera-far={79} shadow-camera-top={28} shadow-camera-bottom={-19} shadow-bias={-.0004}/>
  </>;
}

export default function World({timeOfDay = "day", ...props}){
  const netHit=useRef(-Infinity);
  const sun = useRef(null), dusk = useRef(0);
  const playerBody = useRef(null);
  const traffic=useRef(null);
  const streetVisible=!(props.cinemaSeat && props.cinemaSeat.room===props.activeRoom);
  const [loadMall,setLoadMall]=useState(false);
  const gateView=useMemo(()=>({
    exit:new Box3(new Vector3(0,0,cinemaSite.z+5.7),new Vector3(0,7,cinemaSite.z+6.4)),
    frustum:new Frustum(),matrix:new Matrix4(),door:new Sphere(new Vector3(61,3.1,110),9)
  }),[]);
  const sky=useRef(),exterior=useRef(),downtown=useRef(),townShops=useRef(),harbor=useRef(),north=useRef(),streetLife=useRef();
  // Beyond the street fog, exclude whole districts from both the colour and
  // shadow passes. Keep their physics and multiplayer state mounted.
  useFrame(({camera})=>{
    const {x,z}=camera.position;
    const c=props.controls.current;
    const inHall=!!(c.parkGame || c.bowling || c.pulse);
    const room=props.activeRoom;
    // Only cull the exterior when both camera and avatar have crossed the
    // auditorium threshold and the entire doorway is behind the view.
    const auditorium=room!=null && Math.abs(x-cinemaSite.x-14*(room-1))<6.85 &&
      camera.position.y>0 && camera.position.y<6.85 && z>cinemaSite.z-12.7 && z<cinemaSite.z+5.6;
    let enclosed=inHall;
    if(auditorium){
      camera.updateMatrixWorld();
      gateView.frustum.setFromProjectionMatrix(gateView.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      gateView.exit.min.x=cinemaSite.x+14*(room-1)-7;
      gateView.exit.max.x=gateView.exit.min.x+14;
      enclosed=!gateView.frustum.intersectsBox(gateView.exit);
    }
    if(sky.current)sky.current.visible=streetVisible && !enclosed;
    if(enclosed && exterior.current && downtown.current && streetLife.current){
      exterior.current.visible=downtown.current.visible=streetLife.current.visible=false;
      return;
    }
    const indoors=camera.position.y<11.8 && (x-mallSite.x)**2+(z-mallSite.z)**2<38.9**2;
    // The west entrance is the only opening in the rotunda. Keep the harbor
    // behind it visible, but skip the streets beyond solid walls.
    if(indoors){
      camera.updateMatrixWorld();
      gateView.frustum.setFromProjectionMatrix(gateView.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    const canSeeWest=!indoors || gateView.frustum.intersectsSphere(gateView.door);
    if(exterior.current)exterior.current.visible=streetVisible && canSeeWest;
    if(north.current)north.current.visible=z<60 && x<104;
    if(streetLife.current)streetLife.current.visible=!indoors && z<88 && x<94;
    if(downtown.current)downtown.current.visible=streetVisible && !indoors && (z<96 || x>42 && z<104);
    if(townShops.current)townShops.current.visible=streetVisible && !indoors && z<94;
    if(harbor.current)harbor.current.visible=streetVisible && !inHall && x<103;
  });
  useFrame(()=>{
    const p=props.poseRef.current;
    p.dusk=dusk.current;
    if(!loadMall && p.z>32 && p.x>-30 && p.x<=145 && !insideTestDrivePark(p.x,p.z))setLoadMall(true);
    else if(loadMall && (p.z<12 || p.x< -38))setLoadMall(false);
  });
  const [loadCinema,setLoadCinema]=useState(false);
  useFrame(()=>{if(!loadCinema && props.poseRef.current.x < -32)setLoadCinema(true);});
  const [marketOpen,setMarketOpen]=useState(false);
  const openRef=useRef(false);
  useFrame(()=>{const open=dusk.current>(openRef.current ? .40:.49); if(open!==openRef.current){openRef.current=open;setMarketOpen(open);props.onMarket(open);}},-1);
  const getSceneState = useThree(state => state.get);
  useLayoutEffect(() => {
    // Submit programs together, using the same lighting and PCF shadows as the first frame.
    const {gl, scene, camera} = getSceneState();
    gl.compile(scene, camera);
  }, [getSceneState]);
  return <>
    <AdaptiveResolution/>
    <StreetLighting auditorium={props.activeRoom!==null} mode={timeOfDay} sun={sun} dusk={dusk} playerBody={playerBody}/>
    <LocalLights room={props.activeRoom} zone={props.zone} marketOpen={marketOpen} cinemaOpen={loadCinema} dusk={dusk}/>
    <renderBranch visible={streetVisible} ref={sky}><CitySky dusk={dusk} sky={sky}/></renderBranch>
    {props.multiplayer && <MultiplayerAvatars traffic={traffic} session={props.multiplayer} sun={sun} walkSpeed={walkSpeed}
      shootingPose={props.playingHoops ? props.poseRef : null}/>}
    <Physics timeStep={1/60}>
      <renderBranch visible={streetVisible} ref={downtown} name="Outdoor street scenery">
        <MarketStreet dusk={dusk} zone={props.zone} onInspect={props.onSelectProduct}/><CityArcades zone={props.zone} onInspect={props.onSelectProduct}/>
        <TestDrivePark/><MayorBanners/>
      </renderBranch>
      {loadCinema && <Suspense fallback={null}><group position={[cinemaSite.x,0,cinemaSite.z]}>
        <CinemaArt room={props.activeRoom}>
          <CinemaCrowd occupied={props.cinema?.seats}/>
          <CinemaScreens activeRoom={props.activeRoom} cinema={props.cinema} onSeat={props.onCinemaSeat}/>
        </CinemaArt>
      </group></Suspense>}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[51.5,.5,44]} position={[93.5,-.4,110]}/>
      </RigidBody>
      {loadMall && <BowlScreens controls={props.controls} cinema={props.cinema}/>}
      {loadMall && <Suspense fallback={null}><Solara controls={props.controls} poseRef={props.poseRef} onInspect={props.onSelectProduct}/></Suspense>}
      <Vehicles traffic={traffic} body={playerBody} sun={sun} {...props}/>
      <renderBranch ref={exterior} visible={streetVisible} name="Outdoor city activities and shops">
        <group ref={harbor}><HarborGardens/></group>
        <CityDetails poseRef={props.poseRef}/>
        <CityTraffic poseRef={props.poseRef} multiplayer={props.multiplayer} district={exterior} visible={streetVisible}/>
        <StreetCrowd poseRef={props.poseRef} district={exterior} visible={streetVisible}/>
      <renderBranch ref={townShops}>
      <renderBranch ref={north}><ExpandedStreets/><CityBlocks dusk={dusk}/></renderBranch>
      <group position={[basketballCourt.x,0,basketballCourt.z]}>
        <BasketballCourtArt netHit={netHit}/>
        <HorseBoard court={props.courtState}/>
        <BasketballBall room={props.multiplayer} netHit={netHit} active={props.playingHoops} input={props.shotInput} onBasket={()=>{
          netHit.current=performance.now();
          props.onBasket();
        }} onReady={props.onShotReady}/>
        <RigidBody type="fixed" colliders={false}>
          {[-1,1].map(side=><CuboidCollider key={side} position={[0,1.64,side*9.75]} args={[.13,1.52,.13]}/>)}
        </RigidBody>
      </group>
      <DeliveryMarkers/>
      <RooftopRelay playerBody={playerBody} multiplayer={props.multiplayer} onNotice={props.onAction}/>
      <CityAttractions playerBody={playerBody} controls={props.controls} onNotice={props.onAction}/>
      {marketOpen && <NightMarket controls={props.controls} playerBody={playerBody}/>}
      <FountainSquare playerBody={playerBody} controls={props.controls} onReply={props.onAction}/>
      <Cafe/>
      <BreakfastTable outing={props.outing}/>
      {shops.map(shop => <group key={shop.id} position={[shop.x,0,shop.z]} rotation-y={shop.rotation}>
        {shop.id==="clothing" ? <LoomStudio shop={shop} active={props.insideLoom} inspect={props.onSelectTee} preview={props.preview}/> :
          <RetailShowroom shop={shop} active={props.zone===shop.name} onInspect={props.onSelectProduct}/>}
      </group>)}
      {cafeDisplays.map(item => <CoffeeDisplay key={item.id} item={item} active={props.zone===premises[0].name} onInspect={props.onSelectProduct}/>)}
      </renderBranch>
      </renderBranch>
      <Player traffic={traffic} marketOpen={marketOpen} {...props} sun={sun} body={playerBody}/>
      <renderBranch ref={streetLife}>
      <Pedestrians district={streetLife} controls={props.controls} playerBody={playerBody}/>
      <CafeShopkeeper playerBody={playerBody} onGreeting={props.onGreeting}/>
      </renderBranch>
    </Physics>
  </>;
}











