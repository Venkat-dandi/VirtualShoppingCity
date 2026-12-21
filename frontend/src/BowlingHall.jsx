import React,{useMemo,useLayoutEffect,useRef,useEffect} from "react";
import {useFrame} from "@react-three/fiber";
import {RigidBody} from "@react-three/rapier";
import {CanvasTexture,Color,Object3D,SRGBColorSpace,BufferGeometry,Float32BufferAttribute} from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {StaticSigns} from "./StreetShop.jsx";
import MallFixtures from "./MallFixtures.jsx";
import {laneCount,laneX} from "./bowlLayout.js";
import {scorecard} from "./bowlRules.js";

const aqua="#4bf7ff",gold="#ffc378",white="#fff8e3",ink="#0f141d",navy="#152334",slate="#334154";
const rows=Array.from({length:laneCount},(_,i)=>i);
const trim=[],lights=[],soft=[],round=[],signs=[],fixtures=[];
function box(x,y,z,w,h,d,color,batch=trim,rx=0,ry=0,rz=0){
  batch.push({x,y,z,w,h,d,color,rx,ry,rz});
}
function solid(x,y,z,w,h,d){fixtures.push({position:[x,y,z],half:[w/2,h/2,d/2]});}
function wall(x,y,z,w,h,d,color){
  box(x,y,z,w,h,d,color);
  solid(x,y,z,w,h,d);
}
function label(text,x,y,z,width,height,color=white,facing=1){
  signs.push({text,position:[x,y,z],width,height,color,facing});
}
const number=i=>String(i+1).padStart(2,"0");
const returnColors=["#852edc","#073aba","#09ae65","#f58a1e","#b81e37"];

// One mesh per finish, including all the furniture and trim in all lanes.
function Batch({data,lit=false,shape}){
  const ref=useRef();
  const geometry=useMemo(()=>shape==="soft"?new RoundedBoxGeometry(1,1,1,1,.13):null,[shape]);
  useEffect(()=>()=>geometry?.dispose(),[geometry]);
  useLayoutEffect(()=>{
    const mesh=ref.current,m=new Object3D(),tint=new Color();
    data.forEach(({x,y,z,w,h,d,color,rx,ry,rz},i)=>{
      m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz);m.updateMatrix();
      mesh.setMatrixAt(i,m.matrix);mesh.setColorAt(i,tint.set(color));
    });
    mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[data]);
  return <instancedMesh ref={ref} args={[geometry??undefined,undefined,data.length]}>
    {shape==="ball"?<sphereGeometry args={[1,16,10]}/>:!geometry&&<boxGeometry/>}
    {lit?<meshBasicMaterial toneMapped={false} fog={false}/>:<meshStandardMaterial roughness={shape==="ball"?.19:.56} metalness={shape==="ball"?.22:.08}/>}
  </instancedMesh>;
}

