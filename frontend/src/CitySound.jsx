import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createCitySound, getSoundMix, setSoundMix, subscribeSoundMix } from "./citySound.js";
import "./citySound.css";

export default function CitySound({poseRef, paused, listening, voiceActive}) {
  const [open,setOpen]=useState(false), [enabled,setEnabled]=useState(false);
  const [error,setError]=useState("");
  const mix=useSyncExternalStore(subscribeSoundMix,getSoundMix);
  const engine=useRef(null), root=useRef(null), trigger=useRef(null);
  const live=useRef({paused,listening,voiceActive});
  live.current={paused,listening,voiceActive};

  function enable(on) {
    setError("");
    if (!on) {
      const sound=engine.current;
      engine.current=null;
      sound?.close().catch(()=>{});
      setEnabled(false);
      return;
    }
    try {
      const sound=createCitySound();
      engine.current=sound;
      // Request activation within the user gesture, including on touch browsers.
      sound.resume().catch(()=>{
        if (engine.current!==sound) return;
        enable(false);
        setError("Audio could not start. Try enabling it again.");
      });
      setEnabled(true);
    } catch { setError("City sounds are unavailable in this browser."); }
  }

  useEffect(()=>()=>{
    const sound=engine.current;
    engine.current=null;
    sound?.close().catch(()=>{});
  },[]);
  useEffect(()=>{
    if (!enabled || !engine.current) return;
    const sound=engine.current;
    function sync() {
      if (document.hidden || !document.hasFocus() || paused || mix.muted || mix.volume===0) {
        sound.suspend().catch(()=>{});
      } else {
        sound.resume().catch(()=>{});
      }
    }
    sync();
    document.addEventListener("visibilitychange",sync);
    window.addEventListener("blur",sync);
    window.addEventListener("focus",sync);
    const tick=setInterval(()=>{
      if (!document.hidden && document.hasFocus() && !live.current.paused && !getSoundMix().muted) {
        sound.update(poseRef.current, live.current.listening, live.current.voiceActive);
      }
    },60);
    return ()=>{
      clearInterval(tick);
      document.removeEventListener("visibilitychange",sync);
      window.removeEventListener("blur",sync);
      window.removeEventListener("focus",sync);
    };
  },[enabled,paused,mix.muted,mix.volume,poseRef]);
  useEffect(()=>{
    if (!open) return;
    function outside(event){if(!root.current?.contains(event.target))setOpen(false);}
    document.addEventListener("pointerdown",outside,true);
    return ()=>document.removeEventListener("pointerdown",outside,true);
  },[open]);
  return <aside ref={root} className="city-sound" aria-label="Sound settings"
    onKeyDown={e=>{
      if (!open) return;
      e.stopPropagation();
      if (e.key==="Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
    <button className="city-sound-trigger" type="button" ref={trigger} aria-expanded={open} aria-controls="city-audio-options"
      onClick={()=>{
        if (document.pointerLockElement) document.exitPointerLock();
        setOpen(v=>!v);
      }} aria-label="Sound" title="Sound">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3z"/>
        <path d={mix.muted ? "m16 10 5 5m0-5-5 5" : "M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"}/>
      </svg>
    </button>
    {open && <div className="city-audio-options" id="city-audio-options">
      <label><input type="checkbox" id="city-ambience" checked={enabled} onChange={e=>enable(e.target.checked)}/> City sounds</label>
      <label><input type="checkbox" id="city-mute" checked={mix.muted} onChange={e=>setSoundMix({muted:e.target.checked})}/> Mute all sounds</label>
      <label className="city-audio-volume" htmlFor="city-volume">Volume <span>{Math.round(mix.volume*100)}%</span></label>
      <input id="city-volume" type="range" min="0" max="100" value={Math.round(mix.volume*100)}
        onChange={e=>setSoundMix({volume:Number(e.target.value)/100})}/>
      <label className="city-audio-volume" htmlFor="city-atmosphere">Ambience <span>{Math.round(mix.ambience*100)}%</span></label>
      <input id="city-atmosphere" type="range" min="0" max="100" value={Math.round(mix.ambience*100)}
        onChange={e=>setSoundMix({ambience:Number(e.target.value)/100})}/>
      {error && <p role="status">{error}</p>}
    </div>}
  </aside>;
}
