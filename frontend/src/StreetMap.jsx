import {mallStores} from "./mallStores.js";
import {bowlOrigin,laneCount,laneX} from "./bowlLayout.js";
import {hallOrigin,pads,park as jumpPark} from "./trampoline.js";
import {arcadeSite,mallSite,plaza} from "./mallSite.js";
import {harborSite,harborStart,harborAvenues,harborStreets,harborBuildings,harborHalfWidth} from "./harbor.js";
﻿import React, {memo, useEffect, useRef, useState} from "react";
import {avenues, avenueHalfWidth, blocks, cityBounds, crossStreets, northEntrance, northTrees, streetHalfWidth} from "./cityExpansion.js";
import {HuntCard} from "./ShoppingHunt.jsx";
import {testDrivePark as park} from "./testDrivePark.js";
import {rooftopDestination} from "./rooftopRelay.js";
import {deliveryPickup} from "./deliveryRoute.js";
import {attractions} from "./cityAttractions.js";
import {cityBuildings} from "./cityBuildings.js";
import {basketballCourt} from "./basketballCourt.js";
import {square} from "./FountainSquare.jsx";
import {arcades} from "./arcades.js";
import {shops} from "./district.js";
import {shopFootprints} from "./shopFootprints.js";
import {cinemaSite} from "./cinemaSite.js";
import {westMarket,westLane,westStalls,westBeds} from "./westMarket.js";
import "./minimap.css";

const cafe = {id:"cafe", name:"Alder & Ash", x:0, z:0, color:"#315947"};
const locations = [cafe, ...shops, square, ...arcades,...westStalls.map(s=>({...s,name:s.sign}))];
const destinations = [...attractions,basketballCourt,deliveryPickup,rooftopDestination,park,westMarket,cinemaSite,harborSite,mallSite];
const mallPins=mallStores.map(s=>({
  id:"solara-"+s.level+"-"+s.i, name:(s.level?"L1":"G")+" / "+s.name,
  x:mallSite.x+s.x,z:mallSite.z+s.z,level:s.level,kind:s.kind
}));
mallPins.push({...arcadeSite,name:"G / "+arcadeSite.name});
const {minX,maxX,minZ,maxZ} = cityBounds;
const roads = [
  {path:`M${minX} 10H${maxX}`, width:6.6},
  {path:`M-92 10H${minX}`, width:6.6},
  {path:`M17.3 ${northEntrance}V${harborStart}`, width:4.6},
  ...harborAvenues.map(x=>({path:`M${x} ${x===17.3?harborStart:harborStreets[0]}V${harborStreets.at(-1)}`,width:2*harborHalfWidth})),
  ...harborStreets.map(z=>({path:`M${harborAvenues[0]-harborHalfWidth} ${z}H${harborAvenues.at(-1)+harborHalfWidth}`,width:2*harborHalfWidth})),
  ...avenues.map(x => ({path:`M${x} ${northEntrance}V${minZ}`, width:avenueHalfWidth*2})),
  ...crossStreets.map(z => ({path:`M${minX} ${z}H${maxX}`, width:streetHalfWidth*2}))
];
const footprints = [
  {...cafe,width:9,depth:6},
  {...cinemaSite,width:42,depth:26},
  ...shopFootprints,
  ...arcades.map(shop=>({...shop,width:6.85,depth:5.8})),
  ...westStalls.map(s=>({...s,width:8.1,depth:4.25})),
  ...harborBuildings.map(b=>({...b,id:b.name})),
  ...cityBuildings
];

