import {createCinemaSession,receiveCinema} from "./cinemaSession.js";
import { useEffect, useRef, useState } from "react";
import { gestureSeconds } from "./avatarMotion.js";
import { createStreetVoice } from "./streetVoice.js";

const endpoint = globalThis.window?.cityServer
  ? new URL("/api/multiplayer", window.cityServer).href
  : "/api/multiplayer";
const offline = {status: "offline", name: "", onlineCount: 0, messages: [], error: ""};
const quiet = {active:false, pending:false, muted:false, count:0, error:"", playbackBlocked:false};
const streetPreferenceKey = "virtual-city.street-session";

function loadStreetPreference() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(streetPreferenceKey));
    if (typeof saved?.name === "string" && saved.name.trim() && Array.from(saved.name).length <= 24) {
      return {name:saved.name, left:saved.left === true};
    }
  } catch { /* Browsers with storage disabled can still join for this visit. */ }
  return {name:"Guest " + Math.floor(1000 + Math.random()*9000), left:false};
}

function samePose(a, b) {
  return a && b && Math.abs(a.x - b.x) < .015 && Math.abs(a.y - b.y) < .015
    && Math.abs(a.z - b.z) < .015 && Math.abs(a.yaw - b.yaw) < .02 && Math.abs(a.speed - b.speed) < .05
    && a.action === b.action && a.actionSeq === b.actionSeq && a.appearance === b.appearance
    && a.outfit?.size === b.outfit?.size && a.outfit?.color === b.outfit?.color;
}

