import CinemaChairs from "./CinemaChairs.jsx";
import React,{useEffect,useMemo,useRef,useState} from "react";
import {useFrame} from "@react-three/fiber";
import {CanvasTexture,PlaneGeometry,SRGBColorSpace,VideoTexture} from "three";
import {cinemaSeats,cinemaProgrammes,cinemaTime,rememberDuration} from "./cinemaLayout.js";
import {drawShort} from "./cinemaFilm.js";
import CinemaEmbed from "./CinemaEmbed.jsx";
import "./cinema.css";
import CinemaTimeline from "./CinemaTimeline.jsx";
import CinemaLibrary from "./CinemaLibrary.jsx";

function projectionGeometry(){
  const geometry=new PlaneGeometry(11,4.8,56,1);
  const vertices=geometry.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i);
    vertices.setZ(i,.64*(x/5.5)**2);
  }
  geometry.computeVertexNormals();
  return geometry;
}
const mediaNotice=(room,message)=>window.dispatchEvent(new CustomEvent("cinema-media-notice",{detail:{room,message}}));

export function Projection({room,active,screen,geometry,flat=false}){
  const width=flat?4.8*16/9:11,short=flat?room-2:room;
  const canvas=useMemo(()=>{const c=document.createElement("canvas");c.width=640;c.height=flat?360:280;return c;},[flat]);
  const poster=useMemo(()=>{drawShort(canvas.getContext("2d"),short,0);const tex=new CanvasTexture(canvas);tex.colorSpace=SRGBColorSpace;return tex;},[short,canvas]);
  const [videoTexture,setTexture]=useState(null);
  const [aspect,setAspect]=useState(11/4.8);
  const player=useRef(null),lastFrame=useRef(-1),clock=useRef(screen);
  clock.current=screen;
  const embedded=active && screen?.kind==="embed" && Boolean(screen.url);
  const url=active && !embedded?screen?.url:"";
  useEffect(()=>()=>poster.dispose(),[poster]);
  useEffect(()=>{
    if(!url){setTexture(null);return;}
    const video=document.createElement("video");
    video.crossOrigin="anonymous";video.playsInline=true;video.loop=true;video.muted=true;video.preload="auto";
    const texture=new VideoTexture(video);texture.colorSpace=SRGBColorSpace;
    player.current=video;
    let live=true;
    const play=()=>video.play().catch(()=>{if(live)mediaNotice(room,"Press Enable film sound to start playback in this browser.");});
    const sync=()=>{
      const state=clock.current;
      if(!video.duration || !Number.isFinite(video.duration))return;
      const target=cinemaTime(state)%video.duration;
      if(Math.abs(target-video.currentTime)>.65)video.currentTime=target;
      if(!state?.playing)video.pause();
    };
    const ready=()=>{rememberDuration(room,url,video.duration);setAspect(video.videoWidth/video.videoHeight || 11/4.8);sync();if(clock.current?.playing)play();setTexture(texture);mediaNotice(room,"");};
    const fail=()=>{setTexture(null);mediaNotice(room,"This film could not load. Use a direct video file that permits cross-origin playback.");};
    const sound=e=>{if(e.detail.room!==room)return;video.muted=!e.detail.enabled;if(clock.current?.playing)play();};
    const timer=setInterval(sync,650);
    video.addEventListener("loadeddata",ready);video.addEventListener("error",fail);
    window.addEventListener("cinema-film-sound",sound);
    video.src=url;video.load();
    return ()=>{live=false;clearInterval(timer);video.removeEventListener("loadeddata",ready);video.removeEventListener("error",fail);
      window.removeEventListener("cinema-film-sound",sound);video.pause();video.removeAttribute("src");video.load();
      texture.dispose();player.current=null;setTexture(null);};
  },[url,room]);
  useEffect(()=>{
    const video=player.current;
    if(!video || video.readyState<2)return;
    if(screen?.playing)video.play().catch(()=>mediaNotice(room,"Press Enable film sound to start playback in this browser."));
    else video.pause();
  },[screen?.playing,url,room]);
  useFrame(()=>{
    if(!active || videoTexture || embedded)return;
    const t=screen?cinemaTime(screen):performance.now()/1000,frame=Math.floor(t*20);
    if(frame===lastFrame.current)return;
    drawShort(canvas.getContext("2d"),short,t);poster.needsUpdate=true;lastFrame.current=frame;
  });
  return <><mesh geometry={geometry} scale={videoTexture?[Math.min(1,aspect*4.8/width),Math.min(1,width/(aspect*4.8)),1]:undefined} position={flat?[0,0,0]:[(room-1)*14,3.8,-11]}>
    <meshBasicMaterial color={embedded?"black":"white"} map={embedded?null:videoTexture||poster} toneMapped={false}/></mesh>
    {embedded && <CinemaEmbed flat={flat} room={room} screen={screen}/>}</>;
}

