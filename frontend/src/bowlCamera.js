import {laneX,bowlFloor as y} from "./bowlLayout.js";
import {elapsed} from "./bowling.js";

// Camera marks are relative to the foul line. Preserve the mall lens and orbit.
export function bowlCamera(b,camera,model){
  if(b.watch){
    const x=b.watch===3?94.35:105.65;
    const distance=Math.max(5.6,9.4/camera.aspect);
    camera.position.set(x,y+4.94,95.65+Math.min(16,distance));
    camera.lookAt(x,y+4.94,95.65);model.visible=false;return;
  }
  if(b.mode==="walk" || b.mode==="setup")return;
  const x=100+laneX(b.lane);
  const view=(a,h,z,u,v,d)=>{
    camera.position.set(x+a,y+h,115+z);
    camera.lookAt(x+u,y+v,115+d);
  };
  const r=b.replays[b.lane],t=r?elapsed(r):-1;
  if(b.angle==="Fixed"){view(.4,2.65,4.6,0,.25,-6);return;}
  if(!r || t<0){
    if(b.sitting || !b.match && b.mode==="online")view(-.45,2.6,9,0,1,-8);
    else view(.54,1.64,4.1,b.shot.aim*.35,.35,-4);
    return;
  }
  model.visible=false;
  if(b.angle==="Director" && t>r.duration-.93){
    const side=b.lane%2?-1:1;
    view(.91*side,1.17,2.8,1.9*side,.63,1.67);
    return;
  }
  if(b.angle==="Deck" || (b.angle==="Director" && t>r.impact-.29)){
    // A low three-quarter angle keeps the outside pins and pit in frame.
    view(1.04,.66,-16.72,0,.18,-18.83);
    return;
  }
  const k=Math.max(0,t*30),a=r.frames[Math.floor(k)]?.[0],d=r.frames[Math.ceil(k)]?.[0]??a;
  const z=a?Math.max(-18.35,a[2]+(d[2]-a[2])*(k%1)):-18.35;
  const u=a?a[0]:0;
  view(u*.82,.58,z+1.62,u*.4,.16,z-1.42);
}
