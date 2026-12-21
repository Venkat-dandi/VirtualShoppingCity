import React,{useLayoutEffect,useMemo,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {RigidBody} from "@react-three/rapier";
import {CanvasTexture,SRGBColorSpace,BufferGeometry,Color,Float32BufferAttribute,Object3D} from "three";
import {StaticSigns} from "./StreetShop.jsx";
import MallFixtures from "./MallFixtures.jsx";
import {hoop,launcher,foamTargets,ledges,course,dodgeTargets} from "./parkRounds.js";
import {floorY,pads,park,hallOrigin} from "./trampoline.js";
import {mallSite} from "./mallSite.js";

const navy="#151937",purple="#472685",grape="#7540ca",mint="#55ffe1",pink="#ff599a",cream="#fff6ca";
let trim=[],solids=[],lights=[],signs=[];
function box(x,y,z,w,h,d,color,list=trim,angle=0){
  list.push({x,y,z,w,h,d,color,angle});
}
function wall(x,y,z,w,h,d,color){
  box(x,y,z,w,h,d,color);
  solids.push({position:[x,y,z],half:[w/2,h/2,d/2],angle:0});
}
function sign(text,y,z,width,height,color,x=0){
  signs.push({text,position:[x,y,z],width,height,color});
}
// A recessed two-tone portal with a wide central lane for running starts.
wall(0,4.66,0,10.95,1.87,.42,navy);
box(0,4.73,.224,10.76,1.36,.04,purple);
sign("TRAMPOLINE WORLD",4.76,.27,7.6,.93,cream);
for(const s of [-1,1]){
  const neon=s<0?mint:pink;
  wall(4.5*s,1.91,0,1.94,3.82,.44,navy);
  box(3.48*s,1.9,0,.14,3.8,.48,neon,lights);
  box(2.73*s,3.81,.23,5.46,.08,.07,neon,lights);
  box(2.73*s,5.52,.23,5.46,.08,.07,neon,lights);
  for(let j=0;j<4;j++)for(const side of [-1,1]){
    box(4.5*s+side*.31,.57+j*.78,.27,.77,.14,.1,neon,lights,-side*.55);
  }
  for(let j=0;j<2;j++){
    box((4.27+j*.55)*s,4.72,.27,.28,1,.11,neon,lights,-.32);
  }
  sign("JUMP IN",3.42,.28,1.66,.32,cream,s*4.5);
  // Padded side walls and guard mesh.
  solids.push({position:[5.21*s,2.75,-5.55],half:[.15,2.75,5.34]});
  for(let j=0;j<14;j++){
    const z=-.62-j*.76;
    box(5.01*s,1,z,.14,1.98,.73,j%2?grape:purple);
    box(5.18*s,3.71,z,.046,3.44,.043,navy);
  }
  for(let j=0;j<8;j++)box(5.18*s,2.15+j*.46,-5.55,.048,.033,10.62,navy);
  box(5*s,2.05,-5.55,.28,.095,10.62,neon,lights);
  for(const z of [-1.35,-5.55,-9.72]){
    box(2.48*s,5.46,z,4.65,.07,.09,neon,lights);
  }
}
box(0,5.63,-5.53,11,.17,10.83,navy);
box(0,.01,-5.34,10.4,.02,10.64,navy);
wall(0,2.73,-10.65,10.55,5.46,.28,navy);
for(let j=0;j<14;j++)box(-4.81+j*.74,.74,-10.44,.71,1.48,.2,j%2?purple:grape);

sign("RETURN TO GALLERY",4.54,-.23,7,.64,cream);
signs.at(-1).facing=-1;
const gold="#ffca54";
// Welcome desk and pocket directory.
wall(3,.48,-.65,1.32,.96,.52,purple);
box(3,.98,-.65,1.45,.086,.62,cream);
box(3,.21,-.38,1.32,.04,.03,mint,lights);
sign("CHECK IN",.65,-.375,1.13,.23,cream,3);
box(3.31,1.18,-.69,.45,.32,.06,navy);
box(3.31,1.19,-.65,.38,.22,.04,mint,lights);
box(-2.73,1.47,-.37,1.27,1.92,.08,navy);
solids.push({position:[-2.73,1.22,-.37],half:[.64,1.22,.05]});
["COURTS","01 FREE JUMP","02 DUNK","03 FOAM PIT","04 WALL","05 NINJA","06 DODGE"].forEach((label,i)=>
  sign(label,2.24-i*.238,-.32,1.08,.156,i===0?gold:i%2?mint:cream,-2.73));
wall(-4,.23,-.69,1.8,.46,.76,navy);
box(-4,.48,-.69,1.86,.1,.78,pink);
wall(-4,1.13,-.97,1.8,2.1,.24,navy);
for(let i=0;i<4;i++)for(let j=0;j<2;j++){
  const x=-4.66+i*.44,y=.95+.81*j;
  box(x,y,-.84,.414,.78,.15,(i+j)%2?grape:purple);
  box(x+.12,y,-.75,.05,.13,.02,cream);
  for(let k=0;k<3;k++)box(x,y+.21+k*.04,-.76,.23,.016,.012,navy);
}
for(const side of [-1,1]){
  const x=side*3.97;
  solids.push({position:[x,.63,-1.14],half:[.915,.63,.035]});
  for(const dx of [-.87,0,.87])box(x+dx,.63,-1.14,.06,1.26,.06,navy);
  for(const y of [.67,1.23])box(x,y,-1.14,1.83,.064,.07,y>1?mint:navy);
}
// Portal through the original gallery storefront.
for(const side of [-1,1]){
  wall(side*3.66,2.75,-2.17,3.18,5.5,.24,navy);
  for(let j=0;j<5;j++)box(side*(2.26+j*.58),2.42,-2.02,.54,4.72,.08,j%2?purple:grape);
  for(let j=0;j<4;j++){
    box(2.04*side,1.89,-2.06-j*.81,.1,3.8,.08,j%2?mint:pink,lights);
    box(0,3.78,-2.06-j*.81,4.18,.1,.08,j%2?mint:pink,lights);
    box(.44*side,.047,-.39-j*.43,.88,.019,.085,cream,lights);
  }
}
wall(0,4.45,-2.17,4.1,1.3,.24,navy);
sign("MAIN ARENA",4.4,-2.03,3.66,.53,mint);
sign("WALK THROUGH",1.8,-7.9,4,.55,cream);
box(0,2,-8,9,4,.1,grape);
const lobby={trim,solids,lights,signs};
trim=[];solids=[];lights=[];signs=[];

// Walls and a continuous firm deck beneath the compliant surfaces.
wall(0,-.15,-17,36.6,.30,34.6,navy);
wall(0,10.15,-17,36.6,.3,34.6,navy);
wall(0,5,-34.15,36.4,10,.3,navy);
for(const side of [-1,1]){
  wall(side*10.15,5,.15,15.9,10,.3,navy);
  box(side*2.25,3.5,3,.1,7,6,navy);
  for(let j=0;j<6;j++){
    box(side*2.17,3.5,j,.08,7,.09,j%2?mint:pink,lights);
    box(0,6.96,j,4.4,.08,.09,j%2?mint:pink,lights);
  }
}
box(0,3.5,6,4.6,7,.1,purple);
box(0,-.06,3,4.5,.1,6,navy);
box(0,7,3,4.5,.1,6,navy);
wall(0,8.5,.15,4.4,3,.3,navy);
sign("MALL EXIT",7.63,-.18,4,.79,cream);
signs.at(-1).facing=-1;
sign("MALL EXIT",2.48,5.93,3.73,.67,cream);
signs.at(-1).facing=-1;
for(let i=0;i<18;i++)for(let j=0;j<17;j++)
  box(-17+i*2,.016,-1-j*2,1.984,.032,1.984,(i+j)%2?"#464271":"#4d477c",lights);

// Clerestory windows, hanging luminaires and lattice roof trusses.
for(const side of [-1,1]){
  const accent=side<0?mint:pink;
  wall(18.15*side,5,-17,.3,10,34,navy);
  box(side*2.19,3.5,-.10,.13,7,.21,mint,lights);
  for(let i=0;i<34;i++){
    const z=-.5-i;
    box(17.92*side,1.21,z,.16,2.42,.978,i%2?purple:grape);
    box(17.93*side,4.51,z,.12,3.81,.978,i%2?"#282052":"#2c2658",lights);
    box(17.91*side,7.45,z,.12,1.67,.94,i%4?"#aadaff":"#e7f7ff",lights);
  }
  for(const y of [2.52,6.48,8.4])box(17.8*side,y,-17,.19,.07,34,accent,lights);
  for(let i=0;i<7;i++){
    const z=-1.7-i*5.1;
    box(side*17.7,5.93,z,.31,7.86,.32,"#51407e",lights);
    box(side*17.47,4.55,z,.12,3.42,.15,accent,lights);
  }
  // Tiered spectator rows either side of the wide return gate.
  for(let step=0;step<3;step++){
    const z=-.41-step*.77,y=1.38-step*.44;
    wall(side*10.85,y/2,z,12,y,.76,purple);
    box(side*10.85,y-.04,z-.39,12,.065,.04,accent,lights);
    for(let i=0;i<16;i++){
      const x=side*(5.29+.74*i),tint=(i+step)%4?grape:accent;
      box(x,y+.045,z,.60,.09,.52,tint,lights);
      box(x,y+.26,z+.22,.6,.48,.09,tint,lights);
    }
  }
  for(let i=0;i<12;i++)box(side*(5.3+i),3.74,-.2,.62,2.16,.17,i%3?purple:accent,lights,-side*.34);
}
for(let i=0;i<7;i++){
  const z=-1.7-i*5.1;
  for(const y of [8.58,9.65])box(0,y,z,36,.16,.28,"#474071",lights);
  for(let j=0;j<24;j++)box(-17.25+j*1.5,9.11,z,1.85,.11,.23,"#62578d",lights,j%2?.615:-.615);
  for(let j=-2;j<=2;j++){
    box(j*7,8.43,z,4.88,.17,.58,navy);
    box(j*7,8.32,z,4.55,.06,.45,"#f6fcff",lights);
  }
  if(i<6)for(const x of [-11,0,11]){
    for(let j=-2;j<=2;j++)box(x+j*1.28,9.91,z-2.55,1.19,.11,4.56,"#c3f1ff",lights);
  }
}
for(let i=0;i<36;i++){
  const x=i-17.5;
  box(x,1.32,-33.91,.96,2.64,.16,i%2?grape:purple);
}
for(let i=-8;i<=8;i++){
  const radius=Math.sqrt(1-(i/8.5)**2);
  box(0,4.48+i*.238,-33.88,3.99*radius,.173+.003*i,.024,
    ["#fa5796","#fe7c85","#ffa363",gold,"#ffe993"][Math.floor((i+8)/3.5)],lights);
}
for(let i=0;i<41;i++){
  const x=(i-20)*.31,h=.71+1.18*(Math.sin(i*4.62)+1)*.5;
  box(x,2+h/2,-33.73,.3,h,.04,i%2?"#49309a":"#34286e",lights);
  if(i%3===0)box(x,1.88+h,-33.7,.12,.06,.025,mint,lights);
}
for(const side of [-1,1])for(let i=0;i<4;i++)for(const sign of [-1,1]){
  box(side*(3.23+i*.9),4.9+sign*.37,-33.86,1,.23,.04,[mint,"#8d78ff",pink,gold][i],lights,sign*side*.83);
}
for(const {x,z,w,d,color,tilt=0} of pads){
  const y=.065+Math.abs(Math.sin(tilt)*w/2);
  for(const a of [-1,1]){
    const r=a*(w/2+.04);
    box(x,y,z+a*(d/2+.04),w/Math.cos(tilt),.085,.09,color,lights,tilt);
    if(Math.abs(x+r) < .04 && a<0)continue;
    box(Math.abs(x+r) < .04?0:x+r,y+r*Math.sin(tilt),z,.08,.09,d+.09,color,lights,tilt);
    for(let k=0;k<5;k++)box(x+r,y+r*Math.sin(tilt)+.048,z+(k-2)*d/5,.017,.006,.07,cream,lights);
  }
}

const decks=[...ledges,...course];
const decals=[];
function court(index,label,x,z,w,color){
  decals.push({text:index+"  /  "+label,x,z,w,d:.88,color});
  const rear=z< -16,depth=rear?-33.56:-5.05,height=rear?7.35:7.09;
  box(x,height,depth,w,1.21,.14,navy);
  box(x,height-.62,depth,w,.08,.14,color,lights);
  sign(label,height,depth+.09,w*.95,.76,color,x);
  for(const side of [-1,1])box(x+side*(w/2-.055),(height+10)/2,depth,.047,10-height,.047,navy);
}
court("01","FREE JUMP",0,-4.15,6.2,mint);
court("02","SLAM DUNK",-13.5,-4.15,5.62,"#ff9468");
court("03","FOAM PIT",13.5,-4.15,5.62,pink);
court("04","HIGH WALL",-13.5,-20.32,5.62,gold);
court("05","NINJA RUN",0,-20.32,6.24,mint);
court("06","DODGEBALL",13.5,-20.32,5.62,pink);
for(const side of [-1,1]){
  for(let j=0;j<29;j++)box(side*8.48,.045,-3-j,.09,.012,.51,cream,lights);
  for(let j=0;j<18;j++)box(side*(.5+j),.045,-18.32,.56,.012,.09,mint,lights);
  for(const offset of [-1,1])box(13.5*side+offset*3.72,.05,-10.7,.08,.014,11.55,side<0?"#ff9468":pink,lights);
}
const {x:hx,y:hy,z:hz}=hoop;
box(hx,3.67,hz-.6,2.66,1.73,.075,cream,lights);
box(hx,3.67,hz-.54,2.5,1.57,.035,navy);
box(hx,3.39,hz-.51,1,.73,.028,cream,lights);
box(hx,3.39,hz-.49,.87,.61,.021,purple);
box(hx,hy,hz-.36,.27,.07,.28,"#ff763e",lights);
for(const side of [-1,1])box(hx+side*.85,6.54,hz-.68,.11,6.9,.11,navy);
for(let n=0;n<14;n++){
  const a=n*Math.PI*2/14;
  box(hx+.31*Math.cos(a),hy-.25,hz+.31*Math.sin(a),.019,.5,.019,cream,lights);
}
for(let j=0;j<3;j++)box(-16.64,.36+j*.22,-5.66,.54,.16,.54,j===1?gold:navy);
box(-16.64,.42,-5.66,.42,.78,.41,purple);

const foamColors=[mint,pink,grape,gold];
for(let i=0;i<21;i++)for(let j=0;j<19;j++){
  if(i>0 && i<20 && j>0 && j<18)continue;
  box(10.2+i*.33,.14,-10.03-j*.33,.317,.26,.317,foamColors[(i+3*j)%4],lights,Math.cos(i+7*j)*.18);
}
for(const [i,p] of foamTargets.entries()){
  decals.push({text:String(p.points),x:p.x,z:p.z,w:2,d:2,y:.131,color:[mint,pink,gold][i],target:true});
}
for(let i=0;i<12;i++)box(-16.8+.6*i,3,-33.67,.58,5.92,.22,i%2?purple:grape);
for(let n=0;n<12;n++)box(-16.82,.5+n*.43,-33.53,n%2?.19:.32,.048,.045,cream,lights);
function platform({x,z,y,w,d,color},text){
  box(x,(y-.1)/2,z,w*.94,y-.1,d*.94,navy);
  box(x,y-.07,z,w,.14,d,color,lights);
  box(x,y*.5,z+d*.47,w*.94,.045,.022,color,lights);
  decals.push({x,z,y:y+.009,w:w*.84,d:Math.min(.89,d*.76),text,color:cream});
}
ledges.forEach((p,i)=>platform(p,"0"+(i+1)));
course.forEach((p,i)=>platform(p,["START","1","2","FINISH"][i]));
const route=[...course.slice(0,3),{x:3,z:-29},course[3]];
for(let i=1;i<route.length;i++){
  const a=route[i-1],b=route[i];
  for(let j=1;j<15;j++)box(a.x+(b.x-a.x)*j/15,.049,a.z+(b.z-a.z)*j/15,.13,.009,.13,gold,lights);
}
for(const x of [9.2,17.7]){
  solids.push({position:[x,2.95,-27],half:[.04,2.95,6]});
  for(const z of [-33,-27,-21])box(x,2.95,z,.13,5.9,.13,pink,lights);
  for(let j=0;j<20;j++)box(x,.19+j*.3,-27,.024,.024,12,navy);
  for(let j=0;j<40;j++)box(x,2.95,-21-j*.3,.019,5.9,.019,navy);
}
for(let j=0;j<20;j++)box(13.45,.19+j*.3,-33,8.5,.024,.024,grape);
for(let j=0;j<28;j++)box(9.2+j*.3,2.95,-33,.021,5.9,.021,grape);
box(launcher.x,launcher.y,launcher.z-.48,.85,.69,.81,navy);
box(launcher.x,launcher.y,launcher.z-.07,.66,.55,.04,pink,lights);
box(launcher.x,launcher.y,launcher.z-.04,.47,.41,.04,navy);
const put=(mesh,p)=>{
  mesh.visible=Boolean(p);
  if(p)mesh.position.set(p.x,p.y,p.z);
};
function DodgeProps({controls}){
  const disks=useRef(),shot=useRef(),incoming=useRef(),warning=useRef(),resting=useRef(false);
  useFrame(()=>{
    const g=controls.current.parkGame;
    const active=g?.zone==="dodge" && g.phase==="playing";
    if(!active && resting.current)return;
    resting.current=!active;
    for(const [i,m] of disks.current.children.entries()){
      const up=active && i===g.target;
      m.position.y=dodgeTargets[i].y-(up ? 0 : i===1 ? .075 : .29);
      m.scale.setScalar(up?1.08:.77);
      m.material.color.set(up?gold:"#835298");
    }
    put(shot.current,active && g.ball);
    put(incoming.current,active && g.returnBall);
    warning.current.visible=Boolean(active && g.warning);
    if(warning.current.visible){
      warning.current.position.set(g.warning.x,.135,g.warning.z);
      warning.current.material.color.setRGB(1,.14+.12*Math.sin(g.time*10),.08);
    }
  });
  return <>
    <group ref={disks}>
      {dodgeTargets.map(({x,y,z},i)=><mesh key={i} position={[x,y,z]}>
        <circleGeometry args={[.64,24]}/><meshBasicMaterial/>
        <mesh position-z={.005}><ringGeometry args={[.21,.38,24]}/><meshBasicMaterial color={navy}/></mesh>
      </mesh>)}
    </group>
    <mesh ref={warning} rotation-x={-Math.PI/2}><ringGeometry args={[.91,1.1,28]}/><meshBasicMaterial/></mesh>
    <mesh ref={shot}><sphereGeometry args={[.143,12,9]}/><meshBasicMaterial color={mint}/></mesh>
    <mesh ref={incoming}><sphereGeometry args={[.168,12,9]}/><meshBasicMaterial color="#ff274f"/></mesh>
  </>;
}

// The printed faces share an atlas and a draw call.
function Graphics(){
  const {geometry,map}=useMemo(()=>{
    const canvas=document.createElement("canvas");
    canvas.width=1024;canvas.height=Math.ceil(decals.length/2)*128;
    const g=canvas.getContext("2d"),positions=[],uv=[],indices=[];
    decals.forEach(({text,x,z,w,d,color,target,y=.06},i)=>{
      const left=i%2*512,top=Math.floor(i/2)*128;
      g.fillStyle=color;
      if(target){
        g.beginPath();g.ellipse(left+256,top+64,249,62,0,0,Math.PI*2);g.fill();
        g.strokeStyle=navy;g.lineWidth=4;g.beginPath();g.ellipse(left+256,top+64,220,54,0,0,Math.PI*2);g.stroke();
      }else g.fillRect(left+1,top+1,510,126);
      g.font="900 "+(target?69:80)+"px Arial";
      g.textAlign="center";g.textBaseline="middle";g.fillStyle=navy;
      g.save();g.translate(left+256,top+66);g.scale(target?4:1,1);g.fillText(text,0,0,target?99:464);g.restore();
      positions.push(x-w/2,y,z+d/2,x+w/2,y,z+d/2,x+w/2,y,z-d/2,x-w/2,y,z-d/2);
      const u=left/1024,v=1-(top+128)/canvas.height;
      uv.push(u,v,u+.5,v,u+.5,v+128/canvas.height,u,v+128/canvas.height);
      indices.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);
    });
    const geometry=new BufferGeometry();
    geometry.setAttribute("position",new Float32BufferAttribute(positions,3));
    geometry.setAttribute("uv",new Float32BufferAttribute(uv,2));geometry.setIndex(indices);
    const map=new CanvasTexture(canvas);map.anisotropy=4;map.colorSpace=SRGBColorSpace;
    return {geometry,map};
  },[]);
  useLayoutEffect(()=>()=>{geometry.dispose();map.dispose()},[geometry,map]);
  return <mesh geometry={geometry}><meshBasicMaterial map={map} alphaTest={.5} toneMapped={false}/></mesh>;
}

