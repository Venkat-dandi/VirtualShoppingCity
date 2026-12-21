import {roomPost} from "./roomApi.js";
import {laneCount,laneX,bowlDoor,bowlFloor} from "./bowlLayout.js";
import {deliver,fullRack,newMatch} from "./bowlRules.js";
import {resolveShot} from "./bowlPhysics.js";

export const layouts={"Full rack":fullRack,"Corner 10":[10],"Corner 7":[7],"7–10 split":[7,10]};
const seatKey="tide-seat";
const seconds=()=>performance.now()/1000;
const seat=()=>{try{return sessionStorage.getItem(seatKey)}catch{return null}};
export const elapsed=r=>seconds()-r.start;
export const busy=b=>Boolean(b.pending || b.replays[b.lane] || b.room?.replay);
export const myTurn=b=>!b.match?.finished && (b.mode==="online" ?
  b.room?.connected.every(Boolean) && b.room.seat===b.match?.turn : ["local","practice"].includes(b.mode));
export const readyToRoll=b=>myTurn(b)&&!busy(b);
export function openLane(b,i){
  if(b.mode!=="walk" || i<0)return;
  b.lane=i;b.mode="setup";b.error="";
  if(document.pointerLockElement)document.exitPointerLock();
}
function session(){
  return {mode:"walk",lane:-1,near:-1,lanes:Array(laneCount).fill(null),replays:Array(laneCount).fill(null),
    sound:null,card:false,charge:null,sitting:false,reserved:false,token:seat(),pollAt:0,queue:Promise.resolve(),shot:{start:0,aim:0,spin:0,power:.65,weight:12,bumpers:false},
    assist:true,angle:"Director",rack:fullRack,layout:"Full rack",throws:0,total:0};
}
function remember(b,token){
  b.token=token;
  try{if(token)sessionStorage.setItem(seatKey,token);else sessionStorage.removeItem(seatKey)}catch{}
}
function reset(b){
  const {lanes,lane,queue,replays}=b;
  replays[lane]=null;
  if(lane>=0 && (b.token || b.mode==='practice' || b.mode==='local'))lanes[lane]=null;
  remember(b,null);
  Object.assign(b,session(),{lanes,queue,replays,x:b.x,z:b.z,returnTo:lane,room:null,match:null,last:null,error:"",pending:false,offline:false,swing:0});
}
function receive(b,d){
  b.lanes=d.lanes;
  b.offline=false;
  if(d.token!==b.token)remember(b,d.token);
  if(d.reserved!=null && b.mode==='walk')request(b,'leave');
  if(d.room){
    if(b.match?.finished && !d.room.match?.finished)b.last=null;
    b.room=d.room;b.match=d.room.match;b.lane=d.room.lane;b.mode="online";b.rack=d.room.rack;
    if(document.pointerLockElement)document.exitPointerLock();
  }else if(!d.token && (b.mode==="online" || b.reserved)){
    reset(b);
  }
  for(let i=0;i<laneCount;i++){
    if(i===b.lane && ["practice","local"].includes(b.mode))continue;
    const r=d.room?.lane===i ? d.room.replay : d.lanes[i]?.replay;
    if(!r){b.replays[i]=null;continue;}
    if(r.frames && b.replays[i]?.seq!==r.seq){
      b.replays[i]={...r,start:seconds()-r.elapsed};
      if(i===b.lane)b.last=null;
    }
  }
  if(d.error)b.error=d.error;
}
function request(b,action,data={}){
  // Serialize commands and polls to keep older snapshots from overwriting newer shots.
  return b.queue=b.queue.then(async()=>{
    if(b.closed && action!=="leave")return;
    try{
      const d=await roomPost("bowling",JSON.stringify({action,...data,token:b.token,
        seen:b.replays[b.lane]?.seq,seenLanes:b.replays.map(r=>r?.seq)}),action==="poll"?5500:10000,action==="leave");
      if(b.error===b.networkError)b.error="";
      if(!Array.isArray(d.lanes))throw Error();
      if(!b.closed && action!=="leave")receive(b,d);
      if(action==="leave")remember(b,null);
      return d;
    }catch(e){
      b.networkError=e.message;b.offline=true;
      if(action!=="poll" && action!=="sync")b.error=b.networkError;
    }
  });
}
function sync(b,shot){
  if(b.reserved)request(b,"sync",{match:b.match,rack:b.rack,shot});
}
export function setRack(b,layout){
  if(busy(b))return;
  b.rack=layouts[layout];b.layout=layout;b.last=null;
  sync(b);
}
export async function command(b,action,data={}){
  if(b.pending || b.closed)return;
  b.pending=true;b.error="";
  try{
    if(action==="leave"){
      if(b.token)await request(b,"leave");
      reset(b);return;
    }
    if(action==="practice" || action==="local"){
      const d=await request(b,"reserve",{mode:action,lane:b.lane,name:data.names[0]});
      if(d?.error)return;
      b.reserved=!!d;b.mode=action;b.error="";
      b.match=action==="local"?newMatch(data.names):null;
      b.rack=fullRack;b.last=null;b.throws=b.total=0;
      sync(b);return;
    }
    if(action==="rematch" && b.mode==="local"){
      b.match=newMatch(b.match.players.map(p=>p.name));b.rack=fullRack;b.last=null;sync(b);return;
    }
    if(action==="roll"){
      if(!myTurn(b)||b.replays[b.lane]||b.room?.replay)return;
      const shot={...b.shot};
      if(b.assist && b.rack.length===10 && Math.abs(shot.aim-.07)<.025)shot.aim=.07;
      b.last=null;
      if(b.mode==="online"){
        await request(b,"roll",{seq:b.match.seq,shot});return;
      }
      const r=await resolveShot(b.rack,shot);
      b.replays[b.lane]={...r,shot,start:seconds()+.62,duration:r.frames.length/30+1.3};
      sync(b,shot);return;
    }
    if(action==="rematch")b.last=null;
    await request(b,action,{lane:b.lane,...data});
  }catch{b.error="Delivery interrupted. Please try again."}
  finally{b.pending=false;}
}
function tick(b){
  const now=seconds();
  if(!b.polling && !b.pending && now>b.pollAt){
    b.polling=true;
    request(b,"poll").finally(()=>{b.polling=false;b.pollAt=seconds()+(b.offline?2:b.room?.match?.finished?1:b.room?.match ? .28 : .8);});
  }
  const r=b.replays[b.lane], t=r?elapsed(r):0;
  b.swing=0;
  if(r && b.mode!=='setup'){
    b.swing=Math.max(0,Math.min(1,(t+.62)/.62))*Math.max(0,1-Math.max(t,0)*2);
    if(t>=0&&!r.released){r.released=true;b.sound={type:"roll",duration:r.impact};}
    if(t>=r.impact&&!r.hit){
      r.hit=true;b.sound={type:r.gutter?"gutter":"pins",count:b.rack.length-r.standing.length};
    }
    if(t>=r.duration-1.3&&!r.swept){
      r.swept=true;b.sound={type:"return"};
      b.last={count:b.rack.length-r.standing.length,standing:r.standing,gutter:r.gutter};
    }
    if(t>=r.duration && b.mode!=="online"){
      b.replays[b.lane]=null;
      if(b.match){
        const previous=b.match.turn;
        b.match=deliver(b.match,r.standing);
        if(previous!==b.match.turn)b.last.next=b.match.players[b.match.turn].name;
        b.rack=b.match.rack;
      }else{
        b.throws++;b.total+=b.last.count;
        b.rack=r.standing.length?r.standing:layouts[b.layout];
      }
      sync(b);
    }
  }
  if(b.mode==="local" || b.mode==="practice"){
    b.lanes[b.lane]={mode:b.mode,match:b.match,rack:b.rack,names:b.match?.players.map(p=>p.name)??["Practice"],throws:b.throws,total:b.total};
  }
}
function place(body,c,v,x,y,z){
  body.setTranslation({x,y:y+.81,z},true);
  body.setLinvel({x:0,y:0,z:0},true);
  c.keys.clear();c.jump=c.seatRequest=false;c.yaw=0;c.pitch=.16;v.x=v.z=0;
}
export function bowlStep(body,c,v){
  const p=body.translation();
  const b=c.bowling;
  if(!b){
    if(p.y<.1 || p.y>3.5)return false;
    const dx=p.x-bowlDoor.x,dz=p.z-bowlDoor.z;
    const lateral=dx*bowlDoor.cos-dz*bowlDoor.sin;
    const depth=-dx*bowlDoor.sin-dz*bowlDoor.cos;
    if(Math.abs(lateral)>2.21 || depth<.85 || depth>2.45)return false;
    c.bowling=session();c.entryFacing=true;
    place(body,c,v,100,bowlFloor,123.5);return true;
  }
  b.x=p.x-100;b.z=p.z-127;
  if((b.z>-.6 && Math.abs(b.x)<1.55)||p.y<bowlFloor-.5){
    b.closed=true;c.entryFacing=false;
    if(b.token)request(b,"leave");
    c.bowling=null;
    place(body,c,v,bowlDoor.x+1.3*bowlDoor.sin,.1,bowlDoor.z+1.3*bowlDoor.cos);
    c.yaw=bowlDoor.angle-Math.PI;
    return true;
  }
  tick(b);
  if(b.returnTo>=0){
    place(body,c,v,100+laneX(b.returnTo),bowlFloor,121);
    b.returnTo=-1;return true;
  }
  b.near=-1;
  if(b.mode==="walk"){
    if(b.watch){c.keys.clear();v.x=v.z=0;c.jump=false;body.setLinvel({x:0,y:0,z:0},true);return true;}
    if(c.keys.size)c.entryFacing=false;
    for(let i=0;i<laneCount;i++)if(Math.abs(b.x-laneX(i))<1.88 && b.z< -5 && b.z> -10)b.near=i;
    c.jump=false;
    if(b.z< -11.69){place(body,c,v,p.x,bowlFloor,115.35);return true;}
    return false;
  }
  if(b.mode==="setup"){body.setLinvel({x:0,y:0,z:0},true);c.keys.clear();c.jump=false;return true;}
  const waiting=b.room && b.room.seat!==(b.match?.turn??0);
  b.sitting=!!waiting;
  const center=100+laneX(b.lane);
  const x=waiting?center+Math.sign(center-100)*.4+(b.room.seat-1.5)*.64:center+b.shot.start-.32;
  const r=b.replays[b.lane];
  const z=waiting?125.45:115.42+(r?Math.min(1,Math.max(0,-elapsed(r)/.62)):1)*1.85;
  place(body,c,v,x,bowlFloor,z);
  return true;
}
