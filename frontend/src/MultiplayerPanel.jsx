import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import "./multiplayer.css";

const socialIcons = {
  chat: <><path d="M21 11.5a8.6 8.6 0 0 1-9 8.5 10 10 0 0 1-4.1-.9L3 21l1.5-5A8.1 8.1 0 0 1 3 11.5a9 8.5 0 0 1 18 0Z"/><path d="M8 10h8m-8 4h5"/></>,
  mic: <><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3"/></>,
  muted: <path d="m2 2 20 20M9 5a3 3 0 0 1 6 0v6M9 9v3a3 3 0 0 0 4 2.8M5 10v2a7 7 0 0 0 11.7 5.2M19 10v2l-.3 2M12 19v3"/>,
  send: <path d="M21 3 3 10l8 3 3 8 7-18Zm0 0L11 13"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  invite: <><circle cx="9" cy="8" r="4"/><path d="M2 21v-1a7 6 0 0 1 14 0v1m3-14v6m-3-3h6"/></>,
  leave: <path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>
};

function SocialIcon({name}) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{socialIcons[name]}</svg>;
}

function localHost(host) {
  return ["localhost","0.0.0.0","[::]","[::1]"].includes(host) || host.startsWith("127.");
}

function Invite({ url }) {
  const [expanded, setExpanded] = useState(false);
  const [notice, setNotice] = useState("");
  const field = useRef(null);
  const invite = new URL(location.href);
  if (url && localHost(invite.hostname)) invite.host = new URL(url,location.href).host;
  invite.searchParams.delete("view");
  const local = localHost(invite.hostname);

  async function copy() {
    try {
      await navigator.clipboard.writeText(invite.href);
      setNotice("Link copied.");
    } catch {
      field.current?.focus();
      field.current?.select();
      setNotice("Select and copy the link to share it.");
    }
  }

  return <div className="friends-invite">
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><SocialIcon name="invite"/>Invite a friend</button>
    {expanded && (local ? <p>Friends on your Wi-Fi can join by opening the Network URL printed by the host’s server.</p> : <>
      <label htmlFor="street-invitation">Share this street link</label>
      <div className="friends-row">
        <input id="street-invitation" ref={field} readOnly value={invite.href} onFocus={e => e.target.select()}/>
        <button type="button" onClick={copy}>Copy</button>
      </div>
      {notice && <p role="status">{notice}</p>}
    </>)}
  </div>;
}

