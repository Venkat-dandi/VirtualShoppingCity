import {randomUUID} from "node:crypto";
import {deliveryPickup,deliveryStops,nearDelivery} from "../src/deliveryRoute.js";

function reject(message,status=409) { throw Object.assign(new Error(message),{status}); }

export function createDeliveryRelay(broadcast,getClient,clock=Date.now) {
  let race = null;
  function snapshot() {
    if (!race) return null;
    return {...race,elapsed:race.started===null ? 0 : Math.max(0,clock()-race.started),
      riders:race.riders.map(rider=>({...rider}))};
  }
  function announce(){ broadcast("delivery",snapshot()); }
  function rider(client){return {id:client.id,name:client.name,step:0,time:null,withdrawn:false};}
  function leave(id) {
    const runner=race?.riders.find(r=>r.id===id);
    if (!runner) return;
    if(race.phase==="waiting"){race=null;}
    else if(race.phase==="running" && runner.time===null && !runner.withdrawn){
      runner.withdrawn=true;
      if(race.riders.every(r=>r.time!==null || r.withdrawn))race.phase="finished";
    } else return;
    announce();
  }
  function action(client,body) {
    const {type,raceId,step}=body;
    if(!["open","join","drop","leave"].includes(type))reject("Unknown delivery action.",400);
    if(type==="open"){
      if(race && race.phase!=="finished")reject("A coffee race is already open.");
      if(!nearDelivery(client.pose,deliveryPickup))reject("Meet at the café dispatch stand to collect your coffees.");
      race={id:randomUUID(),phase:"waiting",started:null,riders:[rider(client)]};
    } else {
      if(!race || raceId!==race.id)reject("This delivery race has ended.");
      const runner=race.riders.find(r=>r.id===client.id);
      if(type==="join"){
        if(race.phase!=="waiting" || runner)reject("This race is already booked.");
        if(!nearDelivery(client.pose,deliveryPickup))reject("Collect your coffees at the café.");
        if(!nearDelivery(getClient(race.riders[0].id)?.pose,deliveryPickup)){
          race=null;announce();reject("Your opponent left the café. Open a new race.");
        }
        race.riders.push(rider(client));
        race.started=clock();race.phase="running";
      } else if(type==="leave"){
        if(!runner)reject("You are not entered in this race.");
        leave(client.id);return;
      } else {
        if(race.phase!=="running" || !runner || runner.withdrawn || runner.time!==null)reject("You have no active delivery.");
        if(!Number.isInteger(step) || step!==runner.step)reject("That order has already changed.");
        if(!nearDelivery(client.pose,deliveryStops[step]))reject("Stand beside the marked handoff point.");
        runner.step++;
        if(runner.step===deliveryStops.length)runner.time=Math.max(0,clock()-race.started);
        if(race.riders.every(r=>r.time!==null || r.withdrawn))race.phase="finished";
      }
    }
    announce();
  }
  return {snapshot,action,leave,reset(){race=null;}};
}