// No per-lane point lights. Bake the ceiling glow, wall chevrons and maple
// highlights into repeating, deterministic canvas strips.
function texture(w,h,paint){
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  paint(canvas.getContext("2d"),w,h);
  const map=new CanvasTexture(canvas);
  map.anisotropy=4;map.colorSpace=SRGBColorSpace;
  return map;
}
function line(c,x,y,u,v,width,color,glow=0){
  c.strokeStyle=color;c.lineWidth=width;c.shadowColor=color;c.shadowBlur=glow;
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();c.shadowBlur=0;
}
function glowLine(c,x,y,u,v,tint){
  for(const r of [72,36,14])line(c,x,y,u,v,8,tint,r);
  line(c,x,y,u,v,3,white);
}
function wood(c,w,h,boards){
  let state=19;
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const slab=w/boards;
  for(let i=0;i<boards;i++){
    let y=-random()*355;
    while(y<h){
      const len=210+random()*390;
      c.fillStyle=["#d89854","#edb16e","#e7a862","#eeb979","#dfa560","#e3aa66"][Math.floor(random()*6)];
      c.fillRect(i*slab,y,slab+1,len+1);
      for(let j=0;j<24;j++){
        const x=(i+random())*slab;
        line(c,x,y,x+random()*.8,y+len,.7,random()<.5?"#fff5c617":"#612e1312");
      }
      line(c,i*slab,y,i*slab,y+len,1,"#65310944");
      line(c,i*slab,y,i*slab+slab,y,1,"#63310a33");
      y+=len;
    }
  }
  const strip=c.createLinearGradient(0,0,w,0);
  for(const [t,color] of [[0,"#53270e55"],[.06,"#fffbe855"],[.11,"#ffebb400"],[.34,"#fff2c220"],[.43,"#fffbbb69"],[.49,"#ffffff12"],[.81,"#fff5c524"],[.94,"#fffaff55"],[1,"#37150855"]])strip.addColorStop(t,color);
  c.fillStyle=strip;c.fillRect(0,0,w,h);
}
function maple(c,w,h){
  wood(c,w,h,20);
  c.fillStyle="#382421";
  for(let i=-3;i<=3;i++){
    const x=w*(.5+i*.125),y=h*(.765+Math.abs(i)*.015);
    c.beginPath();c.moveTo(x,y-16);c.lineTo(x-6,y+10);c.lineTo(x+6,y+10);c.fill();
    c.beginPath();c.ellipse(x,.91*h,3,1.6,0,0,Math.PI*2);c.fill();
  }
  for(const y of [h*.6,h*.36])for(const dir of [-1,1])c.fillRect(w*(.5+.25*dir)-5,y,10,40);
  const shade=c.createLinearGradient(0,0,0,h);
  for(const [t,a] of [[0,"#160e16c5"],[.035,"#ffecaa77"],[.14,"#ffffef00"],[.86,"#edc49100"],[1,"#ffdc9344"]])shade.addColorStop(t,a);
  c.fillStyle=shade;c.fillRect(0,0,w,h);
}
function canopy(c,w,h){
  c.fillStyle="#112132";c.fillRect(0,0,w,h);
  for(const x of [0,w/2,w]){
    const grad=c.createRadialGradient(x,h,0,x,h,410);
    grad.addColorStop(0,"#136d78");grad.addColorStop(1,"#06182400");c.fillStyle=grad;c.fillRect(0,0,w,h);
  }
  for(const side of [-1,1]){
    const at=dist=>w/2+side*dist;
    line(c,at(190),0,at(560),h,86,"#081622");
    glowLine(c,at(123),0,at(493),h,aqua);
    glowLine(c,at(336),0,at(706),h,gold);
    glowLine(c,at(-15),0,at(206),h,gold);
  }
}
function ceiling(c,w,h){
  c.fillStyle="#141b28";c.fillRect(0,0,w,h);
  for(let x=0;x<=w;x+=64)line(c,x,0,x,h,2,"#10131d");
  for(let y=0;y<h;y+=128)line(c,0,y,w,y,2,"#0e161f");
  glowLine(c,w*.25,0,w*.25,h,aqua);glowLine(c,w*.75,0,w*.75,h,gold);
}

// Map one canvas to many quads. Coordinates go from bottom left to top right.
function Strips({width,height,paint,quads}){
  const map=useMemo(()=>texture(width,height,paint),[width,height,paint]);
  const geo=useMemo(()=>{
    const vertices=[],uv=[],idx=[];
    for(const [x,y,z,dx,dy,dz,up] of quads){
      const i=vertices.length/3;
      vertices.push(x,y,z,x+dx,y,z+dz,x+dx,y+dy,z+dz+up,x,y+dy,z+up);
      uv.push(0,0,1,0,1,1,0,1);idx.push(i,i+1,i+2,i,i+2,i+3);
    }
    const g=new BufferGeometry();
    g.setAttribute("position",new Float32BufferAttribute(vertices,3));
    g.setAttribute("uv",new Float32BufferAttribute(uv,2));g.setIndex(idx);return g;
  },[quads]);
  useEffect(()=>()=>{geo.dispose();map.dispose();},[geo,map]);
  return <mesh geometry={geo}><meshBasicMaterial map={map} fog={false} toneMapped={false}/></mesh>;
}
const woodQuads=[],apronQuads=[],rearPanels=[],roofStrips=[];
function apron(c,w,h){
  wood(c,w,h,38);
  for(let i=-3;i<=3;i++)for(const y of [.09,.7,.92]){
    c.fillStyle="#452a20";c.beginPath();c.arc(w*(.5+i*.042),y*h,i?3:5,0,Math.PI*2);c.fill();
  }
}

