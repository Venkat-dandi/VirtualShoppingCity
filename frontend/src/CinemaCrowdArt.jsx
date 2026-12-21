import React,{useLayoutEffect,useMemo,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {Color,DynamicDrawUsage,Object3D,Sphere} from "three";
import {cinemaSite} from "./cinemaSite.js";

const colors=values=>values.map(value=>new Color(value));
const coats=colors(["#9c5147","#447d74","#b58345","#626f92","#835579","#829167","#b46f53"]);
const skins=colors(["#b9805e","#d8a880","#8c5e47","#aa7759","#d69c79"]);
const hair=colors(["#3f3431","#594038","#332e2c","#685145","#a69a89"]);
const trousers=colors(["#39495a","#514949","#4d5c51"]);
const [shoe,eye,collar,red,ivory,corn]=colors(["#443d3b","#352e2b","#c4b4a3","#a7443f","#f3e8d2","#f0cc83"]);
const uniform=new Color("#783e45");
const limits={box:24,round:12};
const sides=[-1,1];
const newPose=()=>({x:0,y:0,z:0,yaw:0,walking:0,seated:false,popcorn:false,variant:0});

// All patrons in one room use the same two geometries; only joint transforms
// and instance colours differ. The caller fills floor-relative poses in place.
export default function CinemaCrowdArt({name,capacity,sample}){
  const root=useRef(null),box=useRef(null),round=useRef(null);
  const poses=useMemo(()=>Array.from({length:capacity},newPose),[capacity]);
  const rig=useMemo(()=>({
    actor:new Object3D(),body:new Object3D(),joint:new Object3D(),part:new Object3D(),
    colors:{box:[],round:[]},counts:{box:0,round:0},changed:{box:false,round:false},
    audience:new Int32Array(capacity).fill(-1),lastAudienceUpdate:-Infinity
  }),[capacity]);
  useLayoutEffect(()=>{
    for(const mesh of [box.current,round.current]){
      mesh.count=0;
      mesh.boundingSphere=new Sphere();
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    }
  },[capacity]);
  useFrame(({clock,camera})=>{
    if(!root.current.visible)return;
    const cutoff=box.current.visible?75:70;
    const near=(camera.position.x-cinemaSite.x)**2+(camera.position.z-cinemaSite.z)**2 < cutoff**2;
    box.current.visible=round.current.visible=near;
    if(!near){
      root.current.userData.patronCount=0;
      return;
    }
    const time=clock.elapsedTime;
    const count=Math.min(capacity,sample(time,poses));
    let sameSeats=root.current.userData.patronCount===count;
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
    for(let i=0;i<count;i++){
      const p=poses[i];
      sameSeats=sameSeats && p.seated && rig.audience[i]===p.variant;
      rig.audience[i]=p.seated?p.variant:-1;
      minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
      minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);
      minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);
    }
    root.current.userData.patronCount=count;
    // Seated breathing needs fewer updates than a walking stride. Occupied
    // seat changes bypass this limit so a friend never overlaps a patron.
    if(sameSeats && time-rig.lastAudienceUpdate<.1)return;
    rig.lastAudienceUpdate=time;
    const {actor,body,joint,part,counts,changed}=rig;
    counts.box=counts.round=0;
    changed.box=changed.round=false;
    function draw(kind,parent,x,y,z,w,h,d,tint,angle=0){
      const mesh=kind==="box"?box.current:round.current;
      const i=counts[kind]++;
      part.position.set(x,y,z);
      part.rotation.set(angle,0,0);
      part.scale.set(w,h,d);
      part.updateMatrix();
      part.matrix.premultiply(parent.matrix);
      mesh.setMatrixAt(i,part.matrix);
      if(rig.colors[kind][i]!==tint){
        mesh.setColorAt(i,tint);
        rig.colors[kind][i]=tint;
        changed[kind]=true;
      }
    }
    function pivot(target,parent,x,y,z,angle){
      target.position.set(x,y,z);
      target.rotation.set(angle,0,0);
      target.updateMatrix();
      target.matrix.premultiply(parent.matrix);
    }
    for(let i=0;i<count;i++){
      const p=poses[i],v=p.variant, seated=p.seated, carrying=p.popcorn;
      const scale=.95+(v%5)*.023,phase=time*6.4+v*1.73;
      const stride=seated?0:Math.sin(phase)*Math.min(1,p.walking);
      const coat=p.vendor?uniform:coats[v%coats.length],skin=skins[v%skins.length],style=hair[v%hair.length],denim=trousers[v%trousers.length];
      actor.position.set(p.x,p.y,p.z);
      actor.rotation.set(0,p.yaw,0);
      actor.scale.setScalar(scale);
      actor.updateMatrix();
      const hip=seated ? .53 : .77;
      const breath=.006*Math.sin(time*1.6+v);
      pivot(body,actor,0,hip+breath+.012*Math.abs(stride),seated ? .06 : 0,seated ? .075 : 0);
      draw("box",body,0,.21,0,.42,.50,.29,coat);
      draw("box",body,0,-.025,0,.39,.105,.28,denim);
      draw("box",body,0,.42,-.135,.17,.065,.04,collar);
      draw("round",body,0,.62,-.005,.37,.42,.35,skin);
      draw("round",body,0,.755,.02,.39,.23,.36,style);
      if(v%3===1)draw("round",body,0,.66,.155,.21,.28,.16,style);
      if(p.vendor){
        draw("box",body,0,.16,-.155,.305,.43,.035,ivory);
        draw("box",body,0,.787,0,.355,.065,.32,ivory);
      }else if(v%3===2)draw("box",body,0,.75,-.14,.35,.038,.19,coat);
      for(const side of sides){
        draw("box",body,.077*side,.642,-.158,.026,.026,.023,eye);
        const thigh=seated?1.49:side*.5*stride;
        const knee=seated ? -.01 : thigh-Math.max(0,side*stride)*.35;
        pivot(joint,actor,side*.108,hip,seated ? .06 : 0,thigh);
        draw("box",joint,0,-.17,0,.172,.35,.19,denim);
        pivot(joint,actor,side*.108,hip-.35*Math.cos(thigh),(seated ? .06 : 0)-.35*Math.sin(thigh),knee);
        draw("box",joint,0,-.17,0,.15,.35,.165,denim);
        draw("box",joint,0,-.35,-.052,.17,.12,.26,shoe);
        const elbow=(carrying || seated) ? .48 : -side*.36*stride;
        pivot(joint,body,.255*side,.37,0,elbow);
        draw("box",joint,0,-.125,0,.143,.27,.175,coat);
        const reach=carrying ? 1.22 : seated ? .85 : elbow+.14;
        pivot(joint,body,.255*side,.37-.25*Math.cos(elbow),-.25*Math.sin(elbow),reach);
        draw("box",joint,0,-.097,0,.11,.19,.12,skin);
        draw("round",joint,0,-.204,0,.12,.13,.125,skin);
      }
      if(carrying){
        draw("box",body,0,.10,-.33,.36,.25,.24,red);
        for(const side of sides)draw("box",body,side*.092,.10,-.453,.049,.245,.009,ivory);
        draw("box",body,0,.226,-.33,.375,.033,.25,ivory);
        for(let k=0;k<5;k++){
          draw("round",body,(k%3-1)*.104,.25+(k%2)*.024,-.33+(k%2-.5)*.079,.125,.095,.119,k%2?corn:ivory);
        }
      }
    }
    for(const kind of ["box","round"]){
      const mesh=kind==="box"?box.current:round.current;
      mesh.count=counts[kind];
      if(mesh.count){
        mesh.instanceMatrix.needsUpdate=true;
        // Bound animated bodies around their floor positions without walking
        // all instance matrices. The extra radius covers a raised head or foot.
        mesh.boundingSphere.center.set((minX+maxX)/2,(minY+maxY)/2+.8,(minZ+maxZ)/2);
        mesh.boundingSphere.radius=.5*Math.hypot(maxX-minX,maxY-minY,maxZ-minZ)+1.25;
      }
      if(changed[kind])mesh.instanceColor.needsUpdate=true;
    }
  });
  return <group ref={root} name={name}>
    <instancedMesh name="Patron clothing" ref={box} args={[undefined,undefined,capacity*limits.box]} receiveShadow>
      <boxGeometry/><meshStandardMaterial roughness={.91} flatShading/>
    </instancedMesh>
    <instancedMesh name="Patron faces and popcorn" ref={round} args={[undefined,undefined,capacity*limits.round]} receiveShadow>
      <icosahedronGeometry args={[.5,1]}/><meshStandardMaterial roughness={.9} flatShading/>
    </instancedMesh>
  </group>;
}
