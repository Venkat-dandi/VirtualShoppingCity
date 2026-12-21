import React, {useLayoutEffect,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {Color,Object3D} from "three";
import {trees,lamps} from "./marketFixtures.js";
import {harborBuildings,harborLamps} from "./harbor.js";
import {StaticSigns} from "./StreetShop.jsx";

const brass="#dba45f", green="#144c48", iron="#233e43", cream="#fff0ce";
const flowers=["#ec684e","#ffca4c","#d55076","#fff3dc"];

// Attach details to existing planters, lamps, walls and railings. Nothing
// extends the pavement collision footprint or requires a new physics body.
function streetscape(){
  const bands=new Map(),signs=[];
  function box(x,y,z,w,h,d,color,roll=0){
    const key=Math.floor(z/36);
    if(!bands.has(key))bands.set(key,[]);
    bands.get(key).push({x,y,z,w,h,d,color,roll});
  }
  function blooms(x,y,z,width,seed){
    const n=Math.round(width/.22);
    box(x,y,z,width,.115,.16,"#47734b");
    for(let j=0;j<n;j++){
      const px=x+width*((j+.5)/n-.5),side=j%2?1:-1;
      const top=y+.115+.03*Math.sin(j*8+seed);
      box(px,y+.046,z+.046*side,.09,.165,.135,"#78a855",.58*side);
      box(px,top,z+.045*side,.15,.085,.11,flowers[(seed+j)%4],side*.4);
    }
  }
  trees.forEach(([x,z],i)=>{
    for(const side of [-1,1]){
      box(x,.374,z+side*.541,1.26,.054,.048,brass);
      blooms(x,.465,z+side*.355,1.05,i);
    }
  });
  // Waterfront emblem: a sun above two wave bars.
  function pennant(x,z,side,color){
    const cx=x+.39*side;
    box(cx,3.09,z,.85,.052,.07,brass);
    box(cx,2.565,z,.59,1,.032,color);
    box(cx,2.18,z,.59,.055,.045,cream);
    box(cx,2.31,z,.39,.044,.046,cream);
    box(cx,2.65,z,.22,.22,.048,brass,Math.PI/4);
    box(cx,2.65,z,.235,.235,.051,"#ffd37c");
  }
  lamps.forEach(([x,z],i)=>{
    box(x,.45,z,.152,.09,.152,brass);
    if(i!==2)pennant(x,z,i%2?1:-1,green);
  });
  harborLamps.forEach(([x,z],i)=>{
    box(x,.36,z,.18,.52,.18,iron);
    box(x,.64,z,.185,.055,.185,brass);
    if(x===25.15 && z>80 && z<115)return;
    pennant(x,z,x>20?-1:1,i%2?"#26758a":"#c45743");
  });
  function pointer(x,z,text,reverse){
    box(x,2.86,z,3.15,.65,.15,green);
    for(const side of [-1,1]){
      box(x,2.86+side*.31,z,3.18,.041,.17,brass);
      signs.push({text:side===1?text:reverse,position:[x,2.86,z+.081*side],
        width:2.85,height:.43,facing:side,color:cream});
    }
  }
  pointer(13.5,6.1,"HARBOR  →","←  HARBOR");
  pointer(25.15,80.34,"↑  MARKET ST","SOLARA  ↑");
  pointer(25.15,114.34,"SOLARA  →","←  SOLARA");
  // Projecting box gardens below first-floor windows, above the awnings.
  harborBuildings.forEach(({x,z,width,depth},i)=>{
    for(const side of [-1,1]){
      for(let u=1;u<width-.55;u+=2){
        const px=x-width/2+u,pz=z+side*(depth/2+.18);
        box(px,3.84,pz,1.39,.23,.33,green);
        box(px,3.93,pz,1.45,.047,.365,brass);
        blooms(px,4,pz,1.27,i);
      }
    }
  });
  // Maritime safety rings attached to the existing quayside rail.
  for(let x=-30;x<=36;x+=12){
    box(x,.73,160.81,.21,.98,.11,iron);
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8;
      box(x+.34*Math.cos(a),.75+.34*Math.sin(a),160.69,.125,.153,.135,
        j%4===0?cream:"#e45a32",a);
    }
  }
  return {bands:Array.from(bands),signs};
}
const {bands,signs}=streetscape();

function DetailBand({parts,band,poseRef}){
  const ref=useRef();
  useLayoutEffect(()=>{
    const mesh=ref.current,matrix=new Object3D(),tint=new Color();
    parts.forEach(({x,y,z,w,h,d,color,roll},i)=>{
      matrix.position.set(x,y,z);
      matrix.scale.set(w,h,d);
      matrix.rotation.z=roll;
      matrix.updateMatrix();
      mesh.setMatrixAt(i,matrix.matrix);
      mesh.setColorAt(i,tint.set(color));
    });
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[parts]);
  useFrame(()=>{
    const {x,z}=poseRef.current;
    const dx=Math.max(0,Math.abs(x)-41),dz=Math.max(0,Math.abs(z-(band+.5)*36)-18);
    ref.current.visible=dx*dx+dz*dz<40*40;
  });
  return <instancedMesh ref={ref} args={[undefined,undefined,parts.length]}>
    <boxGeometry/><meshLambertMaterial/>
  </instancedMesh>;
}

export default function CityDetails({poseRef}){
  return <group name="City horticulture and wayfinding">
    {bands.map(([band,parts])=><DetailBand key={band} band={band} parts={parts} poseRef={poseRef}/>)}
    <StaticSigns signs={signs}/>
  </group>;
}
