import React, { useEffect, useRef, useState } from "react";

import street from "./art/street.jpg";
import door from "./art/door.jpg";
import shelf from "./art/shelf.jpg";
import CoffeeCard from "./CoffeeCard.jsx";
import "./style.css";

const views = [
  { name: "Market Street", image: street, alt: "A figure faces the teal café across the pavement.", action: "Approach café", hint: "Walk to the striped awnings.", key: "W", point: [52, 61] },
  { name: "Café entrance", image: door, alt: "The avatar stands at the open doorway between two striped awnings.", action: "Enter café", hint: "Step through the open door.", key: "E", point: [51, 56] },
  { name: "Coffee shelf", image: shelf, alt: "The shopper faces rows of coffee bags on an oak shelf.", action: "Inspect coffee", hint: "Select a coffee bag to see its details.", key: "E", point: [74, 33] }
];

export default function Walkthrough() {
  const [step, setStep] = useState(0);
  const [inspect, setInspect] = useState(false);
  const dialog = useRef(null);
  const hotspot = useRef(null);
  const previousStep = useRef(step);
  const opener = useRef(null);
  const scene = views[step];

  function advance() {
    if (step === views.length - 1) {
      opener.current = document.activeElement;
      setInspect(true);
    }
    else setStep(step + 1);
  }
  function back() { setStep(Math.max(0, step - 1)); }

  useEffect(() => {
    if (previousStep.current !== step) {
      hotspot.current?.focus({preventScroll: true});
      previousStep.current = step;
    }
  }, [step]);
  useEffect(() => {
    if (inspect && !dialog.current.open) dialog.current.showModal();
  }, [inspect]);
  useEffect(() => {
    function handleKey(event) {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || dialog.current.open) return;
      const key = event.key.toUpperCase();
      if (key === scene.key || (step === 0 && key === "ARROWUP")) {
        event.preventDefault();
        advance();
      } else if (key === "ESCAPE" && step > 0) {
        event.preventDefault();
        back();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [step, scene]);

  return <main>
    <header><span className="brand">Alder <i>&amp;</i> Ash</span><span className="header-note">Café walkthrough</span></header>
    <section className="viewport" aria-label={scene.name}>
      <div className={'frame frame-' + step} key={step}>
        <img src={scene.image} alt={scene.alt} />
        <button ref={hotspot} className="hotspot" style={{left: scene.point[0]+'%', top: scene.point[1]+'%'}} onClick={advance}>
          <span className="pin" aria-hidden="true">+</span>{scene.action}
        </button>
      </div>
    </section>
    <footer>
      <div aria-live="polite" aria-atomic="true"><h1>{scene.name}</h1><p>{scene.hint}</p></div>
      <nav aria-label="Walkthrough controls">
        {step > 0 && <button className="back" onClick={back}>{step === 2 ? "Leave café" : "Back to street"}</button>}
        <button className="primary" onClick={advance}><kbd>{scene.key}</kbd>{scene.action}</button>
      </nav>
    </footer>
    <dialog ref={dialog} aria-labelledby="product-name" onClose={() => {setInspect(false);
      const trigger = opener.current;
      (trigger?.isConnected && trigger !== document.body ? trigger : hotspot.current)?.focus();}}>
      <CoffeeCard onClose={() => dialog.current.close()}/>
    </dialog>
  </main>;
}




