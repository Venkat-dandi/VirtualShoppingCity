import {basketballCourt} from "./basketballCourt.js";

// Only the active sound engine subscribes. Muted or missed events are never queued.
const courtListeners = new Set();
export function courtContact(kind, ball, strength) {
  for (const hear of courtListeners) hear(kind,basketballCourt.x+ball.x,basketballCourt.z+ball.z,strength);
}

export function createActivityAudio(audio, output, noiseBuffer) {
  let listener = null, inside;
  function play(kind, strength, pan=0, delay=0) {
    if (audio.state!=="running" || strength<.006) return;
    const time=audio.currentTime+delay;
    const net=kind==="net", bell=kind==="bell" || kind==="echo";
    const length = bell ? .35 : net ? .17 : .13;
    const source=net?audio.createBufferSource():audio.createOscillator();
    let filter;
    if(net){
      source.buffer=noiseBuffer;
      filter=audio.createBiquadFilter();
      filter.type="bandpass"; filter.frequency.value=3100; filter.Q.value=.8;
    }else{
      source.type=bell?"sine":kind==="board"?"triangle":"sine";
      const hz=kind==="echo"?988:bell?740:kind==="board"?240:145;
      source.frequency.setValueAtTime(hz,time);
      if(!bell)source.frequency.exponentialRampToValueAtTime(hz*.38,time+length);
    }
    const envelope=audio.createGain(), stereo=audio.createStereoPanner();
    stereo.pan.value=pan;
    envelope.gain.setValueAtTime(.0001,time);
    envelope.gain.exponentialRampToValueAtTime(strength,time+.008);
    envelope.gain.exponentialRampToValueAtTime(.0001,time+length);
    const tail=filter?source.connect(filter):source;
    tail.connect(envelope).connect(stereo).connect(output);
    source.onended=()=>{source.disconnect(); filter?.disconnect(); envelope.disconnect(); stereo.disconnect();};
    source.start(time);source.stop(time+length+.01);
  }
  function hear(kind,x,z,strength) {
    if(!listener)return;
    const dx=x-listener.x,dz=z-listener.z,distance=Math.hypot(dx,dz);
    if(distance>=23)return;
    const pan=(dx*Math.cos(listener.yaw)-dz*Math.sin(listener.yaw))/Math.max(2,distance);
    play(kind,.28*strength*(1-distance/23)**2,pan);
  }
  courtListeners.add(hear);
  return {
    update(pose){
      listener=pose;
      if(inside===false && pose.inside && !pose.riding){
        play("bell",.10);play("echo",.07,0,.1);
      }
      inside=Boolean(pose.inside);
    },
    dispose(){courtListeners.delete(hear);}
  };
}