// Both scales use the same metre-based plan as the collision and building geometry.
const MapGround = memo(function MapGround() {
  return <g className="map-ground-art">
    <rect x={minX} y={minZ} width={maxX-minX} height={maxZ-minZ} fill="#52605d" stroke="#99a794" strokeWidth=".35"/>
    <rect x={minX} y={harborStart} width={maxX-minX} height={maxZ-harborStart} fill="#51786b"/>
    <rect x={42} y={plaza.minZ} width={103} height={88} fill="#a59882"/>
    <circle cx={100} cy={110} r={39} fill="#225959" stroke="#e5bd79"/>
    <path d="M42 110H76" stroke="#eadab1" strokeWidth={7}/>
    <circle cx={100} cy={110} r={27} fill="#b5b6a6" stroke="#eadab1"/>
    {Array.from({length:16},(_,i)=><path key={i} transform={`rotate(${i*22.5+11.25} 100 110)`} d="M127 110H139" stroke="#80a8a1" strokeWidth={.5}/>)}
    <path d="M61 110H72" stroke="#eac586" strokeWidth={5}/>
    <path d="M84 104V116 M116 104V116" stroke="#475158" strokeWidth={3}/>
    <path d="M82 113L84 116L86 113 M114 107L116 104L118 107" stroke="#ffe495" strokeWidth={.8} fill="none"/>
    <circle cx={100} cy={110} r={5} fill="#49a8b3"/>
    {[westMarket,westLane].map(b=><rect key={b.minX} x={b.minX} y={b.minZ} width={b.maxX-b.minX} height={b.maxZ-b.minZ} fill="#ac9d83" stroke="#c9bc95" strokeWidth=".36"/>)}
    {westBeds.map(([x,z])=><rect key={x+":"+z} x={x-1.7} y={z-1.2} width="3.4" height="2.4" rx=".55" fill="#5c795d"/>)}
    <circle cx={park.x} cy={park.z} r={park.radius} fill="#728582" stroke="#aaac8e" strokeWidth=".6"/>
    <circle cx={park.x} cy={park.z} r={park.radius-6} fill="none" stroke="#3e5559" strokeWidth="9"/>
    <circle cx={park.x} cy={park.z} r={park.radius-6} fill="none" stroke="#d4c6a6" strokeWidth=".45" strokeDasharray="2 2"/>
    <path d={`M${park.roadStart} ${park.z}H${park.roadEnd+2}`} stroke="#83908d" strokeWidth={park.roadHalfWidth*2}/>
    <g fill="none" stroke="#394441">{roads.map(r=><path key={r.path} d={r.path} strokeWidth={r.width+.7}/>)}</g>
    <g fill="none" stroke="#c5c7b2">{roads.map(r=><path key={r.path} d={r.path} strokeWidth={r.width}/>)}</g>
    {blocks.filter(b=>b.activity).map(b=><rect key={b.id} x={b.x-b.width/2} y={b.z-b.depth/2} width={b.width} height={b.depth} fill="#4a7961" rx=".65"/>)}
    <g transform={`translate(${basketballCourt.x} ${basketballCourt.z})`} fill="none" stroke="#eadabc" strokeWidth=".23">
      <rect x={-basketballCourt.width/2} y={-basketballCourt.depth/2} width={basketballCourt.width} height={basketballCourt.depth} fill={basketballCourt.color} rx=".3"/>
      <path d="M-6.5 0H6.5 M-1.4 0a1.4 1.4 0 1 1 2.8 0a1.4 1.4 0 1 1 -2.8 0"/>
      <path fill="#b6684d" d="M-1.6 -10v4h3.2v-4z M-1.6 10v-4h3.2v4z"/>
    </g>
    <rect x="20.1" y="-3.65" width="11.8" height="9.5" fill="#709277" rx=".5"/>
    <ellipse cx={square.x} cy={square.z} rx="1.66" ry="1.66" fill="#9ed9cc" stroke="#2c5c58" strokeWidth=".38"/>
    {northTrees.map(([x,z])=><ellipse key={x+":"+z} cx={x} cy={z} rx=".8" ry=".8" fill="#35604e"/>)}
    {footprints.map(b=><rect key={b.id} x={b.x-b.width/2} y={b.z-b.depth/2} width={b.width} height={b.depth}
      fill={b.floors ? "#899894" : "#839e99"} stroke="#2e4240" strokeWidth=".45" rx=".18"/>)}
    {[cafe,...shops].map(shop=><path key={shop.id} d={`M${shop.x-.8} ${shop.z + (shop.z === 0 ? 3 : -3)}h1.6`}
      stroke="#f6eac5" strokeWidth=".7"/>)}
  </g>;
});

const radius = 25;
const spawn = {x:0,z:8.2,yaw:0};
const arrow = "M0 -2.45L1.65 1.85L0 1.18L-1.65 1.85Z";

