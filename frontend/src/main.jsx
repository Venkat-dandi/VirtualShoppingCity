import {nextCabin,views} from "./wheel.js";
import PulseHud from "./PulseHud.jsx";
import BowlHud from "./BowlHud.jsx";
import {openLane} from "./bowling.js";
import ParkHud from "./ParkHud.jsx";
import Arcade from "./Arcade.jsx";
import {arcadeSite} from "./mallSite.js";
import {mallStores} from "./mallStores.js";
import React, { Component, Suspense, useEffect, useRef, useState } from "react";

import { Canvas } from "@react-three/fiber";
import { coffees, groceries, emptyOuting, outingKey, restoreOuting } from "./breakfast.js";
import {playSet} from "./buskerMusic.js";
import CityTools, { HudIcon, ContextAction } from "./CityTools.jsx";
import {merchants,merchantFor} from "./assortment.js";
import AvatarActions from "./AvatarActions.jsx";
import { loadAppearance, saveAppearance } from "./appearance.js";
import { punchCooldownMs } from "./knockdown.js";
import ShopPanel from "./ShopPanel.jsx";
import MultiplayerPanel from "./MultiplayerPanel.jsx";
import { useMultiplayer } from "./useMultiplayer.js";
import { products } from "./catalog.js";
import {CinemaHUD} from "./Cinema.jsx";
import {cinemaSite,cinemaRooms} from "./cinemaSite.js";
import {cinemaSeats} from "./cinemaLayout.js";
import {modeledProducts} from "./retailLayout.js";
import {loomRail} from "./loomLayout.js";
import {shops} from "./district.js";
import { useCart } from "./useCart.js";

import { loadWardrobe, purchaseTees, saveWardrobe } from "./wardrobe.js";
import BasketballHUD from "./BasketballHUD.jsx";
import {defaultAim} from "./basketballShot.js";
import VehicleControls from "./VehicleControls.jsx";
import World from "./World.jsx";
import StreetAssetWarmup from "./StreetAssetWarmup.jsx";
import {useShoppingHunt} from "./ShoppingHunt.jsx";
import DeliveryRuns from "./DeliveryRuns.jsx";
import StreetMap from "./StreetMap.jsx";
import CitySound from "./CitySound.jsx";
import "./style.css";
import "./game.css";

const movement = new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"]);
function rotateView(controls, dx, dy, sensitivity) {
  controls.yaw -= dx * sensitivity;
  // Stop just short of vertical to keep the horizon upright at either pole.
  const limit = Math.PI / 2 - .02;
  controls.pitch = Math.max(-limit, Math.min(limit, controls.pitch + dy * sensitivity));
}
const actionKeys = {Space:"jump",KeyF:"punch",KeyG:"wave",KeyV:"dance",KeyR:"sit",KeyC:"dap"};
const lightPresets = ["day", "evening", "night"];
const lightingStatus = {
  day: "Day lighting", evening: "Evening lighting", night: "Night lighting",
  auto: "Lighting cycle running", hold: "Lighting held"
};
const buttons = [["ArrowLeft","↶","Turn left"],["KeyW","↑","Walk forward"],["ArrowRight","↷","Turn right"],
  ["KeyA","←","Walk left"],["KeyS","↓","Walk back"],["KeyD","→","Walk right"]];

class GameBoundary extends Component {
  state = {failed:false};
  static getDerivedStateFromError(){ return {failed:true}; }
  render(){
    return this.state.failed ? <div className="fallback">The 3D scene could not start. <a href="?view=guide">Open the illustrated walkthrough</a></div> : this.props.children;
  }
}

