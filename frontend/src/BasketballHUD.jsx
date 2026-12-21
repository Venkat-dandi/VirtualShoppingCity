import React, {useEffect,useRef,useState} from "react";
import {aimFromDrag,defaultAim,shotSpots} from "./basketballShot.js";
import "./basketball.css";

export default function BasketballHUD({input,score,exit,room,onSpot}) {
  const surface=useRef(null), pointer=useRef(null);
  const [power,setPower]=useState(null);
  const [spot,setSpot]=useState(0), [pending,setPending]=useState(false), [notice,setNotice]=useState("");
  const {court,session,courtAction}=room;
  const me=court?.players.find(player=>player.id===session.id);
  const required=me && court.turn===session.id ? court.matchSpot : null;
  const waiting=me && court.turn && (court.turn!==session.id || court.busy);
  function move(index){
    setSpot(index);input.current.spot=index;onSpot(index);
  }
  useEffect(()=>{
    if(required!=null && required!==input.current.spot && !input.current.flying)move(required);
  },[required,score.message]);
  async function matchAction(kind){
    setPending(true);setNotice("");
    try{await courtAction({kind});}catch(error){setNotice(error.message);}
    finally{setPending(false);surface.current?.focus();}
  }
  function cancel(){
    pointer.current=null;
    input.current.dragging=false;
    setPower(null);
  }
  useEffect(()=>{
    surface.current?.focus();
    window.addEventListener("blur",cancel);
    return ()=>window.removeEventListener("blur",cancel);
  },[input]);
  function update(event){
    const start=pointer.current, field=surface.current;
    const aim=aimFromDrag(event.clientX-start.x,event.clientY-start.y,field.clientWidth,field.clientHeight);
    input.current.aim=aim;
    setPower(Math.round(aim.power*100));
  }
  async function shoot(){
    const current=input.current;
    if(current.flying || current.sending || waiting || pending){cancel();return;}
    cancel();
    if(session.status==="online"){
      current.sending=true;setPending(true);setNotice("");
      try{await courtAction({kind:"shot",spot:current.spot??0,aim:{...current.aim}});}
      catch(error){setNotice(error.message);return;}
      finally{current.sending=false;setPending(false);}
    }
    if(current!==input.current || !surface.current)return;
    current.flying=true;current.shotId++;score.attempt();
  }
  // Browsers can release capture during a drag (for example after a focus
  // change). Finish the original pointer's shot even if it ends outside the pad.
  const handlers=useRef(null);
  handlers.current={
    move(e){if(pointer.current?.id===e.pointerId)update(e);},
    end(e){if(pointer.current?.id===e.pointerId){update(e);shoot();}},
    cancel(e){if(pointer.current?.id===e.pointerId)cancel();}
  };
  useEffect(()=>{
    const move=e=>handlers.current.move(e),end=e=>handlers.current.end(e),cancel=e=>handlers.current.cancel(e);
    window.addEventListener("pointermove",move);
    window.addEventListener("pointerup",end);
    window.addEventListener("pointercancel",cancel);
    return ()=>{
      window.removeEventListener("pointermove",move);
      window.removeEventListener("pointerup",end);
      window.removeEventListener("pointercancel",cancel);
    };
  },[]);
  return <section className="hoops-hud" aria-label="Finch Park shooting practice"
    onKeyDown={e=>{
      if(e.key==="Escape"){e.preventDefault();exit();return;}
      if(e.target!==surface.current || input.current.flying || pointer.current) return;
      if(e.code==="Space"){e.preventDefault();if(!e.repeat)shoot();return;}
      if(!["ArrowLeft","ArrowRight","ArrowDown","ArrowUp"].includes(e.key))return;
      e.preventDefault();
      const aim=input.current.aim;
      const sideways=Number(e.key==="ArrowRight")-Number(e.key==="ArrowLeft");
      const strength=Number(e.key==="ArrowUp")-Number(e.key==="ArrowDown");
      input.current.aim={x:Math.max(-1,Math.min(1,aim.x+sideways*.04)),
        power:Math.max(0,Math.min(1,aim.power+strength*.025))};
      input.current.dragging=true;
      setPower(Math.round(input.current.aim.power*100));
    }}>
    <div className="hoops-aim" ref={surface} tabIndex={0} aria-label="Drag sideways to aim and down to add power. Release to shoot. Keyboard: arrows aim, space shoots."
      onPointerDown={e=>{
        if(e.button!==0 || pointer.current || input.current.flying || pending || waiting)return;
        e.preventDefault();
        e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId);
        pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY};
        input.current.dragging=true;update(e);
      }}/>
    <div className="hoops-score"><strong>Finch Park Hoops</strong><span>{score.made} / {score.shots} made</span>
      <label>Shot spot <select value={spot} disabled={pending||input.current.flying||Boolean(waiting)||required!=null}
        onChange={event=>{move(Number(event.target.value));surface.current?.focus();}}>
        {shotSpots.map((p,i)=><option key={p.label} value={i}>{p.label}</option>)}</select></label>
      {session.status==="online" && <button type="button" disabled={pending || input.current.flying || (!me && court?.players.length===2 && !court.winner)}
        onClick={()=>matchAction(me && !court.winner?"leave":"join")}>
        {court?.winner?"New HORSE match":me?"Leave HORSE":"Join HORSE"}</button>}
      {court?.players.length>0 && <span>{court.players.map(p=>p.name+" "+("HORSE".slice(0,p.letters)||"–")).join(" · ")}</span>}
    </div>
    <button className="hoops-exit" onClick={exit}>Leave court <kbd>Esc</kbd></button>
    <div className="hoops-shot-guide"><strong aria-live="polite">{notice || court?.winner || (waiting ? (court.busy?"Shot in flight":court.players.find(p=>p.id===court.turn)?.name+" to shoot") :
      required!=null?"Match the "+shotSpots[required].label+" shot":me && court.players.length===1?"Waiting for a HORSE opponent":score.message)}</strong>
      <span>{power===null ? "Hold left mouse · Drag sideways to aim, down for power · Release to shoot" : `Power ${power}% · Release to shoot`}</span>
      <progress aria-label="Shot power" value={power??Math.round(defaultAim.power*100)} max="100"/>
    </div>
  </section>;
}
