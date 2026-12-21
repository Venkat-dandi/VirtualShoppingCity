import React,{useEffect,useState} from "react";
import CinemaLibrary from "./CinemaLibrary.jsx";
import CinemaTimeline from "./CinemaTimeline.jsx";
import {useBowlMusic} from "./bowlMusic.js";
import "./tideMedia.css";

function sound(room,enabled){
  window.dispatchEvent(new CustomEvent("cinema-film-sound",{detail:{room,enabled}}));
}
export default function TideMedia({b,controls,multiplayer}){
  const {cinema,cinemaHost,cinemaAction,claimCinemaHost,session}=multiplayer;
  const [open,show]=useState(false),[room,select]=useState(3),[audio,listen]=useState(null);
  const [message,notify]=useState(""),[code,setCode]=useState("");
  const screen=cinema.screens[room],heard=cinema.screens[audio?.room];
  const duck=Boolean(audio && heard?.url===audio.url && heard.playing);
  const music=useBowlMusic({active:true,duck});
  function toggle(){
    controls.current.keys.clear();
    if(document.pointerLockElement)document.exitPointerLock();
    show(v=>!v);
  }
  function watch(value){
    controls.current.keys.clear();
    b.watch=value;
    show(false);
  }
  useEffect(()=>{
    if(audio && heard?.url!==audio.url)listen(null);
  },[audio,heard]);
  useEffect(()=>{
    function key(e){
      if(e.target.closest?.("input,textarea,select,[contenteditable=true]")||e.repeat)return;
      if(e.code==="KeyJ")toggle();
      if(e.code==="Escape"){if(open)show(false);else if(b.watch)watch(null)}
    }
    function notice(e){
      if(e.detail.room===room)notify(e.detail.message);
      if(e.detail.message && e.detail.room===audio?.room)listen(null);
    }
    window.addEventListener("keydown",key);
    window.addEventListener("cinema-media-notice",notice);
    return ()=>{window.removeEventListener("keydown",key);window.removeEventListener("cinema-media-notice",notice)};
  },[room,open,audio,b]);
  useEffect(()=>()=>{sound(3,false);sound(4,false);b.watch=null},[b]);
  async function action(change){
    const result=await cinemaAction({...change,screen:room});
    notify(result.ok?"":result.error);
  }
  function filmSound(){
    if(audio)sound(audio.room,false);
    if(audio?.room===room){listen(null);return}
    sound(room,true);listen({room,url:screen.url});
  }
  return <div className="tide-media" onKeyDown={e=>{
    if(e.key==="Escape"){show(false);e.stopPropagation()}
    if(e.target.closest("input,textarea,select"))e.stopPropagation();
  }}>
    <button className="tide-disc" title="Music & video (J)" aria-label="Music & video" aria-expanded={open} onClick={toggle}>
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="16" rx="3" ry="2.5"/></svg>
    </button>
    {b.watch&&<button className="tide-back" onClick={()=>watch(null)}>Back to lanes</button>}
    <section className="cinema-panel" hidden={!open} aria-label="Lane media">
      <header><strong>Lane radio</strong><button onClick={()=>show(false)} aria-label="Close media">×</button></header>
      <div className="cinema-buttons">
        <button disabled={duck||music.muted} onClick={music.toggle}>{music.playing&&!music.muted?"Pause music":"Play music"}</button>
        <select aria-label="Music track" value={music.track} onChange={e=>music.setTrack(e.target.value)}>{music.tracks.map(t=><option key={t}>{t}</option>)}</select>
      </div>
      <label>Volume · {Math.round(music.volume*100)}%<input type="range" min="0" max="1" step=".01" aria-label="Music volume" value={music.volume} onChange={e=>music.setVolume(e.target.value)}/></label>
      {duck?<small>Music pauses while video sound is on.</small>:music.muted?<small>Unmute the master volume in City sounds.</small>:null}
      <header>{[3,4].map(i=><button key={i} aria-pressed={i===room} onClick={()=>{select(i);notify("");if(b.watch)b.watch=i}}>{i===3?"A · Left wall":"B · Right wall"}</button>)}</header>
      <strong>{screen?.title|| (screen?.url?"Guest video":room===3?"Tidal Light":"Orbital Dawn")}</strong>
      <div className="cinema-buttons">
        <button onClick={()=>watch(room)}>Watch</button>
        {screen?.url&&<button onClick={filmSound}>{audio?.room===room?"Mute video":"Enable video sound"}</button>}
        {cinemaHost&&screen&&<button onClick={()=>action({type:screen.playing?"pause":"play"})}>{screen.playing?"Pause":"Play"} for everyone</button>}
      </div>
      {!screen?<p>Update the city server to enable the video walls.</p>:cinemaHost?
        <React.Fragment key={room}>
          <CinemaTimeline key={screen.url} room={room} screen={screen} action={action}/>
          <CinemaLibrary room={room} screen={screen} action={action}/>
        </React.Fragment>:session.status==="online"?
        <form onSubmit={async e=>{e.preventDefault();const r=await claimCinemaHost(code);setCode("");notify(r.ok?"":r.error)}}>
          <label>Projection access<input type="password" required autoComplete="off" placeholder="Cinema host code" value={code} onChange={e=>setCode(e.target.value)}/></label>
          <button>Unlock screens</button>
        </form>:<p>Join street chat to unlock projection controls.</p>}
      {message&&<p role="status">{message}</p>}
    </section>
  </div>;
}
