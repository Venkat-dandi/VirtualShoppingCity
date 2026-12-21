import {shops} from "./district.js";

// Heights are the upper surface of the roof trim (0.20 m above each facade).
export const roofGates = ["clothing","grocery","mall","electronics"].map(id => {
  const shop = shops.find(candidate => candidate.id === id);
  return {name:shop.name, x:shop.x, z:shop.z, y:id==="mall" ? 5.75 : 4.10};
});
export const rooftopDestination = {id:"roof-relay", name:"Rooftop Relay", x:roofGates[0].x,z:roofGates[0].z,
  hint:"Jump onto the ring on Loom Studio to start. Land on Orchard Market, Arcade Mall and Circuit Supply in order."};

export function newRoofRun(){
  return {next:0,start:0,best:0,last:0,gate:-1};
}
// Both local physics and the shared relay pass feet-height coordinates.
export function stepRoofRun(run, feet, now){
  if(feet.y<1.2){
    run.gate=-1;
    if(run.next){run.next=0;return "reset";}
    return null;
  }
  const gate=roofGates.findIndex(g=>Math.abs(feet.y-g.y)<.17 && Math.hypot(feet.x-g.x,feet.z-g.z)<2.05);
  if(gate===run.gate)return null;
  run.gate=gate;
  if(gate!==run.next)return null;
  if(gate===0){run.start=now;run.next=1;return "start";}
  if(gate===roofGates.length-1){
    run.last=Math.max(1,Math.round(now-run.start));
    run.best=run.best?Math.min(run.best,run.last):run.last;
    run.next=0;
    return "finish";
  }
  run.next++;
  return "gate";
}

export function roofTime(ms){return (ms/1000).toFixed(2)+" s";}
