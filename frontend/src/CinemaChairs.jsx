import React,{useState} from "react";
import {cinemaSeats} from "./cinemaLayout.js";
import {Sign} from "./StreetShop.jsx";

export default function CinemaChairs({activeRoom,onSeat,cinema}){
  const [hover,setHover]=useState(null);
  return cinemaSeats.filter(s=>s.room===activeRoom).map(s=>{
    const occupied=Boolean(cinema.seats[s.id]),selected=hover===s.id;
    return <group key={s.id} position={[s.x,0,s.z]} name={"Seat "+s.id}>
      <mesh position={[0,.76,0]}
        onPointerOver={e=>{e.stopPropagation();setHover(s.id);}}
        onPointerOut={()=>setHover(current=>current===s.id?null:current)}
        onClick={e=>{e.stopPropagation();if(e.delta<5)onSeat(s.id);}}>
        <boxGeometry args={[1.07,1.45,1.05]}/><meshBasicMaterial visible={false}/>
      </mesh>
      {selected && <group position={[0,1.62,.44]}>
        <mesh><boxGeometry args={[1.12,.24,.025]}/><meshBasicMaterial color={occupied?"#693e48":"#315447"}/></mesh>
        <Sign text={s.label+(occupied?"  Occupied":"  Sit here")} position={[0,0,.02]} width={1.02} height={.17}/>
      </group>}
    </group>;
  });
}