export default function CinemaScreens({activeRoom,onSeat,cinema}){
  const geometry=useMemo(projectionGeometry,[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <>
    {[0,1,2].map(room=><group key={room} name={"Meridian_Room_"+room+"_Projection"}>
      <Projection room={room} active={activeRoom===room} screen={cinema?.screens?.[room]} geometry={geometry}/>
    </group>)}
    <CinemaChairs activeRoom={activeRoom} onSeat={onSeat} cinema={cinema}/>
  </>;
}

function AuditoriumPanel({room,seat,onSeat,onLeave,cinema,cinemaAction,canControl:hostVerified,online,menuOpen,claimCinemaHost}){
  const [unlocked,setUnlocked]=useState(false);
  const canControl=menuOpen && online && hostVerified && unlocked;
  const unlockRequest=useRef(0);
  const screen=cinema?.screens?.[room];
  const [hostCode,setHostCode]=useState(""),[sound,setSound]=useState(false),[message,setMessage]=useState("");
  const audio=useRef(null);
  useEffect(()=>{
    if(menuOpen && online)return;
    unlockRequest.current++;
    setUnlocked(false);
    setHostCode("");
    setMessage("");
  },[menuOpen,online]);
  const film=screen?.title || (screen?.url?"Guest screening":cinemaProgrammes[room]);
  useEffect(()=>{setSound(false);return ()=>{audio.current?.close().catch(()=>{});audio.current=null;};},[screen?.url]);
  useEffect(()=>{
    if(!audio.current || !sound)return;
    (screen?.playing?audio.current.resume():audio.current.suspend()).catch(()=>{});
  },[screen?.playing,sound]);
  async function toggleSound(){
    if(!screen?.url){
      try{
        if(!audio.current){
          const ctx=new AudioContext();
          audio.current=ctx;
          const master=ctx.createGain();master.gain.value=.022;master.connect(ctx.destination);
          for(const multiple of [1,1.5,2.01]){
            const wave=ctx.createOscillator();wave.type="sine";wave.frequency.value=[82.41,98,65.41][room]*multiple;
            wave.connect(master);wave.start();
          }
        }
        if(sound || !screen?.playing)await audio.current.suspend();else await audio.current.resume();
      }catch{setMessage("This browser could not enable audio.");return;}
    }
    window.dispatchEvent(new CustomEvent("cinema-film-sound",{detail:{room,enabled:!sound}}));setSound(!sound);
  }
  useEffect(()=>{
    const notice=e=>{if(e.detail.room===room)setMessage(e.detail.message);};
    window.addEventListener("cinema-media-notice",notice);return ()=>window.removeEventListener("cinema-media-notice",notice);
  },[room]);
  async function action(body){
    try{const result=await cinemaAction({...body,screen:room});setMessage(result?.ok===false?result.error:"");}
    catch{setMessage("The screening controls could not reach the room.");}
  }
  async function unlock(event){
    event.preventDefault();
    const request=++unlockRequest.current;
    try{
      const result=await claimCinemaHost(hostCode.trim());
      if(request!==unlockRequest.current)return;
      setUnlocked(result.ok);
      setMessage(result.ok?"Projection controls unlocked.":result.error);setHostCode("");
    }catch{setMessage("Could not reach the cinema host service.");}
  }
  return <section className="cinema-panel" aria-label={"Screen "+(room+1)}>
    <header><span>Screen {room+1}</span><strong>{film}</strong></header>
    <details><summary>{seat?"Change seat · "+seat.split("-")[1]:"Choose seat"}</summary>
      <div className="cinema-body">
        <small>Row A is nearest the screen. Dimmed seats are taken.</small>
        <div className="cinema-seat-grid">{cinemaSeats.filter(s=>s.room===room).map(s=>{
          const occupied=Boolean(cinema?.seats?.[s.id]),mine=seat===s.id;
          const label=s.label+(mine?" · Your seat":occupied?" · Taken":" · Available");
          return <button key={s.id} title={label} aria-label={label} aria-pressed={mine} disabled={occupied && !mine} onClick={()=>onSeat(s.id)}>{s.label}</button>;
        })}</div>
      </div>
    </details>
    {seat && <button onClick={onLeave}>Leave seat</button>}
    <div className="cinema-buttons">{canControl && <button onClick={()=>action({type:screen?.playing?"pause":"play"})}>{screen?.playing?"Pause":"Play"} for everyone</button>}
      <button onClick={toggleSound}>{sound?"Mute film":"Enable film sound"}</button>
    </div>
    {canControl && <CinemaTimeline key={screen?.url} room={room} screen={screen} action={action}/>}
    {canControl ? <CinemaLibrary room={room} screen={screen} action={action}/> :
      !online ? <small>Movie library locked. Connect to the street through Friends to verify your password.</small> :
      <details><summary>Unlock movie library</summary><form onSubmit={unlock}><label>Projectionist password
        <input type="password" autoComplete="off" value={hostCode} onChange={e=>setHostCode(e.target.value)} required/></label>
        <button>Unlock controls</button></form></details>}
    {message && <small role="status">{message}</small>}
  </section>;
}
export function CinemaHUD({activeRoom,...props}){
  return Number.isInteger(activeRoom) && activeRoom>=0 && activeRoom<3?<AuditoriumPanel key={activeRoom} room={activeRoom} {...props}/>:null;
}