function CourtProps({controls}){
  const target=useRef(),ball=useRef(),bag=useRef(),ripple=useRef(),resting=useRef(false);
  useFrame(()=>{
    const g=controls.current.parkGame;
    if(!g && resting.current)return;
    resting.current=!g;
    target.current.visible=g?.zone==="free" && g.phase==="playing" && Boolean(pads[g.target]);
    if(target.current.visible){
      const p=pads[g.target];
      target.current.position.set(p.x,.13,p.z);
      target.current.scale.setScalar(1.57+.12*Math.sin(g.time*7));
    }
    const b=g?.ball;
    if(g?.zone==="dunk" && Number.isFinite(b?.x))ball.current.position.set(b.x,b.y,b.z);
    else ball.current.position.set(-16.64,1.045,-5.66);
    const age=g?.pitHit==null ? Infinity : g.time-g.pitHit;
    ripple.current.visible=age>=0 && age<.52;
    if(ripple.current.visible){
      ripple.current.scale.setScalar(.45+age*5.7);
      bag.current.scale.y=1-.5*Math.sin(age*12)*(1-age/.52);
    }else bag.current.scale.y=1;
  });
  return <>
    <Graphics/>
    <DodgeProps controls={controls}/>
    <group ref={target} visible={false}>
      <mesh rotation-x={-Math.PI/2}><ringGeometry args={[.32,.57,32]}/><meshBasicMaterial color={gold}/></mesh>
      <mesh rotation-x={-Math.PI/2}><ringGeometry args={[.58,.61,32]}/><meshBasicMaterial color={cream}/></mesh>
    </group>
    <mesh position={[hx,hy,hz]} rotation-x={Math.PI/2}><torusGeometry args={[.32,.037,7,28]}/><meshBasicMaterial color="#ff6a26"/></mesh>
    <mesh position={[hx,hy-.5,hz]} rotation-x={Math.PI/2}><torusGeometry args={[.31,.012,5,24]}/><meshBasicMaterial color={cream}/></mesh>
    <group ref={ball}>
      <mesh><sphereGeometry args={[.17,16,12]}/><meshLambertMaterial color="#ff6714"/></mesh>
      {[0,Math.PI/2].map(y=><mesh key={y} rotation-y={y}><torusGeometry args={[.168,.006,4,22]}/><meshBasicMaterial color={navy}/></mesh>)}
    </group>
    <mesh ref={bag} position={[13.5,.069,-13]}><boxGeometry args={[6.65,.092,5.95]}/><meshBasicMaterial color="#65289d"/></mesh>
    <mesh ref={ripple} position={[13.5,.149,-13]} rotation-x={-Math.PI/2}><ringGeometry args={[.71,.8,32]}/><meshBasicMaterial color={cream}/></mesh>
  </>;
}

