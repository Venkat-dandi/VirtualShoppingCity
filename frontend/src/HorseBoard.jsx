import React from "react";
import {Sign} from "./StreetShop.jsx";
import {shotSpots} from "./basketballShot.js";

export default function HorseBoard({court}){
  const players=court?.players??[];
  const turn=players.find(p=>p.id===court?.turn);
  const message=court?.winner || (turn ? turn.name+" · "+(court.matchSpot==null?"set a shot":shotSpots[court.matchSpot].label) :
    players.length?"Opponent wanted":"Open shootaround");
  return <group name="Finch Park courtside scoreboard" position={[4.05,0,-9.5]}>
    {[-1.3,1.3].map(x=><mesh key={x} position={[x,1,0]}><boxGeometry args={[.1,2,.1]}/><meshStandardMaterial color="#384f4d"/></mesh>)}
    <mesh position={[0,2.22,0]}><boxGeometry args={[3.65,1.58,.12]}/><meshStandardMaterial color="#153b35"/></mesh>
    <Sign text="F I N C H   P A R K   /   H O R S E" width={3.35} height={.24} position={[0,2.77,.069]} color="#ffc37d"/>
    {players.map((p,i)=><Sign key={p.id} text={p.name+"   "+("HORSE".slice(0,p.letters)||"—")}
      width={3.35} height={.33} position={[0,2.44-i*.33,.069]}/>)}
    <Sign text={message} width={3.35} height={.26} position={[0,1.7,.069]} color="#cbe9d4"/>
  </group>;
}
