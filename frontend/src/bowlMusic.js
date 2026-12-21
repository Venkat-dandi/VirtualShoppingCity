import {useEffect,useRef,useState,useSyncExternalStore} from "react";
import {createSoundOutput,getSoundMix,subscribeSoundMix} from "./citySound.js";

// Original eight-bar arrangements. Each row is bass, then three piano notes.
const songs={
  "Lagoon Lights":{
    bpm:92, swing:.13,
    bars:[[38,53,60,64],[38,53,59,64],[35,54,57,62],[40,55,59,62],
          [41,57,60,64],[43,55,59,64],[33,55,60,64],[33,55,61,64]],
    lead:[[69,72,76],[74,71,69],[66,69,74],[71,67,64],
          [69,72,79],[76,74,71],[72,69,67],[64,67,73]]
  },
  "Afterglow":{
    bpm:114, swing:.045,
    bars:[[36,55,59,64],[40,55,59,62],[38,53,57,60],[43,55,59,62],
          [36,55,59,64],[33,55,60,64],[41,57,60,64],[43,53,59,62]],
    lead:[[76,79,83],[81,79,74],[77,76,72],[74,71,67],
          [72,76,79],[84,83,79],[81,79,76],[74,71,74]]
  }
};
const tracks=Object.keys(songs);
const key="market-street.bowling-music.v1";
function preferences(){
  let s;
  try{s=JSON.parse(localStorage.getItem(key))}catch{/* In-memory session. */}
  return {enabled:s?.enabled!==false,volume:Number.isFinite(s?.volume)?Math.min(1,Math.max(0,s.volume)):.54,
    track:tracks.includes(s?.track)?s.track:tracks[0]};
}

function band(song,volume){
  const Audio=window.AudioContext||window.webkitAudioContext;
  const audio=new Audio(),output=createSoundOutput(audio),level=audio.createGain();
  level.gain.value=volume;
  level.connect(output.node);
  const room=audio.createDelay(),echo=audio.createGain();
  room.delayTime.value=45/song.bpm;
  echo.gain.value=.21;
  room.connect(echo).connect(level);
  const brush=audio.createBuffer(1,Math.ceil(audio.sampleRate*.18),audio.sampleRate);
  const samples=brush.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;

  function voice(time,hz,gain,length,kind="sine",send=false){
    const env=audio.createGain(),end=time+length;
    let src;
    if(kind==="noise"){
      src=audio.createBufferSource();src.buffer=brush;
      const high=audio.createBiquadFilter();
      high.type="highpass";high.frequency.value=hz;
      src.connect(high).connect(env);
    }else{
      src=audio.createOscillator();src.type=kind==="kick"?"sine":kind;
      src.frequency.setValueAtTime(hz,time);
      if(kind==="kick")src.frequency.exponentialRampToValueAtTime(47,time+.091);
      src.connect(env);
    }
    env.gain.setValueAtTime(0,time);
    env.gain.linearRampToValueAtTime(gain,time+(kind==="sine" ? .018 : .005));
    env.gain.exponentialRampToValueAtTime(.0001,end);
    env.connect(level);
    if(send)env.connect(room);
    src.start(time);src.stop(end);
  }
  const hz=m=>440*2**((m-69)/12),step=30/song.bpm;
  let next=audio.currentTime+.045,index=0;
  // Clock the groove from the audio device, independent of the render loop.
  function schedule(){
    if(audio.state!=="running")return;
    next=Math.max(next,audio.currentTime+.008);
    while(next<audio.currentTime+.24){
      const bar=Math.floor(index/8)%8,i=index%8;
      const [bass,...chord]=song.bars[bar],t=next+(i%2?song.swing*step:0);
      if(i===0||i===4||i===7&&bar%2){
        voice(t,133,.20,.32,"kick");
        voice(t,hz(bass+(i===7?12:0)),.15,step*3.5,"triangle");
      }
      if(i===2||i===6)voice(t,1650,.065,.17,"noise");
      if(i%2)voice(t,7400,i===3 ? .026 : .04,.093,"noise");
      if(i===0||i===5)chord.forEach((n,j)=>{
        voice(t+.012*j,hz(n),.073,i===0?1.65:.87);
        voice(t+.012*j,hz(n)*2.01,.013,.32);
      });
      const note=(bar%2?[1,3,6]:[0,3,5]).indexOf(i);
      if(note>=0 && !(bar===3&&note===2)){
        const pitch=hz(song.lead[bar][note]);
        voice(t,pitch,.054,1.16,"sine",true);
        voice(t,pitch*3,.012,.2);
      }
      index++;next+=step;
    }
  }
  const timer=setInterval(schedule,75);
  return {audio,
    volume:v=>level.gain.setTargetAtTime(v,audio.currentTime,.025),
    close(){
      clearInterval(timer);
      output.dispose();
      audio.close().catch(()=>{});
    }
  };
}

export function useBowlMusic({active,duck}){
  const [prefs,set]=useState(preferences),[blocked,setBlocked]=useState(false);
  const {volume,enabled,track}=prefs;
  const mix=useSyncExternalStore(subscribeSoundMix,getSoundMix);
  const muted=mix.muted||!mix.volume;
  const engine=useRef(null);
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}},[prefs]);
  useEffect(()=>{
    if(!active)return;
    let player;
    try{player=band(songs[track],volume)}catch{setBlocked(true);return}
    engine.current=player;
    return ()=>{engine.current=null;player.close()};
  },[active,track]);
  useEffect(()=>{engine.current?.volume(volume)},[volume]);
  useEffect(()=>{
    const audio=engine.current?.audio;
    if(!audio)return;
    const allowed=()=>enabled&&!duck&&!muted&&!document.hidden&&document.hasFocus();
    const status=()=>setBlocked(allowed()&&audio.state!=="running");
    function sync(){
      if(allowed())audio.resume().catch(status);
      else audio.suspend().catch(()=>{});
      status();
    }
    function unlock(e){
      if(e.target.closest?.("button,input,select"))return;
      if(allowed()&&audio.state!=="running")audio.resume().catch(status);
    }
    audio.addEventListener("statechange",status);
    const events=["focus","blur","visibilitychange"];
    for(const e of events)window.addEventListener(e,sync);
    window.addEventListener("keydown",unlock);
    window.addEventListener("pointerup",unlock);
    sync();
    return ()=>{
      audio.removeEventListener("statechange",status);
      for(const e of events)window.removeEventListener(e,sync);
      window.removeEventListener("keydown",unlock);
      window.removeEventListener("pointerup",unlock);
    };
  },[active,track,enabled,muted,duck]);
  return {tracks,track,volume,blocked,muted,playing:active&&enabled&&!blocked&&!duck,
    setTrack:value=>{if(tracks.includes(value))set(s=>({...s,track:value}))},
    setVolume:value=>set(s=>({...s,volume:Math.max(0,Math.min(1,Number(value)||0))})),
    toggle(){
      const on=blocked||!enabled;
      if(on&&!duck&&!muted)engine.current?.audio.resume().catch(()=>setBlocked(true));
      set(s=>({...s,enabled:on}));
    }
  };
}