function Panels({parts,lit=false}){
  const ref=useRef();
  useLayoutEffect(()=>{
    const obj=new Object3D(),tint=new Color(),mesh=ref.current;
    parts.forEach(({x,y,z,w,h,d,color,angle},i)=>{
      obj.position.set(x,y,z);
      obj.scale.set(w,h,d);
      obj.rotation.z=angle;
      obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,tint.set(color));
    });
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[parts]);
  return <instancedMesh ref={ref} args={[undefined,undefined,parts.length]}>
    <boxGeometry/>{lit?<meshBasicMaterial toneMapped={false}/>:<meshLambertMaterial/>}
  </instancedMesh>;
}

// A shared woven canvas and one deformable mesh for the court.
const segments=10;
function beds(){
  const vertices=[],faces=[],falloff=[],uv=[];
  for(const {x,z,w,d,tilt=0} of pads){
    for(let j=0;j<=segments;j++)for(let k=0;k<=segments;k++){
      const u=k*2/segments-1,v=j*2/segments-1,i=vertices.length/3;
      const lift=Math.sin(tilt)*w/2;
      vertices.push(x+w*.5*u,.065+Math.abs(lift)+u*lift,z+d*.5*v);
      uv.push(k/segments,j/segments);
      falloff.push((1-u*u)*(1-v*v));
      if(k<segments && j<segments)faces.push(i,i+segments+1,i+1,i+1,i+segments+1,i+segments+2);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(vertices,3));
  geometry.setAttribute("uv",new Float32BufferAttribute(uv,2));
  geometry.setIndex(faces);
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=512;
  const g=canvas.getContext("2d");
  g.fillStyle="#10162d";g.fillRect(0,0,512,512);
  g.fillStyle="#2e3350";
  for(let n=0;n<512;n+=6){g.fillRect(n,0,2,512);g.fillRect(0,n,512,2)}
  g.strokeStyle="#878fae";g.lineWidth=4;g.setLineDash([7,5]);g.strokeRect(9,9,494,494);
  g.lineWidth=9;g.setLineDash([60,12]);g.beginPath();g.arc(256,256,92,0,Math.PI*2);g.stroke();
  g.fillStyle="#eff5ff";g.fillRect(201,248,110,16);g.fillRect(248,201,16,110);
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  return {geometry,falloff,vertices,map};
}

export default function TrampolinePark({poseRef,controls}){
  const lobbyRef=useRef(),root=useRef(),marker=useRef(),pulse=useRef({last:null,age:1});
  const {geometry,falloff,vertices,map}=useMemo(beds,[]);
  useLayoutEffect(()=>()=>{map.dispose();geometry.dispose()},[map,geometry]);
  useFrame((_,dt)=>{
    const p=poseRef.current,dx=p.x-mallSite.x-hallOrigin[0],dz=p.z-mallSite.z-hallOrigin[2];
    root.current.visible=p.y>60 && p.y<78;
    lobbyRef.current.visible=!root.current.visible && Math.hypot(p.x-mallSite.x-park.x,p.z-mallSite.z-park.z)<52;
    if(!root.current.visible)return;
    const x=dx*park.cos-dz*park.sin,z=dx*park.sin+dz*park.cos;
    marker.current.visible=p.y>floorY+1.09 && Math.abs(x)<18 && z<0 && z>-34;
    if(marker.current.visible){
      const bed=pads.find(b=>Math.abs(x-b.x)<b.w/2 && Math.abs(z-b.z)<b.d/2);
      const tilt=bed?.tilt??0;
      const deck=decks.find(s=>Math.abs(x-s.x)<=s.w/2 && Math.abs(z-s.z)<=s.d/2);
      const floor=deck ? deck.y+.03 : x>10 && z< -9.9 && z> -16.1 ? .17 : .1;
      marker.current.position.set(x,bed ? .12+Math.abs(Math.sin(tilt)*bed.w/2)+(x-bed.x)*Math.sin(tilt):floor,z);
      marker.current.rotation.set(-Math.PI/2,0,tilt,"ZXY");
    }
    const state=pulse.current,landing=controls.current.trampolineLanding;
    if(landing && landing!==state.last){state.last=landing;state.age=0}
    if(state.age>=.4)return;
    state.age+=dt;
    const t=Math.min(1,state.age/.4);
    const attr=geometry.attributes.position,count=(segments+1)**2,start=state.last.pad*count;
    const flex=t===1?0:-.042*Math.sin(t*Math.PI*3)*(1-t);
    for(let j=start;j<start+count;j++)attr.setY(j,vertices[j*3+1]+flex*falloff[j]);
    attr.addUpdateRange(start*attr.itemSize,count*attr.itemSize);
    attr.needsUpdate=true;
  });
  return <>
    <group ref={lobbyRef} position={[park.x,6.1,park.z]} rotation-y={park.angle}>
      <Panels parts={lobby.trim}/><Panels parts={lobby.lights} lit/>
      <StaticSigns signs={lobby.signs}/>
      <RigidBody type="fixed" colliders={false}><MallFixtures boxes={lobby.solids}/></RigidBody>
    </group>
    <renderBranch ref={root} visible={false} position={hallOrigin} rotation-y={park.angle}>
    <CourtProps controls={controls}/>
    <Panels parts={trim}/><Panels parts={lights} lit/>
    <StaticSigns signs={signs}/>
    <mesh geometry={geometry}><meshBasicMaterial map={map} toneMapped={false}/></mesh>
    <mesh ref={marker} visible={false}><ringGeometry args={[.23,.28,28]}/><meshBasicMaterial color={gold} toneMapped={false}/></mesh>
    <RigidBody type="fixed" colliders={false}><MallFixtures boxes={solids}/></RigidBody>
    </renderBranch>
  </>;
}
