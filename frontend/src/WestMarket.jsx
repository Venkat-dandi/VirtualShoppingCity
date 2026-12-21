import React,{useState} from "react";
import {CuboidCollider,RigidBody} from "@react-three/rapier";
import {Batch} from "./MarketStreet.jsx";
import {Sign,StaticSigns} from "./StreetShop.jsx";
import {products} from "./catalog.js";
import {westMarket as plaza,westStalls,westBeds,westGatePosts,counterSpacing} from "./westMarket.js";

const boxes=[],rounds=[],leaves=[],solids=[];
const signs=[];
const oak="#b18662",iron="#344e4a",cream="#f1e5ca",gold="#d6a858";
function part(bucket,x,y,z,w,h,d,color,angle=0){
  bucket.push({position:[x,y,z],scale:[w,h,d],color,angle});
}
function box(...args){part(boxes,...args);}
function round(...args){part(rounds,...args);}
function leaf(...args){part(leaves,...args);}
function solid(x,y,z,w,h,d,color){
  box(x,y,z,w,h,d,color);
  solids.push({position:[x,y,z],args:[w/2,h/2,d/2]});
}

// The promenade is paved flush with the road. Leave the east-west lane clear.
solid(-70,-.41,10,48,1,32,"#c6b395");
solid(-41,-.41,10,10,1,10,"#c6b395");
box(-64,.098,10,56,.012,6.6,"#768583");
for(const z of [6.6,13.4])box(-64,.104,z,56,.015,.18,cream);
for(let x=-90;x<-36;x+=4)box(x,.108,10,1.4,.013,.09,"#eee1b9");
for(const x of [-82,-57]){
  for(let z=7.35;z<13;z+=.75)box(x,.115,z,2,.014,.29,cream);
}
for(const z of [3,17]){
  box(-70,.108,z,46,.014,3.2,"#dbc9a9");
  for(let x=-91;x<-46;x+=2)box(x,.119,z,.035,.009,3.2,"#bfa98c");
}
for(const [x,z] of westGatePosts){
  solid(x,2.65,z,.26,5.1,.26,iron);
  box(x,.45,z,.50,.7,.50,oak);
}
box(-40,5.03,10,.24,.58,10.6,iron);
box(-39.84,4.75,10,.05,.055,10.5,gold);
for(const [x,z] of westBeds){
  solid(x,.37,z,3.4,.56,2.4,"#9e7157");
  box(x,.66,z,3.1,.08,2.1,"#617653");
  round(x,1.58,z,.29,1.95,.29,oak);
  for(let i=0;i<5;i++){
    const a=i*2.4;
    leaf(x+.66*Math.cos(a),2.65+i*.15,z+.6*Math.sin(a),1.16,1.06,1.12,
      ["#749372","#68865d","#91a870"][i%3],a);
  }
}

function putStock(key,x,z,f){
  const y=1.12;
  if(key==="envelopes" || key==="side-plate"){
    for(let i=0;i<6;i++){
      const args=[x,y+.032*i,z,1.02,.045,key==="side-plate"?1.02:.65,i%2?"#d7c9a5":"#f3ecdc",i*.02];
      if(key==="side-plate")round(...args); else box(...args);
    }
  }else if(key==="washi"){
    for(let i=0;i<5;i++){const dx=(i%3-1)*.36,dz=Math.floor(i/3)*.3;
      round(x+dx,y+.09,z+dz,.34,.2,.34,["#bf7763","#799d87","#dcbd78"][i%3]);
      round(x+dx,y+.194,z+dz,.16,.015,.16,cream);}
  }else if(key==="fountain-pen"){
    box(x,y+.04,z,.95,.10,.66,oak);
    for(let i=0;i<4;i++){box(x-.29+i*.19,y+.12,z,.082,.08,.49,"#415e72");box(x-.29+i*.19,y+.12,z+.18*f,.09,.08,.055,gold);}
  }else if(key==="lemon-cake" || key==="choc-cookies" || key==="sesame-baguette"){
    box(x,y+.014,z,1.38,.07,.94,oak);
    for(let i=0;i<6;i++){
      const dx=(i%3-1)*.39,dz=(Math.floor(i/3)-.5)*.32;
      if(key==="choc-cookies"){
        round(x+dx,y+.10,z+dz,.29,.09,.29,"#bc8854");
        for(let n=0;n<3;n++)round(x+dx+.07*Math.cos(n*2),y+.151,z+dz+.07*Math.sin(n*2),.046,.016,.046,"#634330");
      }else if(key==="sesame-baguette"){
        if(i>=3)continue;
        leaf(x+dx,y+.15,z,.18,.14,.41,"#b88752");
        for(let n=-1;n<=1;n++)box(x+dx,y+.27,z+n*.14,.14,.016,.032,cream,-.45);
      }else{
        box(x+dx,y+.16,z+dz,.27,.22,.25,"#d2a356");box(x+dx,y+.275,z+dz,.27,.035,.25,"#f2de96");}
    }
  }else if(key==="aloe"){
    for(let i=-1;i<=1;i++){round(x+i*.39,y+.15,z,.35,.32,.35,"#ae7358");for(let n=0;n<5;n++){
      const a=n*1.256;leaf(x+i*.39+.09*Math.cos(a),y+.39+(n%2)*.094,z+.09*Math.sin(a),.073,.21,.067,"#648969",a);
    }}
  }else if(key==="plant-mister" || key==="watering-can"){
    const small=key==="plant-mister";
    for(const dx of [-.32,.32]){
      round(x+dx,y+.22,z,small?.33:.42,.44,small?.33:.42,small?"#8aaba0":gold);
      if(small){round(x+dx,y+.47,z,.105,.14,.105,gold);box(x+dx+.045,y+.55,z,.24,.042,.05,iron);}
      else{box(x+dx+.21,y+.32,z,.20,.085,.085,gold);box(x+dx-.21,y+.28,z,.08,.26,.075,iron);}
    }
  }else if(key==="terra-bowl"){
    for(const dx of [-.35,.35]){round(x+dx,y+.14,z,.52,.25,.52,"#b87658");round(x+dx,y+.272,z,.58,.055,.58,"#db9775");round(x+dx,y+.302,z,.47,.014,.47,"#915c4c");}
  }else if(key==="sage-teapot"){
    leaf(x,y+.26,z,.42,.31,.41,"#809881");round(x,y+.50,z,.34,.075,.34,"#99ad93");round(x,y+.56,z,.12,.10,.12,iron);
    box(x+.35,y+.32,z,.37,.12,.13,"#809881");box(x-.38,y+.30,z,.09,.27,.09,"#809881");
  }
}

