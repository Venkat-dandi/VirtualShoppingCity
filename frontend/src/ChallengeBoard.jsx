import React,{useEffect,useRef,useState} from "react";
import {roomPost} from "./roomApi.js";
import "./challengeBoard.css";

const events={free:"Free Jump",dunk:"Dunk",foam:"Foam",wall:"Wall",ninja:"Ninja",dodge:"Dodgeball",bow:"Pine Pass"};
export default function ChallengeBoard({venue,zone,score,finished,player}){
  const [expanded,expand]=useState(false),[room,show]=useState(null),[error,warn]=useState("");
  const [name,setName]=useState(""),[code,setCode]=useState(""),[busy,setBusy]=useState(false);
  const [selected,choose]=useState(null);
  const state=useRef({pending:new Map()}).current;
  const event=selected||zone||"free";
  useEffect(()=>{
    if(finished && state.room && zone){
      const old=state.pending.get(zone);
      state.pending.set(zone,old==null?score:zone==="ninja"?Math.min(old,score):Math.max(old,score));
    }
  },[finished,score,zone,state]);

  function leave(){
    const r=state.room;
    state.room=null;state.pending.clear();
    if(r)roomPost("challenges",JSON.stringify({action:"leave",venue,token:r.token,code:r.code}),3000,true).catch(()=>{});
  }
  async function send(action){
    if(state.busy)return;
    const poll=action==="poll",current=state.room;
    if(poll&&!current)return;
    state.busy=true;
    if(!poll)setBusy(true);
    const [court,value]=state.pending.entries().next().value||[];
    try{
      const d=await roomPost("challenges",JSON.stringify({action,venue,name:name.trim()||player,
        code:current?.code||code.trim().toUpperCase(),token:current?.token,zone:court,score:value}));
      if(current!==state.room)return;
      if(d.error){
        if(poll){leave();show(null)}
        warn(d.error);return;
      }
      state.room=d;
      if(state.closed){leave();return}
      if(state.pending.get(court)===value)state.pending.delete(court);
      show(d);warn("");
    }catch(e){warn(e.message)}
    finally{state.busy=false;if(!poll)setBusy(false)}
  }
  useEffect(()=>{
    state.closed=false;
    const id=setInterval(()=>send("poll"),900);
    return ()=>{state.closed=true;clearInterval(id);leave()};
  },[state]);
  const players=room?.players.slice().sort((a,b)=>{
    const x=a.scores[event],y=b.scores[event];
    return x==null?+(y!=null):y==null?-1:event==="ninja"?x-y:y-x;
  });
  return <div className={"challenge-board "+venue} onKeyDown={e=>{if(e.target.tagName==="INPUT")e.stopPropagation()}}>
    <button onClick={()=>expand(!expanded)} aria-expanded={expanded}>{room?"Friends · "+room.code:"Challenge friends"} {expanded?"−":"+"}</button>
    {expanded&&<div>
      {!room?<><small>Share a private board for up to 8 players. Finish a round to post your best.</small>
        <input maxLength={18} placeholder={player||"Name"} value={name} onChange={e=>setName(e.target.value)}/>
        <button disabled={busy} onClick={()=>send("create")}>Host</button>
        <input maxLength={8} placeholder="Room code" value={code} onChange={e=>setCode(e.target.value)}/>
        <button disabled={busy||!code.trim()} onClick={()=>send("join")}>Join</button>
      </>:<>
        <small>Share {room.code} · Session bests</small>
        {venue==="park"&&<select value={selected||""} onChange={e=>choose(e.target.value)}>
          <option value="">Follow court · {events[event]}</option>
          {Object.keys(events).filter(k=>k!=="bow").map(k=><option value={k} key={k}>{events[k]}</option>)}
        </select>}
        {players.map((p,i)=><div key={i}>{p.name}{p.you?" (you)":""}　<b>{p.scores[event]==null?"—":p.scores[event]+(event==="ninja"?"s":"")}</b></div>)}
        <button onClick={()=>{leave();show(null);warn("")}}>Leave board</button>
      </>}
      {error&&<small role="alert">{error}</small>}
    </div>}
  </div>;
}
