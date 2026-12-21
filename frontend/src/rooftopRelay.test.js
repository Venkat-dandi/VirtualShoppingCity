import test from "node:test";
import assert from "node:assert/strict";
import {newRoofRun, roofGates, stepRoofRun} from "./rooftopRelay.js";
import {createRoofRace} from "../server/roofRace.mjs";

test("roof route requires landings in order, resets at street level and retains fastest finish",()=>{
  const run=newRoofRun(), [loom,orchard,mall,circuit]=roofGates;
  assert.equal(stepRoofRun(run,{...loom,y:7},0),null);
  assert.equal(stepRoofRun(run,loom,100),"start");
  assert.equal(stepRoofRun(run,circuit,200),null);
  assert.equal(stepRoofRun(run,orchard,300),"gate");
  assert.equal(stepRoofRun(run,{...mall,y:.11},400),"reset");
  assert.equal(stepRoofRun(run,circuit,500),null);
  function finish(start,delta){
    for(const [i,g] of roofGates.entries())stepRoofRun(run,g,start+i*delta);
  }
  finish(1000,3000);
  assert.equal(run.best,9000);
  assert.equal(stepRoofRun(run,circuit,11000),null);
  finish(20000,3500);
  assert.equal(run.best,9000);
  assert.equal(run.last,10500);
});

test("a walking jump can reach each ring on the descending arc with the current capsule velocity",()=>{
  // Integrate the horizontal controller's acceleration and Rapier gravity at 60 Hz.
  for(let i=1;i<roofGates.length;i++){
    const from=roofGates[i-1],to=roofGates[i];
    let y=from.y,rise=20.6,distance=0,speed=0;
    for(let frame=0;frame<300;frame++){
      speed+=(8-speed)*.24;
      distance+=speed/60;rise-=9.81/60;y+=rise/60;
      if(rise<0 && y<=to.y)break;
    }
    assert.ok(distance>Math.hypot(from.x-to.x,from.z-to.z)+1,to.name);
  }
});

test("room compares independent roof runs, reports the best and removes disconnected entries",()=>{
  const events=[],room=createRoofRace((type,rows)=>events.push({type,rows}));
  const a={id:"a",name:"Aster"}, b={id:"b",name:"Birch"};
  for(const [i,g] of roofGates.entries()){
    room.pose(a,g,1000+i*3100);room.pose(b,g,2000+i*3000);
  }
  assert.deepEqual(room.standings().map(s=>s.ms),[9000,9300]);
  assert.equal(events.length,2);
  for(const [i,g] of roofGates.entries())room.pose(b,g,20000+i*3500);
  assert.equal(events.length,2);
  room.remove(b);
  assert.deepEqual(events.at(-1),{type:"roof-standings",rows:[{id:"a",name:"Aster",ms:9300}]});
});