function updateAttribute(element, attribute, value) {
  if (element.getAttribute(attribute) !== value) element.setAttribute(attribute,value);
}

function VehiclePins({poseRef}) {
  const layer=useRef(null);
  useEffect(()=>{
    function update(){
      for(const pin of layer.current.children){
        const vehicle=poseRef.current.vehicles?.find(v=>v.kind===pin.dataset.kind);
        updateAttribute(pin,"visibility",vehicle?"visible":"hidden");
        if(vehicle)updateAttribute(pin,"transform",`translate(${vehicle.x.toFixed(2)} ${vehicle.z.toFixed(2)}) rotate(${(-vehicle.yaw*180/Math.PI).toFixed(1)})`);
      }
    }
    update();
    const timer=setInterval(update,100);
    return ()=>clearInterval(timer);
  },[poseRef]);
  return <g ref={layer} stroke="#163d39" strokeWidth=".32">
    <g data-kind="bus" visibility="hidden"><title>Solara Shuttle</title>
      <rect x="-1.18" y="-3.45" width="2.36" height="6.9" rx=".48" fill="#fa7281"/>
      <path d="M-.9 -2.4H.9M0 -1.5V2.6" strokeWidth=".5"/>
    </g>
    <g data-kind="car" visibility="hidden"><title>Market Roadster</title>
      <rect x="-.95" y="-1.95" width="1.9" height="3.9" rx=".56" fill="#59ded0"/>
      <path d="M-.62 -.55H.62M-.52 .8H.52" strokeWidth=".44"/>
    </g>
    <g data-kind="bike" visibility="hidden"><title>Amber Café Racer</title>
      <rect x="-.32" y="-1.45" width=".64" height="2.9" rx=".29" fill="#ffbd67"/>
      <path d="M-.72 -.68H.72" stroke="#efac54" strokeWidth=".62"/>
    </g>
  </g>;
}

const friendColors = ["#62e5fc", "#ff91be", "#b7a1ff", "#aaf487", "#ffad80", "#90adff"];

function friendColor(id) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return friendColors[hash % friendColors.length];
}

function FriendPin({friend, selected, transform, radar = false}) {
  return <g data-peer-id={friend.id} transform={transform} visibility={radar ? "hidden" : "visible"}
    className={selected ? "friend-pin selected" : "friend-pin"} fill={friend.color}>
    <title>{friend.name}</title>
    {selected && <circle r="3.25" fill="none" stroke="#fff" strokeWidth=".55"/>}
    <path className="friend-bearing" d="M-1.55 -1.6 0 -3.6 1.55 -1.6Z" stroke="#102b35" strokeLinejoin="round" strokeWidth=".36"/>
    <circle r="2.2" stroke="#102b35" strokeWidth=".45"/>
    <text fontSize="2.75" y="1" textAnchor="middle" fontWeight="800" fill="#102b35">{Array.from(friend.name)[0]?.toUpperCase()}</text>
  </g>;
}

const JumpMap=memo(function JumpMap(){
  return <g transform={`translate(${mallSite.x+hallOrigin[0]} ${mallSite.z+hallOrigin[2]}) rotate(${-jumpPark.angle*180/Math.PI})`}>
    <rect x="-70" y="-87" width="140" height="140" fill="#15152d"/>
    <rect x="-18" y="-34" width="36" height="34" fill="#39364e" stroke="#aba7ca" strokeWidth=".4"/>
    {pads.map(({x,z,w,d,color},i)=><rect key={i} x={x-w/2} y={z-d/2} width={w} height={d} rx=".25" fill={color} opacity=".8"/>)}
    <path d="M10 -10h7v-6h-7Z" fill="#bc8c40"/>
    <path d="M-6 -23v-6h8" stroke="#ff79bc" strokeWidth="1.6" fill="none"/>
    <rect x="3" y="-24.5" width="4" height="3" fill="#ffdc5e"/>
    <path d="M-2 0h4v2h-4Z" fill="#fff"/>
    <text y="5" textAnchor="middle" fontSize="2.5" fill="white">EXIT</text>
  </g>;
});

