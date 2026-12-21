import React,{lazy,Suspense,useEffect,useState} from "react";
import "./arcade.css";

const TagArena=lazy(()=>import("./TagArena.jsx"));
const BowRange=lazy(()=>import("./BowRange.jsx"));

class GameGuard extends React.Component {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    return this.state.failed ? <button onClick={this.props.back}>Game unavailable · Return to arcade</button> : this.props.children;
  }
}

function Poster({range=false}){
  return <svg viewBox="0 0 420 178" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {range ? <>
      <path fill="#ffb475" d="M0 0h420v178H0z"/>
      <circle cx="154" cy="83" r="62" fill="#fff0aa"/>
      <path fill="#df7167" d="M0 98L94 34l82 77 75-89 97 78 72-45v123H0"/>
      <path fill="#904862" d="M0 40l114 77 101-53 111 67 94-94v141H0"/>
      <path fill="#3a3052" d="M0 106l141 39 279-50v83H0"/>
      {[15,39,62,80,100,121,144,167,368,397,420].map((x,i)=><path key={x} transform={`translate(${x} 178) scale(${1.6-i%8*.16})`} d="M-22 0L-8-26H-17L-5-46H-12L0-83L12-46H5L17-26H8L22 0" fill="#15223c"/>)}
      <g transform="translate(285 112) rotate(-12) scale(.84 1)">
        {["#49233f","#fff7cb","#283451","#36b7d0","#fa4850","#ffcc38"].map((c,i)=><circle key={c} r={[93,87,70,54,36,18][i]} fill={c}/>)}
      </g>
      <path stroke="#151c39" strokeWidth="5" d="M285 112L102 46"/>
      <path fill="#1a203c" d="M150 62l-19-22-45-16 17 22-28 8 48 15z"/>
    </> : <>
      <path fill="#251552" d="M0 0h420v178H0z"/>
      <circle cx="201" cy="99" r="81" fill="#f74b97"/>
      {Array.from({length:10},(_,i)=><path key={i} stroke="#361763" strokeWidth={i*.85} d={`M100 ${49+10*i}h200`}/>)}
      {[0,40,83,122,158,243,285,321,354,400].map((x,i)=><g key={x} transform={`translate(${x} ${13+((i*47)%88)})`}>
        <path fill="#120f35" stroke="#8551ff" d="M0 150V8L40 0v150"/>
        <path stroke="#6deafa" strokeWidth="3" d="M6 14v45m7-46v20"/>
      </g>)}
      <path fill="#171839" stroke="#38dbea" d="M0 127h420v61H0z"/>
      {Array.from({length:11},(_,i)=><path key={i} stroke="#715cd9" d={`M210 113L${i*74-160} 178`}/>)}
      <path stroke="#ff4b96" strokeWidth="5" d="M0 166L212 98"/>
      <path stroke="#64fff0" strokeWidth="5" d="M420 34L212 98"/>
      <g transform="translate(212 98)" fill="none" stroke="white" strokeWidth="3">
        <circle r="35"/><path d="M-48 0h23m50 0h23M0-48v23m0 50v23M-3 0h6"/>
      </g>
    </>}
  </svg>;
}

export default function Arcade({multiplayer,onClose,initial}){
  const [mode,setMode]=useState(typeof initial==="string"?initial:null),[sound,setSound]=useState(true);
  const online=multiplayer.session.status==="online";
  function back(){
    if(document.pointerLockElement)document.exitPointerLock();
    if(mode)setMode(null);
    else onClose();
  }
  useEffect(()=>{
    function escape(e){if(e.key==="Escape" && !e.repeat){e.preventDefault();back();}}
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  });
  return <div className="pulse-shell" role="dialog" aria-modal="true" aria-label="Pulse Arcade">
    {mode ? <GameGuard back={back}><Suspense fallback={<button onClick={back}>Loading… · Cancel</button>}>
      {mode==="bow" ? <BowRange player={multiplayer.session.name} onExit={back} soundEnabled={sound}/> :
        <TagArena mode={mode} multiplayer={multiplayer} onExit={back} soundEnabled={sound}/>}
    </Suspense></GameGuard> :
    <div className="pulse-lobby">
      <div className="pulse-nav">
        <button autoFocus onClick={back}>← City</button>
        <button aria-pressed={sound} onClick={()=>setSound(!sound)}>Arcade sound {sound?"on":"off"}</button>
      </div>
      <h1>Pulse <span>Arcade</span></h1>
      <div className="pulse-games">
        <article>
          <Poster/>
          <small>01　/　First-person laser tag</small>
          <h2>Neon Grid</h2>
          <p>Duck behind barriers and chain tags for bonus points. Top the scoreboard in 90 seconds.</p>
          <div>
            <button data-play="bots" onClick={()=>setMode("bots")}>Play bots</button>
            <button data-play="friends" disabled={!online} onClick={()=>setMode("friends")}>With friends</button>
          </div>
          <aside>{online?"Shared arena · Up to 8 street players":"Join Street chat in the city to play with friends."}</aside>
        </article>
        <article>
          <Poster range/>
          <small>02　/　Archery + friends</small>
          <h2>Pine Pass</h2>
          <p>Draw your bow, read the wind and lead moving targets. Make all nine arrows count.</p>
          <div><button data-play="bow" onClick={()=>setMode("bow")}>Enter range →</button></div>
          <aside>Hold to draw · Move to aim · Release to shoot</aside>
        </article>
      </div>
    </div>}
  </div>;
}