wall(0,4.5,-34.15,36.6,9,.3,ink);
wall(0,9.15,-17,36.6,.3,34.6,ink);
box(0,-.31,-17,36,.2,34,ink);
for(const side of [-1,1]){
  wall(18.15*side,4.5,-17,.3,9,34,ink);
  wall(10.05*side,4.5,.16,15.9,9,.32,navy);
  box(2.05*side,3.5,3,.1,7,6,navy);
  for(let z=0;z<=5;z++){
    box(2*side,3.5,z,.06,7,.08,z%2?aqua:gold,lights);
    box(side,7,z,2,.07,.08,z%2?aqua:gold,lights);
  }
  for(let i=0;i<9;i++){
    const z=-2-i*3.72;
    box(side*17.94,4.4,z,.11,8.8,3.65,i%2?"#182633":"#162833");
    box(side*17.84,4.35,z+1.7,.16,8.7,.17,slate);
    box(side*17.745,3.3,z+1.7,.05,6.3,.055,i%2?aqua:gold,lights);
    box(side*17.84,4.23,z,.16,.12,4.32,i%2?gold:aqua,lights,(i%2?1:-1)*.58);
  }
  for(let k=0;k<3;k++){
    const z=-4-k*10;
    wall(17.25*side,.49,z,1.4,.98,5.8,slate);
    box(17.25*side,.995,z,1.45,.08,5.84,ink);
    box(16.54*side,.16,z,.04,.06,5.7,gold,lights);
    for(let n=0;n<22;n++){
      const a=n*2.4;
      box(17.25*side+.24*Math.sin(a),1.36,z+(n-10.5)*.24,.18,1+.52*Math.sin(a*2),.07,
        ["#76ad44","#34724e","#aab64c"][n%3],soft,.52*Math.cos(a),a,.6*Math.sin(a));
    }
  }
}
box(0,3.5,6,4.1,7,.1,ink);
box(0,-.06,3,4.2,.1,6,ink);
box(0,7.1,3,4.2,.16,6,navy);
wall(0,8,.16,4.2,2,.32,ink);
label("MALL EXIT",0,7.83,-.04,3.6,.64,white,-1);
for(const s of [-1,1])label("EXIT",2.96*s,2.24,-.04,1.46,.42,gold,-1);
for(let i=0;i<5;i++)roofStrips.push([-18+i*7.2,8.98,-34,7.2,0,0,34]);
for(let i=0;i<3;i++)rearPanels.push([-18+i*12,1.4,-31.88,12,7.52,0,0]);
box(0,1.32,-31.85,36,.17,.4,ink);
box(0,1.4,-31.61,36,.065,.06,gold,lights);
box(0,1.26,-31.61,36,.04,.06,aqua,lights);
label("T I D E    L A N E S",0,8.18,-31.62,8,.78,white);
for(let i=0;i<24;i++)for(let j=0;j<8;j++)
  box((i-11.5)*1.5,-.058,-.75-j*1.5,1.49,.11,1.49,(i+j)%2?"#41434c":"#474852");
