import {playCourt,platform,foamEdge,ledges} from "./parkRounds.js";
import {mallStores} from "./mallStores.js";
import {mallSite} from "./mallSite.js";

export const park=mallStores.find(s=>s.kind==="trampoline");
// The gallery bay is reception. A separate physics deck over the centre of
// Solara keeps all six courts within world bounds and clear of nearby stores.
export const floorY=64;
export const hallOrigin=[17*park.sin,floorY,17*park.cos];
const centerX=mallSite.x+hallOrigin[0],centerZ=mallSite.z+hallOrigin[2];
const doorX=mallSite.x+park.x,doorZ=mallSite.z+park.z;
export const tuning={step:1/60,air:.16,walk:4.6,run:8,window:.24,height:2.5,boost:3.65,performance:4.5,max:5,damping:7};
export const pads=[];
function bed(zone,x,z,w,d,color,type="flat",tilt=0){
  pads.push({zone,x,z,w,d,color,type,tilt});
}
const rows=[-6.35,-9.05,-11.75,-14.45];
// Indices 0..15 form the marked challenge circuit. Banks are separate.
for(const z of rows)for(const x of [-4.05,-1.35,1.35,4.05])
  bed("free",x,z,2.55,2.55,"#54ffe0");
for(const z of rows)for(const sign of [-1,1])
  bed("free",6.1*sign,z,1.23,2.55,"#a392ff","angled",sign*.52);
for(const z of [-6.4,-9.1,-11.8,-14.5])bed("dunk",-13.5,z,5.2,2.53,"#ff8857");
bed("foam",13.5,-7.3,6.6,4.3,"#ffc953");
bed("wall",-13.5,-26.8,6,7.55,"#8ef867","performance");
bed("ninja",3,-29,3.5,4,"#ff79bc");
for(const z of [-22.85,-25.95,-29.05])for(const x of [10.8,13.5,16.2])
  bed("dodge",x,z,2.52,2.92,"#6fcaff");

export function localPoint(p){
  const dx=p.x-centerX,dz=p.z-centerZ;
  return {x:dx*park.cos-dz*park.sin,z:dx*park.sin+dz*park.cos,y:p.y-floorY-.81};
}
export function parkPoint(x,z,y=0){
  return {x:centerX+x*park.cos+z*park.sin,z:centerZ-x*park.sin+z*park.cos,y:floorY+.81+y};
}
export function zoneAt(x,z){
  if(z< -4.9 && z> -16.2){
    if(Math.abs(x)<6.85)return "free";
    if(x< -10 && x> -17)return "dunk";
    if(x>10 && x<17)return "foam";
  }
  if(z< -20 && z> -33.9){
    if(x< -9.6 && x> -17.5)return "wall";
    if(x>9.2 && x<17.7)return "dodge";
    if(Math.abs(x)<8)return "ninja";
  }
  return "";
}
function bedIndex(x,z){
  // Bridge the thin central seam. The wide transverse pads are walkable.
  if(Math.abs(x)<.08)x=.08;
  return pads.findIndex(b=>Math.abs(x-b.x)<=b.w/2+.022 && Math.abs(z-b.z)<=b.d/2);
}
export function padAt(p){
  if(p.y<floorY || p.y>floorY+10)return -1;
  const {x,z}=localPoint(p);
  return bedIndex(x,z);
}
export function trampolineRise(p,rise,c){
  const pad=padAt(p),b=pads[pad];
  const y=p.y-floorY-.81;
  if(y>.35 || rise>1)c.rebounded=false;
  if(!b){c.boostTime=0;return null;}
  if(c.jump){c.jump=false;c.boostTime=tuning.window;}
  const boost=c.boostTime>0;
  c.boostTime=Math.max(0,(c.boostTime||0)-tuning.step);
  const surface=b.tilt ? Math.max(0,(Math.abs(localPoint(p).x)-Math.abs(b.x)+b.w/2)*Math.abs(Math.sin(b.tilt))) : 0;
  if(c.rebounded || rise>.1 || y>surface+.045)return null;
  c.rebounded=true;
  c.boostTime=0;
  c.trampolineLanding={pad,boost};
  const height=b.type==="performance" ? tuning.performance+(boost ? .3 : 0) : boost?tuning.boost:tuning.height;
  return Math.sqrt(2*9.81*Math.min(tuning.max-y,height));
}

