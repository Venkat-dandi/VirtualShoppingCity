import React, { useState } from "react";
import { products } from "./catalog.js";
import { budget, choose, coffees, cost, foods, groceries, ready } from "./breakfast.js";
import "./breakfast.css";

export function Dish({id}) {
  return <span className={"dish-art dish-" + foods.indexOf(id)} aria-hidden="true"/>;
}

export function PackIcon() {
  return <svg viewBox="0 0 32 36" width="24" height="27" fill="none" aria-hidden="true">
    <path d="M11 8V6a5 5 0 0 1 10 0v2" stroke="#49392d" strokeWidth="3"/>
    <rect x="3" y="6" width="26" height="28" rx="8" fill="#426751" stroke="#263f34" strokeWidth="2"/>
    <path d="M5 12q11 8 22 0" stroke="#cda978" strokeWidth="3"/>
    <rect x="7" y="21" width="18" height="9" rx="3" fill="#cf9861"/>
    <path d="M10 23h12" stroke="#725137" strokeWidth="2"/>
  </svg>;
}

export function nextStop(outing) {
  if (outing.phase === "new") return "Meet the barista at the café counter.";
  if (outing.phase === "served") return "Breakfast is served outside Alder & Ash.";
  if (!outing.packed.some(id => coffees.includes(id))) return "Choose coffee at the café counter.";
  if (!ready(outing.packed)) return "Cross to Orchard Market for bread or apples.";
  return "Unpack at the round table outside the café.";
}

export function Breakfast({outing, setOuting, station, onClose}) {
  const [lastPack, setLastPack] = useState(null);
  const {phase, packed} = outing;
  const spent = cost(packed);
  const shopping = phase === "shopping";
  const menu = station === "barista" ? coffees : station === "orchard" ? groceries : [];
  function pack(id) {
    const next = choose(packed, id);
    if (next === packed) return;
    if (next.includes(id)) setLastPack({id, key: (lastPack?.key ?? 0) + 1});
    else setLastPack(null);
    setOuting({phase, packed: next});
  }
  return <div className="breakfast">
    {phase === "new" && <>
      <div className="breakfast-cover"><Dish id="house-blend"/><Dish id="sourdough-loaf"/></div>
      <p>Pick a coffee for two, cross the street for bread or fruit, then set the table outside Alder &amp; Ash.</p>
      <strong>Breakfast allowance · ₹900</strong>
      {station === "barista" ? <div className="shop-actions"><button className="primary" onClick={() => setOuting({phase:"shopping", packed:[]})}>Take the breakfast list</button></div> : <p>{nextStop(outing)}</p>}
    </>}
    {shopping && <>
      <div className="pack-ledger"><PackIcon/><strong>Breakfast pocket</strong><span>₹{budget-spent} left</span></div>
      <p className="breakfast-ledger-note">₹{spent} packed of ₹900</p>
      {station === "barista" && <blockquote>“I’d brew the House Blend with sourdough. Its toasted almond notes go beautifully with the crust, and you’ll have enough for apples too.”<cite>Barista · Alder &amp; Ash</cite></blockquote>}
      {station === "orchard" && <p>Choose bread, fruit, or both to share.</p>}
      {menu.length > 0 && <div className="dish-menu">{menu.map(id => {
        const selected = packed.includes(id);
        const blocked = !selected && choose(packed, id) === packed;
        return <article key={id}><Dish id={id}/><div><strong>{products[id].name}</strong><small>{products[id].size} · ₹{products[id].price}</small>
          <button disabled={blocked} aria-pressed={selected} onClick={() => pack(id)}>{selected ? "Remove from pocket" : blocked ? "Over budget" : coffees.includes(id) && packed.some(p => coffees.includes(p)) ? "Swap coffee" : "Pack it"}</button></div></article>;
      })}</div>}
      {lastPack && <div className="pack-animation" key={lastPack.key} aria-hidden="true"><Dish id={lastPack.id}/><PackIcon/></div>}
      <p role="status">{packed.length ? "Packed: " + packed.map(id=>products[id].name).join(", ") : "Your breakfast pocket is empty."}</p>
      {station === "pocket" && packed.map(id=><button className="pocket-remove" key={id} onClick={()=>pack(id)}>Remove {products[id].name}</button>)}
      <p>{nextStop(outing)}</p>
      {station === "table" && ready(packed) && <button className="primary" onClick={()=>{setOuting({phase:"served", packed}); onClose();}}>Unpack breakfast for two</button>}
    </>}
    {phase === "served" && <>
      <div className="served-menu">{packed.map(id=><Dish id={id} key={id}/>)}</div>
      <p>Two places set with {packed.map(id=>products[id].name).join(", ")}.</p>
      <strong>₹{spent} spent · ₹{budget-spent} left</strong>
      {station === "table" && <div className="shop-actions"><button className="shop-secondary" onClick={()=>{setOuting({phase:"new",packed:[]}); onClose();}}>Clear table for another outing</button></div>}
    </>}
  </div>;
}
