import React, {useState} from "react";
import {clues,cluePlace,newHunt,submitFind} from "./shoppingHunt.js";

export function useShoppingHunt(multiplayer,poseRef) {
  const [solo,setSolo]=useState(null), [message,setMessage]=useState("");
  const team=multiplayer.session.hunt;
  const inTeam=team?.members.includes(multiplayer.session.id);
  const hunt=solo ?? (inTeam ? team : null);
  async function act(type, fields={}) {
    setMessage("");
    if(type==="solo"){setSolo(newHunt(Date.now()));return;}
    if(type==="leave" && solo){setSolo(null);return;}
    if(type==="check" && solo){
      const next={...solo,finds:[...solo.finds]};
      const error=submitFind(next,{name:"You"},poseRef.current,{...fields,round:solo.round,step:solo.finds.length});
      setMessage(error || "Clue solved!");
      if(!error)setSolo(next);
      return;
    }
    const error=await multiplayer.sendHunt({type,round:team?.round,step:team?.finds.length,...fields});
    setMessage(error || (type==="check"?"Clue solved!":""));
  }
  return {hunt,clue:clues[hunt?.finds.length],team,online:multiplayer.session.status==="online",act,message};
}

export function HuntCard({game,pin}){
  const {hunt,clue,act}=game;
  return <div className="hunt-card">
    <strong>Shopping scavenger hunt</strong>
    {!hunt ? <>
      <p>Follow three clues and inspect a find in each shop.</p>
      <button onClick={()=>act("solo")}>Start solo hunt</button>
      {game.online && <button onClick={()=>act("join")}>{game.team?.members.length?"Join street hunt":"Start street hunt"}</button>}
    </> : <>
      {clue ? <><p><b>Clue {hunt.finds.length+1} of {clues.length}</b> · {clue.text}</p>
        <button onClick={()=>pin(cluePlace(hunt.finds.length))}>Pin clue shop</button></> : <p role="status"><b>Hunt complete!</b> All three finds collected.</p>}
      {hunt.finds.length>0 && <ol>{hunt.finds.map((find,i)=><li key={find.product}>{cluePlace(i).name} · {find.name}</li>)}</ol>}
      <button onClick={()=>act("leave")}>{clue?"Leave hunt":"Finish hunt"}</button>
    </>}
    {game.message && <p role="status">{game.message}</p>}
  </div>;
}
