import ChallengeBoard from "./ChallengeBoard.jsx";
import React,{useEffect,useRef,useState} from "react";
import "./parkHud.css";

const zones={
  free:"Free Jump Arena", dunk:"Slam Dunk", foam:"Foam Pit",
  wall:"Performance Wall", ninja:"Ninja Course", dodge:"Dodgeball"
};
function scoreLabel(zone,value){
  if(zone==="dunk")return value+(value===1?" basket":" baskets");
  if(zone==="wall")return value+"/2 ledges";
  if(zone==="ninja")return value.toFixed(2)+"s";
  return value+" pts";
}

export default function ParkHud({controls,player}){
  const root=useRef(null);
  const [hud,setHud]=useState(null);
  useEffect(()=>{
    let previous=null;
    function sample(){
      const c=controls.current;
      const game=!c.paused && c.parkGame;
      if(!game){
        if(previous)setHud(null);
        previous=null;
        return;
      }
      // Keep the movement probe independent of React and the HUD repaint rate.
      if(root.current){
        const data=root.current.dataset;
        for(const key of ["x","y","z","bounces","zone","phase","score","progress","target"]){
          const value=String(game[key]??"");
          if(data[key]!==value)data[key]=value;
        }
      }
      const {timing,message,zone,bounces,phase,prompt,progress,score=0,combo,best,seconds}=game;
      const next={timing,message,zone,phase,prompt,progress,score,combo,best,bed:game.pad>=0,beginner:bounces<3,
        clock:Number.isFinite(seconds)?Math.max(seconds,0).toFixed(1):null};
      if(!previous || Object.keys(next).some(k=>next[k]!==previous[k])){
        previous=next;
        setHud(next);
      }
    }
    const timer=setInterval(sample,40);
    return ()=>clearInterval(timer);
  },[controls]);
  if(!hud)return null;
  const playing=hud.phase==="playing",result=hud.phase==="result";
  function action(key,label,type){
    function trigger(){
      if(controls.current.parkGame && !controls.current.paused)controls.current.parkAction=type;
    }
    return <button type="button" className={"park-"+type} data-ready={type==="boost" && !!hud.timing}
      onPointerDown={e=>{if(!e.button && type==="boost")trigger();}}
      onClick={e=>{if(!e.detail || type!=="boost")trigger();e.currentTarget.blur();}}>
      <kbd>{key}</kbd> {label}
    </button>;
  }
  return <><ChallengeBoard venue="park" zone={hud.zone} score={hud.score} finished={result} player={player}/>
  <div ref={root} className="park-hud">
    {hud.zone && <section>
      <header>
        <b>{zones[hud.zone]}</b>
        {result && <em>Result</em>}
        {playing && <>
          {hud.clock!==null && <time>{hud.clock}s</time>}
          {hud.zone!=="ninja" && <span>{scoreLabel(hud.zone,hud.score)}</span>}
          {hud.combo>1 && <em>×{hud.combo}</em>}
        </>}
        {!playing && hud.best>0 && <span>Best {scoreLabel(hud.zone,hud.best)}</span>}
      </header>
      {hud.progress && <div role={result?"status":undefined}>{hud.progress}</div>}
      {!result && !!hud.message && hud.message!=="Space for lift" && <strong role="status">{hud.message}</strong>}
    </section>}
    {hud.zone && <div className="park-inputs">
      {hud.prompt && action("E",hud.prompt,"use")}
      {!result && (hud.bed || hud.zone==="ninja") &&
        action("Space",!hud.bed?"Jump":hud.timing?"Boost now":hud.beginner && !playing?"Boost before landing":"Boost","boost")}
      {playing && hud.zone==="free" && action("F","Trick","trick")}
      {(playing || result) && action("R","Retry","retry")}
      {(playing || result) && action("Q","Exit","cancel")}
    </div>}
    {!hud.zone && hud.beginner && <span>Step onto the dark beds to bounce</span>}
  </div></>;
}
