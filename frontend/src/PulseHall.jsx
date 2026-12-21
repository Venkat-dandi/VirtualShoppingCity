import {hoopsLaunch} from "./pulseSports.js";
import {carColors,makeRace} from "./pulseRace.js";
import React,{useLayoutEffect,useMemo,useRef,useEffect} from "react";
import {useFrame} from "@react-three/fiber";
import {RigidBody} from "@react-three/rapier";
import {Color,Object3D,CanvasTexture,SRGBColorSpace,BoxGeometry,CylinderGeometry,SphereGeometry,TorusGeometry} from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {StaticSigns} from "./StreetShop.jsx";
import MallFixtures from "./MallFixtures.jsx";

const ink="#121823",stone="#344154",white="#fff5e4",gold="#ffb345",ice="#49ffff",red="#ff5345",sea="#13818b";
const tau=Math.PI*2,trackZ=-33.5;
const stations=[[-5,-5],[-5,-11],[4.2,-8],[7,-8]];
const batches={},signs=[],fixtures=[];
const forms={
  box:()=>new BoxGeometry(),round:()=>new RoundedBoxGeometry(1,1,1,2,.17),
  tube:()=>new CylinderGeometry(1,1,1,24),ball:()=>new SphereGeometry(1,20,12),
  ring:()=>new TorusGeometry(1,1/48,6,72),rim:()=>new TorusGeometry(.235,.015,8,48)
};
// A batch per material/primitive, including the movable pieces of each car.
function Batch({kind,parts}){
  const ref=useRef(), [form,emit]=kind.split("-");
  const geometry=useMemo(forms[form],[form]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useLayoutEffect(()=>{
    const node=new Object3D(),color=new Color(),mesh=ref.current;
    parts.forEach(([x,y,z,w,h,d,c,rx=0,ry=0,rz=0],i)=>{
      node.position.set(x,y,z);node.scale.set(w,h,d);node.rotation.set(rx,ry,rz);
      node.updateMatrix();mesh.setMatrixAt(i,node.matrix);mesh.setColorAt(i,color.set(c));
    });
    mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[parts]);
  return <instancedMesh ref={ref} args={[geometry,undefined,parts.length]}>
    {emit?<meshBasicMaterial toneMapped={false} fog={false}/>:<meshStandardMaterial roughness={form==="round"?.32:.61} metalness={.12}/>}
  </instancedMesh>;
}
function Parts({data}){
  return Object.entries(data).map(([kind,parts])=><Batch key={kind} kind={kind} parts={parts}/>);
}
function box(x,y,z,w,h,d,c,kind="box",rx=0,ry=0,rz=0){
  (batches[kind]??=[]).push([x,y,z,w,h,d,c,rx,ry,rz]);
}
function lamp(x,y,z,w,h,d,c,rx=0,ry=0,rz=0){
  box(x,y,z,w,h,d,c,"box-lit",rx,ry,rz);
}
function label(text,x,y,z,width,height,color=white,facing=1){
  signs.push({text,position:[x,y,z],width,height,color,facing});
}
function solid(x,z,w,d,h){
  fixtures.push({position:[x,h/2,z],half:[w/2,h/2,d/2]});
}
function texture(w,h,paint){
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;paint?.(canvas.getContext("2d"));
  const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;t.anisotropy=4;return t;
}
function tile(c,x,z,w,h,r,color,line){
  c.beginPath();c.roundRect(x-w/2,z-h/2,w,h,r);
  if(color){c.fillStyle=color;c.fill();}
  if(line){c.strokeStyle=line;c.stroke();}
}
function pool(c,x,z,r,color){
  const g=c.createRadialGradient(x,z,0,x,z,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+"00");
  c.fillStyle=g;c.fillRect(x-r,z-r,r*2,r*2);
}
function chevron(c,x,z,size,angle,color){
  c.save();c.translate(x,z);c.rotate(angle);c.scale(size,size);
  c.fillStyle=color;c.beginPath();c.moveTo(-.4,-.5);c.lineTo(.12,-.5);c.lineTo(.5,0);
  c.lineTo(.12,.5);c.lineTo(-.4,.5);c.lineTo(-.03,0);c.fill();c.restore();
}
// World coordinates painted directly onto the floor, including soft contact shadows,
// reflected overhead LEDs and directional markings without runtime floor reflections.
function paintFloor(c){
  c.scale(40,40);c.translate(18,52);
  for(let x=-18;x<18;x++)for(let z=-52;z<0;z++){
    c.fillStyle=["#46424a","#46434b","#49464e"][(73*x+53*z+4000)%3];
    c.fillRect(x,z,1,1);c.strokeStyle="#2e3039";c.lineWidth=.012;c.strokeRect(x,z,1,1);
  }
  c.lineWidth=.056;
  tile(c,-6,-8,8,13,1.4,"#10515f",ice);tile(c,6,-8,8,12,1.4,"#923c32",gold);
  for(const dir of [-1,1]){
    pool(c,dir*5,-7,6,dir===1?"#ff906255":"#08e5fa66");
    pool(c,dir*1.3,-3,3,"#ffb36c44");
    for(let i=0;i<13;i++)pool(c,dir*2,-1-i,1.1,dir===1?"#ff953633":"#66fff733");
  }
  for(const [x,z] of stations){
    pool(c,x,z,2.15,"#080914dd");
    tile(c,x,z,1.95,3.8,.2,"#08091460");
    chevron(c,x,z+2.48,.46,-tau/4,white);
  }
  for(let i=0;i<3;i++)chevron(c,0,-12-i*.56,.82,-tau/4,gold);
  c.translate(0,trackZ);
  tile(c,0,0,36,35,0,"#242932");
  tile(c,0,0,34,33,6,"#424550",gold);
  // Flat center court with a painted split lightning emblem and rubber tile seams.
  for(let i=-14;i<=14;i++){
    c.fillStyle="#1b232f55";c.fillRect(-15,i,30,.035);
    c.fillRect(i,-14,.035,28);
  }
  pool(c,0,0,10,"#00efdc44");
  for(const s of [-1,1]){
    c.save();if(s<0)c.rotate(Math.PI);
    c.beginPath();c.arc(0,0,4.2,.08,Math.PI-.08);
    c.strokeStyle=s>0?ice:gold;c.lineWidth=.13;c.stroke();c.restore();
  }
  c.beginPath();c.moveTo(.3,-3);c.lineTo(-2,.4);c.lineTo(-.32,.4);
  c.lineTo(-1,3);c.lineTo(2,-.5);c.lineTo(.4,-.5);c.lineTo(1.3,-3);
  c.closePath();c.fillStyle=gold;c.fill();c.lineWidth=.056;
  c.setLineDash([.7,.55]);tile(c,0,0,25,24.5,4.5,null,"#f4f2da99");c.setLineDash([]);
  for(const s of [-1,1]){
    for(let i=-10;i<=10;i+=5){
      pool(c,i,15*s,4,"#ff9f364c");pool(c,i,5*s,3,"#06eff233");
      if(i!==0)for(const j of [-.75,0,.75])chevron(c,i+j,12.25*s,1,s<0?Math.PI:0,gold);
    }
    for(const j of [-1,0,1])chevron(c,s*12.6,j,1.2,-s*tau/4,white);
    for(let i=0;i<3;i++)tile(c,-1.4-2*i,12.25+s,1.76,1.55,.05,null,"#ffffff90");
  }
  for(let i=0;i<20;i++)for(let j=0;j<3;j++)tile(c,(j-1)*.425,8.2125+i*.425,.43,.43,0,(i+j)%2?white:ink);
}
function paintTable(c){
  c.scale(320,320);c.translate(.8,1.55);
  c.fillStyle="#ecf7ff";c.fillRect(-.8,-1.55,1.6,3.1);
  c.fillStyle="#7690ae";
  for(let x=-.78;x<.8;x+=.04)for(let z=-1.53;z<1.55;z+=.04)c.fillRect(x,z,.004,.004);
  c.lineWidth=.009;c.fillStyle=red;c.fillRect(-.8,-.005,1.6,.01);
  for(const s of [-1,0,1]){
    c.beginPath();c.arc(0,s*1.55,s===0?.21:.4,0,tau);c.strokeStyle=s<0?"#139bbb":red;c.stroke();
  }
}
function Surface({w,h,paint,x=0,y,z,res}){
  const map=useMemo(()=>texture(w*res,h*res,paint),[w,h,res,paint]);
  useEffect(()=>()=>map.dispose(),[map]);
  return <mesh rotation-x={-Math.PI/2} position={[x,y,z]}>
    <planeGeometry args={[w,h]}/><meshBasicMaterial map={map} toneMapped={false}/>
  </mesh>;
}

box(0,9,-26,36,.2,52,ink);
label("‹   MALL EXIT",0,2.55,-.04,2.64,.4,ice,-1);
box(0,4.5,-51.9,36,9,.2,stone);
for(let i=0;i<13;i++){
  const z=-2-i*4;
  box(0,8.5,z,36,.6,.32,"#232838");
  for(const x of [-14,-7,0,7,14]){
    box(x,8,z,.28,.6,.28,ink,"tube");box(x,7.69,z,.24,.035,.24,white,"tube-lit");
  }
}
for(const s of [-1,1]){
  const tint=s===1?gold:ice;
  box(17.95*s,4.5,-26,.1,9,52,ink);
  for(let i=0;i<13;i++){
    const z=-2-i*4;
    box(17.8*s,4,z,.15,7.95,3.94,i%2?"#253144":"#293649");
    lamp(17.69*s,4,z,.04,7,.064,tint,-.32);
  }
  box(7*s,8.6,-26,.6,.6,52,stone,"tube",Math.PI/2);
  for(const z of [-8,-34]){
    const x=s*(z===-8?5.5:12);
    for(const [r,y,c,type] of [[4.1,5.8,stone,"ring"],[4.1,5.7,tint,"ring-lit"],[3.8,5.74,tint,"ring-lit"]])
      box(x,y,z,r,r,r,c,type,Math.PI/2);
    for(const d of [-1,1])box(x+4.1*d,7.2,z,.043,3,.043,ink);
  }
  // Spectator lounges
  for(const z of [-4,-10]){
    box(s*15,.31,z,3,.52,1.18,sea,"round");box(s*15,.92,z-.49,3,.94,.28,sea,"round");
    solid(s*15,z,3,1.2,1.36);
    for(let j=-1;j<=1;j++)box(s*15+j,.62,z+.09,.96,.19,.91,"#219398","round");
  }
  for(const z of [-7,-13]){
    box(s*15,.43,z,.55,.86,.55,ink,"tube");box(s*15,.84,z,.57,.06,.57,gold,"tube-lit");
    solid(s*15,z,1,1,1.1);
    for(let i=0;i<12;i++)box(s*15+Math.sin(i*4)*.34,1.37,z+Math.cos(i*4)*.34,.12,.56+.25*Math.cos(i*4),.12,
      ["#70b765","#379668","#174d46"][i%3],"ball",Math.cos(i*4)*.6,0,-Math.sin(i*4)*.6);
  }
  for(let i=0;i<5;i++){
    box(s*(7+i*2.1),4,-51.7,1.98,8,.09,i%2?ink:s===1?"#bb422b":sea,"box",0,0,-.49*s);
    lamp(s*(7.9+i*2.1),4,-51.59,.073,8,.09,tint,0,0,-.49*s);
  }
}
label("PULSE   /   MOTOR CLUB",0,5,-51.5,10,1.2);
label("PIT   ›   DASH CARS",0,3.92,-15.45,5,.58,gold);
box(0,3.92,-15.6,5.4,.94,.22,ink);
for(const s of [-1,1]){
  box(s*2.6,1.83,-15.6,.2,3.64,.22,ink);
  lamp(s*2.6,1.8,-15.47,.08,3.6,.04,gold);
  box(s*10,.5,-15.6,15,1,.2,ink);
  lamp(s*10,1.02,-15.6,15,.04,.26,gold);
  for(let j=0;j<13;j++)box(s*(3+j*1.18),.5,-15.45,.57,.82,.08,stone,"box",0,0,-s*.33);
  box(s*1.2,.52,-15.6,2.32,.05,.06,stone);
}
solid(-2.85,-2.05,2.25,.8,1.1);
box(-2.85,.53,-2.05,2.25,1.06,.8,ink,"round");
for(let i=0;i<24;i++)box(-3.87+i*.09,.5,-1.64,.04,.9,.045,stone);
lamp(-2.85,.97,-1.62,2.14,.06,.06,gold);
box(-2.85,1.06,-2.05,2.3,.09,.91,white,"round");
box(-2.85,1.81,-2.1,2.14,1.33,.1,ink,"round");
label("PULSE   /   ARCADE",-2.85,.58,-1.59,1.95,.25);

// Walk-up terminals either side of the sports courts.
for(const s of [-1,1]){
  const x=11.55*s,z=-9.3,tint=s<0?ice:"#ff5295";
  solid(x,z,2.9,1,3.3);
  box(x,1.65,z,2.9,3.3,.92,ink,"round");
  box(x,1.93,z+.48,2.65,1.83,.05,s<0?"#16485a":"#342052");
  label(s<0?"PINE PASS":"NEON GRID",x,3.02,z+.49,2.44,.31,tint);
  label(s<0?"ARCHERY":"SHOOTING",x,.63,z+.49,2.16,.35);
  for(const edge of [-1,1])lamp(x+edge*1.37,1.66,z+.47,.05,3.08,.05,tint);
  for(let i=0;i<4;i++){
    const radius=.72-i*.18;
    box(x,1.94,z+.53+i*.015,radius,.015,radius,
      s<0?[white,sea,red,gold][i]:[tint,ink,tint,ink][i],"tube-lit",Math.PI/2);
  }
  if(s>0)for(const a of [0,Math.PI/2])lamp(x,1.94,z+.62,.035,1.7,.04,white,0,0,a);
  box(x,1,z+.59,2.8,.12,.4,stone,"round");
  lamp(x,1,z+.8,2.65,.04,.05,tint);
}

// Hockey tables and goal channels
for(const [x,z] of stations.slice(0,2)){
  solid(x,z,1.76,3.27,1.06);
  box(x,.8,z,1.78,.31,3.29,ink,"round");
  box(x,.91,z,1.79,.038,3.3,ice,"box-lit");
  for(const s of [-1,1]){
    box(x+.84*s,1,z,.08,.09,3.25,stone);
    lamp(x+.84*s,1.047,z,.018,.006,3.22,ice);
    box(x,.68,z+1.65*s,.58,.12,.03,"#050711");
    for(const j of [-1,1]){
      box(x+.66*s,.36,z+1.28*j,.29,.72,.42,stone,"round");
      box(x+.66*s,.09,z+1.28*j,.31,.07,.44,ice,"box-lit");
      box(x+.54*s,1,z+1.59*j,.52,.09,.08,j<0?sea:red);
    }
  }
  box(x-1.03,1.52,z,.1,2.98,.13,stone);
  box(x-1.03,3.31,z,2.21,.85,.14,ink,"round");
  lamp(x-1.03,2.88,z,2.1,.023,.14,ice);
}
for(const [x,z] of stations.slice(2)){
  solid(x,z-.08,1.74,3.74,3.7);
  box(x,.26,z,1.72,.49,3.62,ink,"round");
  box(x,.66,z,1.67,.12,3.55,"#f6ad60","box",Math.atan(.12));
  box(x,.47,z+1.78,1.75,.93,.14,ink,"round");
  label("FREE   THROW",x,.53,z+1.865,1.3,.23,gold);
  box(x,1.96,z-1.87,1.74,3.92,.15,ink);
  box(x,2.805,z-1.78,1.44,.89,.06,"#1b445c");
  for(const s of [-1,1]){
    lamp(x+.7*s,2.8,z-1.735,.022,.88,.02,white);
    lamp(x,2.8+s*.43,z-1.735,1.42,.022,.02,white);
    lamp(x+.27*s,2.67,z-1.735,.022,.34,.02,white);
    lamp(x,2.67+s*.17,z-1.735,.54,.022,.02,white);
    const side=x+s*.86;
    box(side,.48,z,.08,.96,3.67,ink);
    lamp(side,.96,z,.07,.045,3.67,gold);
    lamp(side,.48,z+1.84,.048,.96,.05,gold);
    box(side,2.41,z-1.23,.085,2.92,1.35,ink);
    lamp(side,2.46,z-.54,.068,2.96,.06,gold);
    box(side,2.47,z+.43,.075,.08,3.35,stone,"box",.959);
    lamp(side+s*.04,2.47,z+.43,.052,.062,3.35,gold,.959);
    for(let i=0;i<17;i++){
      const h=2.77-i*.158;
      box(side,.95+h/2,z-.48+i*.112,.016,h,.016,ink);
      const len=2.01-i*.116;
      box(side,1+i*.162,z-.53+len/2,.016,.015,len,ink);
    }
    box(side,.46,z+1.23,.083,.38,1.1,red,"box",.46);
  }
  box(x,2.5,z-1.45,1,1,1,"#ff431d","rim-lit",tau/4);
  box(x,2.5,z-1.7,.19,.054,.13,red);
  for(let k=0;k<16;k++){
    const a=tau*k/16;
    box(x+.195*Math.sin(a),2.315,z-1.45+.195*Math.cos(a),.009,.397,.009,white,
      "box-lit",.19*Math.cos(a)+.25*Math.sin(a)*(k%2?1:-1),0,-.19*Math.sin(a)+.25*Math.cos(a)*(k%2?1:-1));
  }
  box(x,2.133,z-1.45,.16,.16,.16,white,"ring-lit",tau/4);
  for(let i=0;i<5;i++)box(x+(i-2)*.276,.676,z+1.39,.115,.115,.115,"#ff7026","ball");
}

// Rounded circuit perimeter. Follow the same radius as the physics boundary.
function wall(x,z,length,a,tint){
  box(x,.414,z,length,.81,.2,ink,"box",0,a);
  const n=Math.ceil(length/1.45);
  for(let i=0;i<n;i++){
    const t=length*((i+.5)/n-.5);
    box(x+t*Math.cos(a),.58,z-t*Math.sin(a),length/n-.028,.42,.27,i%2?stone:tint,"round",0,a);
  }
  lamp(x,.83,z,length,.048,.24,tint,0,a);
}
for(const [w,h,r,tint] of [[17,16.5,6,gold]]){
  for(const s of [-1,1]){
    wall(0,trackZ+s*h,2*(w-r),0,tint);wall(s*w,trackZ,2*(h-r),Math.PI/2,tint);
  }
  for(let i=0;i<24;i++){
    const a=(i+.5)*tau/24;
    wall(Math.sign(Math.sin(a))*(w-r)+Math.sin(a)*r,trackZ+Math.sign(Math.cos(a))*(h-r)+r*Math.cos(a),2*r*Math.tan(tau/48),a,i%2?tint:stone);
  }
}
for(const s of [-1,1]){
  const tint=s>0?gold:ice;
  for(const d of [1]){
    box(s*(12.5+d*4.52),2,trackZ,.32,4,.41,stone);
    lamp(s*(12.5+d*4.52),2,trackZ,.35,3.82,.15,tint);
    box(s*(12.5+d*4),4,trackZ,1.68,.39,.46,stone,"box",0,0,-d*s*.83);
  }
  box(s*12.5,4.53,trackZ,7.15,.42,.47,stone);
  lamp(s*12.5,4.32,trackZ,7.28,.08,.51,tint);
  for(const f of [-1,1])label("›››    CHECK     /     "+(s>0?"01":"03"),s*12.5,4.56,trackZ+.244*f,3,.29,tint,f);
}
// Keep the live board behind the back rail. No supports inside the driving surface.
box(0,2.7,-51.33,10,2.46,.25,ink,"round");
lamp(0,1.54,-51.19,9.9,.05,.08,ice);
for(const s of [-1,1]){
  for(const d of [-1,1])box(12.5*s+2*d,6.55,trackZ,.07,4,.07,stone);
  for(let i=0;i<4;i++){
    lamp(s*(6+i*1.25),3,-51.12,.46,1.75,.08,i%2?gold:ice,0,0,-s*.45);
  }
}

function makeCar(color){
  const data={};
  function part(kind,...args){(data[kind]??=[]).push(args);}
  part("round",0,.21,0,1.43,.37,1.79,"#090c14");
  part("round",0,.43,0,1.32,.45,1.64,color);
  part("round",0,.65,-.48,1.16,.21,.65,color);
  part("round",0,.68,.15,.89,.18,.8,ink);
  part("round",0,.95,.45,.73,.86,.18,stone,.14);
  part("round",0,1.05,.38,.59,.58,.21,ink,.14);
  part("round",0,.78,-.27,.42,.07,.08,ink);
  for(const s of [-1,1]){
    part("round",s*.53,.6,.07,.23,.33,1.2,color);
    part("box-lit",s*.413,.611,-.813,.255,.078,.026,white,0,s*.08,s*-.19);
    part("box-lit",s*.413,.51,.818,.297,.078,.026,red);
    part("box-lit",s*.713,.25,0,.017,.04,1.14,color);
  }
  return data;
}

const parked=makeRace("solo",[0,1,2,3,4,5]).cars;
const carParts=carColors.map(makeCar);
function Cars({controls}){
  const nodes=useRef([]);
  useFrame(()=>{
    const active=controls.current.pulse?.games?.[4]?.cars;
    const list=active??parked;
    for(const [color,node] of nodes.current.entries()){
      const car=list.find(c=>c.color===color);
      if(!car){node.visible=false;continue;}
      node.visible=true;
      node.position.set(car.x,0,car.z);
      node.rotation.y=-car.yaw;
    }
  });
  return <group position-z={trackZ}>{carParts.map((data,i)=><group key={i} ref={n=>nodes.current[i]=n}>
    <Parts data={data}/>
    <Driver controls={controls} color={i}/>
  </group>)}</group>;
}
function Driver({controls,color}){
  const ref=useRef();
  useFrame(()=>{ref.current.visible=!!controls.current.pulse?.games[4]});
  const suit=useMemo(()=>({
    round:[[0,1,.09,.56,.54,.36,ink],[0,1.4,.04,.54,.5,.54,carColors[color]],
      [0,1.4,-.122,.55,.19,.29,ink],[0,1.56,.04,.09,.19,.53,white],
      ...[-1,1].map(s=>[.235*s,1.02,-.13,.145,.145,.5,stone,-.25])]
  }),[color]);
  return <group ref={ref}><Parts data={suit}/></group>;
}
function Table({controls,id}){
  const [x,z]=stations[id],parts=useRef([]);
  useFrame(()=>{
    const game=controls.current.pulse?.games?.[id];
    parts.current.forEach((n,i)=>{
      const p=i<2?game?.paddles?.[i]:game?.puck;
      n.visible=i!==1||game?.mode!=="practice";
      const destX=p?.x??0,destZ=p?.z??[1.21,-1.21,0][i];
      n.position.set(destX,0,destZ);
    });
  });
  return <>
    <Surface x={x} y={.96} z={z} paint={paintTable} w={1.6} h={3.1} res={320}/>
    <group position={[x,.963,z]}>
      {[red,"#126cf4",ink].map((color,i)=><group key={i} ref={n=>parts.current[i]=n}>
        <mesh position-y={.019}><cylinderGeometry args={i<2?[.1,.11,.038,32]:[.052,.052,.038,24]}/><meshStandardMaterial color={color}/></mesh>
        {i<2&&<mesh position-y={.081}><cylinderGeometry args={[.046,.041,.105,24]}/><meshStandardMaterial color={color}/></mesh>}
      </group>)}
    </group>
  </>;
}
function Basket({controls,id}){
  const [x,z]=stations[id],ball=useRef(),guide=useRef();
  useFrame(()=>{
    const p=controls.current.pulse,g=p?.games?.[id];
    const b=g?.balls?.[g.mode==="friends"?id-2:0];
    ball.current.visible=!!g;
    if(b){
      ball.current.position.set(b.x,b.y,b.z);
      ball.current.rotation.x=-b.age*10;
    }else ball.current.position.set(0,1.6,1.45);
    guide.current.visible=g?.mode==="practice"&&!b&&p.station===id&&p.input.assist;
    if(!guide.current.visible)return;
    const launch=hoopsLaunch(p.input?.aim,p.input?.power);
    guide.current.children.forEach((dot,i)=>{
      const t=(i+1)*.056;
      dot.position.set(launch.vx*t,launch.y+launch.vy*t-4.905*t*t,launch.z+launch.vz*t);
    });
  });
  return <group position={[x,0,z]}>
    <group ref={ball}>
      <mesh><sphereGeometry args={[.115,24,16]}/><meshStandardMaterial color="#ff7327"/></mesh>
      {[[0,0,0],[0,tau/4,0],[tau/4,0,0]].map((r,i)=><mesh key={i} rotation={r}><torusGeometry args={[.114,.004,4,32]}/><meshBasicMaterial color={ink}/></mesh>)}
    </group>
    <group ref={guide}>{Array.from({length:15},(_,i)=><mesh key={i}><sphereGeometry args={[.018,6,4]}/><meshBasicMaterial color={ice} toneMapped={false}/></mesh>)}</group>
  </group>;
}
const monitors=[[-6.03,3.31,-4.92,2.1,.73],[-6.03,3.31,-10.92,2.1,.73],
  [4.2,3.61,-9.78,1.6,.55],[7,3.61,-9.78,1.6,.55],[0,2.7,-51.19,9.2,1.56],[-2.85,1.81,-2.04,2,1.19]];
const titles=["AIR HOCKEY   01","AIR HOCKEY   02","HOOPS   01","HOOPS   02","DASH CARS"];
function monitorText(i,p){
  const g=p?.games?.[i];
  if(!g)return p?.status?.[i]??"Open";
  if(i<2)return g.scores.join("   :   ");
  if(i<4)return g.scores[g.mode==="friends"?i-2:0]+" PTS"+(g.remaining==null?"":"   /   "+Math.ceil(g.remaining)+"s");
  if(g.open)return "BUMPS   "+g.cars.reduce((n,c)=>n+c.hits,0);
  const leader=g.cars.find(c=>c.position===1)??g.cars[0];
  return g.done?"FINISH":"LAP   "+(1+Math.min(leader.lap,2))+"    /    "+g.cars.length+" CARS";
}
function Screens({controls}){
  const maps=useMemo(()=>monitors.map((m,i)=>texture(512,i===5?304:i===4?84:176)),[]);
  const next=useRef(0),cache=useRef([]);
  useEffect(()=>()=>maps.forEach(t=>t.dispose()),[maps]);
  useFrame(({clock})=>{
    if(next.current>clock.elapsedTime)return;
    next.current=clock.elapsedTime+.125;
    const p=controls.current.pulse;
    maps.forEach((t,i)=>{
      const msg=i===5?titles.map((_,id)=>p?.status?.[id]??"Open").join("|"):monitorText(i,p);
      if(cache.current[i]===msg)return;
      cache.current[i]=msg;
      const c=t.image.getContext("2d");
      c.fillStyle="#081425";c.fillRect(0,0,512,304);
      if(i===5){
        c.font="bold 32px Arial";c.fillStyle=white;c.fillText("PULSE   /   CHECK IN",20,42);
        msg.split("|").forEach((state,row)=>{
          c.font="bold 27px Arial";c.fillStyle=row<2?ice:row<4?red:gold;
          c.fillText(titles[row],20,91+row*46);c.fillStyle=white;c.fillText(state.toUpperCase(),368,91+row*46,130);
        });
      }else{
        c.textAlign="center";c.fillStyle=i<2?ice:gold;c.font="bold 43px Arial";
        if(i!==4)c.fillText(titles[i],256,51);
        c.fillStyle=white;c.font="bold 80px monospace";
        c.fillText(msg.toUpperCase(),256,i===4?69:144,477);
      }
      t.needsUpdate=true;
    });
  });
  return monitors.map(([x,y,z,w,h],i)=><mesh position={[x,y,z]} key={i}>
    <planeGeometry args={[w,h]}/><meshBasicMaterial map={maps[i]} toneMapped={false} fog={false}/>
  </mesh>);
}

export default function PulseHall({controls}){
  return <>
    <hemisphereLight intensity={1.16} color="#fff4e0" groundColor="#7995af"/>
    {/* The approach camera can cross the front wall. Only show it from the room. */}
    {[-1,1].map(s=><mesh key={s} position={[9.8*s,4.5,0]} rotation-y={Math.PI}>
      <planeGeometry args={[16.4,9]}/><meshStandardMaterial color={stone}/>
    </mesh>)}
    <mesh position={[0,5.6,0]} rotation-y={Math.PI}>
      <planeGeometry args={[3.2,6.8]}/><meshStandardMaterial color={ink}/>
    </mesh>
    <mesh position={[0,1.1,.01]} rotation-y={Math.PI}>
      <planeGeometry args={[3.2,2.2]}/><meshBasicMaterial color={sea}/>
    </mesh>
    <Parts data={batches}/><StaticSigns signs={signs}/>
    <Surface w={36} h={52} y={.007} z={-26} paint={paintFloor} res={40}/>
    <Screens controls={controls}/><Cars controls={controls}/>
    <Table controls={controls} id={0}/><Table controls={controls} id={1}/>
    <Basket controls={controls} id={2}/><Basket controls={controls} id={3}/>
    <RigidBody type="fixed" colliders={false}><MallFixtures boxes={fixtures}/></RigidBody>
  </>;
}