export default function Game(){
  const controls=useRef({keys:new Set(),yaw:0,pitch:.22,paused:false});
  const [appearance,setAppearance] = useState(loadAppearance);
  useEffect(()=>saveAppearance(appearance),[appearance]);
  const multiplayer = useMultiplayer();
  const vehicleCommand=useRef(null);
  const [vehicle,setVehicle]=useState({near:null,kind:null,role:null,speedKmh:0});
  const riding=Boolean(vehicle.role);
  function boardVehicle(role){
    if(view || playing || chatInput.current || controls.current.dap || controls.current.downUntil>performance.now())return;
    clearInput();
    vehicleCommand.current?.toggle(role);
    world.current?.focus({preventScroll:true});
  }
  const chatInput = useRef(false), dapPending=useRef(false);
  const [dapFriend,setDapFriend]=useState("");
  const [feedback,setFeedback]=useState(null);
  const [wheelMode,setWheelMode]=useState("");
  function wheelAction(changeView=false){
    const c=controls.current;
    if(c.paused || c.vehicleRole)return;
    const w=c.wheel;
    if(changeView){
      if(!w?.boarded)return;
      w.view=(w.view+1)%views.length;
      setWheelMode(views[w.view]);
    }else{
      clearInput();
      if(w)w.exit=true;
      else if(c.nearWheel){
        const now=Date.now(),next=nextCabin(now);
        c.wheel={index:next.index,start:now+next.delay,view:0,yaw:c.yaw,pitch:c.pitch};
        setWheelMode("waiting");
      }
    }
    world.current?.focus({preventScroll:true});
  }
  const [bench,setBench]=useState(""),[atStage,setStage]=useState(false),[market,setMarket]=useState(false);
  const music=useRef(null),[listening,setListening]=useState(false);
  function stopMusic(){music.current?.();music.current=null;setListening(false);}
  function toggleMusic(){if(music.current){stopMusic();return;}try{music.current=playSet();setListening(true);}catch{announce("Audio unavailable");}}
  useEffect(()=>{if(!atStage)stopMusic();},[atStage]);
  useEffect(()=>{function hide(){if(document.hidden)stopMusic();}document.addEventListener("visibilitychange",hide);return ()=>{music.current?.();document.removeEventListener("visibilitychange",hide);};},[]);
  function announce(text) { setFeedback({text}); }
  useEffect(()=>{ if (!feedback) return; const timer=setTimeout(()=>setFeedback(null),1900); return ()=>clearTimeout(timer); },[feedback]);
  function act(name) {
    if (controls.current.vehicleRole || view || controls.current.paused || controls.current.downUntil > performance.now()) return;
    if(controls.current.dap)return;
    if(name==="dap"){
      const friend=controls.current.dapFriend;
      if(!friend){announce("Stand beside a friend to dap");return;}
      if(dapPending.current)return;
      dapPending.current=true;
      multiplayer.dap(friend.id).catch(error=>announce(error.message)).finally(()=>{dapPending.current=false;});
      return;
    }
    if(name==="sit"){
      if(activeRoom!==null){
        if(cinemaSeat){leaveCinemaSeat();return;}
        const pose=poseRef.current;
        const distance=s=>Math.hypot(cinemaSite.x+s.x-pose.x,cinemaSite.z+s.z-pose.z);
        const closest=cinemaSeats.filter(s=>s.room===activeRoom).reduce((a,b)=>distance(a)<distance(b)?a:b);
        if(distance(closest)<2)sitInCinema(closest.id);
        else announce("Walk beside a chair or choose one in the seat map.");
      }else controls.current.seatRequest=true;
      return;
    }
    if(name==="dance"){
      if(controls.current.seated) return;
      const start=controls.current.gesture?.name!=="dance"; controls.current.gesture=start?{name:"dance"}:null;
      announce(start?(atStage?"Dancing with the crowd":"Dance"):"Stopped dancing"); return;
    }
    if (name==="jump") { controls.current.jump=true; return; }
    if (name === "punch") {
      const now = performance.now();
      if (controls.current.seated || now < controls.current.nextPunchAt) return;
      controls.current.nextPunchAt = now + punchCooldownMs;
    }
    controls.current.gesture={name};
    announce(name==="wave" ? "Wave" : "Punch");
  }
  const drag = useRef(null);
  const held = useRef(new Map());
  const world = useRef(null);
  const panel = useRef(null);
  const mapMarker = useRef(null);
  const poseRef = useRef({x:0,y:.98,z:8.2,yaw:0,speed:0,grounded:false,seated:false,inside:false});
  const [nearCourt,setNearCourt]=useState(false), [playing,setPlaying]=useState(false);
  const shotInput=useRef({aim:defaultAim,dragging:false,shotId:0,flying:false});
  const [score,setScore]=useState({made:0,shots:0,message:"Free throws"});
  function startHoops(){
    if(controls.current.vehicleRole || controls.current.dap || !nearCourt || view || controls.current.paused || controls.current.downUntil>performance.now())return;
    clearInput();
    controls.current.paused=true;
    controls.current.takeFreeThrow=true;
    controls.current.hoopsSpot=0;
    controls.current.gesture=null;
    shotInput.current={aim:defaultAim,dragging:false,shotId:0,flying:false};
    if(document.pointerLockElement)document.exitPointerLock();
    setScore(current=>({...current,message:"Free throws"}));
    setPlaying(true);
  }
  function moveHoopsSpot(index){
    shotInput.current.spot=index;
    controls.current.hoopsSpot=index;
    controls.current.takeFreeThrow=true;
  }
  function exitHoops(){
    if(multiplayer.session.status==="online")multiplayer.courtAction({kind:"leave"}).catch(()=>{});
    controls.current.paused=false;
    controls.current.takeFreeThrow=false;
    clearInput();
    setPlaying(false);
    world.current?.focus();
  }
  function shotReady(){
    shotInput.current.flying=false;
    setScore(current=>({...current,message:current.message==="Shot away"?"Miss ? Try again":current.message}));
  }
  const [locked, setLocked] = useState(false);
  const [dragOnly, setDragOnly] = useState(false);

  // A keyboard key and one or more pointers can hold the same movement.
  function pressControl(source, code) {
    if (controls.current.paused) return;
    held.current.set(source, code);
    controls.current.keys.add(code);
  }
  function releaseControl(source) {
    const code = held.current.get(source);
    if (!code) return;
    held.current.delete(source);
    if (![...held.current.values()].includes(code)) controls.current.keys.delete(code);
  }
  function clearInput() {
    controls.current.seatRequest=false;
    controls.current.jump=false;
    held.current.clear();
    controls.current.keys.clear();
    drag.current = null;
  }
  async function captureMouse() {
    try {
      if (!world.current?.requestPointerLock) {
        setDragOnly(true);
        return;
      }
      await world.current.requestPointerLock();
    } catch {
      setDragOnly(true);
    }
  }
  useEffect(() => {
    function sync() {
      const active = document.pointerLockElement === world.current;
      setLocked(active);
      if (active) setDragOnly(false);
      drag.current = null;
    }
    const lockError = () => setDragOnly(true);
    function move(event) {
      if (document.pointerLockElement === world.current && !controls.current.paused) {
        rotateView(controls.current, event.movementX, event.movementY, .0028);
      }
    }
    function clearIfHidden() { if (document.hidden) clearInput(); }
    window.addEventListener("blur", clearInput);
    document.addEventListener("visibilitychange", clearIfHidden);
    document.addEventListener("pointerlockchange", sync);
    document.addEventListener("pointerlockerror", lockError);
    document.addEventListener("mousemove", move);
    return () => {
      window.removeEventListener("blur", clearInput);
      document.removeEventListener("visibilitychange", clearIfHidden);
      document.removeEventListener("pointerlockchange", sync);
      document.removeEventListener("pointerlockerror", lockError);
      document.removeEventListener("mousemove", move);
    };
  }, []);
  const cartButton = useRef(null);
  const inspectButton = useRef(null);
  const opener = useRef(null);
  const [arcade,setArcade]=useState(false);
  function openArcade(mode){
    if(view || playing || controls.current.paused || controls.current.vehicleRole || activeRoom!==null)return;
    clearInput();
    controls.current.paused=true;
    if(document.pointerLockElement)document.exitPointerLock();
    setArcade(["bow","bots","friends"].includes(mode)?mode:true);
  }
  function closeArcade(){
    clearInput();
    controls.current.paused=false;
    setArcade(false);
    requestAnimationFrame(()=>world.current?.focus({preventScroll:true}));
  }
  const [zone, setZone] = useState("");
  const hunt=useShoppingHunt(multiplayer,poseRef);
  const [pinnedPlace,setDestination]=useState(null);
  const [deliveryTarget,setDeliveryTarget]=useState(null);
  const destination=deliveryTarget ?? pinnedPlace;
  const bearingLabel = useRef(null);
  const [greeting, setGreeting] = useState(false);
  const [nearbyId, setNearbyId] = useState(null);
  const [source,setSource]=useState(null);
  const [variant,setVariant]=useState(null);
  const zoneStore=merchants.find(s=>zone==="Inside the café" ? s.id==="cafe" : s.name===zone);
  const localStore=merchantFor[nearbyId] ?? zoneStore;
  const [selection, setSelection] = useState(null);
  const [preview, setPreview] = useState(null);
  const [view, setView] = useState(null);
  const [timeOfDay, setTimeOfDay] = useState("day");
  const [order, setOrder] = useState(null);
  const cart = useCart();
  const [wardrobe,setWardrobe] = useState(loadWardrobe);
  useEffect(()=>saveWardrobe(wardrobe),[wardrobe]);
  const [outing,setOuting] = useState(()=>{ try { return restoreOuting(localStorage.getItem(outingKey)); } catch { return emptyOuting; } });
  const [atTable,setAtTable] = useState(false);
  const [station,setStation] = useState("pocket");
  const outingButton = useRef(null);
  const nearbyStation = atTable ? "table" : coffees.includes(nearbyId) ? "barista" : groceries.includes(nearbyId) && outing.phase === "shopping" ? "orchard" : null;
  useEffect(()=>{ try { localStorage.setItem(outingKey,JSON.stringify(outing)); } catch { /* Play remains available in memory. */ } },[outing]);
  function visitStation() {
    if (!nearbyStation || view) return;
    setStation(nearbyStation);
    openPanel("breakfast",outingButton.current);
  }

  function openPanel(nextView, trigger) {
    if(controls.current.vehicleRole)return;
    if (controls.current.paused) return;
    controls.current.paused = nextView !== "product";
    if (document.pointerLockElement === world.current) document.exitPointerLock();
    clearInput();
    opener.current = trigger;
    setView(nextView);
  }
  function inspect() {
    if (!localStore) return;
    if(mallShopping && nearbyId)return selectDisplayProduct(nearbyId);
    if(inShowroom && nearbyId==="clay-tee"){
      const x=poseRef.current.x-shops.find(shop=>shop.id==="clothing").x;
      const closest=loomRail.reduce((best,slot)=>Math.abs(slot.x-x)<Math.abs(best.x-x)?slot:best);
      selectShowroomTee(closest.color);
      return;
    }
    if(inShowroom && nearbyId && zone!=="Loom Studio"){
      selectDisplayProduct(nearbyId);
      return;
    }
    setSource({store:localStore.id,anchor:nearbyId});
    openPanel("catalog",inspectButton.current);
  }
  const cinemaToggle=useRef(null);
  const [cinemaMenu,setCinemaMenu]=useState(false),[cityTools,setCityTools]=useState(false);
  useEffect(()=>{setCinemaMenu(false);setCityTools(false);},[zone]);
  const roomIndex=cinemaRooms.indexOf(zone);
  const activeRoom=roomIndex<0?null:roomIndex;
  const cinemaSeat=cinemaSeats.find(s=>multiplayer.cinema.seats[s.id]===(multiplayer.session.id||"local"));
  function sitInCinema(id){
    const seat=cinemaSeats.find(s=>s.id===id);
    if(!seat || seat.room!==activeRoom || controls.current.vehicleRole || view)return;
    return multiplayer.cinemaAction({type:"sit",screen:seat.room,seat:id}).then(result=>{
      if(!result.ok)announce(result.error);
      return result;
    });
  }
  const leaveCinemaSeat=()=>multiplayer.cinemaAction({type:"stand"});
  const mallShopping=mallStores.some(shop=>shop.name===zone && shop.displays.length);
  const inShowroom=zone==="Gaming Arcade" || zone==="Tide Lanes" || mallShopping || Boolean(zoneStore) || activeRoom!==null || zone===cinemaSite.name;
  function selectDisplayProduct(id){
    const store=merchantFor[id];
    if(!store || view || playing || controls.current.paused || controls.current.vehicleRole)return;
    if(mallShopping && id==="clay-tee")return selectShowroomTee(products[id].defaultColor);
    setSource({store:store.id,anchor:id,via:"display"});
    setSelection(id);
    setVariant(null);
    openPanel(modeledProducts.has(id)?"showcase":"item",world.current);
  }
  useEffect(()=>{
    if(inShowroom && document.pointerLockElement===world.current)document.exitPointerLock();
  },[inShowroom]);
  function selectShowroomTee(color){
    if(!inShowroom || view || playing || controls.current.paused || controls.current.vehicleRole)return;
    setSelection("clay-tee");
    setVariant({size:products["clay-tee"].defaultSize,color});
    setSource({store:"clothing",anchor:"clay-tee",via:"display"});
    openPanel("mirror",world.current);
  }
  function shopOnline(event){
    setSource({store:null,anchor:null});
    openPanel("catalog",event.currentTarget);
  }
  function inspectCard(product,size,color){
    setSelection(product.id);
    setVariant({size,color});
    const swatch=product.colors?.find(option=>option.name===color);
    const atDisplay=source?.store && product.id===nearbyId && swatch;
    setPreview(atDisplay ? {id:product.id,hex:swatch.hex} : null);
    changeView(product.id==="clay-tee" ? "mirror" : modeledProducts.has(product.id) ? "showcase" : atDisplay ? "product" : "item");
  }
  function resume() {
    setSource(null);
    setView(null);
    controls.current.paused = false;
    clearInput();
    requestAnimationFrame(() => {
      const target = opener.current;
      (target?.isConnected ? target : cartButton.current)?.focus();
    });
  }
  function changeView(nextView) {
    clearInput();
    controls.current.paused = nextView !== "product";
    setView(nextView);
  }
  useEffect(() => {
    if (view === "product" && selection !== nearbyId) resume();
  }, [view, selection, nearbyId]);

  function confirmOrder(preferred) {
    if (view !== "review" || cart.count === 0) return;
    setWardrobe(current=>purchaseTees(current,cart.items,preferred));
    setOrder({items: cart.items, total: cart.total});
    cart.clear();
    setView("confirmation");
  }

  useEffect(()=>{
    const c=controls.current;
    function down(e){
      if(arcade)return;
      if(playing){
        if(e.key==="Escape" && !e.defaultPrevented && !e.repeat){
          e.preventDefault();
          exitHoops();
        }
        return;
      }
      if(e.ctrlKey || e.metaKey || e.altKey || c.paused || chatInput.current) return;
      if(!view && (c.wheel || c.nearWheel) && !c.vehicleRole){
        if(e.code==="KeyE" || (c.wheel && ["KeyV","Escape"].includes(e.code))){
          e.preventDefault();
          if(!e.repeat)wheelAction(e.code==="KeyV");
          return;
        }
        if(c.wheel && (movement.has(e.code)||actionKeys[e.code]||e.code==="KeyP"))return;
      }
      if(c.pulse && c.pulse.mode!=="walk")return;
      if(c.bowling && (c.bowling.watch || c.bowling.mode!=="walk"))return;
      if(!view && c.bowling?.near>=0 && e.code==="KeyE"){e.preventDefault();clearInput();openLane(c.bowling,c.bowling.near);return;}
      if(!view && c.parkGame && ["KeyE","KeyR","KeyQ","KeyF","Escape"].includes(e.code)){
        if(!e.repeat)c.parkAction=({KeyE:"use",KeyR:"retry",KeyF:"trick"})[e.code]||"cancel";
        e.preventDefault();return;
      }
      if(!view && zone===arcadeSite.name && e.code==="KeyE"){
        if(!e.repeat)c.enterPulse=true;
        e.preventDefault();return;
      }
      if(!view && !playing && (e.code==="KeyE" || e.code==="KeyP") && (vehicle.role || vehicle.near)){
        const role=vehicle.role || (e.code==="KeyP" ? "passenger" : vehicle.driverAvailable ? "driver" : "passenger");
        if(vehicle.role || (role==="driver" ? vehicle.driverAvailable : vehicle.passengerAvailable)){
          if(!e.repeat)boardVehicle(role);
          e.preventDefault(); return;
        }
      }
      if (!view && actionKeys[e.code]) {
        if (e.code==="Space" && e.target.closest?.("button,summary,input,a")) return;
        if(e.code==="Space" && c.vehicleRole){
          e.preventDefault();
          if(!e.repeat && c.vehicleRole==="driver")vehicleCommand.current?.jump();
          return;
        }
        e.preventDefault(); if (!e.repeat) act(actionKeys[e.code]); return;
      }
      if (e.code === "KeyT" && !e.repeat) {
        setTimeOfDay(current => lightPresets[(lightPresets.indexOf(current) + 1) % lightPresets.length]);
        return;
      }
      if (view === "product" && e.target instanceof HTMLInputElement && e.target.type === "radio" && e.code.startsWith("Arrow")) return;
      if (view === "product" && (e.code === "Escape" || e.code === "KeyE")) {
        e.preventDefault(); if (!e.repeat) resume(); return;
      }
      if (e.code === "KeyM" && !e.repeat) {
        if (view === "product") resume();
        if (document.pointerLockElement === world.current) document.exitPointerLock();
        else captureMouse();
        return;
      }
      if (movement.has(e.code) || e.code === "ShiftLeft" || e.code === "ShiftRight") {
        if (movement.has(e.code)) e.preventDefault();
        pressControl(e.code, e.code);
      }
      if(!c.vehicleRole && e.code==="KeyE" && !e.repeat) { if (nearCourt && !view) startHoops(); else if (atTable) visitStation(); else inspect(); }
      if(!c.vehicleRole && e.code==="KeyB" && !e.repeat) visitStation();
    }
    const up = e => releaseControl(e.code);
    window.addEventListener("keydown",down);
    window.addEventListener("keyup",up);
    return ()=>{
      window.removeEventListener("keydown",down);
      window.removeEventListener("keyup",up);
    };
  },[arcade, zone, activeRoom, cinemaSeat, nearbyId, localStore, nearbyStation, atStage, nearCourt, view, playing, vehicle.role, vehicle.near, vehicle.driverAvailable, vehicle.passengerAvailable]);
  function heldButton(code, label, content, className) {
    function start(event) {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      pressControl(event.pointerId, code);
    }
    const end = event => releaseControl(event.pointerId);
    return <button key={code} type="button" className={className} aria-label={label} title={label}
      onPointerDown={start} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
      onKeyDown={event => {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          pressControl("button-" + code, code);
        }
      }}
      onKeyUp={event => {
        if (event.key === " " || event.key === "Enter") releaseControl("button-" + code);
      }}
      onBlur={() => releaseControl("button-" + code)}>{content}</button>;
  }
  return <><main inert={!!arcade} className={playing?"game hoops-playing":riding?"game vehicle-riding":"game"}>
    <a className="game-guide-link" href="?view=guide">Open illustrated walkthrough</a>
    <div ref={world} className="world" role="region" tabIndex={0} aria-label="Playable Market Street" aria-describedby="game-controls-help"
      onPointerDown={e=>{if (controls.current.bowling && controls.current.bowling.mode!=="walk" || e.button !== 0 || document.pointerLockElement || view || playing) return;
        if (e.pointerType === "mouse" && !dragOnly && !inShowroom) captureMouse();
        else if (!drag.current) {drag.current={id:e.pointerId,x:e.clientX,y:e.clientY}; e.target.setPointerCapture(e.pointerId);}}}
      onPointerUp={()=>{drag.current=null;}}
      onPointerMove={e=>{
        const last = drag.current;
        if (last?.id !== e.pointerId || controls.current.paused) return;
        rotateView(controls.current, e.clientX-last.x, e.clientY-last.y, .007);
        last.x=e.clientX;
        last.y=e.clientY;
      }}
      onLostPointerCapture={e=>{if (drag.current?.id === e.pointerId) drag.current=null;}}>
      <GameBoundary><Canvas shadows="percentage" frameloop={arcade || (view && view !== "product") ? "never" : "always"} dpr={[1,1.5]} camera={{position:[0,2.6,12],fov:52,near:.04,far:130}}
        fallback={<div className="fallback">3D requires WebGL. <a href="?view=guide">Open illustrated walkthrough</a></div>}>
        <Suspense fallback={null}><World onWheel={setWheelMode} activeRoom={activeRoom} cinemaSeat={cinemaSeat} cinema={multiplayer.cinema} onCinemaSeat={sitInCinema} zone={zone} onSelectProduct={selectDisplayProduct} onSelectTee={selectShowroomTee} onDapFriend={setDapFriend} vehicleCommand={vehicleCommand} onVehicle={setVehicle} courtState={multiplayer.court} playingHoops={playing} onNearCourt={setNearCourt} onCourtExit={exitHoops} shotInput={shotInput} onBasket={()=>setScore(current=>({...current,made:current.made+1,message:"Basket!"}))} onShotReady={shotReady} appearance={appearance} poseRef={poseRef} destination={destination} bearingLabel={bearingLabel} multiplayer={multiplayer.world} onBench={setBench} onStage={setStage} onMarket={setMarket} onAction={announce} insideLoom={zone === "Loom Studio"} outfit={wardrobe.wearing} outing={outing} onTable={setAtTable} timeOfDay={timeOfDay} preview={view === "product" ? preview : null} onGreeting={setGreeting} mapMarker={mapMarker} panel={panel} controls={controls} onZone={setZone} onProduct={setNearbyId}/></Suspense>
        <StreetAssetWarmup poseRef={poseRef}/>
      </Canvas></GameBoundary>
    </div>
    {activeRoom!==null && !view && <div className="cinema-interface" onKeyDown={e=>{
      e.stopPropagation();
      if(e.key==="Escape"){setCinemaMenu(false);cinemaToggle.current?.focus();}
    }}>
      <button ref={cinemaToggle} className="cinema-toggle" aria-label="Cinema settings" title="Cinema settings" aria-expanded={cinemaMenu}
        aria-controls="cinema-settings" onClick={()=>setCinemaMenu(open=>!open)}><span aria-hidden="true">&#9881;</span></button>
      <div id="cinema-settings" hidden={!cinemaMenu}>
      <CinemaHUD menuOpen={cinemaMenu} activeRoom={activeRoom} seat={cinemaSeat?.id} onSeat={sitInCinema} onLeave={leaveCinemaSeat} cinema={multiplayer.cinema} cinemaAction={multiplayer.cinemaAction} canControl={multiplayer.cinemaHost} online={multiplayer.session.status==="online"} claimCinemaHost={multiplayer.claimCinemaHost}/>
        <button className="cinema-city-toggle" aria-pressed={cityTools} onClick={()=>setCityTools(show=>!show)}>{cityTools ? "Movie controls" : "City controls"}</button>
      </div>
    </div>}
    <div className="city-hud-layer" hidden={activeRoom!==null && !(cinemaMenu && cityTools)}>
    <div className="street-location">
      <span aria-hidden="true"><HudIcon name="pin"/>{zone || "Market Street"}</span>
      <span className="place game-sr-only" role="status">{zone==="Market Street" ? "Shopping district" : zone}</span>
      {destination && <span className="city-waypoint">{destination.name} <span ref={bearingLabel}/></span>}
    </div>
    <StreetMap hunt={hunt} marker={mapMarker} poseRef={poseRef} multiplayer={multiplayer.world} destination={destination} onDestination={setDestination}/>
    <MultiplayerPanel session={multiplayer.session} voice={multiplayer.voice} voiceClient={multiplayer.voiceClient} onJoin={multiplayer.join} onSend={multiplayer.send}
      onLeave={multiplayer.leave} onTypingChange={active => {
        chatInput.current = active;
        if (active) clearInput();
      }}/>
    {market && <div className="night-market-note" role="status">Lantern market · Fountain Square</div>}
    <ParkHud controls={controls} player={multiplayer.session.name}/>
    <PulseHud controls={controls} openArcade={openArcade} multiplayer={multiplayer}/>
    <BowlHud controls={controls} multiplayer={multiplayer}/>
    <CityTools openArcade={!riding && !playing && !view && activeRoom===null ? openArcade : null} riding={riding} cartButton={cartButton} shopOnline={shopOnline}
      openCart={()=>openPanel("cart",cartButton.current)}
      count={cart.count + (outing.phase === "shopping" ? outing.packed.length : 0)}
      outing={outing} openOuting={target=>{setStation("pocket");openPanel("breakfast",target);}}
      timeOfDay={timeOfDay} setTimeOfDay={setTimeOfDay} presets={lightPresets}
      sound={<CitySound voiceActive={multiplayer.voice.active} poseRef={poseRef} paused={arcade || Boolean(view && view !== "product")} listening={listening}/>}>
      <div className="hud-keys" id="game-controls-help">{riding ? vehicle.role==="driver" ? <><span><b>W / S</b> Accelerate / brake or reverse</span><span><b>A / D</b> Steer</span></> : <span>Riding along</span> : <><span><b>WASD</b> Walk</span><span><b>Shift</b> Run</span><span><b>← →</b> Turn</span></>}<span>{locked ? <><b>M</b> Release cursor</> : activeRoom!==null ? "Click a chair or press R beside it" : inShowroom ? "Drag to look · Click a display" : dragOnly ? "Drag to look" : <><b>M</b> Mouse look</>}</span><span><b>T</b> Lighting</span></div>
    </CityTools>
    {locked && <div className="cursor-cue"><kbd>M</kbd> Release cursor</div>}
    <div className="action-feedback" role="status">{feedback?.text}</div>
    <div className="game-sr-only" role="status">{lightingStatus[timeOfDay]}</div>
    {!view && !riding && wheelMode && <section className="wheel-bar" aria-label="Harbor Wheel" data-view={wheelMode}>
      <span aria-live="polite"><strong>Harbor Wheel</strong>
        {wheelMode==="waiting"?"Next cabin arriving...":wheelMode==="near"?"Harbor Gardens":wheelMode==="Panorama"?"Drag to look around":wheelMode+" view"}</span>
      {views.includes(wheelMode)&&<button onClick={()=>wheelAction(true)}><kbd>V</kbd> View</button>}
      <button onClick={()=>wheelAction()}><kbd>E</kbd> {wheelMode==="near"?"Ride":wheelMode==="waiting"?"Cancel":"Exit"}</button>
    </section>}
    <div className={"game-controls"+(wheelMode && wheelMode!=="near"?" on-wheel":"")}>
      <div className="move-pad" role="group" aria-label="Movement controls">
        {(riding ? (vehicle.role==="driver" ? [["KeyA","←","Steer left"],["KeyW","↑","Accelerate"],["KeyD","→","Steer right"],["KeyS","↓","Brake or reverse"]] : []) : buttons).map(([code,icon,label]) => heldButton(code,label,icon))}
      </div>
      <div className="game-actions">
        {!view && !playing && <VehicleControls state={vehicle} poseRef={poseRef} board={boardVehicle} jump={()=>vehicleCommand.current?.jump()}
          boost={vehicle.role==="driver" && heldButton("ShiftLeft","Hold nitro while accelerating",<><kbd>Shift</kbd> Nitro</>,"nitro-control")}/>}
        <DeliveryRuns poseRef={poseRef} multiplayer={multiplayer} onTarget={setDeliveryTarget} hidden={Boolean(view||playing||riding)}/>
        {!riding && !view && <AvatarActions act={act} world={world} appearance={appearance} onChange={setAppearance}/>}
        {!riding && heldButton("ShiftLeft","Hold to run",<HudIcon name="run"/>,"touch-run")}
        {!riding && zone===arcadeSite.name && !view && <ContextAction icon="arcade" label="Enter Pulse Arcade" shortcut="E" onClick={()=>{controls.current.enterPulse=true}}/>}
        {!riding && nearCourt && !view && <ContextAction icon="ball" label="Play basketball" shortcut="E" onClick={startHoops}/>}
        {!riding && dapFriend && !view && !playing && <ContextAction icon="dap" label={"Dap "+dapFriend} shortcut="C"
          onClick={()=>{act("dap");world.current?.focus({preventScroll:true});}}/>}
        {!riding && bench && !view && <ContextAction icon="seat" label={bench} shortcut="R" onClick={()=>act("sit")}/>}
        {!riding && atStage && !view && <ContextAction icon="music" label={listening?"Mute busker":"Listen to busker"}
          aria-pressed={listening} onClick={toggleMusic}/>}
        {!riding && nearbyStation && !view && <ContextAction icon="coffee" ref={outingButton} onClick={visitStation}
          shortcut={atTable?"E":"B"} label={atTable?"Caf\u00e9 table":nearbyStation==="barista"?"Breakfast with the barista":"Orchard breakfast menu"}/>}
        {!riding && localStore && <ContextAction icon="inspect" hidden={Boolean(view)} ref={inspectButton}
          label={"Inspect "+localStore.name} shortcut="E" onClick={inspect}/>}
      </div>
    </div>
    <div className="game-sr-only" role="status">{!view && products[nearbyId] ? products[nearbyId].name + " nearby. Press E to inspect." : ""}</div>
    <div className="game-sr-only" role="status">{greeting ? "The café barista waves hello." : ""}</div>
    </div>
    {playing && <BasketballHUD room={multiplayer} onSpot={moveHoopsSpot} input={shotInput} exit={exitHoops} score={{...score,attempt:()=>setScore(current=>({...current,shots:current.shots+1,message:"Shot away"}))}}/>}
    <ShopPanel hunt={hunt} appearance={appearance} source={source} market={market} initialVariant={variant} onInspect={inspectCard} wardrobe={wardrobe} wear={wearing=>setWardrobe(current=>({...current,wearing}))} outing={outing} setOuting={setOuting} station={station} onPocket={()=>{setStation("pocket"); changeView("breakfast");}} panel={panel} view={view} product={products[selection]} onPreviewColor={(id,hex) => setPreview({id,hex})} cart={cart} order={order} onView={changeView} onClose={resume} onConfirm={confirmOrder}/>
  </main>{arcade && <Arcade initial={arcade} multiplayer={multiplayer} onClose={closeArcade}/>}</>;
}