export default function MultiplayerPanel({ session, voice, voiceClient, onJoin, onLeave, onSend, onTypingChange }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(session.name || "");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const pendingSend = useRef(false);
  const [seen, setSeen] = useState(null);
  const root = useRef(null), nameInput = useRef(null), messageInput = useRef(null), log = useRef(null);
  const wasAtBottom = useRef(true);
  const active = session.status === "online" || session.status === "reconnecting";
  const online = session.status === "online";
  const messages = session.messages;
  const lastId = messages.at(-1)?.id;
  const unread = active && !open ? messages.length - 1 - messages.findIndex(message => message.id === seen) : 0;
  const launcherLabel = [
    active ? "Street chat" : "Friends",
    online ? `${session.onlineCount} online` : session.status,
    unread > 0 && `${unread} new messages`,
    voice.active && (voice.muted ? "Mic muted" : "Mic on")
  ].filter(Boolean).join(", ");
  const micLabel = voice.muted ? "Unmute mic" : "Mute mic";

  useLayoutEffect(() => {
    if (!open) return;
    const input = active ? messageInput.current : nameInput.current;
    input?.focus({preventScroll:true});
  }, [open, active]);
  useLayoutEffect(() => {
    if (open && log.current && wasAtBottom.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, lastId]);

  function close(restoreFocus) {
    setSeen(lastId);
    setOpen(false);
    onTypingChange(false);
    if (restoreFocus) document.querySelector(".world")?.focus({preventScroll:true});
  }
  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!root.current?.contains(event.target)) close(false);
    }
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [open, lastId, onTypingChange]);

  function show() {
    if (document.pointerLockElement) document.exitPointerLock();
    wasAtBottom.current = true;
    setOpen(true);
    onTypingChange(true);
  }
  async function send(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!online || !text || pendingSend.current) return;
    pendingSend.current = true;
    setSending(true);
    messageInput.current?.focus();
    try {
      if (await onSend(text)) {
        wasAtBottom.current = true;
        setDraft(value => value === draft ? "" : value);
      }
    } finally {
      pendingSend.current = false;
      setSending(false);
    }
  }

  return <aside ref={root} className={"friends-hud" + (open ? " friends-open" : "")} aria-label="Multiplayer"
    onFocus={event => { if (open && !root.current.contains(event.relatedTarget)) onTypingChange(true); }}
    onBlur={event => { if (open && !root.current.contains(event.relatedTarget)) onTypingChange(false); }}
    onKeyDown={event => {
      if (!open) return;
      event.stopPropagation();
      if (event.key === "Escape") { event.preventDefault(); close(true); }
    }}>
    <button type="button" className="friends-trigger" aria-expanded={open} aria-controls="street-friends-panel"
      aria-label={launcherLabel} title={launcherLabel}
      onClick={() => open ? close(true) : show()}>
      <SocialIcon name={open ? "close" : "chat"}/>
      <span className={"friends-count " + session.status} aria-hidden="true">
        {online ? session.onlineCount : session.status.endsWith("connecting") ? "…" : "×"}
      </span>
      {unread > 0 && <span className="friends-unread" aria-hidden="true">{unread}</span>}
    </button>
    {voice.active && !open && <button type="button" className="friends-quick-mic"
      title={micLabel} aria-label={micLabel} data-muted={voice.muted} onClick={()=>voiceClient?.mute()}>
      <SocialIcon name={voice.muted ? "muted" : "mic"}/>
    </button>}
    {open && <section className="friends-panel" id="street-friends-panel" aria-labelledby="street-friends-title">
      <div className="friends-header">
        <h2 id="street-friends-title">{active ? "Street chat" : "Join friends"}</h2>
        <button type="button" className="friends-close" onClick={() => close(true)} aria-label="Close friends panel"><SocialIcon name="close"/></button>
      </div>
      {active ? <>
        <p className="friends-status" role="status">{online ? `${session.name} · ${session.onlineCount} online` : "Reconnecting to the street…"}</p>
        <div role="log" aria-label="Street messages" aria-live="polite" aria-relevant="additions" tabIndex={0}
          ref={log} className="friends-log" onScroll={event => {
            const element = event.currentTarget;
            wasAtBottom.current = element.scrollHeight - element.clientHeight - element.scrollTop < 12;
          }}>
          {messages.length === 0 && <p className="friends-empty">Say hello to the street.</p>}
          {messages.map(message => <p key={message.id}><strong>{message.name}</strong> {message.text}</p>)}
        </div>
        <form onSubmit={send}>
          <div className="friends-row">
            <input id="street-message" ref={messageInput} value={draft} onChange={event => setDraft(event.target.value)}
              aria-label="Message" placeholder="Message the street…" maxLength={280} autoComplete="off" enterKeyHint="send" />
            <button className="friends-primary" aria-label="Send" title="Send" disabled={!online || !draft.trim() || sending}><SocialIcon name="send"/></button>
          </div>
        </form>
        {online && <section className="street-voice" aria-label="Street voice chat">
          <div className="friends-row">
            {voice.active ? <>
              <button type="button" onClick={()=>voiceClient?.mute()}><SocialIcon name={voice.muted ? "muted" : "mic"}/>{micLabel}</button>
              <button type="button" onClick={()=>voiceClient?.stop()}>Leave voice</button>
            </> : voice.pending
              ? <button type="button" onClick={()=>voiceClient?.stop()}>Cancel voice request</button>
              : <button type="button" onClick={()=>voiceClient?.start()}><SocialIcon name="mic"/>Join voice</button>}
            {voice.playbackBlocked && <button type="button" onClick={()=>voiceClient?.resumeAudio()}>Enable audio</button>}
          </div>
          {voice.active && (voice.count || !voice.error) ? <p role="status">{voice.count
            ? `Talking with ${voice.count} ${voice.count===1 ? "friend" : "friends"}`
            : voice.connecting ? "Connecting voice to your friend…" : "Waiting for friends to join voice."}</p> : null}
          {voice.error && <p role="status" className="friends-error">{voice.error}</p>}
        </section>}
        <div className="friends-footer">
          <Invite url={session.inviteUrl}/>
          <button type="button" onClick={() => { onLeave(); setDraft(""); setSeen(null); }}><SocialIcon name="leave"/>Leave street</button>
        </div>
      </> : <form onSubmit={event => {
        event.preventDefault();
        if (name.trim() && session.status !== "connecting") onJoin(name.trim());
      }}>
        <label htmlFor="street-name">Your name</label>
        <div className="friends-row">
          <input id="street-name" ref={nameInput} autoComplete="nickname" value={name} required maxLength={24}
            onChange={event => setName(event.target.value)}/>
          <button className="friends-primary" disabled={!name.trim() || session.status === "connecting"}>Join street</button>
        </div>
        {session.status === "connecting" && <p role="status">Joining the street…</p>}
      </form>}
      {session.error && <p className="friends-error" role="status">{session.error}</p>}
    </section>}
  </aside>;
}
