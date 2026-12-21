import {roomPost} from "./roomApi.js";
import {makeSports,stepSports,strikerSpeed} from "./pulseSports.js";
import {makeRace,stepRace} from "./pulseRace.js";
import {byArcade} from "./mallSite.js";

export const floor=112;
export const kinds=["hockey","hockey","hoops","hoops","race"];
const key="pulse-seat";
function store(k,v){
  try{
    const storage=k===key?sessionStorage:localStorage;
    if(v===undefined)return storage.getItem(k);
    if(v)storage.setItem(k,v);else storage.removeItem(k);
  }catch{}
}
const controls=()=>({x:0,z:0,aim:0,power:.6,fire:0,reset:0,assist:true});
function session(){
  return {mode:"walk",games:kinds.map(()=>null),stations:[],status:kinds.map(()=>"Open"),
    station:-1,near:-1,seat:0,token:store(key),held:new Set(),input:controls(),color:0,
    best:Number(store("pulse-best-v2"))||null,seq:0,nextPoll:0,clock:performance.now(),debt:0};
}
export function setup(p){
  if(p.mode!=="walk" || p.near<0)return;
  p.mode="setup";p.station=p.near;p.error="";
  if(document.pointerLockElement)document.exitPointerLock();
}
function clear(p){
  p.held.clear();p.input=controls();p.charge=null;p.game=null;p.cam=null;p.seat=0;
}
function walk(p){
  clear(p);p.mode="walk";p.room=null;p.station=-1;p.token=null;store(key,null);
}
function solo(p,mode){
  clear(p);p.mode="solo";
  const kind=kinds[p.station];
  p.game=kind==="race"?makeRace(mode,[p.color],mode==="practice"):makeSports(kind,mode);
}
function receive(p,d){
  p.stations=d.stations;
  if(p.token && !d.token){
    if(p.mode==="online")walk(p);
    p.token=null;store(key,null);
  }
  if(d.error)p.error=d.error;
  if(!d.room)return;
  const r=d.room;
  if(p.token!==d.token){p.token=d.token;store(key,d.token)}
  if(r.mode!=="friends"){
    if(p.mode==="walk")command(p,"leave");
    return;
  }
  if(r.round!==p.room?.round){
    clear(p);p.seq=r.seq;
    p.input.fire=r.game?.fires?.[r.seat]||0;
    p.input.reset=r.game?.cars?.[r.seat]?.reset||0;
  }
  p.room=r;p.mode="online";p.station=r.station;p.seat=r.seat;p.game=r.game;
}
async function request(p,action,data={}){
  const body=JSON.stringify({action,token:p.token,...data,
    requestId:action==="poll"?undefined:Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-")});
  for(let i=0;i<(action==="poll"?1:2);i++){
    try{
      const d=await roomPost("pulse",body,action==="poll"?3000:8500,action==="leave");
      if(!Array.isArray(d.stations))throw Error("Update the Pulse room server.");
      if(p.error===p.networkError)p.error="";
      p.offline=false;
      if(!p.closed)receive(p,d);
      return d;
    }catch(e){p.networkError=e.message;if(!e.message.includes("timed out"))break}
  }
  p.offline=true;
}
export async function command(p,action,data={}){
  if(p.pending)return;
  p.pending=true;p.error="";
  try{
    if(p.poll)await p.poll;
    if(action==="leave"){
      if(p.token)await request(p,"leave");
      walk(p);return;
    }
    if(action==="watch"){p.mode="watch";return}
    if(action==="rematch" && p.mode==="solo"){solo(p,p.game.mode);return}
    if(["cpu","practice","solo"].includes(action)){
      const d=await request(p,"reserve",{station:p.station,mode:action,...data});
      if(!d?.error)solo(p,action);
      return;
    }
    const d=await request(p,action,{station:p.station,color:p.color,...data});
    if(!d)p.error=p.networkError;
  }finally{p.pending=false;p.nextPoll=0}
}
export function network(p){
  const now=performance.now();
  if(p.pending||p.poll||p.closed||now<p.nextPoll)return;
  const live=p.mode==="online" || p.mode==="watch";
  p.nextPoll=now+(p.offline?1200:live?50:p.mode==="walk"?200:800);
  const data=p.room?.game ? {seq:++p.seq,round:p.room.round,input:p.input}:{};
  p.poll=request(p,"poll",data).finally(()=>{p.poll=null});
}
function blend(old,g,k){
  if(!g || !old || g.time<old.time || g.kind!==old.kind || g.done || g.pause)return g;
  function point(a,b){
    if(!a||!b||Math.hypot(a.x-b.x,a.z-b.z)>3)return b;
    const r={...b,x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k};
    if(b.y!=null)r.y=a.y+(b.y-a.y)*k;
    if(b.yaw!=null)r.yaw=a.yaw+k*Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
    return r;
  }
  const list=g.cars?"cars":g.balls?"balls":"paddles";
  return {...g,puck:point(old.puck,g.puck),[list]:g[list].map((b,i)=>point(old[list][i],b))};
}
export function charge(p){
  if(p.charge==null)return p.input.power;
  const t=(performance.now()-p.charge)/1000;
  return t<.14?.6:Math.min(1,.25+(t-.14)*.8);
}
export function release(p){
  if(p.charge==null)return;
  p.input.power=charge(p);p.charge=null;p.input.fire++;
}
function tick(p){
  const now=performance.now(),dt=Math.min(.25,(now-p.clock)/1000);
  p.clock=now;
  if(p.mode==="watch"){
    p.game=p.stations[p.station]?.game;
    if(!p.game)walk(p);
  }
  const u=p.input,g=p.game;
  if(g && !g.done && p.mode!=="watch"){
    const key=(a,b)=>+(p.held.has(a)||p.held.has(b));
    u.x=key("KeyD","ArrowRight")-key("KeyA","ArrowLeft");
    u.z=key("KeyS","ArrowDown")-key("KeyW","ArrowUp");
    if(u.x||u.z){delete u.tx;delete u.tz}
    if(g.kind==="hoops"){
      u.aim=Math.max(-1,Math.min(1,u.aim+u.x*dt*1.2));
      u.power=charge(p);
    }
    if(p.mode==="solo"){
      p.debt+=dt;
      while(p.debt>=1/60){
        (g.cars?stepRace:stepSports)(g,[u],1/60);p.debt-=1/60;
      }
      if(g.cars && g.cars[0].best && (!p.best||p.best>g.cars[0].best)){
        p.best=g.cars[0].best;store("pulse-best-v2",p.best);
      }
    }
  }
  for(let i=0;i<5;i++){
    const station=p.stations[i],local=i===p.station&&p.mode==="solo";
    p.status[i]=local?"Live":!station?"Open":station.game?.done?"Final":station.mode==="friends"&&!station.game?"Lobby":"Live";
    p.games[i]=local?g:blend(p.games[i],station?.game||null,1-Math.exp(-dt*20));
  }
  // Predict only our striker. Never mutate the authoritative puck or opponent.
  if(p.mode==="online" && g?.kind==="hockey" && !g.done && !g.pause && !p.room.paused && u.tx!=null){
    const shown=p.games[p.station],side=p.seat?-1:1;
    const m=shown.paddles[p.seat];
    const dx=side*u.tx-m.x,dz=side*u.tz-m.z;
    const scale=Math.min(1,strikerSpeed*dt/Math.max(.00001,Math.hypot(dx,dz)));
    p.games[p.station]={...shown,paddles:shown.paddles.map((a,i)=>i===p.seat?{...m,x:m.x+dx*scale,z:m.z+dz*scale}:a)};
  }
  p.dt=dt;
}
function place(body,c,v,x,y,z){
  body.setTranslation({x,y:y+.81,z},true);body.setLinvel({x:0,y:0,z:0},true);
  c.keys.clear();c.jump=c.seatRequest=false;c.pitch=.14;c.yaw=0;v.x=v.z=0;
}
export function pulseStep(body,c,v){
  const pos=body.translation(),p=c.pulse;
  if(!p){
    const enter=c.enterPulse;c.enterPulse=false;
    if(!enter||!byArcade(pos))return false;
    c.pulse=session();c.seated=null;c.entryFacing=true;
    place(body,c,v,100,floor,129.35);return true;
  }
  p.x=pos.x-100;p.z=pos.z-132;
  if(p.exit || (Math.abs(p.x)<1.6 && p.z>-.8)||pos.y<floor-.5){
    p.closed=true;
    if(p.token){request(p,"leave");store(key,null)}
    c.pulse=null;c.entryFacing=false;place(body,c,v,67,.1,110.7);return true;
  }
  tick(p);p.near=-1;c.jump=c.seatRequest=false;
  if(p.mode!=="walk"){
    c.keys.clear();v.x=v.z=0;body.setLinvel({x:0,y:0,z:0},true);return true;
  }
  if(c.keys.size)c.entryFacing=false;
  p.range=p.z< -5 && p.z> -8.85 && Math.abs(Math.abs(p.x)-11.55)<1.95?(p.x<0?"bow":"shoot"):null;
  if(Math.abs(p.x)<3 && p.z< -12)p.near=4;
  else if(Math.abs(p.x+5)<2.35 && p.z< -2.35 && p.z> -13.85)p.near=p.z> -8?0:1;
  else if(p.x>2.6 && p.x<8.65 && p.z< -3.1 && p.z> -6.6)p.near=p.x<5.6?2:3;
  return false;
}
export function pulseCamera(p,camera,avatar){
  if(p.mode==="walk"||p.mode==="setup"){
    // Pull back through the open portal for a wide establishing view.
    if(p.z> -5.7 && Math.abs(p.x)<1.6 && camera.position.z>132+p.z && Math.abs(camera.position.x-100-p.x)<.05){
      const w=Math.min(1,(p.z+5.7)/2.5,1.6-Math.abs(p.x));
      camera.position.z+=w*3.1;
      camera.position.y+=w*1.08;
      camera.lookAt(100+p.x,floor+1.82,132+p.z-1.8);
    }
    return;
  }
  avatar.visible=false;
  const i=p.station,seat=p.seat,g=p.games[i];
  function view(x,y,z,a,b,d){
    camera.position.set(x+100,y+floor,z+132);
    camera.lookAt(a+100,b+floor,d+132);
  }
  if(i<2){
    const z=-5-i*6,side=seat?-1:1;
    view(-5,4.98,z+side*2.52,-5,.96,z);
  }else if(i<4){
    const x=(g?.mode==="friends"?seat:i-2)?7:4.2;
    view(x,2.16,-4.02,x,2.18,-9.45);
  }else{
    const car=g?.cars[p.watchSeat??seat]||g?.cars[seat];
    if(!car){view(0,6,-16,0,0,-28);return}
    const k=1-Math.exp(-10*p.dt);
    p.cam??=car.yaw;
    p.cam+=k*Math.atan2(Math.sin(car.yaw-p.cam),Math.cos(car.yaw-p.cam));
    const dx=Math.sin(p.cam),dz=-Math.cos(p.cam),z=car.z-33.5;
    const reach=g.open?5:3.75;
    const x=Math.max(-17.36,Math.min(17.36,car.x-reach*dx));
    const back=Math.max(-51,Math.min(-16.3,z-reach*dz));
    const lift=Math.max(0,reach-.3-Math.hypot(car.x-x,z-back));
    view(x,(g.open?3.45:2.55)+lift*.35,back,car.x+dx,.64,z+dz);
  }
}
