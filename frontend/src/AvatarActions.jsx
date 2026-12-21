import React, {useEffect, useId, useRef, useState} from "react";
import AvatarPicker from "./AvatarPicker.jsx";
import "./avatarActions.css";

const actions = [
  {id:"jump", label:"Jump", key:"Space", icon:<>
    <circle cx="12" cy="6" r="2"/>
    <path d="m4 4 4 6h8l4-6m-8 6v5m-7 2 2-4 5 2 4 6h3"/>
  </>},
  {id:"punch", label:"Punch", key:"F", icon:<>
    <path d="M5 12V7a2 2 0 0 1 4 0v3-5a2 2 0 0 1 4 0v5-4a2 2 0 0 1 4 0v4-2a2 2 0 0 1 4 0v5l-3 5v3H8v-3l-5-5a2 2 0 0 1 2-3l6 2a2 2 0 0 1-1 4l-2-1m0 3h10"/>
  </>},
  {id:"wave", label:"Wave", key:"G", icon:<>
    <path d="M6 15 3 9a1.5 1.5 0 0 1 2.7-1.3L8 12 5 5a1.5 1.5 0 0 1 2.8-1.2L11 11 9 4a1.5 1.5 0 0 1 2.9-.8L14 10l-.4-4a1.5 1.5 0 0 1 3-.3l.8 8 1-2a1.7 1.7 0 0 1 3 1.4L19 18c-2.5 5-9 5-13-3ZM2 15q.5 3 3 5M19 3q2 1 3 4"/>
  </>},
  {id:"dance", label:"Dance", key:"V", icon:<>
    <circle cx="10" cy="5" r="2"/>
    <path d="m3 7 3 4 5-2 4 4 4-3m-8-1 2 6-6 6m6-6 6 2-1 4m0-15V3l4-1v3"/>
  </>}
];

export default function AvatarActions({act, world, appearance, onChange}) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const paletteId = useId();

  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus({preventScroll:true});
    }
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return <div className="gesture-hud" ref={root}>
    <button ref={trigger} className="gesture-trigger" type="button" aria-label="Actions"
      title="Actions" aria-expanded={open} aria-controls={paletteId} onClick={() => setOpen(!open)}>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {open ? <path d="m6 6 12 12M6 18 18 6"/> : <>
          <circle cx="12" cy="5" r="2.3"/>
          <path d="m3 6 5 4.5 4-1 4 1L21 6m-9 3.5v5M6 21l6-6.5 6 6.5"/>
        </>}
      </svg>
    </button>
    <div className="gesture-palette" id={paletteId} hidden={!open} role="group" aria-label="Avatar actions">
      <div className="gesture-row">
        {actions.map(({id, label, key, icon}) =>
          <button type="button" key={id} aria-label={label} aria-keyshortcuts={key}
            onClick={() => {
              act(id);
              setOpen(false);
              world.current?.focus({preventScroll:true});
            }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>
            <span aria-hidden="true">{label} · {key}</span>
          </button>
        )}
      </div>
      <AvatarPicker appearance={appearance} onChange={choice => {
        setOpen(false);
        onChange(choice);
      }}/>
    </div>
  </div>;
}