for(let i=0;i<36;i++){
  const x=i-17.5;
  if(!rows.some(j=>Math.abs(x-laneX(j))<1.4))box(x,-.015,-21.9,.99,.02,19.8,navy);
}
for(const i of rows){
  const x=laneX(i);
  woodQuads.push([x-.55,.001,-12,1.1,0,0,-19.42]);
  apronQuads.push([x-1.894,.006,-7.08,3.788,0,0,-4.92]);
  box(x,.011,-12,1.61,.016,.089,"#451719",lights);
  box(x,.01,-7.12,3.78,.008,.04,gold,lights);
  for(const s of [-1,1]){
    // Recessed channel with rolled metal lips and a pair of guide lights.
    for(let j=0;j<6;j++){
      const a=(j-2.5)*.40;
      box(x+s*(.677+.135*Math.sin(a)),-.128*Math.cos(a),-21.68,.061,.02,19.36,
        ["#596070","#222b36",ink,"#20232b","#4b5361","#78828a"][j],lights,0,0,s*a);
    }
    box(x+s*.836,.015,-21.7,.09,.074,19.4,slate);
    box(x+s*.882,.046,-21.7,.02,.024,19.4,gold,lights);
    box(x+s*1.39,.01,-21.7,1.01,.036,19.4,"#252f3d");
    box(x+s*1.24,.031,-21.7,.016,.016,19.4,"#63878a",lights);
    box(x+s*1.39,.66,-31.45,1.01,1.32,.8,ink);
    box(x+s*1.13,.66,-30.99,.055,1.11,.04,aqua,lights);
  }
  box(x,1.17,-30.91,2.21,.2,1.77,ink);
  box(x,1.055,-30.1,2.05,.034,.06,white,lights);
  label(number(i),x,1.87,-31.61,1.2,.49,white);
  for(const s of [-1,1])box(x+s,7.27,-12.4,.07,3.6,.07,ink);
  box(x,4.9,-12.4,3.5,1.92,.21,ink,soft);
  box(x,3.95,-12.4,3.26,.038,.19,aqua,lights);
  const tx=x+.95;
  solid(tx,.62,-7.5,.52,1.24,.39);
  box(tx,.055,-7.5,.52,.11,.44,slate,soft);
  box(tx,.53,-7.5,.22,.94,.25,ink);
  box(tx,1.13,-7.5,.56,.47,.14,ink,soft,-.17);
  box(tx,1.135,-7.42,.49,.39,.022,"#124a5b",lights,-.17);
  label(number(i),tx,1.16,-7.356,.44,.25,white);
  box(tx,1,-7.36,.38,.018,.02,aqua,lights);
  const bench=x+Math.sign(x||1)*.4;
  solid(bench,.5,-1.49,2.68,1,1.01);
  box(bench,.18,-1.49,2.6,.36,.89,ink,soft);
  box(bench,.12,-1.95,2.46,.03,.04,gold,lights);
  for(const s of [-1,1])box(bench+s*1.32,.46,-1.5,.14,.37,.94,"#166572",soft);
  for(let j=0;j<4;j++){
    const seat=bench+(j-1.5)*.64;
    box(seat,.39,-1.57,.637,.18,.8,"#247881",soft);
    box(seat,.74,-1.12,.637,.85,.23,"#1c666f",soft,.12);
  }
  if(i%2===0){
    const r=x+1.9;
    solid(r,.49,-9.98,.64,.98,3.04);
    box(r,.42,-11.35,.66,.84,1.01,ink,soft);
    box(r,.65,-11.35,.71,.62,1.11,slate,soft);
    box(r,.64,-10.785,.42,.4,.08,"#030611",lights);
    box(r,.24,-9.7,.49,.48,2.59,slate,soft);
    for(const s of [-1,1]){
      box(r+s*.153,.51,-9.72,.1,.14,2.58,"#919aa1",soft);
      box(r+s*.36,.63,-11.35,.035,.056,.83,aqua,lights);
    }
    returnColors.forEach((col,j)=>{
      const z=-9.92+j*.27;
      box(r,.64,z,.108,.108,.108,col,round);
      for(const [dx,dz] of [[-.02,0],[.02,0],[0,.037]])box(r+dx,.727,z+dz+.026,.011,.011,.011,ink,round);
    });
  }
}

// Reception sits just off the cross aisle, facing the entering player.
wall(-13.7,.52,-5.8,3.4,1.04,.97,ink);
box(-13.7,1.04,-5.8,3.62,.14,1.12,slate,soft);
for(let i=0;i<30;i++)box(-15.31+i*.111,.54,-5.27,.063,.79,.08,i%2?"#ba7845":"#cd8c52");
box(-13.7,.92,-5.24,3.32,.04,.07,gold,lights);
box(-13.7,.53,-5.2,2.45,.5,.06,ink);
label("RECEPTION",-13.7,.53,-5.16,2.21,.31,white);
box(-13.7,2.11,-6,3.37,1.96,.17,ink,soft);
for(const s of [-1,1])box(s*4.9,2.12,-.02,4.8,1.5,.1,ink);
for(const s of [-1,1])label("T I D E   /   "+(s===-1?"LOUNGE":"BOWLING"),s*4.9,2.15,-.08,4.1,.53,aqua,-1);

