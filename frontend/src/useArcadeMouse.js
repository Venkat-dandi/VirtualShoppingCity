import {useEffect,useState} from "react";

export function captureMouse(el){
  if(!el || document.pointerLockElement || !el.requestPointerLock)return;
  try{el.requestPointerLock()?.catch(()=>{});}catch{/* M or another click can retry. */}
}

export function useArcadeMouse(ref,enabled,kind){
  const [locked,setLocked]=useState(false);
  const [gain,setGain]=useState(()=>{
    try{return Math.min(200,Math.max(30,Number(localStorage.getItem(kind+"-mouse"))||100))}
    catch{return 100}
  });
  useEffect(()=>{
    const el=ref.current;
    if(!enabled || !el)return;
    const sync=()=>setLocked(document.pointerLockElement===el);
    function key(e){
      if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.("input,textarea,[contenteditable=true]"))return;
      if(!["KeyM","BracketLeft","BracketRight"].includes(e.code))return;
      e.preventDefault();e.stopImmediatePropagation();
      if(e.code==="KeyM"){
        if(e.repeat)return;
        if(document.pointerLockElement===el)document.exitPointerLock();
        else captureMouse(el);
      }else setGain(n=>Math.min(200,Math.max(30,n+(e.code==="BracketLeft"?-10:10))));
    }
    window.addEventListener("keydown",key,true);
    document.addEventListener("pointerlockchange",sync);
    sync();
    if(!window.matchMedia("(pointer: coarse)").matches)captureMouse(el);
    return ()=>{
      document.removeEventListener("pointerlockchange",sync);
      window.removeEventListener("keydown",key,true);
      if(document.pointerLockElement===el)document.exitPointerLock();
    };
  },[ref,enabled]);
  useEffect(()=>{try{localStorage.setItem(kind+"-mouse",String(gain))}catch{}},[kind,gain]);
  return {locked,gain};
}