const LaneMap=memo(function LaneMap(){
  return <g transform={`translate(${mallSite.x+bowlOrigin[0]} ${mallSite.z+bowlOrigin[2]})`}>
    <rect x="-70" y="-87" width="140" height="140" fill="#081524"/>
    <rect x="-18" y="-34" width="36" height="34" fill="#193a47" stroke="#78dedd" strokeWidth=".4"/>
    {Array.from({length:laneCount},(_,i)=><g key={i} transform={`translate(${laneX(i)} 0)`}>
      <rect x="-1.3" y="-32" width="2.6" height="20" fill="#e8ac67"/>
      <path d="M-1.3 -12h2.6v4h-2.6Z" fill="#2d606b"/>
      <text y="-9" fontSize="2.8" textAnchor="middle" fill="white">{i+1}</text>
      <circle data-lane={i} cy="-7.3" r=".65" fill="#39fbee"/>
    </g>)}
    <path d="M-1.5 0h3v2h-3Z" fill="white"/>
    <text y="5" textAnchor="middle" fontSize="2.5" fill="white">EXIT</text>
  </g>;
});

function LiveRadar({poseRef, destination, multiplayer, roster, tracked}) {
  const arena=useRef(null), lanes=useRef(null);
  const ground = useRef(null), player = useRef(null), pin = useRef(null), friends = useRef(null);
  useEffect(() => {
    let frame, last = -Infinity;
    const layer = friends.current;
    const terminals=lanes.current.querySelectorAll("[data-lane]");
    function update(time) {
      // Track the live world without re-rendering React or repainting an idle map.
      if (time - last >= 30 && !poseRef?.current?.pulse && !poseRef?.current?.bowling?.watch) {
        last = time;
        const {x,z,yaw} = poseRef?.current ?? spawn;
        const playing=Boolean(poseRef?.current?.parkGame);
        const bowling=poseRef?.current?.bowling;
        updateAttribute(arena.current,"display",playing?"inline":"none");
        updateAttribute(lanes.current,"display",bowling?"inline":"none");
        if(bowling)for(const dot of terminals){
          const i=Number(dot.dataset.lane);
          updateAttribute(dot,"fill",bowling.lane===i?"white":bowling.lanes[i]?"#ff9556":"#39fbee");
        }
        if(pin.current)updateAttribute(pin.current,"display",playing || bowling?"none":"inline");
        updateAttribute(ground.current, "transform", `translate(${(-x).toFixed(2)} ${(-z).toFixed(2)})`);
        updateAttribute(player.current, "transform", `rotate(${(-yaw*180/Math.PI).toFixed(1)})`);
        if (destination && pin.current) {
          const dx=destination.x-x, dz=destination.z-z;
          const scale = Math.min(1,(radius-3.4)/(Math.hypot(dx,dz)||1));
          updateAttribute(pin.current, "transform", `translate(${(dx*scale).toFixed(2)} ${(dz*scale).toFixed(2)})`);
        }
        const peers = multiplayer?.current?.peers;
        let nearby = 0;
        for (const dot of layer.children) {
          const pose = peers?.get(dot.dataset.peerId)?.pose;
          updateAttribute(dot,"visibility",pose ? "visible" : "hidden");
          if (!pose) continue;
          const dx=pose.x-x, dz=pose.z-z;
          const distance=Math.hypot(dx,dz);
          const scale=Math.min(1,(radius-4.2)/(distance||1));
          // Separate players sharing a spawn point from the local heading arrow.
          const angle=distance<0.1 ? nearby++ * 2.4 : Math.atan2(dx,-dz);
          const reach=Math.max(5.5,distance*scale);
          updateAttribute(dot,"transform",`translate(${(Math.sin(angle)*reach).toFixed(2)} ${(-Math.cos(angle)*reach).toFixed(2)})`);
          const bearing=dot.querySelector(".friend-bearing");
          updateAttribute(bearing,"visibility",scale<1 ? "visible" : "hidden");
          if (scale<1) updateAttribute(bearing,"transform",`rotate(${(Math.atan2(dx,-dz)*180/Math.PI).toFixed(1)})`);
        }
      }
      frame=requestAnimationFrame(update);
    }
    update(performance.now());
    return () => cancelAnimationFrame(frame);
  },[poseRef,destination,multiplayer]);

  return <svg className="city-radar" viewBox="-25 -25 50 50" aria-hidden="true">
    <g className="radar-ground" ref={ground}><MapGround/><VehiclePins poseRef={poseRef}/><g ref={arena} display="none"><JumpMap/></g><g ref={lanes} display="none"><LaneMap/></g></g>
    {destination && <g className="radar-pin" ref={pin}>
      <path d="M0 -1.9L1.85 0L0 1.9L-1.85 0Z" fill="#ffc359" stroke="#553622" strokeWidth=".5"/>
    </g>}
    <g className="radar-friends" ref={friends}>
      {roster.map(friend=><FriendPin key={friend.id} friend={friend} selected={friend.id===tracked} radar/>)}
    </g>
    <circle r="3.9" fill="#143e45" fillOpacity=".28"/>
    <path ref={player} className="radar-player" d={arrow} fill="#fffef3" stroke="#142f2e" strokeWidth=".62" strokeLinejoin="round"/>
  </svg>;
}

