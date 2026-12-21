import {spin,wheel as site} from "./wheel.js";
import React, {useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {CuboidCollider, CylinderCollider, RigidBody} from "@react-three/rapier";
import {Batch} from "./MarketStreet.jsx";
import {StaticSigns} from "./StreetShop.jsx";
import {
  harborAvenues as avenues, harborStreets as streets, harborStart,
  harborBuildings, harborLamps, harborTrees, harborObstacles, harborHalfWidth
} from "./harbor.js";

const cream="#ffedc9", iron="#23434a", blue="#277e92", coral="#d8644b", gold="#f4af46";
const accents=[blue,coral,"#227d72",gold];
const part=(x,y,z,w,h,d,color)=>({position:[x,y,z],scale:[w,h,d],color});

function makeHarbor(){
  // Split the long district into strips so distant detail can be culled in groups.
  const strips=[[],[],[],[]], leaves=[], round=[], signs=[];
  const box=(x,y,z,w,h,d,c)=>strips[Math.max(0,Math.min(3,Math.floor((z-harborStart)/34)))].push(part(x,y,z,w,h,d,c));
  const cylinder=(x,y,z,r,h,c)=>round.push(part(x,y,z,r,h,r,c));
  const paving=(l,r,n,s)=>{
    const x=(l+r)/2,z=(n+s)/2;
    box(x,.065,z,r-l,.06,s-n,"#dccdb4");
    for(const edge of [n+.08,s-.08]) box(x,.096,edge,r-l,.008,.16,cream);
    for(const edge of [l+.08,r-.08]) box(edge,.096,z,.16,.008,s-n,cream);
  };
  const half=harborHalfWidth, start=avenues[0]-half, end=avenues.at(-1)+half;
  // The existing Market Street road feeds directly into the third avenue.
  paving(-36,avenues[2]-half,harborStart,streets[0]-half);
  paving(avenues[2]+half,42,harborStart,streets[0]-half);
  box(avenues[2],-.06,34.5,half*2,.2,7,"#777f80");
  for(const lane of [avenues[2]-4.25,avenues[2]+4.25]) box(lane,2.6,34,.19,5,.19,iron);
  box(avenues[2],5.1,34,9,1,.16,iron);
  box(avenues[2],5.63,34,9.2,.08,.26,gold);
  signs.push({text:"HARBOR GARDENS",position:[avenues[2],5.1,33.91],width:7.8,height:.85,facing:-1,color:cream});
  for(const z of streets){
    const last=z===streets.at(-1);
    box((start+end)/2,-.06,z+(last?0:13),end-start,.2,last?8:34,"#777f80");
    paving(-36,start,z-half,z+(last?half:30));
    paving(end,42,z-half,z+(last?half:30));
    for(const [i,x] of avenues.entries()){
      if(!last){
        if(i>0) paving(avenues[i-1]+half,x-half,z+half,z+34-half);
        for(let j=0;j<6;j++) box(x,.046,z+7+j*4,.11,.009,1.65,cream);
        for(const cross of [z+5,z+29]){
          for(let j=-3;j<=3;j++) box(x+j,.046,cross,.5,.009,1.55,cream);
        }
      }
      if(i>0) for(let u=avenues[i-1]+5.5;u<x-4.9;u+=3.5) box(u,.046,z,1.5,.009,.11,cream);
    }
  }
  paving(-36,42,148,161);
  // Continue the third cross street over the old kerb to the canopy.
  box(47.45,.111,110,20.9,.024,7.6,"#707b80");
  for(const side of [-1,1])box(47.45,.127,110+side*3.59,20.9,.008,.095,cream);
  for(let x=38;x<55;x+=3)box(x,.127,110,1.48,.008,.105,cream);
  for(let i=-3;i<=3;i++)box(56.8,.127,110+i,1.35,.008,.48,cream);
  for(const z of [108.2,111.8])box(54.85,.128,z,.14,.01,3.35,gold);
  for(const x of [18.67,21.28])box(x,.121,36,.085,.012,7.4,gold);
  // Place embankments just beyond the playable edges, behind the boundary walls.
  for(const side of [-1,1]){
    const x=side===1?42:-36;
    for(const [start,end] of side===1?[[31,103],[117,161]]:[[31,161]]){
      const mid=(start+end)/2;
      box(x+side*6,-.18,mid,12,.4,end-start,"#90aa76");
      box(x+side*.14,.51,mid,.28,.9,end-start,iron);
      box(x+side*.14,.99,mid,.32,.08,end-start,cream);
    }
    for(let i=0;i<12;i++){
      const z=39+10*i,h=6+(i*7)%13;
      if(side===1 && z>=59)continue;
      box(x+side*12,h/2,z,8,h,9,i%2?"#75949c":"#b5957b");
      box(x+side*12,h,z,8.4,.28,9.4,cream);
      for(let y=2;y<h-1;y+=2.5) box(x+side*8,y,z,.1,1.2,8,iron);
    }
  }
  for(let j=0;j<33;j++) box(3,.098,151+j*.3,78,.004,.286,j%2?"#cd9e74":"#c6956e");
  for(let x=-36;x<=42;x+=3) box(x,.6,160.9,.14,1,.14,iron);
  for(const y of [.4,1.1]) box(3,y,160.9,78,.08,.09,iron);

  for(const [i,b] of harborBuildings.entries()){
    const {x,z,width:w,depth:d,height:h,name}=b;
    const trim=accents[i%4], glass=i%2?"#527682":"#376075";
    box(x,.1+h/2,z,w,h,d,["#efb079","#d98874","#c1d9d1","#ecc987"][i%4]);
    box(x,h,z,w+.5,.24,d+.5,cream);
    box(x,h+.17,z,w+.25,.12,d+.25,trim);
    for(let floor=4.6;floor<h-.5;floor+=2.55){
      for(const side of [-1,1]){
        for(let pos=1.2;pos<d-.7;pos+=2.1)
          box(x+side*w/2,floor,z-d/2+pos,.08,1.45,1.35,glass);
        for(let pos=1;pos<w-.55;pos+=2)
          box(x-w/2+pos,floor,z+side*d/2,1.35,1.45,.08,glass);
      }
      box(x,floor-.85,z,w+.27,.13,d+.27,cream);
    }
    for(const side of [-1,1]){
      const front=z+side*d/2;
      box(x+side*w/2,1.55,z,.07,2.5,d-.6,glass);
      for(let p=1.5;p<d-.4;p+=1.8) box(x+side*w/2,1.55,z-d/2+p,.1,2.5,.1,cream);
      box(x,1.5,front,w-.45,2.6,.08,glass);
      box(x,1.3,front+.06*side,1.45,2.4,.09,iron);
      box(x,1.3,front+.12*side,.06,2.4,.05,cream);
      box(x,3.17,front,w,.76,.22,iron);
      signs.push({text:name,position:[x,3.17,front+.12*side],width:w-.4,height:.6,color:cream,facing:side});
      const stripes=Math.ceil(w*2);
      for(let j=0;j<stripes;j++) box(x-w/2+(j+.5)*w/stripes,2.67,front+.42*side,w/stripes,.16,.9,j%2?cream:trim);
    }
  }
  for(const [x,z] of harborLamps){
    box(x,1.85,z,.12,3.5,.12,iron);
    box(x,3.55,z-.23,.12,.12,.6,iron);
    box(x,3.44,z-.5,.4,.12,.4,cream);
  }
  for(const [i,[x,z]] of harborTrees.entries()){
    cylinder(x,1.72,z,.17,3.24,"#946647");
    leaves.push(part(x,3,z,1.6,1.55,1.55,["#649775","#91ad6a","#e49182"][i%3]),
      part(x+.5,3.9,z+.1,1,1.15,1,i%3===2?"#fab4a0":"#9bbe77"));
  }
  for(const z of [93,127]){
    box(6.15,.099,z,10,.006,22,"#90b879");
    box(6.15,.104,z,3,.005,22,"#ecdaa9");
    box(6.15,.105,z,10,.005,3,"#ecdaa9");
  }
  cylinder(6.15,.36,127,3.1,.53,cream);
  cylinder(6.15,.63,127,2.9,.07,"#4cc1d5");
  cylinder(6.15,1.7,127,.58,2.4,blue);
  cylinder(6.15,2.33,127,1.3,.18,cream);
  for(let i=0;i<14;i++){
    const a=2*Math.PI*i/14;
    cylinder(6.15+Math.sin(a)*1.2,1.5,127+Math.cos(a)*1.2,.055,1.65,"#a0e7ef");
  }
  box(6.15,.39,93,4.7,.58,8,iron);
  box(4.5,5.8,93,.55,10.4,.55,coral);
  for(const side of [-1,1]){
    box(6.15,.7,93+side*3.8,4.7,.08,.18,gold);
    box(6.15,1.52,93+side*3.8,4.7,.07,.08,cream);
    for(const x of [4,6,8.3])box(x,1.1,93+side*3.8,.09,.85,.09,gold);
  }
  signs.push({text:"HARBOR WHEEL",position:[6.15,1.92,96.82],width:4.3,height:.54,color:cream,facing:1});
  box(6.15,11,93,4,.45,.45,gold);

  // Docked sloops and reflected streaks continue past the promenade railing.
  box(3,-.36,221,260,.5,120,"#338ea4");
  for(let i=0;i<90;i++) box((i*23)%107-50,-.1,162+i%42,1+i%4,.03,.16,"#75c4c5");
  for(let i=0;i<7;i++){
    const x=-31+i*11,z=169+i%3*5;
    box(x,.32,z,6,.8,1.85,accents[i%4]);
    box(x,.78,z,6,.15,2,cream);
    box(x,4,z,.1,7,.1,iron);
    for(let j=0;j<10;j++){
      const w=2.5-j*.24;
      box(x+w/2+.12,1.65+j*.56,z,w,.56,.06,cream);
      box(x-w*.4-.12,1.65+j*.56,z,w*.8,.56,.06,accents[(i+1)%4]);
    }
  }
  return {strips,round,leaves,signs};
}

const harbor=makeHarbor();
// Cabin parts share a dynamic instance buffer.
const cabins=Array.from({length:site.count},(_,i)=>{
  const paint=accents[i%4];
  return [
    part(0,-1.12,1.26,1.86,.16,1.87,paint),
    part(0,-.83,1.09,1.54,.39,.59,iron),
    part(0,-.54,.66,1.55,.78,.16,paint),
    part(0,.86,1.26,1.96,.13,1.96,paint),
    part(0,.76,1.26,1.92,.065,1.92,cream),
    part(0,0,.21,.16,.16,.55,gold),
    part(0,-.39,2.14,1.76,.07,.07,gold),
    part(0,-.88,2.14,1.82,.42,.09,paint),
    ...[-.86,.86].flatMap(x=>[
      part(x,-.73,1.26,.1,.7,1.82,paint),
      part(x,-.34,1.26,.12,.08,1.83,cream),
      ...[.4,2.12].map(z=>part(x,-.1,z,.075,1.88,.075,iron))
    ])
  ];
});
const pieces=cabins.flat();
const spokes=Array.from({length:6},(_,i)=>({...part(0,0,0,18,.12,.1,cream),angle:i*Math.PI/6}));

function ObservationWheel(){
  const wheel=useRef(), rotor=useRef(), pods=useRef();
  useFrame(({camera})=>{
    wheel.current.visible=Math.abs(camera.position.z-93)<70;
    if(!wheel.current.visible) return;
    const angle=spin();
    rotor.current.rotation.z=angle;
    // Offset only the translations, leaving the gondolas upright throughout the ride.
    const matrix=pods.current.instanceMatrix;
    for(let i=0;i<cabins.length;i++){
      const a=angle+i*2*Math.PI/site.count;
      const x=-site.radius*Math.sin(a),y=site.radius*Math.cos(a);
      for(let j=0;j<cabins[i].length;j++){
        const base=(i*cabins[i].length+j)*16;
        const pos=cabins[i][j].position;
        matrix.array[base+12]=x+pos[0];
        matrix.array[base+13]=y+pos[1];
      }
    }
    matrix.needsUpdate=true;
    if(!pods.current.boundingSphere)pods.current.computeBoundingSphere();
    pods.current.boundingSphere.radius=12;
  });
  return <group ref={wheel} position={[site.x,site.hub,site.z]} rotation-y={Math.PI/2}>
    <group ref={rotor}>
      <mesh><torusGeometry args={[9,.17,5,48]}/><meshStandardMaterial color={gold}/></mesh>
      <group rotation-x={Math.PI/2}><Batch parts={spokes}><boxGeometry/></Batch></group>
    </group>
    <Batch parts={pieces} meshRef={pods}><boxGeometry/></Batch>
  </group>;
}

export default function HarborGardens(){
  const decor=useRef(), bands=useRef();
  useFrame(({camera})=>{
    const z=camera.position.z;
    decor.current.visible=z>harborStart-70;
    bands.current.children.forEach((band,i)=>{
      band.visible=Math.abs(z-(harborStart+i*34+17))<90;
    });
  });
  return <>
    <group ref={decor}>
      <group ref={bands}>
        {harbor.strips.map((parts,i)=><Batch key={i} parts={parts}><boxGeometry/></Batch>)}
      </group>
      <Batch parts={harbor.round}><cylinderGeometry args={[1,1,1,24]}/></Batch>
      <Batch parts={harbor.leaves}><icosahedronGeometry args={[1,0]}/></Batch>
      <StaticSigns signs={harbor.signs}/>
      <ObservationWheel/>
    </group>
    <RigidBody type="fixed" colliders={false}>
      {harborObstacles.map(([x,z,w,d,h,round],i)=>round
        ? <CylinderCollider key={i} args={[h/2,w]} position={[x,.1+h/2,z]}/>
        : <CuboidCollider key={i} args={[w,h/2,d]} position={[x,.1+h/2,z]}/>)}
    </RigidBody>
  </>;
}
