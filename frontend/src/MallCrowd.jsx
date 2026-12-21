import React, {useEffect, useMemo, useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {CanvasTexture, Color, DynamicDrawUsage, Frustum, Matrix4, Object3D, Sphere, SRGBColorSpace} from "three";
import {mallStores} from "./mallStores.js";

const colors=(...values)=>values.map(value=>new Color(value));
const coats=colors("#ba4c42","#36847d","#f5c55e","#7482ad","#b05878","#43619a","#9ca84b","#d38a54","#7b608e");
const denim=colors("#30465c","#4b3435","#36605a","#a28b74","#656080");
const tones=colors("#e0986b","#85553d","#bc7752","#f2b98b","#62372b");
const haircuts=colors("#362b25","#733f2e","#282228","#483228","#a36843");
const [ink,linen,gold,jade,shoe]=colors("#232439","#fff6df","#ffbe52","#15554f","#3c3131");
const skipRaycast=()=>{};
const tau=2*Math.PI;

function populate(){
  const people=[];
  function add(x,z,level,yaw,role,extra={}){
    const id=people.length;
    const staff=role==="host" || role==="clerk";
    people.push({x,z,y:.1+6*level,yaw,role,staff,...extra,
      phase:id*2.39996,height:role==="guest"?1:.91+((id*7)%16)*.01,style:id%5,
      coat:staff?jade:coats[id*7%coats.length], pants:staff?ink:denim[id*3%denim.length],
      skin:tones[id%tones.length], hair:haircuts[(id+Math.floor(id/3))%haircuts.length],
      bag:coats[(id*7+3)%coats.length]});
  }
  add(-35,-2.1,0,2,"host",{message:"Welcome to Solara Galleria!"});
  add(-35,2.1,0,1.1,"host");
  for(const store of mallStores){
    if(store.kind==="bowling"){
      add(store.x+store.cos*2.8+store.sin*.9,store.z-store.sin*2.8+store.cos*.9,0,store.angle,"clerk",
        {message:"Welcome to Tide Lanes! Choose a terminal inside.",store});
      continue;
    }
    if(store.kind==="trampoline"){
      add(store.x+store.cos*3,store.z-store.sin*3,1,store.angle,"clerk",{message:"Welcome! Step on a pad to bounce.",store});
      continue;
    }
    if(store.kind==="kiosk"){add(store.x,store.z-1.65,0,0,"clerk",{message:"Welcome to Little Cosmos!",store});continue;}
    if(store.kind==="washroom" || (!store.level && store.i===0))continue;
    const {angle,x,z,level,name}=store;
    const c=Math.cos(angle),s=Math.sin(angle);
    function place(u,v,yaw,role,extra){
      add(x+c*u+s*v,z-s*u+c*v,level,angle+yaw,role,extra);
    }
    place(-3,-2,Math.PI+.8,"clerk",{message:"Welcome to "+name+"!",store});
    for(const side of [-1,1]){
      place(side*1.2,-4,0,"browser",{side,c,s});
      if(store.kind==="food" && (side===1 || store.i%2))
        place(side,4,side*Math.PI/2,"guest");
    }
  }
  // Counter-rotating walking lanes stay clear of the escalators and café tables.
  for(let level=0;level<2;level++){
    for(const sign of [-1,1]){
      const radius=21+sign*.86;
      for(let j=0;j<18;j++){
        add(0,0,level,0,"walker",{radius,sign,offset:(j+.24*Math.sin(4*j+level))*tau/18});
      }
    }
  }
  return people;
}

// One shared bubble for the current doorway. It uses depth testing so a
// greeting cannot appear through a closed wall or on the wrong floor.
function greeting(){
  const canvas=document.createElement("canvas");
  canvas.width=768;canvas.height=116;
  const ctx=canvas.getContext("2d"),texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  function write(text){
    ctx.clearRect(0,0,768,116);
    ctx.fillStyle="#133732";ctx.strokeStyle="#eab25c";ctx.lineWidth=4;
    ctx.beginPath();ctx.roundRect(4,4,760,88,40);ctx.fill();ctx.stroke();
    ctx.fillStyle="#eab25c";ctx.beginPath();ctx.moveTo(366,93);ctx.lineTo(384,114);ctx.lineTo(402,93);ctx.fill();
    ctx.fillStyle="#fff4d7";ctx.font="600 44px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(text,384,46,700);texture.needsUpdate=true;
  }
  return {texture,write,person:null,until:0};
}

function nearDoor(person,x,y,z,pad){
  if(y<person.y || y>person.y+3.2)return false;
  const shop=person.store;
  if(!shop)return x>=-40-pad && x<=-30+pad && Math.abs(z)<=4+pad;
  const dx=x-shop.x,dz=z-shop.z,c=Math.cos(shop.angle),s=Math.sin(shop.angle);
  const depth=-(dx*s+dz*c);
  return Math.abs(dx*c-dz*s)<3.4+pad && depth>=-.55-pad && depth<=4+pad;
}

function transforms(){
  const root=new Object3D(), joint=new Object3D();
  function part(mesh,color,x,y,z,w,h,d,pitch=0,roll=0){
    joint.position.set(x,y,z);
    joint.scale.set(w,h,d);
    joint.rotation.set(pitch,0,roll);
    joint.updateMatrix();
    joint.matrix.premultiply(root.matrix);
    const index=mesh.count++;
    mesh.setMatrixAt(index,joint.matrix);
    if(color)mesh.setColorAt(index,color);
  }
  return {root,part,frustum:new Frustum(),matrix:new Matrix4(),bounds:new Sphere(undefined,2)};
}

function upload(buffer,count){
  if(!count || !buffer)return;
  buffer.setUsage(DynamicDrawUsage);
  buffer.clearUpdateRanges();
  buffer.addUpdateRange(0,count*buffer.itemSize);
  buffer.needsUpdate=true;
}

export default function MallCrowd({poseRef}){
  const people=useMemo(populate,[]);
  const hosts=useMemo(()=>people.filter(p=>p.message),[people]);
  const bubble=useMemo(greeting,[]);
  useEffect(()=>()=>bubble.texture.dispose(),[bubble]);
  const {root,part,frustum,matrix,bounds}=useMemo(transforms,[]);
  const boxes=useRef(),heads=useRef(),shadows=useRef(),speech=useRef(),group=useRef();
  const elapsed=useRef(1);
  useFrame(({clock,camera},dt)=>{
    elapsed.current+=dt;
    if(elapsed.current<1/32)return;
    elapsed.current=0;
    const player=poseRef.current,px=player.x-100,pz=player.z-110;
    group.current.visible=player.y<60 && px>-56 && Math.abs(pz)<45;
    if(!group.current.visible){bubble.person=null;return;}
    const t=clock.elapsedTime;
    if(bubble.person && !nearDoor(bubble.person,px,player.y,pz,1.6))bubble.person=null;
    if(!bubble.person){
      const host=hosts.find(p=>nearDoor(p,px,player.y,pz,0));
      if(host){
        bubble.person=host;
        bubble.write(host.message);
        bubble.until=t+3.4;
        speech.current.position.set(host.x,host.y+host.height*1.9,host.z);
      }
    }
    const speaking=bubble.person && t<bubble.until ? bubble.person : null;
    speech.current.visible=!!speaking;
    if(speaking){
      const scale=Math.min(4.6,Math.max(2,Math.hypot(px-speaking.x,pz-speaking.z)*.62));
      speech.current.scale.set(scale,scale*116/768,1);
      speech.current.material.opacity=Math.min(1,(bubble.until-t)*3,(3.4-bubble.until+t)*6);
    }
    const box=boxes.current,head=heads.current,shade=shadows.current;
    box.count=head.count=shade.count=0;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const p of people){
      const {role,skin,coat,pants,hair,phase,height,style}=p;
      const seated=role==="guest",waving=speaking===p;
      let {x,z,yaw}=p,speed=0;
      if(role==="walker"){
        speed=p.sign>0?1.15:1.42;
        const a=p.offset+t*speed*p.sign/p.radius;
        x=p.radius*Math.sin(a);z=p.radius*Math.cos(a);
        yaw=a-p.sign*Math.PI/2;
      }else if(role==="browser"){
        const a=.58*t+phase;
        const travel=Math.sin(a)*1.92;
        x+=p.s*travel;z+=p.c*travel;
        speed=Math.abs(Math.cos(a))*1.11;
        yaw+=p.side*(Math.PI/2+Math.tanh(3*Math.cos(a))*Math.PI/2);
      }
      const d2=(px-x)**2+(pz-z)**2+(player.y-p.y-1)**2;
      // The solid gallery deck hides the opposite level under the same balcony.
      if(d2>52*52 || d2<.42)continue;
      if((player.y<6)!==(p.y<6) && px*x+pz*z>0){
        const u=(6-camera.position.y)/(p.y+1-camera.position.y);
        if(u>0 && u<1){
          const ix=(camera.position.x-100)*(1-u)+u*x,iz=(camera.position.z-110)*(1-u)+u*z;
          if(ix*ix+iz*iz>20*20)continue;
        }
      }
      bounds.center.set(x+100,p.y+1,z+110);
      if(!frustum.intersectsSphere(bounds))continue;
      const close=d2<21*21,breath=Math.sin(t*2+phase);
      const swing=.31*speed*Math.sin(t*6+phase);
      const lift=.006*breath+Math.abs(swing)*.052-(seated?.27:0);
      if(waving)yaw=Math.atan2(x-px,z-pz);
      root.position.set(x,p.y,z);
      root.rotation.y=yaw;
      root.scale.setScalar(height);
      root.updateMatrix();
      part(shade,null,0,.014,0,.35,.24,1,-Math.PI/2);
      part(box,coat,0,.98+lift,0,.43,.56,.28);
      part(head,skin,0,1.47+lift,-.02,.41,.46,.4);
      part(head,hair,0,1.6+lift,.015,.44,.28,.43);
      for(let side=-1;side<=1;side+=2){
        const leg=side*swing,footZ=seated?-.37:-.63*Math.sin(leg);
        const arm=seated?.95+.16*breath:-leg;
        const roll=waving && side===1?2.3+.34*Math.sin(9*t):0;
        if(seated){
          part(box,pants,.11*side,.51,-.18,.19,.17,.48);
          part(box,pants,.11*side,.27,footZ,.18,.45,.19);
        }else part(box,pants,.11*side,.39+lift,footZ/2,.18,.69,.22,leg);
        part(box,coat,.28*side+.19*Math.sin(roll),1.16+lift-.19*Math.cos(arm)*Math.cos(roll),-.19*Math.sin(arm),.135,.42,.2,arm,roll);
        if(!close)continue;
        part(box,shoe,.11*side,.055,footZ-.045,.19,.105,.28);
        part(box,skin,.28*side+.46*Math.sin(roll),1.16+lift-.46*Math.cos(arm)*Math.cos(roll),-.46*Math.sin(arm),.12,.21,.145,arm,roll);
        part(box,ink,side*.075,1.46+lift,-.202,.027,.036,.025);
      }
      if(!close)continue;
      if(style===1)part(head,hair,0,1.66+lift,.2,.26,.26,.25);
      if(style===2)part(box,hair,0,1.44+lift,.14,.37,.46,.16);
      if(p.staff){
        part(box,linen,0,1.05+lift,-.145,.115,.42,.016);
        part(box,gold,.145,1.14+lift,-.146,.095,.052,.019);
        part(box,ink,0,1.21+lift,-.16,.14,.057,.02);
      }else if(role==="walker" && style!==3){
        const bagZ=-.46*Math.sin(swing);
        part(box,p.bag,-.34,.37+lift,bagZ,.18,.34,.4);
        for(const side of [-1,1])part(box,linen,-.31,.61+lift,bagZ+side*.07,.035,.17,.026);
      }else if(style===4){
        part(box,linen,0,1.14+lift,0,.45,.08,.29);
      }
    }
    for(const mesh of [box,head,shade]){
      upload(mesh.instanceMatrix,mesh.count);
      upload(mesh.instanceColor,mesh.count);
    }
  });
  return <group ref={group} name="Solara guests and staff">
    <instancedMesh ref={boxes} args={[undefined,undefined,people.length*18]} frustumCulled={false} raycast={skipRaycast}>
      <boxGeometry/><meshLambertMaterial/>
    </instancedMesh>
    <instancedMesh ref={heads} args={[undefined,undefined,people.length*3]} frustumCulled={false} raycast={skipRaycast}>
      <icosahedronGeometry args={[.5,1]}/><meshLambertMaterial/>
    </instancedMesh>
    <instancedMesh ref={shadows} args={[undefined,undefined,people.length]} frustumCulled={false} raycast={skipRaycast}>
      <circleGeometry args={[1,12]}/><meshBasicMaterial color="#443532" transparent opacity={.2} depthWrite={false}/>
    </instancedMesh>
    <sprite ref={speech} visible={false} center={[.5,0]} raycast={skipRaycast}>
      <spriteMaterial map={bubble.texture} transparent depthWrite={false} toneMapped={false}/>
    </sprite>
  </group>;
}