export default function StreetMap({hunt,marker, poseRef, multiplayer, destination, onDestination}) {
  const [overview, setOverview] = useState(true);
  const panel = useRef(null);
  const [roster,setRoster] = useState([]);
  const [tracked,setTracked] = useState(null);
  useEffect(()=>{
    // The radar reads live poses directly. Only refresh distances and plan coordinates while expanded.
    let previous=[];
    function refresh(){
      const peers=multiplayer?.current?.peers;
      const open=panel.current.open;
      const origin=poseRef.current;
      const next=[];
      for (const peer of peers?.values() ?? []) {
        if (!peer.pose) continue;
        const {x,z}=peer.pose;
        const distance=open ? Math.round(Math.hypot(x-origin.x,z-origin.z)) : null;
        next.push({id:peer.id,name:peer.name,color:friendColor(peer.id),x:open ? x : null,z:open ? z : null,distance});
      }
      if (previous.length===next.length && next.every((peer,i)=>{
        const last=previous[i];
        return peer.id===last.id && peer.name===last.name && peer.x===last.x && peer.z===last.z && peer.distance===last.distance;
      })) return;
      previous=next;
      setRoster(next);
      setTracked(id=>peers?.has(id) ? id : null);
    }
    const element=panel.current;
    function closeOutside(event){
      if(element.open && !element.contains(event.target)) element.open=false;
    }
    document.addEventListener("pointerdown",closeOutside,true);
    element.addEventListener("toggle",refresh);
    refresh();
    const timer=setInterval(refresh,200);
    return ()=>{
      clearInterval(timer);
      element.removeEventListener("toggle",refresh);
      document.removeEventListener("pointerdown",closeOutside,true);
    };
  },[multiplayer,poseRef]);
  const ordered=tracked ? roster.filter(f=>f.id!==tracked).concat(roster.filter(f=>f.id===tracked)) : roster;
  const top = overview ? minZ : Math.min(cinemaSite.z-14,westMarket.minZ);
  const right=overview ? Math.max(plaza.maxX,park.x+park.radius) : maxX;
  const bottom=overview ? Math.max(maxZ,park.z+park.radius) : harborStart;
  const left=westMarket.minX;
  const viewBox = [left-1,top-1,right-left+2,bottom-top+2].join(" ");
  function mark(place) {
    onDestination(place);
    panel.current.open = false;
    document.querySelector(".world")?.focus({preventScroll:true});
  }
  return <details className="street-map city-map" ref={panel} onKeyDown={e=>{
    if(e.key==="Escape" && panel.current.open) {
      e.stopPropagation(); e.preventDefault();
      panel.current.open=false;
      panel.current.querySelector("summary").focus();
    }
  }}>
    <summary aria-label="Street map" title="Open or close the street map">
      <LiveRadar poseRef={poseRef} destination={destination} multiplayer={multiplayer} roster={ordered} tracked={tracked}/>
      <span aria-hidden="true" className="radar-north">N</span>
    </summary>
    <div className="directory">
      <div className="map-tabs" role="group" aria-label="Map area">
        <button aria-pressed={overview} onClick={() => setOverview(true)}>Whole city</button>
        <button aria-pressed={!overview} onClick={() => setOverview(false)}>Market shops</button>
      </div>
      <svg className="city-plan" viewBox={viewBox} role="img" aria-label="Street map and player position" aria-describedby="map-directions">
        <MapGround/>
        <VehiclePins poseRef={poseRef}/>
        {overview ? destinations.map((place,i)=><g key={place.id}>
          <rect x={place.x-3.4} y={place.z-3.4} width="6.8" height="6.8" rx="1.5" fill="#234940"
            stroke={destination?.id===place.id ? "#ffc359" : "#eef8df"} strokeWidth=".6"/>
          <text x={place.x} y={place.z+1.55} textAnchor="middle" fill="white" fontSize="4.6">{i+1}</text>
        </g>) : locations.map((shop,i)=><text key={shop.id} x={shop.x} y={shop.z+1} textAnchor="middle"
          fill="white" stroke="#20392f" strokeWidth=".3" paintOrder="stroke" fontSize="2.8" fontWeight="700">{i+1}</text>)}
        <circle ref={marker} cx="0" cy="8.2" r={overview ? 1.7 : .85} stroke="white" strokeWidth=".45" fill="#192e46"/>
        {ordered.map(f=>f.x!==null && <FriendPin key={f.id} friend={f} selected={tracked===f.id}
          transform={`translate(${f.x} ${f.z}) scale(${overview ? 2.35 : 1.4})`}/>)}
      </svg>
      {roster.length>0 && <div className="map-friends" role="group" aria-label="Locate friends">
        {roster.map(f=><button key={f.id} aria-pressed={tracked===f.id}
          title={tracked===f.id ? "Stop highlighting "+f.name : "Highlight "+f.name+" on both maps"}
          onClick={()=>{setTracked(tracked===f.id ? null : f.id);setOverview(true);}}>
          <span style={{backgroundColor:f.color}}>{Array.from(f.name)[0]?.toUpperCase()}</span>
          <strong>{f.name}</strong><small>{f.distance} m</small>
        </button>)}
      </div>}
      {overview ? <>
        <p id="map-directions">North is up. Select a destination to pin it on the minimap.</p>
        <ul className="radar-key" aria-label="Minimap symbols">
          <li><span aria-hidden="true">▲</span> You</li><li><span aria-hidden="true">●</span> Friend</li>
          <li><span aria-hidden="true">◆</span> Destination</li>
          <li>Teal car · Amber motorbike / Coral shuttle</li>
        </ul>
        <ol className="map-places">{destinations.map(place => <li key={place.id}>
          <button onClick={() => mark(place)}>{place.name}</button><small>{place.hint}</small>
        </li>)}</ol>
        <details className="solara-guide">
          <summary>Solara Galleria directory</summary>
          <p>Enter from the west. Turn right at the atrium and follow the ground-floor shops past Atelier No. 1 for Tide Lanes. Take the west escalator up to Trampoline World and the food court. Ride down on the east side. Pick a door to mark it on the radar.</p>
          {[0,1].map(level=><section key={level}>
            <strong>{level?"L1 / Gallery and food court":"G / Ground floor"}</strong>
            <div>{mallPins.filter(p=>p.level===level).map(p=>
              <button key={p.id} aria-pressed={destination?.id===p.id} onClick={()=>mark(p)}>
                {p.name.split(" / ")[1]}{p.kind==="food"?" (food)":p.kind==="kiosk"?" (kiosk)":""}
              </button>)}</div>
          </section>)}
        </details>
        <HuntCard game={hunt} pin={mark}/>
        {destination && <button className="map-clear" onClick={() => mark(null)}>Clear destination</button>}
      </> : <>
        <p id="map-directions">Loom Studio is west of the café. Across the road are Orchard Market and Arcade Mall. Continue west for the four Westworks stalls.</p>
        <ol>{locations.map(shop => <li key={shop.id}>{shop.name}</li>)}</ol>
      </>}
    </div>
  </details>;
}
