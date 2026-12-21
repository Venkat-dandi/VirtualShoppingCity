import {dapDistance} from "./dap.js";
import {findRide} from "./vehicles.js";

export function activeDap(room,id,now){
  const event=room?.daps.get(id);
  return event && now-event.started<event.durationMs ? event : null;
}

export function nearestDapFriend(room,pose,now){
  let closest=null, best=Infinity;
  for(const peer of room.peers.values()){
    const distance=dapDistance(pose,peer.pose);
    if(distance>=best || peer.downUntil>now || activeDap(room,peer.id,now) || findRide(room.vehicles,peer.id))continue;
    best=distance;closest=peer;
  }
  return closest;
}

// Stage the greeting visually so two players sharing a spawn can also meet hands.
export function dapWeight(event,now){
  const elapsed=now-event.started;
  const t=Math.max(0,Math.min(1,elapsed/170,(event.durationMs-elapsed)/190));
  return t*t*(3-2*t);
}
