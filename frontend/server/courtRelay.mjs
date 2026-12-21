import { randomUUID } from "node:crypto";
import { basketballCourt } from "../src/basketballCourt.js";
import { createShot, physicsStep, shotSpots, stepShot } from "../src/basketballShot.js";

function reject(message,status=409){ throw Object.assign(new Error(message),{status}); }
function atCourt(pose){
  return pose && Math.abs(pose.x-basketballCourt.x)<=8 && Math.abs(pose.z-basketballCourt.z)<=11 && Math.abs(pose.y)<=2.5;
}

// Finch Park hosts one two-player match. Other players can shoot around.
export function createCourtRelay(broadcast) {
  let players=[], turn=null, matchSpot=null, winner="", busy=null;
  const shots=new Map();
  function state(){ return {players,turn,matchSpot,winner,busy:Boolean(busy)}; }
  function snapshot(){
    const now=Date.now();
    return {state:state(),shots:[...shots.values()].filter(s=>now-s.at<3700).map(s=>({...s,ageMs:now-s.at}))};
  }
  const notify=()=>broadcast("court-state",state());
  function leave(id){
    const index=players.findIndex(p=>p.id===id);
    if(index<0)return;
    if(busy)clearTimeout(busy);
    busy=null;
    players=players.filter(p=>p.id!==id);
    if(players.length && !winner && turn) winner=players[0].name+" wins by forfeit";
    if(!players.length)winner="";
    turn=null;matchSpot=null;
    notify();
  }
  function act(client,body){
    const id=client.id;
    if(body.kind==="leave"){leave(id);return;}
    if(!atCourt(client.pose))reject("Step onto Finch Park court first.");
    const me=players.find(p=>p.id===id);
    if(body.kind==="join"){
      if(me && !winner)return;
      if(winner){players=[];turn=null;matchSpot=null;winner="";}
      if(players.length>=2)reject("A HORSE match is already in progress.");
      players=[...players,{id,name:client.name,letters:0}];
      if(players.length===2)turn=players[0].id;
      notify();return;
    }
    if(body.kind!=="shot")reject("Unknown court action.",400);
    const {spot,aim}=body;
    if(!Number.isInteger(spot) || !shotSpots[spot] || !Number.isFinite(aim?.x) || Math.abs(aim.x)>1 ||
       !Number.isFinite(aim.power) || aim.power<0 || aim.power>1)reject("Invalid shot.",400);
    const now=Date.now();
    if(now-(shots.get(id)?.at??0)<3000)reject("Wait for the ball to return.");
    const competitive=Boolean(me && turn);
    if(competitive && (busy || id!==turn || (matchSpot!==null && spot!==matchSpot)))reject("Wait for your turn and match the marked spot.");
    const shot={id:randomUUID(),playerId:id,name:client.name,spot,aim:{x:aim.x,power:aim.power},at:now};
    shots.set(id,shot);
    broadcast("court-shot",shot);
    if(!competitive)return;
    // All clients use this same fixed step. Never accept the shooter's claimed score.
    const flight=createShot(aim,spot);
    while(!flight.done && !flight.made)stepShot(flight);
    busy=setTimeout(()=>{
      busy=null;
      const other=players.find(p=>p.id!==id);
      if(!other)return;
      if(matchSpot===null){
        if(flight.made)matchSpot=spot;
        turn=other.id;
      }else{
        if(!flight.made)me.letters++;
        matchSpot=null;
        if(me.letters>=5){winner=other.name+" wins HORSE";turn=null;}
        else turn=me.id;
      }
      notify();
    },flight.age*1000);
    busy.unref();
    notify();
  }
  function disconnect(id){shots.delete(id);leave(id);}
  function close(){if(busy)clearTimeout(busy);busy=null;players=[];shots.clear();turn=null;matchSpot=null;winner="";}
  return {act,snapshot,disconnect,close,updatePosition(client){if(players.length && !atCourt(client.pose))leave(client.id);}};
}
