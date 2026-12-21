import test from "node:test";
import assert from "node:assert/strict";
import {createDeliveryRelay} from "./deliveryRelay.mjs";
import {deliveryPickup,deliveryStops,deliveryTime,nearDelivery} from "../src/deliveryRoute.js";

function room(){
  let now=1000;
  const clients=["Aster","Birch","Cedar"].map(name=>({id:name,name,pose:null}));
  const notices=[];
  const relay=createDeliveryRelay((event,data)=>notices.push({event,data}),id=>clients.find(client=>client.id===id),()=>now);
  function stand(client,place){client.pose={x:place.x,y:.1,z:place.z};}
  function act(client,type,step){relay.action(client,{type,step,raceId:relay.snapshot()?.id});}
  return {relay,notices,clients,stand,act,advance:ms=>{now+=ms;}};
}

test("two café runners start together, hand off in order and finish independently",()=>{
  const {relay,notices,clients:[a,b,c],stand,act,advance}=room();
  assert.throws(()=>act(a,"open"),/café/);
  stand(a,deliveryPickup);act(a,"open");
  assert.throws(()=>act(a,"join"),/booked/);
  assert.throws(()=>act(b,"join"),/café/);
  stand(b,deliveryPickup);act(b,"join");
  assert.deepEqual(relay.snapshot().riders.map(r=>r.name),["Aster","Birch"]);
  assert.throws(()=>act(c,"drop",0),/no active/);
  assert.throws(()=>act(a,"drop",0),/handoff/);
  stand(a,deliveryStops[1]);assert.throws(()=>act(a,"drop",1),/changed/);
  for(const player of [a,b]){stand(player,deliveryStops[0]);act(player,"drop",0);}
  assert.throws(()=>act(a,"drop",0),/changed/);
  advance(5600);stand(a,deliveryStops[1]);act(a,"drop",1);
  const first=relay.snapshot();
  assert.equal(first.phase,"running");assert.equal(first.riders[0].time,5600);
  advance(1200);stand(b,deliveryStops[1]);act(b,"drop",1);
  assert.equal(relay.snapshot().phase,"finished");
  assert.deepEqual(relay.snapshot().riders.map(r=>r.time),[5600,6800]);
  assert.equal(first.riders[1].time,null);
  assert.equal(notices.at(-1).event,"delivery");
  assert.equal(deliveryTime(61820),"1:01.8");
});

test("withdrawal, stale race messages, and grounded handoff checks",()=>{
  const {relay,clients:[a,b],stand,act}=room();
  stand(a,deliveryPickup);stand(b,deliveryPickup);
  act(a,"open");const old=relay.snapshot().id;
  relay.leave(a.id);assert.equal(relay.snapshot(),null);
  act(a,"open");assert.throws(()=>relay.action(b,{type:"join",raceId:old}),/ended/);
  stand(a,deliveryStops[0]);assert.throws(()=>act(b,"join"),/opponent left/);
  stand(a,deliveryPickup);act(a,"open");act(b,"join");
  relay.leave(b.id);assert.equal(relay.snapshot().riders[1].withdrawn,true);
  stand(a,deliveryStops[0]);a.pose.y=4;assert.equal(nearDelivery(a.pose,deliveryStops[0]),false);
  assert.throws(()=>act(a,"drop",0),/handoff/);
  relay.leave(a.id);assert.equal(relay.snapshot().phase,"finished");
});
