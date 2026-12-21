import React, {useEffect, useRef, useState} from "react";
import "./cityTools.css";

const paths = {
  arcade:"M8 6h8q4 0 5 6l1 5q0 4-4 2l-3-3H9l-3 3q-4 2-4-2l1-5q1-6 5-6ZM6 11h4m-2-2v4m7-1h.1m2-2h.1",
  ball:"M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2v20M5 5q7 7 0 14M19 5q-7 7 0 14",
  dap:"M2 9h3l3-3h4l4 4-3 3-3-2m-8 5h3l5 4 3-2m9-9h-3l-3-3h-3m9 10h-3l-4 3-5-4",
  seat:"M5 12V5h14v7M3 12h18v4H3zM6 16v4m12-4v4",
  music:"M10 17V5l10-2v12M10 17a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0m10-2a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0M10 9l10-2",
  inspect:"M2 12Q12-3 22 12 12 27 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  shop:"M3 10v10h18V10M2 9l2-6h16l2 6a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0M9 20v-6h6v6M7 9l1-6m4 6V3m5 6-1-6",
  bag:"M9 5a3 3 0 0 1 6 0M4 12a8 7 0 0 1 16 0v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 21v-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6M8 16h8M11 9h2",
  settings:"M3 6h3m4 0h11M3 12h11m4 0h3M3 18h3m4 0h11M6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  close:"M6 6l12 12M6 18 18 6",
  pin:"M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM9.5 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
  day:"M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M19 5l-1.4 1.4M5 19l1.4-1.4M19 19l-1.4-1.4",
  evening:"M2 16h20M5 20h14M6 16a6 6 0 0 1 12 0M12 4v3M3 8l2 2m16-2-2 2",
  night:"M21 13a9 9 0 1 1-10-10 8 8 0 0 0 10 10ZM18 3v5m-2.5-2.5h5",
  cycle:"M3 10a9 9 0 0 1 16-4l2 3m0-5v5h-5M21 14a9 9 0 0 1-16 4l-2-3m0 5v-5h5",
  pause:"M8 5v14m8-14v14",
  coffee:"M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h2a3 3 0 0 1 0 6h-2M6 3v2m4-2v2m4-2v2",
  keys:"M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8",
  run:"M14 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0M5 11l3-4 5 1 3 4h4m-7-4-3 6 5 2v5M3 19h4l3-5"
};

export function HudIcon({name}) {
  return <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}

export function ContextAction({icon,label,shortcut,...props}) {
  return <button type="button" className={"context-action "+icon} aria-label={label}
    aria-keyshortcuts={shortcut} {...props}>
    <HudIcon name={icon}/>
    <span aria-hidden="true">{label}{shortcut && <kbd>{shortcut}</kbd>}</span>
  </button>;
}

export default function CityTools({openArcade,riding,cartButton,shopOnline,openCart,count,outing,openOuting,timeOfDay,setTimeOfDay,presets,sound,children}) {
  const [open,setOpen]=useState(false);
  const [help,setHelp]=useState(false);
  const root=useRef(null), toggle=useRef(null);
  const cycle=timeOfDay==="auto" ? "Hold lighting" : timeOfDay==="hold" ? "Resume cycle" : "Start cycle";
  const quest="Breakfast for two · " + (outing.phase==="new" ? "Café outing" : outing.phase==="served" ? "Served" : "My list");
  useEffect(()=>{
    if(!open)return;
    function outside(event){
      if(!root.current?.contains(event.target))setOpen(false);
    }
    document.addEventListener("pointerdown",outside,true);
    document.addEventListener("focusin",outside);
    return ()=>{
      document.removeEventListener("pointerdown",outside,true);
      document.removeEventListener("focusin",outside);
    };
  },[open]);
  return <div className="city-tools" ref={root} onKeyDown={event=>{
    if(event.key==="Escape" && open){
      event.stopPropagation();
      setOpen(false);
      toggle.current.focus();
    }
  }}>
    {!riding && <>
      <button className="tool-orb" data-tip="Shop online" aria-label="Shop online" aria-haspopup="dialog"
        onClick={event=>{setOpen(false);shopOnline(event);}}><HudIcon name="shop"/></button>
      <button className="tool-orb cart-trigger" ref={cartButton} data-tip="Backpack" aria-label={"Backpack, "+count+" items"} aria-haspopup="dialog"
        onClick={()=>{setOpen(false);openCart();}}><HudIcon name="bag"/><span hidden={!count} className="bag-total">{count}</span></button>
    </>}
    <button className="tool-orb" ref={toggle} data-tip={open ? undefined : "City settings"} aria-label="City settings"
      aria-expanded={open} aria-controls="city-options" onClick={()=>setOpen(!open)}><HudIcon name={open?"close":"settings"}/></button>
    <div id="city-options" hidden={!open}>
      <div className="tool-row lighting-controls" role="group" aria-label="Street lighting">
        {presets.map(mode=><button key={mode} title={mode} aria-label={mode} aria-pressed={timeOfDay===mode}
          onClick={()=>setTimeOfDay(mode)}><HudIcon name={mode}/><span className="game-sr-only">{mode[0].toUpperCase()+mode.slice(1)}</span></button>)}
        <button aria-label={cycle} title={cycle} aria-pressed={timeOfDay==="auto"} onClick={()=>setTimeOfDay(timeOfDay==="auto"?"hold":"auto")}>
          <HudIcon name={timeOfDay==="auto"?"pause":"cycle"}/><span className="game-sr-only">{cycle}</span>
        </button>
      </div>
      <div className="tool-row">
        {sound}
        {openArcade && <button title="Pulse Arcade" aria-label="Pulse Arcade" onClick={()=>{setOpen(false);openArcade();}}><HudIcon name="arcade"/></button>}
        {!riding && <button title={quest} aria-label={quest} onClick={()=>{setOpen(false);openOuting(toggle.current);}}><HudIcon name="coffee"/></button>}
        <button title="Controls" aria-label="Controls" aria-expanded={help} aria-controls="game-controls-help"
          onClick={()=>setHelp(!help)}><HudIcon name="keys"/></button>
      </div>
      <div hidden={!help}>{children}</div>
    </div>
  </div>;
}
