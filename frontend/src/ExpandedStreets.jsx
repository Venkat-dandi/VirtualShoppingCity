import React from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Batch } from "./MarketStreet.jsx";
import { StaticSigns } from "./StreetShop.jsx";
import { basketballCourt } from "./basketballCourt.js";
import {
  cityBounds, northEntrance, avenues, crossStreets, blocks, northLamps, northTrees,
  avenueHalfWidth, streetHalfWidth
} from "./cityExpansion.js";

const signs = [
  {x:20.45, z:4.7, label:"↑ NORTH DISTRICTS", color:"#365c55"},
  {x:13.65, z:-16.25, label:"← CLOCKWORK RUN", color:"#8c6046"},
  {x:13.65, z:-41.25, label:"← CHIME GARDEN", color:"#406c59"},
  {x:20.95, z:-66.25, label:"STAR COURT →", color:"#5b597c"}
];

const directionSigns = signs.map(({x,z,label})=>({
  text:label,position:[x,2.43,z+.066],width:2.68,height:.32,color:"#fff3d6"
}));

function buildStreets() {
  const boxes = [], posts = [], foliage = [];
  const box = (x,y,z,w,h,d,color) => boxes.push({position:[x,y,z],scale:[w,h,d],color});
  const post = (x,y,z,w,h,color) => posts.push({position:[x,y,z],scale:[w,h,w],color});
  const {minX,maxX,minZ} = cityBounds;
  const kerb = "#d9cfc0", marking = "#e7e2cc";
  box((minX+maxX)/2,-.06,(northEntrance+minZ)/2,maxX-minX,.20,northEntrance-minZ,"#727b7e");

  // Separate sidewalk islands leave real openings at each junction, including the
  // connection to the original side street. The collider underneath stays flush.
  const xEdges = [minX,...avenues.flatMap(x=>[x-avenueHalfWidth,x+avenueHalfWidth]),maxX];
  const zEdges = [minZ,...[...crossStreets].reverse().flatMap(z=>[z-streetHalfWidth,z+streetHalfWidth]),northEntrance];
  for (let col=0;col<xEdges.length;col+=2) {
    const l=xEdges[col], r=xEdges[col+1], x=(l+r)/2;
    for(let row=0;row<zEdges.length;row+=2) {
      const n=zEdges[row], s=zEdges[row+1], z=(n+s)/2;
      box(x,.064,z,r-l,.052,s-n,["#c9beb3","#c5c4b5","#babcb8"][(row/2)%3]);
      if(l>minX) box(l+.085,.08,z,.17,.035,s-n,kerb);
      if(r<maxX) box(r-.085,.08,z,.17,.035,s-n,kerb);
      if(n>minZ) box(x,.08,n+.085,r-l,.035,.17,kerb);
      if(s<northEntrance) box(x,.08,s-.085,r-l,.035,.17,kerb);
    }
  }

  for(const x of avenues) {
    for(const inset of [.6,1.05]) box(x,.048,minZ+inset,2*avenueHalfWidth-.3,.008,.14,"#e8ba69");
    for(let z=minZ+2;z<northEntrance;z+=4) {
      if(crossStreets.every(cross=>Math.abs(cross-z)>5.1)) box(x,.044,z,.085,.006,1.15,marking);
    }
    for(const z of crossStreets) {
      for(let i=-3;i<=3;i++) {
        box(x+i*.62,.044,z+4.15,.27,.006,1.45,marking);
        box(x+3.6,.044,z+i*.75,1.32,.006,.34,marking);
      }
    }
  }
  for(const z of crossStreets) {
    for(const edge of [minX+.6,minX+1.05,maxX-.6,maxX-1.05]) box(edge,.048,z,.14,.008,2*streetHalfWidth-.3,"#e8ba69");
    for(let x=minX+2;x<maxX;x+=4) {
      if(avenues.every(avenue=>Math.abs(avenue-x)>4.8)) box(x,.044,z,1.32,.006,.085,marking);
    }
  }

  // Distinct stonework on the narrow lanes between rows of buildings.
  for(const plot of blocks.filter(plot=>!plot.activity && plot.row<3 && plot.id!==basketballCourt.blockId)) {
    box(plot.x,.094,plot.z,plot.width,.007,1.5,"#bcaa99");
    for(let i=-3;i<=3;i++) box(plot.x+i*1.55,.099,plot.z,.025,.003,1.46,"#a99588");
  }
  for(const [x,z] of northLamps) {
    post(x,.24,z,.27,.3,"#48544d");
    post(x,1.88,z,.105,3.36,"#42534d");
    box(x,3.56,z+.24,.10,.09,.57,"#44564f");
    box(x,3.48,z+.5,.36,.13,.42,"#44564f");
    box(x,3.405,z+.5,.28,.03,.34,"#f2dfaa");
  }
  northTrees.forEach(([x,z],i)=>{
    box(x,.14,z,.78,.08,.88,"#8a8170");
    post(x,1.27,z,.17,2.32,"#82674d");
    for(let j=0;j<3;j++) {
      foliage.push({position:[x+(j-1)*.33,2.6+(j===1?.46:0),z+.13*(j%2)], angle:i*.7+j,
        scale:[.83,1.07,.9], color:["#759076","#9aab80","#84967a","#acaa72"][(i+j)%4]});
    }
  });
  for(const sign of signs) {
    post(sign.x,1.30,sign.z,.11,2.45,"#666957");
    box(sign.x,2.43,sign.z,2.85,.54,.12,sign.color);
    box(sign.x,2.69,sign.z,2.90,.065,.17,"#eadcc1");
  }

  // Low parapets frame the playable promenade and hide the ground edge.
  for(const x of [minX-.14,maxX+.14]) {
    box(x,.57,(minZ+northEntrance)/2,.38,1.02,northEntrance-minZ,"#a49b8e");
    box(x,1.09,(minZ+northEntrance)/2,.5,.13,northEntrance-minZ,"#d0c5b1");
  }
  box((minX+maxX)/2,.6,minZ-.15,maxX-minX,1.10,.42,"#aca69b");
  box((minX+maxX)/2,1.16,minZ-.15,maxX-minX,.12,.56,"#d6cdb9");
  // Beyond the parapet, stepped warehouse roofs keep a silhouette on the horizon.
  for(let i=0;i<11;i++) {
    const x=minX+i*8.2, z=minZ-9-(i%2)*3, h=5+((i*7)%8);
    box(x,h/2,z,7.4,h,6.6,["#95949a","#8f9897","#b6a391"][i%3]);
    box(x,h+.28,z,5.9,.56,4.8,"#858780");
  }
  return {boxes,posts,foliage};
}

const street = buildStreets();

export default function ExpandedStreets() {
  return <group name="Northern streets">
    <Batch parts={street.boxes}><boxGeometry/></Batch>
    <Batch parts={street.posts}><cylinderGeometry args={[.5,.5,1,8]}/></Batch>
    <Batch parts={street.foliage}><icosahedronGeometry args={[1,0]}/></Batch>
    <StaticSigns signs={directionSigns}/>
    <RigidBody type="fixed" colliders={false}>
      {northLamps.map(([x,z])=><CuboidCollider key={x+":"+z} args={[.12,1.73,.12]} position={[x,1.82,z]}/>)}
      {northTrees.map(([x,z])=><CuboidCollider key={x+":"+z} args={[.15,1.22,.15]} position={[x,1.29,z]}/>)}
      {signs.map(({x,z,label})=><CuboidCollider key={label} args={[.08,1.25,.08]} position={[x,1.34,z]}/>)}
    </RigidBody>
  </group>;
}
