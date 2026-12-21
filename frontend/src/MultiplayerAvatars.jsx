import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace } from "three";
import Avatar from "./Avatar.jsx";
import ChatBubble from "./ChatBubble.jsx";
import {activeDap,dapWeight} from "./dapView.js";
import {roleFor,findRide,seatPosition} from "./vehicles.js";

function NameTag({name}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const font = "600 36px system-ui, sans-serif";
    ctx.font = font;
    canvas.width = Math.ceil(ctx.measureText(name).width) + 32;
    canvas.height = 64;
    ctx.fillStyle = "#183e35";
    ctx.beginPath();
    ctx.roundRect(0, 0, canvas.width, canvas.height, 24);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = font;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(name, canvas.width / 2, 32);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [name]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <sprite position-y={2.06} scale={[texture.image.width / 240, 64 / 240, 1]}>
    <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false}/>
  </sprite>;
}

function FriendAvatar({id, name, outfit, appearance, session, sun, walkSpeed, shootingPose,traffic}) {
  const group = useRef(null);
  const speed = useRef(0);
  const controls = useRef({gesture: null, seated: false});
  const actionSeq = useRef(-1);
  const shadowAge = useRef(0);
  useEffect(() => () => {
    if (sun.current) sun.current.shadow.needsUpdate = true;
  }, [sun]);

  useFrame((_, dt) => {
    const peer = session.current?.peers.get(id);
    const pose = peer?.pose;
    const model = group.current;
    const vehicle=findRide(traffic.current?.fleet,id);
    if(vehicle){
      const role=roleFor(vehicle,id);
      const seat=seatPosition(vehicle,role);
      model.position.set(seat.x,seat.y,seat.z);model.rotation.y=seat.yaw;model.visible=true;
      speed.current=0;
      const c=controls.current;
      c.vehicleRole=role;c.vehicleKind=vehicle.kind;c.seated=false;c.gesture=null;c.dap=null;c.downUntil=0;
      return;
    }
    if(controls.current.vehicleRole){
      controls.current.vehicleRole=null;controls.current.vehicleKind=null;
      model.visible=false;
    }
    const shooter=shootingPose?.current;
    if (!pose || shooter && Math.hypot(pose.x-shooter.x,pose.z-shooter.z)<.7 && Math.abs(pose.y-shooter.y)<1.5) {
      if(model.visible && sun.current)sun.current.shadow.needsUpdate=true;
      model.visible = false;
      return;
    }
    const deltaYaw = pose.yaw - model.rotation.y;
    const turn = Math.atan2(Math.sin(deltaYaw), Math.cos(deltaYaw));
    const gap = Math.hypot(pose.x-model.position.x, pose.y-model.position.y, pose.z-model.position.z);
    const snap = !model.visible || gap > 4 || dt > .5;
    const blend = snap ? 1 : 1 - Math.exp(-14 * dt);
    model.position.x += (pose.x - model.position.x) * blend;
    model.position.y += (pose.y - model.position.y) * blend;
    model.position.z += (pose.z - model.position.z) * blend;
    model.rotation.y += turn * blend;
    model.visible = true;
    // An idle tab can pause its simulation mid-stride. Settle at its last position.
    speed.current = gap > .008 ? pose.speed : 0;
    const nextGesture = pose.action === "sit" ? null : pose.action ?? null;
    if (actionSeq.current !== pose.actionSeq || (controls.current.gesture?.name ?? null) !== nextGesture) {
      actionSeq.current = pose.actionSeq;
      controls.current.gesture = nextGesture ? {name: nextGesture} : null;
    }
    controls.current.seated = pose.action === "sit";
    const wasDown = controls.current.down;
    controls.current.downUntil = peer.downUntil ?? 0;
    controls.current.down = controls.current.downUntil > performance.now();
    const now=performance.now();
    const dap=!controls.current.down && !controls.current.seated && activeDap(session.current,id,now);
    controls.current.dap=dap || null;
    if(dap){
      const stage=dap.players.find(player=>player.id===id), weight=dapWeight(dap,now);
      model.position.x=pose.x+(stage.x-pose.x)*weight;
      model.position.z=pose.z+(stage.z-pose.z)*weight;
      model.rotation.y=pose.yaw+Math.atan2(Math.sin(stage.yaw-pose.yaw),Math.cos(stage.yaw-pose.yaw))*weight;
      controls.current.gesture=null;speed.current=0;
    }
    shadowAge.current += dt;
    if (sun.current && (snap || wasDown !== controls.current.down || shadowAge.current > .1 && (gap > .012 || Math.abs(turn) > .02 || pose.action || controls.current.down))) {
      sun.current.shadow.needsUpdate = true;
      shadowAge.current = 0;
    }
  }, -1);

  return <group name={"Friend: " + name} ref={group} visible={false}>
    <Avatar controls={controls} outfit={outfit} appearance={appearance} speed={speed} walkSpeed={walkSpeed}/>
    <NameTag name={name}/>
    <ChatBubble session={session} playerId={id} height={2.25}/>
  </group>;
}

export default function MultiplayerAvatars({session, sun, walkSpeed, shootingPose,traffic}) {
  const [roster, setRoster] = useState([]);
  const elapsed = useRef(0);
  useFrame((_, dt) => {
    elapsed.current += dt;
    if (elapsed.current < .1) return;
    elapsed.current = 0;
    const peers = session.current?.peers;
    if (!peers?.size) {
      if (roster.length) setRoster([]);
      return;
    }
    // Pose packets update Three objects directly. Only membership, names and clothes
    // need a React render.
    let count = 0, changed = false;
    for (const peer of peers.values()) {
      if (!peer.pose) continue;
      const previous = roster[count++];
      const outfit = peer.pose.outfit;
      if (previous?.id !== peer.id || previous.name !== peer.name || previous.appearance !== (peer.pose.appearance ?? "boy") ||
          previous.outfit?.size !== outfit?.size || previous.outfit?.color !== outfit?.color) changed = true;
    }
    if (changed || count !== roster.length) {
      setRoster(Array.from(peers.values()).filter(peer => peer.pose).map(({id, name, pose}) => (
        {id, name, appearance: pose.appearance ?? "boy", outfit: pose.outfit ?? null}
      )));
    }
  });
  return roster.map(peer => <FriendAvatar key={peer.id} {...peer} session={session} sun={sun} walkSpeed={walkSpeed} shootingPose={shootingPose} traffic={traffic}/>);
}