export function useMultiplayer() {
  const [session, setSession] = useState(offline);
  const soloCinema=useRef(null);
  soloCinema.current??=createCinemaSession();
  const [authenticatedHost,setAuthenticatedHost]=useState(false);
  const [cinema,setCinema]=useState(()=>receiveCinema(soloCinema.current.snapshot()));
  const [court,setCourt]=useState(null);
  const [voice, setVoice] = useState(quiet);
  const connection = useRef(null);
  const [initialPreference] = useState(loadStreetPreference);
  const preference = useRef(initialPreference);
  const latestPose = useRef(null);
  const world = useRef({
    peers: new Map(),courtShots:new Map(),chatBubbles:new Map(),daps:new Map(), selfId:null, tag:null, vehicles:null, vehicleAction, dap,
    publishPose(pose, newPunch) {
      latestPose.current = pose;
      const active = connection.current;
      if (newPunch && active?.token) {
        active.punchSeq = pose.actionSeq;
        active.pendingPunch = {pose, expires:performance.now() + gestureSeconds.punch * 1000};
        active.flush();
      }
    }
  });

  function disconnect() {
    setAuthenticatedHost(false);
    const active = connection.current;
    connection.current = null;
    if (active) {
      active.voice?.dispose();
      active.source.close();
      clearInterval(active.timer);
      active.requests.abort();
    }
    soloCinema.current.release("local");
    setCinema(receiveCinema(soloCinema.current.snapshot()));
    world.current.peers.clear();
    world.current.chatBubbles.clear();
    world.current.daps.clear();
    world.current.selfId=null;
    world.current.tag=null;
    world.current.vehicles=null;
    world.current.roofStandings=[];
    world.current.courtShots.clear();setCourt(null);
    world.current.downUntil = 0;
    setVoice(quiet);
  }

  useEffect(() => {
    // Clear credentials cached by previous versions of the city.
    try { sessionStorage.removeItem("virtual-city.cinema-host"); } catch {}
    function enterStreet() {
      if (!preference.current.left && !connection.current) join(preference.current.name);
    }
    function leavePage() {
      disconnect();
      setSession(offline);
    }
    window.addEventListener("pagehide", leavePage);
    window.addEventListener("pageshow", enterStreet);
    enterStreet();
    return () => {
      window.removeEventListener("pagehide", leavePage);
      window.removeEventListener("pageshow", enterStreet);
      disconnect();
    };
  }, []);

  function post(active, path, body) {
    return fetch(endpoint + "/" + path, {
      method: "POST", signal: active.requests.signal,
      headers: {"Content-Type": "application/json", Authorization: "Bearer " + active.token},
      body: JSON.stringify(body)
    });
  }

  function join(rawName) {
    const name = rawName.trim();
    if (!name || Array.from(name).length > 24) return;
    rememberStreet(name,false);
    disconnect();
    setSession({...offline, name, status: "connecting"});
    const source = new EventSource(endpoint + "/events?" + new URLSearchParams({name}));
    const active = {source, id: null, token: null, requests: new AbortController(), sent: null, sending: false,
      resumeVoiceMuted: null};
    connection.current = active;
    const peers = world.current.peers;
    function listen(type, handle) {
      source.addEventListener(type, event => {
        if (connection.current === active) handle(JSON.parse(event.data));
      });
    }
    listen("welcome", data => {
      releaseVoiceClient();
      active.id = data.id;
      soloCinema.current.release("local");
      setCinema(receiveCinema(data.cinema??soloCinema.current.snapshot()));
      world.current.chatBubbles.clear();
      world.current.daps.clear();
      world.current.selfId=data.id;
      world.current.vehicles=data.vehicles??null;
      active.driveSeq=0;
      world.current.roofStandings=data.roofStandings??[];
      active.token = data.token;
      setAuthenticatedHost(false);
      const voiceClient = createStreetVoice((path, body) => post(active, path, body), state => {
        if (connection.current !== active || active.voice !== voiceClient) return;
        // A pending permission request alone does not opt the player into reconnecting.
        if (state.active) active.resumeVoiceMuted = state.muted;
        else if (!state.pending) active.resumeVoiceMuted = null;
        setVoice(state);
      });
      active.voice = voiceClient;
      setVoice(quiet);
      if (active.resumeVoiceMuted !== null) void voiceClient.start(active.resumeVoiceMuted);
      active.sent = null;
      setCourt(data.court?.state??null);
      world.current.courtShots.clear();
      for(const shot of data.court?.shots??[])if(shot.playerId!==data.id)rememberShot(shot);
      active.punchSeq = null;
      active.pendingPunch = null;
      peers.clear();
      world.current.downUntil = 0;
      for (const player of data.players) if (player.id !== data.id) {
        peers.set(player.id, {...player, downUntil: player.downMs ? performance.now() + player.downMs : 0});
      }
      setSession({name,id:data.id,hunt:data.hunt, delivery:data.delivery, status: "online", onlineCount: peers.size + 1, messages: data.messages, error: "", inviteUrl: data.inviteUrl});
    });
    function rememberShot(shot){
      world.current.courtShots.set(shot.playerId,{...shot,started:performance.now()-(shot.ageMs??0)});
    }
    listen("court-shot",shot=>{if(shot.playerId!==active.id)rememberShot(shot);});
    listen("tag",data=>{world.current.tag=data;});
    listen("court-state",setCourt);
    listen("cinema",data=>setCinema(receiveCinema(data)));
    listen("delivery", delivery => setSession(current=>({...current,delivery})));
    function updateCount() {
      setSession(current => ({...current, onlineCount: peers.size + 1}));
    }
    listen("hunt",hunt=>setSession(current=>({...current,hunt})));
    listen("roof-standings",rows=>{world.current.roofStandings=rows;});
    listen("join", player => {
      if (player.id !== active.id) peers.set(player.id, player);
      updateCount();
    });
    listen("vehicles",vehicles=>{world.current.vehicles=vehicles;});
    listen("dap",event=>{
      const gesture={...event,started:performance.now()};
      for(const player of event.players)world.current.daps.set(player.id,gesture);
    });
    listen("leave", ({id}) => {
      const gesture=world.current.daps.get(id);
      for(const player of gesture?.players??[]){
        if(world.current.daps.get(player.id)===gesture)world.current.daps.delete(player.id);
      }
      world.current.chatBubbles.delete(id);
      world.current.courtShots.delete(id);
      active.voice?.remove(id);
      if (peers.delete(id)) updateCount();
    });
    listen("voice", ({id,enabled}) => {
      if (!enabled && id !== active.id) active.voice?.remove(id);
    });
    listen("voice-roster", ({ids}) => active.voice?.roster(ids));
    listen("signal", data => active.voice?.signal(data));
    listen("knockdown", ({id, durationMs}) => {
      const target = id === active.id ? world.current : peers.get(id);
      if (target) target.downUntil = performance.now() + durationMs;
    });
    listen("pose", ({id, pose}) => {
      const player = peers.get(id);
      if (player) player.pose = pose;
    });
    listen("chat", message => {
      world.current.chatBubbles.set(message.playerId,{text:message.text,expires:performance.now()+5500});
      setSession(current => ({...current, messages: [...current.messages.slice(-49), message]}));
    });
    function releaseVoiceClient() {
      const previous = active.voice;
      active.voice = null;
      previous?.dispose();
    }
    source.onerror = () => {
      if (connection.current !== active) return;
      active.token = null;
      setAuthenticatedHost(false);
      setCinema(receiveCinema(soloCinema.current.snapshot()));
      world.current.selfId=null;
      world.current.chatBubbles.clear();
      world.current.daps.clear();
      world.current.tag=null;
      world.current.vehicles=null;
      world.current.roofStandings=[];
      world.current.courtShots.clear();setCourt(null);
      releaseVoiceClient();
      setVoice(quiet);
      peers.clear();
      const closed = source.readyState === EventSource.CLOSED;
      if (closed) disconnect();
      setSession(current => ({...current, id:null, hunt:null, onlineCount: 0, status: closed ? "error" : "reconnecting",
        error: closed ? "Couldn’t join this street. Check the host address and try again." : ""}));
    };
    active.flush = async () => {
      const now=performance.now();
      for(const [id,gesture] of world.current.daps){
        if(now>=gesture.started+gesture.durationMs)world.current.daps.delete(id);
      }
      if (!active.token || active.sending) return;
      let pose = active.pendingPunch?.expires > performance.now() ? active.pendingPunch.pose : latestPose.current;
      active.pendingPunch = null;
      if (!pose) return;
      // A punch started offline can still be animating when the welcome event arrives.
      if (pose.action === "punch" && pose.actionSeq !== active.punchSeq) pose = {...pose, action:null};
      if (samePose(pose, active.sent)) return;
      active.sending = true;
      const token = active.token;
      try {
        const response = await post(active, "pose", pose);
        if (response.ok && token === active.token) active.sent = pose;
      } catch { /* The next tick retries with the latest pose. */ }
      finally {
        active.sending = false;
        if (connection.current === active && active.pendingPunch) active.flush();
      }
    };
    active.timer = setInterval(active.flush, 120);
  }

  function rememberStreet(name,left) {
    preference.current={name,left};
    try { sessionStorage.setItem(streetPreferenceKey,JSON.stringify(preference.current)); }
    catch { /* Retain the choice in memory for this visit. */ }
  }

  async function vehicleAction(body){
    const active=connection.current;
    if(!active?.token)throw new Error("Join the street first.");
    let command=body;
    if(body.type==="board" && latestPose.current)command={...body,pose:latestPose.current};
    if(body.type==="drive")command={...body,seq:++active.driveSeq};
    const response=await post(active,"vehicle",command);
    if(!response.ok)throw new Error((await response.json()).error || "Vehicle action failed.");
    return response.status===204?null:response.json();
  }

  async function dap(targetId){
    const active=connection.current;
    if(!active?.token)throw new Error("Join the street to dap a friend.");
    const response=await post(active,"dap",{targetId});
    if(!response.ok)throw new Error((await response.json()).error || "Could not dap this player.");
  }

  async function deliveryAction(body) {
    const active=connection.current;
    if(!active?.token)throw new Error("Join the street before racing a friend.");
    const response=await post(active,"delivery",body);
    if(!response.ok)throw new Error((await response.json()).error || "Could not update the race.");
  }

  async function sendHunt(body){
    const active=connection.current;
    if(!active?.token)return "Join the street to play together.";
    try{
      const response=await post(active,"hunt",body);
      return response.ok ? "" : (await response.json()).error;
    }catch{return "The street connection was interrupted.";}
  }

  async function send(text) {
    const active = connection.current;
    if (!active?.token || !text.trim()) return false;
    try {
      const response = await post(active, "chat", {text: text.trim()});
      if (!response.ok) {
        const details = await response.json();
        throw new Error(details.error || "Message could not be sent.");
      }
      if (connection.current === active) setSession(current => ({...current, error: ""}));
      return connection.current === active;
    } catch (error) {
      if (connection.current === active) setSession(current => ({...current, error: error.message}));
      return false;
    }
  }

  async function tagAction(body){
    const active=connection.current;
    if(body.type!=="input")world.current.tag=null;
    if(!active?.token)throw new Error("Join Street chat to play with friends.");
    const response=await post(active,"tag",body);
    if(!response.ok)throw new Error((await response.json().catch(()=>null))?.error || "Arena unavailable. Check the city server version.");
    if(body.type==="leave")world.current.tag=null;
  }
  async function courtAction(body){
    const active=connection.current;
    if(!active?.token)throw new Error("Join the street in Friends to play HORSE.");
    const response=await post(active,"court",body);
    if(!response.ok)throw new Error((await response.json()).error || "Court action failed.");
  }
  async function claimCinemaHost(code){
    const active=connection.current,token=active?.token;
    if(!token)return {ok:false,error:"Join the street to use the host code."};
    try{
      const response=await post(active,"cinema-host",{code:code.trim()});
      if(connection.current!==active || token!==active.token)return {ok:false,error:"Rejoin the street."};
      if(!response.ok)return {ok:false,error:(await response.json()).error};
      if(response.status!==204)return {ok:false,error:"The server did not confirm projectionist access."};
      setAuthenticatedHost(true);
      return {ok:true};
    }catch{return {ok:false,error:"The host connection was interrupted."};}
  }
  async function cinemaAction(body){
    const active=connection.current;
    if(!["sit","stand"].includes(body.type) && !cinemaHost){
      return {ok:false,error:"Unlock projectionist access to control the movie."};
    }
    if(!active?.token){
      const error=soloCinema.current.action("local",body);
      if(error)return {ok:false,error};
      setCinema(receiveCinema(soloCinema.current.snapshot()));
      return {ok:true};
    }
    try{
      const response=await post(active,"cinema",body);
      return response.ok?{ok:true}:{ok:false,error:(await response.json()).error};
    }catch{return {ok:false,error:"The cinema connection was interrupted."};}
  }
  const cinemaHost = session.status === "online" && authenticatedHost;
  return {world, cinema, cinemaHost, claimCinemaHost, cinemaAction, vehicleAction, dap, sendHunt, court, courtAction, tagAction, session, join, send, voice, deliveryAction,voiceClient:connection.current?.voice,
    leave() { rememberStreet(preference.current.name,true); disconnect(); setSession(offline); }};
}