for(const stall of westStalls){
  const {x,z,color,facing:f}=stall;
  solid(x,1.54,z-1.63*f,7.65,2.92,.15,color);
  solid(x,.56,z+1.44*f,7.34,.92,.92,oak);
  box(x,1.06,z+1.44*f,7.54,.10,1.05,cream);
  for(const side of [-1,1]){
    solid(x+3.82*side,1.58,z+.8*f,.12,3,.12,iron);
    for(const dz of [-.75,.15])box(x+3.63*side,1.04,z+dz*f,.25,1.9,.8,oak);
  }
  for(let i=0;i<15;i++)box(x+(i-7)*.54,3.12,z, .54,.15,4.25,i%2?cream:color);
  box(x,2.68,z+2.1*f,7.9,.6,.10,color);
  box(x,2.37,z+2.1*f,7.92,.06,.13,gold);
  signs.push({text:stall.sign,position:[x,2.71,z+2.17*f],width:5.2,height:.39,facing:f,serif:true});
  stall.items.forEach((item,i)=>{
    const itemX=x+(i-1)*counterSpacing;
    putStock(item,itemX,z+1.44*f,f);
    box(itemX,.85,z+1.913*f,2,.26,.016,"#374d45");
    signs.push({text:products[item].name,position:[itemX,.85,z+1.928*f],width:1.83,height:.18,facing:f});
  });
}

function fence(x,z,w,d){
  solid(x,.36,z,w,.56,d,"#a79577");
  box(x,.665,z,w+.03,.075,d+.03,cream);
}
fence(-70,plaza.maxZ-.08,48,.16);
for(const x of [-84, -56])fence(x,plaza.minZ+.08,20,.16);
solid(-70,-.41,-20.5,46,1,31,"#b7aca2");
fence(plaza.minX+.08,10,.16,32);
for(const [from,to] of [[-6,5],[15,26]])fence(plaza.maxX-.08,(from+to)/2,.16,to-from);
for(const z of [5.08,14.92])fence(-41,z,10,.16);

function CounterItem({id,x,onInspect}){
  const [hover,setHover]=useState(false);
  return <group position={[x,0,0]} onPointerOver={e=>{
    if(e.distance<9){e.stopPropagation();setHover(true);}
  }} onPointerOut={()=>setHover(false)} onClick={e=>{
    if(e.distance<9 && e.delta<5 && !document.pointerLockElement){
      e.stopPropagation();onInspect(id);
    }
  }}>
    <mesh position={[0,1.26,1.44]}><boxGeometry args={[2,1.10,1.04]}/><meshBasicMaterial visible={false}/></mesh>
    {hover && <mesh position={[0,.85,1.924]}><planeGeometry args={[2,.26]}/>
      <meshStandardMaterial color="#9a7342"/></mesh>}
  </group>;
}

export default function WestMarket({zone,onInspect}){
  const stall=westStalls.find(s=>s.name===zone);
  return <>
    <Batch parts={boxes}><boxGeometry/></Batch>
    <Batch parts={rounds}><cylinderGeometry args={[.5,.5,1,14]}/></Batch>
    <Batch parts={leaves}><icosahedronGeometry args={[1,1]}/></Batch>
    <RigidBody type="fixed" colliders={false}>
      {solids.map((collider,i)=><CuboidCollider key={i} {...collider}/>)}
    </RigidBody>
    <group position={[-39.85,5.04,10]} rotation-y={Math.PI/2}><Sign text="WESTWORKS MARKET" position={[0,0,.01]} width={8.2} height={.41} serif/></group>
    <StaticSigns signs={signs}/>
    {stall && <group key={stall.id} position={[stall.x,0,stall.z]} rotation-y={stall.facing===1?0:Math.PI}>
      {stall.items.map((id,i)=><CounterItem key={id} id={id} x={(i-1)*counterSpacing*stall.facing} onInspect={onInspect}/>)}
    </group>}
  </>;
}
