import React,{useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {shops} from "./district.js";
import {cinemaSite} from "./cinemaSite.js";

function lamp(position,color,intensity,distance){return {position,color,intensity,distance};}
const off=lamp([0,-100,0],"#ffffff",0,1);
const cafe=lamp([0,2.9,-.8],"#ffe5ae",15,8);
const counter=lamp([0,2.95,0],"#fff2df",0,6);
const market=lamp([26,3,1],"#ffc084",28,12);
const marquee=lamp([cinemaSite.x,4.2,cinemaSite.z+14],"#ffd398",36,15);
const lobby=lamp([cinemaSite.x,4.5,cinemaSite.z+9.4],"#ffe0bb",64,20);
const auditoriums=[-14,0,14].map(offset=>{
  const x=cinemaSite.x+offset,z=cinemaSite.z;
  return [lamp([x,3.8,z-9.9],"#c7deff",72,18),lamp([x-5.8,3.4,z-1.6],"#ffd092",42,11),
    lamp([x+5.8,3.4,z+1.8],"#ffd092",42,11),lamp([x,5.7,z+2.4],"#dfebff",48,14)];
});
const shopLights=new Map(shops.map(shop=>{
  const sin=Math.sin(shop.rotation),cos=Math.cos(shop.rotation);
  function local(x,y,z,color,intensity,distance){
    return lamp([shop.x+x*cos+z*sin,y,shop.z-x*sin+z*cos],color,intensity,distance);
  }
  return [shop.name,shop.id==="clothing" ?
    [local(-.4,2.9,-4.45,"#ffedce",30,11),local(1.15,3,.6,"#fff7e9",17,9)] :
    [local(0,3,-3.7,shop.kind==="electronics"?"#def3ff":"#fff2d8",39,12)]];
}));

// Three specializes the street shaders for the number of visible lights.
// Retain four slots through scene transitions and change only their uniforms.
export default function LocalLights({room,zone,marketOpen,cinemaOpen,dusk}){
  const lights=useRef([]);
  const showroom=shopLights.get(zone);
  const lamps=auditoriums[room] ?? [cafe,counter,
    showroom?.[0] ?? (zone===cinemaSite.name ? lobby : marketOpen ? market : off),
    showroom?.[1] ?? (cinemaOpen ? marquee : off)];
  useFrame(({camera})=>{
    if(lamps[0]!==cafe)return;
    lights.current[0].intensity=15+14*dusk.current;
    const display=lights.current[1];
    let distance=6,nearest=null;
    if(dusk.current>0)for(const shop of shops){
      const d=Math.hypot(camera.position.x-shop.x,camera.position.z-shop.z);
      if(d<distance){nearest=shop;distance=d;}
    }
    if(nearest)display.position.set(nearest.x,2.95,nearest.z+.55*Math.cos(nearest.rotation));
    display.intensity=dusk.current*29*Math.min(1,(6-distance)/2.5);
  });
  return lamps.map((props,i)=><pointLight key={i} ref={light=>{lights.current[i]=light;}} {...props}/>);
}
