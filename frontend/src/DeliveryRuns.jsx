import React,{useEffect,useRef,useState} from "react";
import {deliveryPickup,deliveryStops,deliveryTime,nearDelivery} from "./deliveryRoute.js";
import "./delivery.css";

function resultText(own,opponent){
  if(own.withdrawn)return "You withdrew";
  if(opponent?.withdrawn)return "Opponent withdrew";
  if(own.time===null || opponent?.time==null)return "";
  if(own.time===opponent.time)return "Tie";
  return own.time<opponent.time ? "You won" : opponent.name+" won";
}

export default function DeliveryRuns({poseRef,multiplayer,onTarget,hidden=false}){
  const [solo,setSolo]=useState(null),[best,setBest]=useState(null);
  const [near,setNear]=useState(false),[now,setNow]=useState(0),[message,setMessage]=useState("");
  const [busy,setBusy]=useState(false), [dismissed,setDismissed]=useState(null);
  const sending=useRef(false),clockAnchor=useRef({elapsed:0,at:0});
  const {session,deliveryAction}=multiplayer;
  const race=session.status==="online" ? session.delivery : null;
  const own=race?.id!==dismissed && race?.riders.find(r=>r.id===session.id);
  const opponent=own && race.riders.find(r=>r.id!==session.id);
  const waiting=own && race.phase==="waiting";
  const entry=own || solo;
  const running=Boolean(entry && !waiting && entry.time===null && !entry.withdrawn);
  const target=running ? deliveryStops[entry.step] : null;
  const finished=entry && !waiting && !running;
  useEffect(()=>{
    if(race)clockAnchor.current={elapsed:race.elapsed,at:performance.now()};
  },[race]);
  useEffect(()=>{
    onTarget(target);
    return ()=>onTarget(null);
  },[onTarget,target]);
  useEffect(()=>{
    function tick(){
      const samePlace=nearDelivery(poseRef.current,target ?? deliveryPickup);
      setNear(samePlace);
      if(running)setNow(performance.now());
    }
    tick();
    const timer=setInterval(tick,running?150:250);
    return ()=>clearInterval(timer);
  },[poseRef,running,target]);
  async function send(type) {
    if(sending.current)return;
    setMessage("");sending.current=true;setBusy(true);
    try {
      await deliveryAction({type,raceId:race?.id,step:own?.step});
    } catch(error){setMessage(error.message);}
    finally{sending.current=false;setBusy(false);}
  }
  function begin(){
    if(!nearDelivery(poseRef.current,deliveryPickup))return;
    setMessage("");setSolo({started:performance.now(),step:0,time:null});
  }
  function deliver(){
    if(!target || !nearDelivery(poseRef.current,target))return;
    if(own){void send("drop");return;}
    const step=solo.step+1;
    const time=step===deliveryStops.length ? performance.now()-solo.started : null;
    setSolo({...solo,step,time});
    if(time!==null)setBest(previous=>Math.min(time,previous??Infinity));
  }
  function close(){
    setMessage("");
    if(own){
      if(waiting || running){void send("leave");}
      else setDismissed(race.id);
    } else setSolo(null);
  }
  if(hidden || (!entry && !near))return null;
  const elapsed=solo && !own ? now-solo.started : clockAnchor.current.elapsed+now-clockAnchor.current.at;
  const doneTime=entry?.time!=null ? deliveryTime(entry.time) : "";
  return <section className="delivery-run" aria-label="Café coffee delivery">
    {!entry ? <>
      <strong>Café dispatch</strong>
      <div><button onClick={begin}>Deliver two coffees</button>
        {session.status==="online" && (!race || race.phase==="finished") &&
          <button disabled={busy} onClick={()=>send("open")}>Race a friend</button>}
        {race?.phase==="waiting" && <button disabled={busy} onClick={()=>send("join")}>Race {race.riders[0].name}</button>}
      </div>
    </> : <>
      <div className="delivery-title"><strong>{waiting?"Café starting line":own?"Coffee race":"Coffee run"}</strong>
        <button aria-label={finished?"Dismiss delivery result":"Leave delivery"} onClick={close} disabled={busy}>{finished?"Done":"Leave"}</button></div>
      {waiting && <span>Ask a friend in this street to meet you at café dispatch and choose your race.</span>}
      {running && <>
        <span>{entry.step+1}/2 · {target.order} for {target.name}</span>
        <small>{deliveryTime(elapsed)}{opponent ? " · "+opponent.name+" "+(opponent.withdrawn?"withdrew":opponent.step+"/2") : ""}</small>
        {near && <button disabled={busy} onClick={deliver}>Hand over coffee</button>}
      </>}
      {finished && <span role="status">{own?.withdrawn ? "Race left" : "Delivered both coffees · "+doneTime}
        {own && resultText(own,opponent) && " · "+resultText(own,opponent)}
        {own && !own.withdrawn && opponent && opponent.time===null && !opponent.withdrawn && " · Opponent still running"}
        {!own && best!==null && " · Best "+deliveryTime(best)}</span>}
    </>}
    {message && <small role="status">{message}</small>}
  </section>;
}
