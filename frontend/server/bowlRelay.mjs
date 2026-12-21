import {randomBytes} from "node:crypto";
import {fullRack,newMatch,deliver} from "../src/bowlRules.js";
import {laneCount} from "../src/bowlLayout.js";

async function simulate(rack,shot){
  const {resolveShot}=await import("../src/bowlPhysics.js");
  return resolveShot(rack,shot);
}
const clean=name=>typeof name==="string" && name.trim().replace(/[\x00-\x1f]/g,"").slice(0,18) || "Bowler";
const validRack=a=>Array.isArray(a) && new Set(a).size===a.length && a.every(n=>fullRack.includes(n));
function validShot(s){
  return s && [s.start,s.aim,s.power,s.spin].every(Number.isFinite) &&
    Math.abs(s.start)<=.450001 && Math.abs(s.aim)<=1 && Math.abs(s.spin)<=1 &&
    s.power>=0 && s.power<=1 && [10,12,14].includes(s.weight);
}

// Local games can advertise their monitor to passers-by. Never accept these
// client totals or rack snapshots in a friends game.
function monitor(m,rack){
  if(!m || !Array.isArray(m.players) || !m.players.length || m.players.length>4 ||
     !Number.isInteger(m.turn) || !m.players[m.turn] ||
     !m.players.every(p=>Array.isArray(p?.rolls) && p.rolls.length<=21 &&
       p.rolls.every(n=>Number.isInteger(n) && n>=0 && n<=10)))return null;
  return {players:m.players.map(p=>({name:clean(p.name),rolls:p.rolls})),
    turn:m.turn,rack,finished:!!m.finished,seq:m.seq|0};
}

export function createBowlRelay({now=Date.now,resolve=simulate}={}){
  const lanes=Array(laneCount).fill(null);
  let serial=0;
  function update(){
    const time=now();
    for(const r of lanes){
      if(!r)continue;
      if(r.seats.some(s=>time-s.last>90000)){
        lanes[r.lane]=null;
        continue;
      }
      if(r.replay && time>=r.replay.start+r.replay.duration*1000){
        if(r.mode==="online"){
          r.match=deliver(r.match,r.replay.standing);
          r.rack=r.match.rack;
        }else r.rack=r.replay.standing;
        r.replay=null;
      }
    }
  }

  return async function request(body){
    update();
    const {action,lane,shot}=body;
    let token=typeof body.token==="string" ? body.token : null;
    let room=lanes.find(r=>r && r.seats.some(s=>s.token===token));
    const seat=room?.seats.findIndex(s=>s.token===token);
    const connected=s=>now()-s.last<=15000;
    function snapshot(r,seen){
      const {lane,mode,seats,match,rack,replay}=r;
      return {lane,mode,names:seats.map(s=>s.name),match,rack,
        replay:replay && {seq:replay.seq,impact:replay.impact,gutter:replay.gutter,
          shot:replay.shot,standing:replay.standing,duration:replay.duration,
          elapsed:(now()-replay.start)/1000,frames:replay.seq===seen?undefined:replay.frames}};
    }
    function reply(error){
      const r=room && lanes[room.lane]===room ? room : null;
      const online=r?.mode==="online";
      const detail=online ? {...snapshot(r,body.seen),code:r.code,
        ready:r.seats.map(s=>s.ready),connected:r.seats.map(connected),
        seat:r.seats.findIndex(s=>s.token===token)} : null;
      return {error,token:r ? token : null,room:detail,reserved:r && !online?r.lane:null,
        lanes:lanes.map((l,i)=>l && snapshot(l,l===r && online ? l.replay?.seq : body.seenLanes?.[i]))};
    }
    if(token && !room)return reply("Lane closed. Check in again.");
    if(room)room.seats[seat].last=now();
    if(action==="poll")return reply();
    if(["join","create","reserve"].includes(action)){
      if(room)return reply("Leave your current lane first.");
      if(action==="join"){
        const code=String(body.code||"").trim().toUpperCase();
        const target=lanes.find(r=>r?.code===code);
        if(!target || target.match || target.seats.length>=4)return reply("Check the code or room availability.");
        room=target;
      }else{
        if(!Number.isInteger(lane) || lane<0 || lane>=laneCount || lanes[lane])return reply("Lane unavailable.");
        const mode=action==="create"?"online":body.mode;
        if(action==="reserve" && !["practice","local"].includes(mode))return reply("Choose a game mode.");
        let code;
        if(mode==="online"){
          do code=randomBytes(4).toString("hex").toUpperCase();
          while(lanes.some(l=>l?.code===code));
        }
        room=lanes[lane]={lane,mode,code,seats:[],match:null,rack:[...fullRack],replay:null};
      }
      token=randomBytes(24).toString("hex");
      room.seats.push({name:clean(body.name),last:now(),ready:!room.seats.length,token});
      return reply();
    }
    if(!room)return reply("Choose a lane first.");
    if(action==="leave"){
      if(room.match || seat===0)lanes[room.lane]=null;
      else room.seats.splice(seat,1);
      room=null;
      return reply();
    }
    const online=room.mode==="online";
    if(!online){
      if(action!=="sync" || !validRack(body.rack))return reply("Invalid monitor update.");
      if(room.busy)return reply("Lane busy.");
      room.rack=body.rack;
      room.match=monitor(body.match,room.rack);
      if(!shot){room.replay=null;return reply();}
    }else if(action==="ready" && !room.match){
      room.seats[seat].ready=!room.seats[seat].ready;
      return reply();
    }else if(action==="start" || action==="rematch"){
      if(seat!==0 || (action==="start" ? room.match : !room.match?.finished))return reply("Only the host can start.");
      if(room.seats.length<2 || !room.seats.every(s=>s.ready && connected(s)))return reply("Waiting for ready bowlers.");
      const match=newMatch(room.seats.map(s=>s.name));
      if(room.match)match.seq=room.match.seq+1;
      room.match=match;
      room.rack=match.rack;
      return reply();
    }else{
      if(action!=="roll" || !room.match || room.match.finished)return reply("No active match.");
      if(room.match.seq!==body.seq || room.busy || room.replay)return reply("Delivery already processed.");
      if(seat!==room.match.turn)return reply("Wait for your turn.");
      if(!room.seats.every(connected))return reply("Paused while a friend reconnects.");
    }
    if(!validShot(shot) || room.replay || !room.rack.length)return reply("Invalid shot.");
    const {start,aim,power,spin,weight}=shot;
    const settings={start,aim,power,spin,weight,bumpers:room.mode==="practice" && !!shot.bumpers};
    room.busy=true;
    try{
      const result=await resolve([...room.rack],settings);
      const duration=result.frames.length/30+1.3;
      room.replay={...result,shot:settings,seq:++serial,start:now()+620,duration};
    }catch{
      return reply("Shot could not be simulated. Try again.");
    }finally{
      room.busy=false;
    }
    return reply();
  };
}
