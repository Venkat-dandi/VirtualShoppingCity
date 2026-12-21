import React,{useEffect,useRef,useState} from "react";
import {cinemaTime,filmDuration} from "./cinemaLayout.js";

function timestamp(seconds){
  const whole=Math.floor(seconds);
  return Math.floor(whole/60)+":"+String(whole%60).padStart(2,"0");
}

export default function CinemaTimeline({room,screen,action}){
  const [now,setNow]=useState(()=>performance.now());
  const [preview,setPreview]=useState(null);
  const drag=useRef(null);
  useEffect(()=>{
    const timer=setInterval(()=>setNow(performance.now()),300);
    return ()=>clearInterval(timer);
  },[]);
  const duration=filmDuration(room,screen?.url);
  const maximum=Math.min(86400,duration===null?86400:Math.max(0,Math.ceil(duration)-1));
  const position=(time)=>cinemaTime(screen,time)%(duration??Infinity);
  const shown=preview??Math.floor(position(now));
  function seek(seconds){
    action({type:"seek",position:Math.max(0,Math.min(maximum,seconds))});
  }
  function finish(){
    if(drag.current!==null)seek(drag.current);
    drag.current=null;setPreview(null);
  }
  return <section aria-label="Host movie timeline">
    <div className="cinema-buttons">
      <button onClick={()=>seek(position(performance.now())-10)}>Back 10 s</button>
      <button onClick={()=>seek(position(performance.now())+10)}>Forward 10 s</button>
      <span>{timestamp(shown)}{duration!==null && " / "+timestamp(duration)}</span>
    </div>
    {duration!==null && <input aria-label="Movie position" aria-valuetext={timestamp(shown)}
      style={{width:"100%",boxSizing:"border-box"}} type="range" min="0" max={maximum} step="1" value={Math.min(shown,maximum)}
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);}}
      onChange={e=>{drag.current=Number(e.target.value);setPreview(drag.current);}}
      onKeyUp={finish} onPointerUp={finish} onBlur={finish}
      onPointerCancel={()=>{drag.current=null;setPreview(null);}}/>}
  </section>;
}
