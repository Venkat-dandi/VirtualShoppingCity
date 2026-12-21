import {randomBytes} from "node:crypto";

const courts=new Set(["free","dunk","foam","wall","ninja","dodge"]);
const id=n=>randomBytes(n).toString("hex").toUpperCase();

// Friendly best-of-session boards. Each device plays the existing local challenge.
export function createChallenges(now=Date.now){
  const rooms=new Map();
  return ({action,venue,code,token,name,zone,score})=>{
    const time=now();
    for(const [key,r] of rooms){
      for(const [t,p] of r.players)if(time-p.seen>90000)r.players.delete(t);
      if(!r.players.size)rooms.delete(key);
    }
    if(!["park","bow"].includes(venue))return {error:"Choose a venue."};
    if(action==="create"){
      if(rooms.size>=128)return {error:"All boards in use. Try later."};
      do code=id(4);while(rooms.has(code));
      rooms.set(code,{venue,players:new Map()});
    }
    const room=rooms.get(code);
    if(room?.venue!==venue)return {error:"Check the venue and room code. Empty rooms expire."};
    const players=room.players;
    if(action==="create"||action==="join"){
      if(players.size>=8)return {error:"This board is full."};
      token=id(24);
      players.set(token,{name:String(name||"Player").trim().slice(0,18)||"Player",scores:{}});
    }
    const me=players.get(token);
    if(!me)return {error:"Seat expired. Join again."};
    if(action==="leave"){players.delete(token);return {left:true}}
    me.seen=time;
    if(score!==undefined){
      if(!(venue==="bow"?zone==="bow":courts.has(zone))||!Number.isFinite(score)||score<0||score>100000||
        (zone==="ninja"&&score===0))return {error:"Invalid result."};
      const old=me.scores[zone];
      me.scores[zone]=old==null?score:zone==="ninja"?Math.min(old,score):Math.max(old,score);
    }
    return {token,code,players:Array.from(players.values(),p=>({name:p.name,scores:{...p.scores},you:p===me}))};
  };
}
