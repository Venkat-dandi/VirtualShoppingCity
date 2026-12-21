import React,{useEffect,useState} from "react";
import "./vehicles.css";

export const vehicleNames={bus:"Solara Shuttle",car:"Market Roadster",bike:"Amber Café Racer"};
const stopLabels={boundary:"Road ends here",fixture:"Obstacle",vehicle:"Vehicle in the way"};

function Speedometer({poseRef}){
  const [speed,setSpeed]=useState(()=>poseRef.current.vehicleSpeedKmh??0);
  useEffect(()=>{
    const timer=setInterval(()=>setSpeed(poseRef.current.vehicleSpeedKmh??0),100);
    return ()=>clearInterval(timer);
  },[poseRef]);
  return <>{speed} km/h</>;
}

export default function VehicleControls({state,poseRef,board,jump,boost}){
  const kind=state.role ? state.kind : state.near;
  if(!kind)return null;
  const driver=state.role==="driver";
  return <section className={"vehicle-controls"+(state.nitro?" boosting":"")} aria-label="Vehicle controls">
    <div className="vehicle-dash">
      <strong>{vehicleNames[kind]}{kind==="bus" && " "+state.seats+"/10"}</strong>
      {state.role && <span>{driver ? state.reverse ? "Reverse" : "Driving" : "Passenger"} · <Speedometer poseRef={poseRef}/></span>}
    </div>
    {stopLabels[state.blocked] && <span className="vehicle-stop-hint" role="status">
      {stopLabels[state.blocked]} · {state.backing?"Drive forward to clear":"Reverse to clear"}
    </span>}
    <div className="vehicle-doors">
      {driver && kind!=="bus" && <><button disabled={state.airborne} onClick={jump}><kbd>Space</kbd> Jump</button>{boost}</>}
      {state.role ? <button disabled={state.airborne} onClick={()=>board(state.role)}><kbd>E</kbd> {kind==="bike"?"Get off":"Get out"}</button> : <>
        {state.driverAvailable && <button onClick={()=>board("driver")}><kbd>E</kbd> Drive</button>}
        {state.passengerAvailable && <button onClick={()=>board("passenger")}><kbd>P</kbd> Ride along</button>}
        {!state.driverAvailable && !state.passengerAvailable && <span>All seats taken</span>}
      </>}
    </div>
  </section>;
}