export function parkStep(body,v,rise,c){
  const p=body.translation();
  if(c.paused)return rise;
  if(p.y<floorY-1){
    if(p.y<6.1 || p.y>10 || Math.abs(p.x-doorX)>5 || Math.abs(p.z-doorZ)>5)return rise;
    const dx=p.x-doorX,dz=p.z-doorZ;
    const x=dx*park.cos-dz*park.sin,z=dx*park.sin+dz*park.cos;
    if(Math.abs(x)>2 || z> -2 || z< -3.5)return rise;
    body.setTranslation(parkPoint(x,-2.5,.03),true);
    v.x=v.z=0;c.jump=false;rise=0;
  }
  const local=localPoint(body.translation());
  const exit=local.z>-.6 && Math.abs(local.x)<2;
  if(exit || local.z>1 || local.z< -34.5 || Math.abs(local.x)>18.5 || local.y<-.55){
    const x=Math.max(-1.5,Math.min(1.5,local.x));
    body.setTranslation({x:doorX+x*park.cos-1.45*park.sin,z:doorZ-x*park.sin-1.45*park.cos,y:6.94},true);
    c.parkGame=c.parkAction=c.trampolineLanding=null;
    c.jump=c.rebounded=false;c.boostTime=0;
    v.x=v.z=0;
    return 0;
  }
  const g=c.parkGame??={phase:"idle",bounces:0,time:0,landed:-1};
  Object.assign(g,local);
  g.time+=tuning.step;
  g.zone=zoneAt(g.x,g.z);
  g.pad=bedIndex(g.x,g.z);
  g.surface=pads[g.pad]?.type ?? (g.zone==="foam" && g.z<=foamEdge ? "airbag" : "walkway");
  const top=g.zone==="wall" || g.zone==="ninja" ? platform(g,rise) : null;
  if(top!=null){
    g.surface="platform";
    body.setTranslation(parkPoint(g.x,g.z,top),true);
    g.y=top;rise=0;
  }
  // Prevent a sideways approach beneath the taller shelf. Approaches from
  // the performance bed clear this lip during ascent.
  const shelf=ledges[g.x< -13.5 ? 0 : 1];
  if(g.zone==="wall" && g.z<shelf.z+shelf.d/2 && g.y<shelf.y-.09 && top==null){
    g.z=shelf.z+shelf.d/2+.04;
    body.setTranslation(parkPoint(g.x,g.z,g.y),true);
  }
  g.timing=g.pad>=0 && rise<0 && g.y<=-rise*tuning.window+.24;
  if(c.parkAction==="boost")c.jump=true;
  const impulse=trampolineRise(p,rise,c);
  const contact=(top!=null || g.y<.05) && rise<=.1;
  g.message=g.timing?"Space for lift":"";
  if(impulse!=null){
    const {pad,boost}=c.trampolineLanding;
    g.bounces++;g.landed=g.time;g.boost=boost;
    g.sound={type:boost?"boost":"bounce"};
    if(pads[pad].type==="angled"){
      g.push=-Math.sign(g.x);g.pushUntil=g.time+.31;
    }
    c.gesture={name:"jump"};
    rise=impulse;
  }
  if(g.pushUntil>g.time){
    const push=g.push*3.7-(v.x*park.cos-v.z*park.sin);
    v.x+=push*park.cos;v.z-=push*park.sin;
  }
  if(c.jump){
    if(contact && g.surface!=="airbag"){rise=6.3;c.gesture={name:"jump"};}
    c.jump=false;
  }
  g.rise=rise;
  playCourt(g,c.parkAction,impulse!=null,contact && impulse==null);
  if(g.warp){
    body.setTranslation(parkPoint(g.warp.x,g.warp.z,g.warp.y||0),true);
    v.x=v.z=rise=0;
    g.warp=null;c.rebounded=false;g.pushUntil=0;c.boostTime=0;
  }
  if(g.until>g.time && g.phase!=="result")g.message=g.notice;
  else if(g.boost && g.time-g.landed<.48)g.message="Perfect lift!";
  c.parkAction=null;
  return rise;
}
