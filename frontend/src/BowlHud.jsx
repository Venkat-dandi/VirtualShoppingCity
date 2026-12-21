import TideMedia from "./TideMedia.jsx";
import React,{useEffect,useReducer,useState} from "react";
import {ballColors,laneCount} from "./bowlLayout.js";
import {scorecard,fullRack} from "./bowlRules.js";
import {busy,readyToRoll,command,openLane,setRack,layouts} from "./bowling.js";
import "./bowling.css";

const angles=["Director","Chase","Deck","Fixed"];
const ranges=[["start","Position",-.45,.45],["aim","Aim",-1,1],["power","Power",0,1],["spin","Hook",-1,1]];
function Card({match}){
  const rows=match.players.map(p=>({...scorecard(p.rolls),name:p.name}));
  const top=Math.max(...rows.map(r=>r.score)),winners=rows.filter(r=>r.score===top);
  return <div className="tide-card">
    {match.finished && <h2>{winners.length>1?"Tie · "+winners.map(r=>r.name).join(" & "):winners[0].name+" wins"} · {top}</h2>}
    <table><thead><tr><th>Bowler</th>{rows[0].frames.map((_,i)=><th key={i}>{i+1}</th>)}<th>Total</th></tr></thead>
    <tbody>{rows.map((p,i)=><tr key={i} className={match.turn===i&&!match.finished?"up":""}>
      <th>{p.name}<small>{p.finished?"Final":"F"+p.frame+" · "+p.delivery}</small></th>
      {p.frames.map((f,j)=><td key={j}><small>{f.marks.join(" ")||" "}</small>{f.total??"·"}</td>)}
      <th>{p.score}</th></tr>)}</tbody></table>
  </div>;
}
function PinMap({rack}){
  return <svg viewBox="0 0 80 74" width="70" height="65" aria-label={"Standing pins "+rack.join(", ")}>
    {fullRack.map(n=>{
      const row=n<2?0:n<4?1:n<7?2:3;
      return <g key={n} transform={`translate(${40+(n-1-row*(row+1)/2-row/2)*19} ${64-18*row})`}>
        <circle r="8" fill={rack.includes(n)?"#a8fff4":"#374651"}/>
        <text y="3.6" fontSize="10" fill="#091c28" textAnchor="middle">{n}</text>
      </g>
    })}
  </svg>;
}
function Terminal({b}){
  const [names,setNames]=useState([""]),[code,setCode]=useState("");
  const players=names.map((n,i)=>n.trim()||"Player "+(i+1));
  const disabled=b.pending||!!b.lanes[b.lane];
  return <section className="tide-menu">
    <strong>TIDE LANES　 /　 CHECK IN</strong>
    <div className="tide-row">{Array.from({length:laneCount},(_,i)=><button key={i} disabled={b.pending} aria-pressed={i===b.lane} onClick={()=>b.lane=i}>
      0{i+1}<small>{b.lanes[i]?"Busy":"Free"}</small></button>)}</div>
    <div className="tide-row">{names.map((name,i)=><input key={i} maxLength={18} placeholder={"Player "+(i+1)} value={name} onChange={e=>setNames(names.map((n,j)=>i===j?e.target.value:n))}/>)}
      {names.length<4&&<button onClick={()=>setNames([...names,""])}>+ Player</button>}
      {names.length>1&&<button onClick={()=>setNames(names.slice(0,-1))}>−</button>}</div>
    <div className="tide-row"><button className="primary" disabled={disabled} onClick={()=>command(b,"practice",{names:players})}>Practice</button>
      <button disabled={disabled} onClick={()=>command(b,"local",{names:players})}>Local match</button>
      <button disabled={disabled} onClick={()=>command(b,"create",{name:players[0]})}>Host room</button></div>
    <div className="tide-row"><input placeholder="Room code" value={code} maxLength={8} onChange={e=>setCode(e.target.value)}/>
      <button disabled={!code.trim()||b.pending} onClick={()=>command(b,"join",{name:players[0],code})}>Join room</button></div>
    <small>One device · 1–4 players　 /　 Friends · 2–4 devices</small>
  </section>
}
function Lobby({b}){
  const {code,names,ready,connected,seat}=b.room;
  return <section className="tide-menu"><strong>PRIVATE ROOM　 /　 {code}</strong>
    <p>Share this code with friends. Join from any lane terminal.</p>
    {names.map((n,i)=><div key={i}>Seat {i+1} · {n} {i===seat?"(you)":""}　{!connected[i]?"Away":ready[i]?"✓ Ready":"Waiting"}</div>)}
    {seat===0?<button className="primary" disabled={b.pending||names.length<2||!ready.every(Boolean)||!connected.every(Boolean)} onClick={()=>command(b,"start")}>Start match</button>:
      <button className="primary" disabled={b.pending} onClick={()=>command(b,"ready")}>{ready[seat]?"Unready":"Ready"}</button>}
  </section>
}
function Delivery({b}){
  const s=b.shot;
  return <section className="tide-pad">
    <div className="tide-row">
      {Object.keys(ballColors).map(w=><button key={w} style={{"--ball":ballColors[w]}} className="tide-ball" aria-pressed={s.weight===+w} onClick={()=>s.weight=+w}>{w} lb</button>)}
      <button aria-pressed={b.assist} onClick={()=>b.assist=!b.assist} title="Aim guide and wider release window">Assist</button>
      {b.mode==="practice"&&<>
        <button aria-pressed={s.bumpers} onClick={()=>s.bumpers=!s.bumpers}>Bumpers</button>
        <select aria-label="Practice rack" value={b.layout} onChange={e=>setRack(b,e.target.value)}>{Object.keys(layouts).map(k=><option key={k}>{k}</option>)}</select>
        <button onClick={()=>setRack(b,b.layout)}>Reset rack</button>
      </>}
    </div>
    <div className="tide-row">{ranges.map(([id,label,min,max])=><label key={id}>{label} <b>{Math.round(s[id]*100)}{id==="start"||id==="aim"?" cm":"%"}</b>
      <input aria-label={label} type="range" min={min} max={max} step=".01" value={s[id]} onChange={e=>s[id]=+e.target.value}/></label>)}
      <button className="primary" title="Space to roll" onClick={()=>{b.charge=null;command(b,"roll")}}>Roll</button>
    </div>
    {b.charge!=null?<progress max="1" value={power(b)}/>:<small>Tap Space to roll · Hold and release for power · V changes view</small>}
  </section>
}
function power(b){
  const n=(performance.now()-b.charge)/1100;
  const value=1-Math.abs(n%2-1);
  return b.assist && value>.88 ? 1 : Math.max(.05,value);
}
export default function BowlHud({controls,multiplayer}){
  const [,refresh]=useReducer(n=>n+1,0);
  useEffect(()=>{
    let active=false;
    const id=setInterval(()=>{
      const b=controls.current.bowling;
      if(b||active)refresh();
      active=!!b;
    },65);
    function keyboard(e){
      const b=controls.current.bowling;
      if(!b||b.watch||controls.current.paused||b.mode==="walk"||e.target.closest?.("input:not([type=range]),textarea,select,[contenteditable=true]"))return;
      if(e.code==="Escape"&&b.mode==="setup")command(b,"leave");
      if(e.code==="Space"){e.preventDefault();if(!e.repeat&&readyToRoll(b))b.charge=performance.now()}
      if(e.code==="KeyV"&&!e.repeat)b.angle=angles[(angles.indexOf(b.angle)+1)%angles.length];
    }
    function release(e){
      const b=controls.current.bowling;
      if(b?.charge==null || (e.type!=="blur" && e.code!=="Space"))return;
      if(e.type!=="blur" && !controls.current.paused && readyToRoll(b)){
        if(performance.now()-b.charge>(b.assist?300:180))b.shot.power=power(b);
        command(b,"roll");
      }
      b.charge=null;
    }
    window.addEventListener("keydown",keyboard);
    window.addEventListener("keyup",release);
    window.addEventListener("blur",release);
    return ()=>{clearInterval(id);window.removeEventListener("keydown",keyboard);window.removeEventListener("keyup",release);window.removeEventListener("blur",release)};
  },[controls]);
  const b=controls.current.bowling;
  if(!b||controls.current.paused)return null;
  const {match:m,mode,room,last}=b;
  const cur=m?.players[m.turn],card=cur&&scorecard(cur.rolls);
  const rolling=b.replays[b.lane],lobby=room&&!m;
  const status=mode==="practice"?`Practice · ${b.throws} rolls · ${b.total} pins`:
    m?.finished?"Final standings":cur?`${cur.name} · Frame ${card.frame} / 10 · Ball ${card.delivery}`:"Tide Lanes";
  return <><TideMedia b={b} controls={controls} multiplayer={multiplayer}/><div hidden={!!b.watch} className="bowl-hud" data-mode={mode} data-x={b.x} data-z={b.z} data-turn={m?.turn} data-seat={room?.seat} data-code={room?.code??""}
    data-seq={m?.seq??b.throws} data-rolls={JSON.stringify(m?.players.map(p=>p.rolls))} data-busy={busy(b)}>
    {mode==="walk"?<div className="tide-foot">{b.near>=0?<button onClick={()=>openLane(b,b.near)}>E　 Lane 0{b.near+1} · Check in</button>:<span>Walk to a numbered terminal　 /　 Exit behind the seats</span>}</div>:<>
      <div className="tide-top">
        <div className="tide-row"><strong>0{b.lane+1}</strong><b>{status}</b>
          {mode!=="setup"&&<button title="Switch camera (V)" onClick={()=>b.angle=angles[(angles.indexOf(b.angle)+1)%angles.length]}>◉ {b.angle}</button>}
          {m&&!m.finished&&<button onClick={()=>b.card=!b.card}>Scorecard</button>}
          <button disabled={b.pending} onClick={()=>command(b,"leave")}>Leave lane</button>
        </div>
        {m&&(m.finished||b.card)&&<Card match={m}/>}
        {b.error&&<span role="alert">{b.error}</span>}
        {b.offline&&<small>{room?"Reconnecting…":"Offline · local play only"}</small>}
        {room?.connected.includes(false)&&<small>Paused · waiting for a friend to reconnect</small>}
      </div>
      <div className="tide-foot">
        {mode==="setup"?<Terminal b={b}/>:lobby?<Lobby b={b}/>:<>
          {last?.next&&!m?.finished&&<span>Pass to {last.next}</span>}
          {(!rolling||last)&&<div className="tide-readout"><PinMap rack={last?.standing??b.rack}/>
            <div>{last?(last.gutter?"Gutter":last.count===10?"Strike!":!last.standing.length&&m?"Spare!":last.count+" pins down"):"Ready to bowl"}
            <small>{rolling?"Pinsetter cycling":room&&room.seat!==m.turn?"Watching · Seat "+(room.seat+1):m?.finished?"Game over":b.rack.length+" standing · "+(b.rack.length===10?"Full rack":"Spare shot")}</small></div></div>}
          {m?.finished&&(!room||room.seat===0)&&<button className="primary" onClick={()=>command(b,"rematch")}>Rematch</button>}
          {readyToRoll(b)&&<Delivery b={b}/>}
        </>}
      </div>
    </>}
  </div></>
}
