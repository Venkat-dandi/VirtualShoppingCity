import React from "react";
import CinemaCrowdArt from "./CinemaCrowdArt.jsx";
import {cinemaSeats} from "./cinemaLayout.js";
import {cinemaWalkers,sampleCinemaWalker} from "./cinemaCrowdRoutes.js";

// Seat pairs read as friends at the movies. Keep the mix distinct per screen.
const audienceSeats=[
  ["A2","B4","B5","C1","C2","D6"],
  ["A3","B1","B2","C4","C5","D2","D6"],
  ["A5","B2","B3","C5","D1","D4"]
].map((labels,room)=>labels.map(label=>cinemaSeats.find(s=>s.room===room && s.label===label)));

export default function CinemaCrowd({occupied}){
  function sampleFoyer(_,poses){
    // A late arrival sees the same concession line as friends already inside.
    const seconds=Date.now()/1000;
    for(let i=0;i<cinemaWalkers.length;i++){
      const pose=poses[i];
      sampleCinemaWalker(cinemaWalkers[i],seconds,pose);
      pose.y=.11;
      pose.walking=pose.speed;
      pose.seated=false;
      pose.vendor=Boolean(cinemaWalkers[i].vendor);
      pose.variant=i;
    }
    return cinemaWalkers.length;
  }
  return <>
    <CinemaCrowdArt name="Meridian foyer patrons" capacity={cinemaWalkers.length} sample={sampleFoyer}/>
    {audienceSeats.map((seats,room)=><CinemaCrowdArt key={room} name={"Meridian_Room_"+room+"_Audience"} capacity={seats.length}
      sample={(_,poses)=>{
        let count=0;
        for(const seat of seats){
          // A local or remote player's reservation always takes precedence.
          if(occupied?.[seat.id])continue;
          const pose=poses[count++];
          pose.x=seat.x; pose.y=0; pose.z=seat.z-.06;
          pose.yaw=.22*Math.atan2(seat.x-(room-1)*14,seat.z+11);
          pose.walking=0; pose.seated=true;
          pose.variant=room*24+seat.row*6+seat.column;
          pose.popcorn=(seat.row+seat.column)%3===0;
        }
        return count;
      }}/>)}
  </>;
}
