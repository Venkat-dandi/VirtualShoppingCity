import {freePassenger,roleFor,occupants,canBoard,createVehicles,exitPosition,findRide,seatPosition,stepVehicle,vehicleAirborne} from "../src/vehicles.js";

const reject=(message,status=409)=>{throw Object.assign(new Error(message),{status});};
export function createVehicleRelay(broadcast,getClient,people){
  let vehicles=createVehicles(), timer=null, lastTick=0;
  const inputs=new Map();
  const snapshot=()=>vehicles.map(vehicle=>({...vehicle}));
  function notify(){broadcast("vehicles",snapshot());}
  function seatedPose(id,pose){
    const v=findRide(vehicles,id);
    return v ? {...pose,...seatPosition(v,roleFor(v,id)),action:"sit",speed:0} : pose;
  }
  function tick(now=performance.now()){
    const dt=Math.min((now-lastTick)/1000,.2);
    lastTick=now;
    let dirty=false;
    for(const v of vehicles){
      const command=inputs.get(v.id), active=command && now-command.at<900;
      const input=active?command:null;
      const jumpRequested=input?.jumpSeq>v.lastJumpSeq;
      const driving=Boolean(v.driver && (input?.throttle || input?.turn || jumpRequested || v.speed || v.steer));
      if(v.height>0 || v.blocked || v.nitro || driving){
        const previousHeight=v.height;
        const previousSupport=v.supportHeight, settling=Boolean(v.blocked || v.nitro);
        stepVehicle(v,input,dt,vehicles);
        dirty ||= driving || settling || v.height!==previousHeight || v.supportHeight!==previousSupport;
        for(const id of occupants(v)){
          const person=id && getClient(id);
          if(person?.pose)person.pose=seatedPose(id,person.pose);
        }
      }
    }
    if(dirty)notify();
    if(!vehicles.some(v=>v.driver || vehicleAirborne(v)))stopTimer();
  }
  function stopTimer(){
    clearInterval(timer);timer=null;
  }
  function release(id){
    const v=findRide(vehicles,id);
    if(!v)return null;
    const seat=roleFor(v,id), person=getClient(id);
    if(person && vehicleAirborne(v))reject("Wait for the vehicle to land before getting out.");
    const pedestrians=Array.from(people()).filter(other=>other!==person && other.pose && !findRide(vehicles,other.id)).map(other=>other.pose);
    const exit=exitPosition(v,seat,vehicles,pedestrians);
    if(person && !exit)reject("There is no space to get out here.");
    v[seat]=null;
    if(seat==="driver"){
      inputs.delete(v.id);v.speed=0;v.steer=0;v.nitro=false;v.blocked=null;
    }
    if(person?.pose){
      person.pose={...person.pose,...exit,speed:0,action:null};
      broadcast("pose",{id,pose:person.pose});
    }
    if(!vehicles.some(v=>v.driver || vehicleAirborne(v)))stopTimer();
    notify();
    return exit;
  }
  function action(client,body,boardingPose=client.pose){
    const {type,vehicle,seat}=body;
    const v=vehicles.find(item=>item.id===vehicle);
    if(!v)reject("Unknown vehicle.",400);
    const current=findRide(vehicles,client.id);
    if(type==="board"){
      if(seat!=="driver" && seat!=="passenger")reject("Choose a seat.",400);
      if(current===v && (v.driver===client.id?"driver":"passenger")===seat)return;
      if(current)reject("Get out before boarding another seat.");
      if(client.downUntil>Date.now() || !canBoard(v,boardingPose))reject("Stand beside the stopped vehicle to board.");
      const assigned=seat==="driver"?seat:freePassenger(v);
      if(!assigned || v[assigned])reject("That seat is occupied.");
      v[assigned]=client.id;
      if(seat==="driver"){
        client.lastDriveSequence=-1;
        v.lastJumpSeq=0;
      }
      client.pose=seatedPose(client.id,boardingPose);
      if(seat==="driver" && !timer){
        lastTick=performance.now();timer=setInterval(tick,50);timer.unref();
      }
      notify();
      broadcast("pose",{id:client.id,pose:client.pose},client);
      return;
    }
    if(current!==v)reject("Board this vehicle first.");
    if(type==="exit")return {exit:release(client.id)};
    if(type!=="drive")reject("Unknown vehicle action.",400);
    if(v.driver!==client.id)reject("Only the driver can steer.");
    if(![-1,0,1].includes(body.throttle) || ![-1,0,1].includes(body.turn))reject("Invalid driving controls.",400);
    if(body.nitro!==undefined && typeof body.nitro!=="boolean")reject("Invalid nitro control.",400);
    if(body.jumpSeq!==undefined && (!Number.isSafeInteger(body.jumpSeq) || body.jumpSeq<0))reject("Invalid jump sequence.",400);
    if(body.seq!==undefined){
      if(!Number.isSafeInteger(body.seq) || body.seq<0)reject("Invalid input sequence.",400);
      if(body.seq<=client.lastDriveSequence)return;
      client.lastDriveSequence=body.seq;
    }
    inputs.set(v.id,{throttle:body.throttle,turn:body.turn,nitro:body.nitro??false,
      jumpSeq:body.jumpSeq??v.lastJumpSeq,at:performance.now()});
  }
  return {snapshot,action,release,seatedPose,ride:id=>findRide(vehicles,id),
    reset(){stopTimer();inputs.clear();vehicles=createVehicles();}};
}