function paintMonitor(c,i,state){
  const match=state?.match;
  const text=(s,x,y,size,col=white,w=860)=>{
    c.fillStyle=col;c.font="bold "+size+"px Arial";c.fillText(s,x,y,w);
  };
  const bg=c.createLinearGradient(0,0,830,460);
  bg.addColorStop(0,"#154658");bg.addColorStop(1,"#071527");
  c.fillStyle=bg;c.fillRect(0,0,864,460);c.textBaseline="middle";
  text(number(i),22,43,53,aqua);
  text("T I D E   /   L A N E S",112,42,26);
  const status=match?.finished?"FINAL":state?state.mode.toUpperCase():"OPEN";
  text(status,640,43,35,state?gold:aqua,202);
  line(c,22,79,840,79,3,aqua);
  if(!match){
    for(let j=0;j<10;j++){
      const x=22+j*82;
      text(String(j+1),x+28,118,25,"#9bd9e7");
      c.strokeStyle="#3a7889";c.lineWidth=2;c.strokeRect(x,144,82,62);c.strokeRect(x+43,144,39,28);
    }
    text(state?.names?.join("   /   ") || "WALK UP TO PLAY",24,286,54,white,814);
    const practice=state?.mode==="practice" && Number.isFinite(state.throws);
    const summary=practice?`${state.throws} THROWS    /    ${state.total} PINS`:"LANE RESERVED";
    text(state?summary:"PRACTICE     /     LOCAL     /     FRIENDS",26,390,33,aqua);
    return;
  }
  for(let j=0;j<10;j++)text(j+1,202+56*j,109,23,"#a2e2f5");
  text("TOT",770,109,23,aqua);
  match.players.forEach(({name,rolls},idx)=>{
    const card=scorecard(rolls),y=132+idx*79,active=!match.finished&&idx===match.turn;
    c.fillStyle=active?"#215d70":"#142e44";c.fillRect(16,y,831,76);
    text(name,25,y+37,32,active?gold:white,146);
    card.frames.forEach(({marks,total},f)=>{
      const x=181+56*f;
      if(active&&card.frame===f+1){c.fillStyle="#894323";c.fillRect(x,y,55,76);}
      line(c,x,y,x,y+76,1,"#568095");
      text(marks.join(" "),x+4,y+17,24,white,49);
      text(total??"",x+4,y+52,30,aqua,49);
    });
    text(card.score,755,y+38,41,white,86);
  });
}

function paintDirectory(c,lanes){
  c.fillStyle="#0f2736";c.fillRect(0,0,864,460);c.textBaseline="middle";
  c.fillStyle=white;c.font="bold 45px Arial";c.fillText("LANE DIRECTORY",32,52);
  const cols=Math.ceil(laneCount/2),w=810/cols;
  rows.forEach(i=>{
    const x=28+(i%cols)*w,y=i<cols?101:273;
    c.fillStyle=lanes[i]?"#633b28":"#125663";c.fillRect(x,y,w-8,159);
    c.fillStyle=white;c.font="bold 65px Arial";c.fillText(number(i),x+24,y+54);
    c.fillStyle=lanes[i]?gold:aqua;c.font="bold 32px Arial";
    c.fillText(lanes[i]?.mode.toUpperCase()??"OPEN",x+24,y+119,w-40);
  });
}

function Displays({controls}){
  const maps=useMemo(()=>[...rows,laneCount].map(i=>texture(864,460,c=>{
    if(i===laneCount)paintDirectory(c,[]);else paintMonitor(c,i,null);
  })),[]);
  useEffect(()=>()=>maps.forEach(m=>m.dispose()),[maps]);
  const cache=useRef([]),next=useRef(0);
  useFrame(({clock})=>{
    const lanes=controls.current.bowling?.lanes;
    if(!lanes||clock.elapsedTime<next.current)return;
    next.current=clock.elapsedTime+.15;
    let refresh=false;
    for(const i of rows){
      const state=lanes[i];
      const id=state?JSON.stringify([state.mode,state.names,state.match?.seq,state.match?.players,state.throws,state.total]):"";
      if(cache.current[i]===id)continue;
      cache.current[i]=id;
      paintMonitor(maps[i].image.getContext("2d"),i,state);
      maps[i].needsUpdate=true;refresh=true;
    }
    if(refresh){
      paintDirectory(maps[laneCount].image.getContext("2d"),lanes);
      maps[laneCount].needsUpdate=true;
    }
  });
  return maps.map((map,i)=><mesh key={i} position={i===laneCount?[-13.7,2.11,-5.89]:[laneX(i),4.9,-12.28]}>
    <planeGeometry args={[3.22,1.716]}/>
    <meshBasicMaterial map={map} toneMapped={false} fog={false}/>
  </mesh>);
}

export default function BowlingHall({controls}){
  return <>
    <Batch data={trim}/><Batch data={lights} lit/><Batch data={soft} shape="soft"/><Batch data={round} shape="ball"/>
    <StaticSigns signs={signs}/>
    <Strips width={256} height={2048} paint={maple} quads={woodQuads}/>
    <Strips width={768} height={1024} paint={apron} quads={apronQuads}/>
    <Strips width={1024} height={640} paint={canopy} quads={rearPanels}/>
    <Strips width={512} height={2048} paint={ceiling} quads={roofStrips}/>
    <Displays controls={controls}/>
    <RigidBody type="fixed" colliders={false}><MallFixtures boxes={fixtures}/></RigidBody>
  </>;
}
