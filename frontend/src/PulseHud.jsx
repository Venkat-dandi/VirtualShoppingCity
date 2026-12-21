import {captureMouse,useArcadeMouse} from "./useArcadeMouse.js";
import React,{useEffect,useState,useReducer} from "react";
import {setup,command,network,release,kinds} from "./pulse.js";
import {carColors} from "./pulseRace.js";
import "./pulse.css";

const titles=["Air Hockey 01","Air Hockey 02","Hoops 01","Hoops 02","Dash Cars"];
const rules={
  hockey:"First to 7 • Defend your half. Each goal gives the scorer the next serve.",
  hoops:"Shootout • 45 seconds • Two points per basket. Shots in flight still count.",
  race:"Three laps • Pass all four gates in order. Finish within 18 seconds of the leader."
};
const sec=n=>n==null?"—":n.toFixed(2)+"s";
function inputHandlers(c,launch){
  function key(e){
    const p=c.pulse;
    if(!p||c.paused||e.ctrlKey||e.metaKey||e.altKey)return;
    const down=e.type==="keydown";
    if(!down)p.held.delete(e.code);
    if(e.target.matches?.("input,textarea,[contenteditable=true]") && e.code!=="Escape")return;
    if(p.mode==="walk"){
      if(e.code==="KeyE" && down&&!e.repeat && p.range)launch(p.range);
      else if(e.code==="KeyE" && down&&!e.repeat && p.near>=0)setup(p);
      else return;
    }
    if(e.code==="Escape" && down)command(p,"leave");
    else if(!/^Key[WASDR]|^Arrow|^Space$/.test(e.code) || !p.game || p.mode==="watch")return;
    else if(!e.repeat){
      if(down)p.held.add(e.code);
      if(e.code==="Space"){
        if(down)p.charge=performance.now();else release(p);
      }
      if(e.code==="KeyR" && down)p.input.reset++;
    }
    e.preventDefault();e.stopImmediatePropagation();
  }
  function blur(){if(c.pulse){c.pulse.held.clear();c.pulse.charge=null}}
  window.addEventListener("keydown",key,true);
  window.addEventListener("keyup",key,true);
  window.addEventListener("blur",blur);
  return ()=>{window.removeEventListener("keydown",key,true);window.removeEventListener("keyup",key,true);window.removeEventListener("blur",blur)};
}
function Cars({p}){
  return <div className="tide-row">Choose car {carColors.map((color,i)=>
    <button key={i} aria-label={"Car "+(i+1)} style={{background:color}} className="pulse-car"
      aria-pressed={(p.room?.colors[p.seat]??p.color)===i} disabled={p.room?.colors.includes(i)}
      onClick={()=>{p.color=i;if(p.room)command(p,"color")}}/>)}</div>
}
function Pad({p}){
  const pad=React.useRef(null),hockey=p.game.kind==="hockey";
  const {locked,gain}=useArcadeMouse(pad,hockey,"hockey");
  function move(e){
    if(hockey){
      const side=p.seat?-1:1,m=p.game.paddles[p.seat],u=p.input;
      if(e.pointerType==="touch" || !pad.current.requestPointerLock){
        u.tx=(2*e.clientX/innerWidth-1)*1.25;
        u.tz=(e.clientY/innerHeight-.5)*3.3;
      }else{
        if(document.pointerLockElement!==pad.current)return;
        const ratio=.0045*gain/100;
        u.tx=(u.tx??side*m.x)+e.movementX*ratio;
        u.tz=(u.tz??side*m.z)+e.movementY*ratio;
      }
      u.tx=Math.max(-.69,Math.min(.69,u.tx));
      u.tz=Math.max(.11,Math.min(1.44,u.tz));
      return;
    }
    const x=2*e.clientX/innerWidth-1,z=2*e.clientY/innerHeight-1;
    p.input.aim=Math.max(-1,Math.min(1,x*2));
  }
  return <><div ref={pad} className="pulse-pad" onPointerMove={move}
    onPointerDown={e=>{if(e.button===0){
      if(hockey && e.pointerType==="mouse" && pad.current.requestPointerLock){
        if(document.pointerLockElement!==pad.current){captureMouse(pad.current);return}
        p.input.fire++;return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);move(e);p.charge=performance.now()}}}
    onPointerCancel={()=>p.charge=null} onPointerUp={()=>release(p)}/>
    {hockey&&<small className="hockey-mouse">M {locked?"unlock":"lock"} / [ ] {gain}%</small>}</>
}
function Drive({p}){
  return <div className="tide-row">
    {["KeyA","KeyD","KeyS","KeyW"].map((code,i)=><button key={code}
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);p.held.add(code)}}
      onLostPointerCapture={()=>p.held.delete(code)}>{["◀","▶","Brake","Go"][i]}</button>)}
    {!p.game.open && <button aria-pressed={p.input.assist} onClick={()=>p.input.assist=!p.input.assist}>Steering help {p.input.assist?"on":"off"}</button>}
    <button onClick={()=>p.input.reset++}>R · Recover</button>
  </div>
}
function Score({g,p,names}){
  if(g.cars){
    const car=g.cars[p.seat];
    if(g.open)return <>
      <strong>Bumper cars · {car.hits} hits</strong>
      <div>{car.delay?"Recovering":Math.round(Math.abs(car.speed)*3.6)+" km/h"} · {g.mode==="practice"?"5 bots":"Free drive"}</div>
      <div>{g.cars.map((c,i)=><span key={c.color} style={{color:carColors[c.color]}}> {names[i]||"Bot "+i} {c.hits} </span>)}</div>
    </>;
    return <>
      <strong>{car.dnf?"DNF":car.finish?"Finish · "+sec(car.finish):car.delay?"Recovering":car.wrong?"Wrong way":(g.mode==="solo"?"Time trial":"P"+car.position+" / "+g.cars.length)+" · Lap "+Math.min(car.lap+1,g.mode==="solo"?Infinity:3)}</strong>
      <div>{sec(g.time)} · Gate {car.next+1}/4 · {Math.round(Math.abs(car.speed)*3.6)} km/h</div>
      {g.mode==="solo"?<small>Last {sec(car.last)} · Best {sec(p.best)}</small>:
        <div>{[...g.cars].sort((a,b)=>a.position-b.position).map(c=>
          <span key={c.color} style={{color:carColors[c.color]}}> {c.position}. {names[g.cars.indexOf(c)]} {c.dnf?"DNF":sec(c.finish)} </span>)}
          {g.deadline&&!g.done && <small>{Math.ceil(g.deadline-g.time)}s to finish</small>}</div>}
    </>
  }
  const solo=g.mode!=="friends"&&g.mode!=="cpu";
  return <>
    <strong>{names[0]} {g.scores[0]} {!solo && <> · {g.scores[1]} {names[1]}</>}</strong>
    {g.done?<div>{solo?"Final score":g.winner===-1?"Tie game":names[g.winner]+" wins"}</div>:
      g.kind==="hoops"?<div>{g.remaining==null?"Practice":Math.ceil(g.remaining)+"s"} · {g.balls[p.seat]?"In play":"Ready"}</div>:
      <div>{g.pause>0?(g.event==="goal"?"Goal!":"New serve"):g.serve<0?"In play":g.serve===p.seat?"Serve · Space or click":names[g.serve]+" serves"}</div>}
  </>
}
export default function PulseHud({controls,openArcade,multiplayer}){
  const [,refresh]=useReducer(x=>x+1,0);
  const [name,setName]=useState(""),[code,setCode]=useState("");
  const launcher=React.useRef();
  launcher.current=mode=>{if(mode==="bow")openArcade("bow");else if(controls.current.pulse)controls.current.pulse.shooting=true};
  useEffect(()=>{
    const remove=inputHandlers(controls.current,mode=>launcher.current(mode));
    let last,at=0;
    const id=setInterval(()=>{
      const p=controls.current.pulse;
      if(p)network(p);
      if(last!==p || p && performance.now()>at){refresh();at=performance.now()+45}
      last=p;
    },25);
    return ()=>{remove();clearInterval(id)};
  },[controls]);
  const p=controls.current.pulse;
  if(!p)return null;
  const {mode,near,station,room,game:g,seat}=p;
  const kind=kinds[station],watch=mode==="watch",race=kind==="race",hockey=kind==="hockey";
  const names=room?.names || (watch?p.stations[station]?.names:null) || ["You","CPU"];
  const player=name.trim()||multiplayer.session.name||"Player";
  function button(action,text,disabled=false,primary=false){
    return <button data-action={action} className={primary?"primary":""} disabled={p.pending||disabled}
      onClick={()=>command(p,action==="bumper"?"create":action,{name:player,code:code.trim(),open:action==="bumper" || race&&action==="practice"})}>{text}</button>
  }
  const lobby=room&&!g;
  const busy=p.stations[station];
  return <div className="pulse-hud bowl-hud" data-mode={mode} data-near={near} data-kind={kind} data-car-z={g?.cars?.[seat]?.z}
    data-x={p.x} data-z={p.z} data-score={g?.scores?.join(":")??g?.order?.join(":")}
    data-phase={g?.done?"done":g?"running":lobby?"lobby":mode} data-lap={g?.cars?.[seat]?.lap}
    data-ready={room?.ready.filter(Boolean).length} data-done={!!g?.done} data-countdown={g?.countdown} data-code={room?.code}>
    {mode==="walk"?<div className="tide-foot">
      {p.error && <span role="alert">{p.error}</span>}
      {p.range?<button className="primary" onClick={()=>launcher.current(p.range)}>E / {p.range==="bow"?"Pine Pass Archery":"Neon Grid Shooting"}</button>:near>=0?<button className="primary" onClick={()=>setup(p)}>E · {titles[near]} / {p.status[near]}</button>:
        <span>← Hockey　 ↑ Dash Cars　 Hoops →</span>}
      {p.shooting?<div className="tide-row">
        <button onClick={()=>{p.shooting=false;openArcade("bots")}}>Shoot bots</button>
        <button disabled={multiplayer.session.status!=="online"} onClick={()=>{p.shooting=false;openArcade("friends")}}>{multiplayer.session.status==="online"?"Shoot with friends":"Join Street chat first"}</button>
        <button onClick={()=>p.shooting=false}>Close</button></div>:null}
      <div className="tide-row"><button onClick={()=>openArcade("bow")}>Archery</button>
      <button onClick={()=>p.shooting=!p.shooting}>Shooting</button>
      <button onClick={()=>openArcade()}>Classic games</button><button onClick={()=>p.exit=true}>Back to mall</button></div>
    </div>:mode==="setup"||lobby?<section className="tide-menu pulse-menu">
      <small>PULSE　/　{lobby?"PRIVATE ROOM":"CHECK IN"}</small>
      <strong>{titles[station]}</strong>
      {race&&(!lobby||room.open)&&<div>Bumper cars · Drive anywhere and ram other cars for hits. No lap limit.</div>}
      {(!race||!lobby||!room.open)&&<div>{rules[kind]}</div>}
      {race && <Cars p={p}/>}
      {lobby?<><div>Share your code　<strong>{room.code}</strong></div>
        {names.map((n,i)=><div key={i} style={{color:race?carColors[room.colors[i]]:undefined}}>
          {n} {i===seat?"(you)":""} · {!room.connected[i]?"Reconnecting":room.ready[i]?"Ready":"Waiting"}</div>)}
        <div className="tide-row">{button("ready",room.ready[seat]?"Unready":"Ready",false,true)}
          {!seat&&button("start","Start",names.length<2||!room.ready.every(Boolean)||room.paused)}</div>
      </>:<>
        {!busy?<div className="tide-row">
          {button("practice",race?"Bumpers vs bots":"Practice",false,true)}
          {hockey?button("cpu","Play vs CPU"):button("solo",race?"Time trial":"45s Shootout")}
        </div>:<div>{p.status[station]} · {busy.names.join(", ")} {busy.game&&button("watch","Watch")}</div>}
        <div className="tide-row">
          <input placeholder="Your name" maxLength={18} value={name} onChange={e=>setName(e.target.value)}/>
          {race&&button("bumper","Bumpers with friends",!!busy)}
          {button("create",race?"Race with friends":"Play with friends",!!busy)}
        </div>
        <div className="tide-row"><input placeholder="Room code" maxLength={12} value={code} onChange={e=>setCode(e.target.value)}/>{button("join","Join",!code.trim())}</div>
      </>}
      {p.error&&<span role="alert">{p.error}</span>}
      {button("leave",lobby?"Leave room":"Back")}
    </section>:g && <>
      {!watch&&!race&&!g.done && <Pad p={p}/>}
      <div className="tide-top">
        <Score g={g} p={p} names={names}/>
        {room?.paused||p.offline&&room?<span>Reconnecting · waiting for players</span>:g.countdown>0?<strong>{Math.ceil(g.countdown)}</strong>:null}
        {p.error&&<span role="alert">{p.error}</span>}
      </div>
      <div className="tide-foot"><section className="tide-pad">
        {!watch&&!g.done && <>
          {race?<><small>W / S drive & reverse · A / D steer</small><Drive p={p}/></>:hockey?
            <small>Striker: mouse or WASD · Click or Space to serve</small>:
            <><div className="tide-row">Power <meter value={p.input.power}/> {Math.round(p.input.power*100)}%</div>
            <small>Pointer or A / D to aim · Hold and release click or Space · Tap for 60%</small></>}
        </>}
        <div className="tide-row">
          {watch?<span>Spectating</span>:(mode==="solo" || g.done&&!seat)?button("rematch",g.done?"Rematch":"Restart"):null}
          {button("leave",watch?"Stop watching":"Leave")}
        </div>
      </section></div>
    </>}
  </div>
}
