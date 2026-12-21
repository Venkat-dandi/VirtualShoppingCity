import {createTrafficSound} from "./cityTrafficSound.js";
import {createParkAudio} from "./parkAudio.js";
import {createCrowd} from "./cityCrowd.js";
import {createNature} from "./cityNature.js";
import {cinemaZone, cinemaSite} from "./cinemaSite.js";
import {mallSite} from "./mallSite.js";
import { attractions } from "./cityAttractions.js";
import { createVehicleVoice } from "./vehicleSound.js";
import { createActivityAudio } from "./activityAudio.js";

const garden = attractions.find(place => place.id === "chimes");
const preferencesKey = "market-street.sound.v1";
const listeners = new Set();
let mix = {muted:false, volume:.65, ambience:.85};
try {
  const saved = JSON.parse(globalThis.window?.localStorage?.getItem(preferencesKey) ?? "null");
  if (saved && Number.isFinite(saved.volume)) {
    mix = {ambience:Number.isFinite(saved.ambience)?Math.max(0,Math.min(1,saved.ambience)):mix.ambience, muted:saved.muted === true, volume:Math.max(0, Math.min(1, saved.volume))};
  }
} catch { /* Audio still works when browser storage is unavailable. */ }

export const getSoundMix = () => mix;
export function subscribeSoundMix(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function setSoundMix(change) {
  mix = {...mix, ...change};
  try { globalThis.window?.localStorage?.setItem(preferencesKey, JSON.stringify(mix)); } catch { /* Keep the active mix in memory. */ }
  for (const update of listeners) update();
}

// Each AudioContext owns its nodes. Apply the same master control to every context.
export function createSoundOutput(audio) {
  const node = audio.createGain();
  const level = () => mix.muted || document.hidden || !document.hasFocus() ? 0 : mix.volume;
  node.gain.value = level();
  node.connect(audio.destination);
  const update = () => node.gain.setTargetAtTime(level(), audio.currentTime, .015);
  const unsubscribe = subscribeSoundMix(update);
  document.addEventListener("visibilitychange", update);
  window.addEventListener("blur", update);
  window.addEventListener("focus", update);
  return {node, dispose() {
    unsubscribe();
    document.removeEventListener("visibilitychange", update);
    window.removeEventListener("blur", update);
    window.removeEventListener("focus", update);
    node.disconnect();
  }};
}

export function stepInterval(pose) {
  if (!pose?.grounded || pose.seated || !(pose.speed > .4)) return Infinity;
  return Math.max(.27, Math.min(.6, .68 - pose.speed * .094));
}

export function sourceLevels(pose, x, z, radius) {
  const dx=x-pose.x, dz=z-pose.z, distance=Math.hypot(dx,dz);
  const near=Math.max(0, 1-distance/radius);
  // Camera looks along (-sin(yaw), -cos(yaw)). Its right axis is (cos(yaw), -sin(yaw)).
  return {gain:near * near, pan:(dx*Math.cos(pose.yaw)-dz*Math.sin(pose.yaw))/Math.max(distance,2)};
}

// Use the actual roof footprint, not the entire mall district (which includes the plaza).
export function cityEnvironment(pose) {
  const {x,y=1,z,dusk=0}=pose;
  const night=Math.max(0,Math.min(1,(dusk-.35)/.65));
  const mall=!!pose.pulse || (y<12 && (x-mallSite.x)**2+(z-mallSite.z)**2<39**2);
  const cinema=cinemaZone(x,y,z);
  const screening=Boolean(cinema && cinema!==cinemaSite.name);
  const outdoors=!(mall || cinema || pose.inside);
  const cafe=sourceLevels(pose,0,2,16);
  const square=sourceLevels(pose,26,1,25);
  const gardenSound=sourceLevels(pose,garden.x,garden.z,24);
  const harbor=sourceLevels(pose,Math.max(-36,Math.min(42,x)),162,25);
  return {
    night,outdoors,screening,
    park:gardenSound.gain,parkPan:gardenSound.pan,
    surf:outdoors ? harbor.gain : 0,surfPan:harbor.pan,
    crowd:screening ? 0 : mall ? (pose.inside ? .46 : .85) : cinema ? .45 : square.gain*(1-.5*night),
    cafe:cafe.gain*(1-.4*night),pan:cafe.gain>square.gain?cafe.pan:square.pan,
  };
}

export function createCitySound() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) throw new Error("This browser does not support city sounds.");
  const audio = new Audio();
  const master = createSoundOutput(audio);
  const buffer = audio.createBuffer(1, audio.sampleRate*2, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;

  const ambience=audio.createGain(),outdoor=audio.createGain();
  ambience.gain.value=outdoor.gain.value=0;
  outdoor.connect(ambience).connect(master.node);
  const nature=createNature(audio,outdoor);
  const traffic=createTrafficSound(audio,outdoor,buffer);
  const crowd=createCrowd(audio,ambience,buffer);
  const wind = audio.createBufferSource();
  wind.buffer = buffer;
  wind.loop = true;
  const air = audio.createBiquadFilter(), airGain = audio.createGain();
  air.type="lowpass"; air.frequency.value=410;
  airGain.gain.value=0;
  wind.connect(air).connect(airGain).connect(outdoor);
  const water = audio.createBiquadFilter(), waterGain = audio.createGain(), waterPan = audio.createStereoPanner();
  water.type="bandpass"; water.frequency.value=1750; water.Q.value=.55;
  waterGain.gain.value=0;
  wind.connect(water).connect(waterGain).connect(waterPan).connect(outdoor);
  const surf=audio.createBiquadFilter(), swell=audio.createGain(),shore=audio.createStereoPanner();
  surf.type="lowpass";
  swell.gain.value=0;
  wind.connect(surf).connect(swell).connect(shore).connect(outdoor);
  wind.start();
  const engines = new Map();
  const cues=createActivityAudio(audio,master.node,buffer);
  const parkAudio=createParkAudio(audio,master.node,buffer);
  function updateVehicles(pose, local) {
    const fleet=pose.vehicles ?? [];
    for(const vehicle of fleet){
      const spatial=sourceLevels(pose,vehicle.x,vehicle.z,38);
      let engine=engines.get(vehicle.id);
      if(!vehicle.driver || !spatial.gain){engine?.silence();continue;}
      if(!engine){
        engine=createVehicleVoice(audio,master.node,wind,vehicle.kind);
        engines.set(vehicle.id,engine);
      }
      engine.update(vehicle,spatial,local);
    }
    for(const [id,engine] of engines){
      if(!fleet.some(v=>v.id===id))engine.silence();
    }
  }

  let nextStep=0, side=1;
  function footstep(time, pose) {
    const running=pose.speed>3;
    const sound=audio.createBufferSource(), filter=audio.createBiquadFilter();
    const envelope=audio.createGain(), pan=audio.createStereoPanner();
    sound.buffer=buffer;
    filter.type="lowpass"; filter.Q.value=.9;
    filter.frequency.setValueAtTime(pose.inside ? 640 : 1100,time);
    filter.frequency.exponentialRampToValueAtTime(120,time+.085);
    pan.pan.value=side*.14; side=-side;
    envelope.gain.setValueAtTime(.0001,time);
    envelope.gain.exponentialRampToValueAtTime(running ? .42 : .27,time+.009);
    envelope.gain.exponentialRampToValueAtTime(.0001,time+.12);
    sound.connect(filter).connect(envelope).connect(pan).connect(master.node);
    sound.onended=()=>{sound.disconnect();filter.disconnect();envelope.disconnect();pan.disconnect();};
    sound.start(time, Math.random()); sound.stop(time+.13);
  }
  return {
    resume: () => audio.resume(),
    suspend() { nextStep=0; parkAudio.dispose(); for(const engine of engines.values())engine.silence(); return audio.suspend(); },
    update(pose, listening, voiceActive) {
      if (!pose || audio.state !== "running") return;
      const now=audio.currentTime;
      const fountain=sourceLevels(pose,26,1,18);
      const env=cityEnvironment(pose);
      const local=env.screening ? 0 : listening ? .32 : 1;
      ambience.gain.setTargetAtTime(local*mix.ambience*(voiceActive ? .38 : 1),now,.14);
      outdoor.gain.setTargetAtTime(env.outdoors ? 1 : 0,now,.22);
      if(env.outdoors)nature.update(env);
      traffic.update({road:env.outdoors ? 1 : 0,night:env.night,x:pose.x,z:pose.z,yaw:pose.yaw,transit:pose.transit});
      crowd.update(env);
      // Overlapping swells vary both the loudness and brightness of the surf.
      const wave=(.5+.32*Math.sin(now*1.31)+.18*Math.sin(now*.74))**2;
      surf.frequency.setTargetAtTime(460+2300*wave,now,.18);
      swell.gain.setTargetAtTime(env.surf*(.06+.19*wave),now,.16);
      shore.pan.setTargetAtTime(env.surfPan,now,.14);
      updateVehicles(pose,local*(env.outdoors ? 1 : .17));
      cues.update(pose);
      parkAudio.update(pose.bowling && !["walk","setup"].includes(pose.bowling.mode) ? pose.bowling : pose.parkGame,pose.pulse);
      airGain.gain.setTargetAtTime(.038,now,.22);
      waterGain.gain.setTargetAtTime(fountain.gain*.19,now,.18);
      waterPan.pan.setTargetAtTime(fountain.pan,now,.12);
      const interval=stepInterval(pose);
      if (!Number.isFinite(interval)) nextStep=now;
      else if (now>=nextStep) { footstep(now,pose); nextStep=now+interval; }
    },
    close() {
      for(const engine of engines.values())engine.dispose();
      nature.dispose();
      traffic.dispose();
      crowd.dispose();
      cues.dispose();
      parkAudio.dispose();
      wind.stop();
      master.dispose();
      return audio.close();
    }
  };
}
