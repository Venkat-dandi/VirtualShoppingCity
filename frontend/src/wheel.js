import {harborSite} from "./harbor.js";

export const wheel={...harborSite,radius:9,hub:11,count:12,rate:.13};
export const views=["Cabin","Panorama","Full wheel"];
const turn=2*Math.PI, pitch=turn/wheel.count;
// Use wall time so the same cabin passes the platform in every browser.
export function spin(now=Date.now()){
  return (now*.001*wheel.rate)%turn;
}
export function nextCabin(now){
  const offset=(Math.PI-spin(now)+turn)%turn;
  const index=Math.floor((offset+.055)/pitch);
  return {index:index%wheel.count,delay:Math.max(0,(offset-index*pitch)*1000/wheel.rate)};
}
export function riderPosition(index,now){
  const a=spin(now)+index*pitch;
  return {x:wheel.x+1.14,y:wheel.hub+wheel.radius*Math.cos(a)-.32,z:wheel.z+wheel.radius*Math.sin(a)};
}
export function atWheel(p){
  return p.y<1.95 && Math.abs(p.x-wheel.x)<5 && Math.abs(p.z-wheel.z)<4.8;
}

export function stepWheel(c,body,velocity,onWheel,now){
  const w=c.wheel;
  if(!w)return false;
  c.jump=c.seatRequest=false;
  c.gesture=null;
  velocity.x=velocity.z=0;
  body.setLinvel({x:0,y:0,z:0},true);
  if(w.exit){
    if(w.boarded){
      body.setTranslation({x:wheel.x+3.4,y:1,z:wheel.z},true);
      body.collider(0).setEnabled(true);
      body.setGravityScale(1,true);
      c.seated=null;
    }
    c.yaw=w.yaw;c.pitch=w.pitch;
    c.wheel=null;
    onWheel("near");
    return true;
  }
  if(!w.boarded && now>=w.start){
    w.boarded=true;
    body.collider(0).setEnabled(false);
    body.setGravityScale(0,true);
    c.seated=w;
    c.yaw=-Math.PI/2;c.pitch=0;
    onWheel(views[0]);
  }
  if(w.boarded)body.setTranslation(riderPosition(w.index,now),true);
  return true;
}

export function rideCamera(c,camera,model,p){
  model.visible=c.wheel.view!==1;
  if(c.wheel.view===1){
    camera.position.set(p.x+.23,p.y+.45,p.z);
    camera.rotation.set(-c.pitch,c.yaw,0,"YXZ");
  }else if(c.wheel.view===2){
    const distance=Math.min(39,Math.max(28,12.5/(Math.tan(camera.fov*Math.PI/360)*Math.min(1,camera.aspect))));
    camera.position.set(wheel.x+distance,12,98);
    camera.lookAt(wheel.x,wheel.hub-1,wheel.z);
  }else{
    camera.position.set(p.x+4.3,p.y+1.08,p.z+1.65);
    camera.lookAt(p.x,p.y+.12,p.z);
  }
}
