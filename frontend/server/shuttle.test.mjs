import test from "node:test";
import assert from "node:assert/strict";
import {createVehicleRelay} from "./vehicleRelay.mjs";
import {createVehicles,stepVehicle,occupants,freePassenger,exitPosition} from "../src/vehicles.js";

test("one shared shuttle seats ten and reuses only released seats",t=>{
  const clients=new Map();
  const garage=createVehicleRelay(()=>{},id=>clients.get(id),()=>clients.values());
  t.after(()=>garage.reset());
  const bus=()=>garage.snapshot().find(v=>v.kind==="bus");
  const board=(id,seat="passenger")=>{
    const v=bus(),client={id,pose:{x:v.x-2,z:v.z,y:.1}};
    clients.set(id,client);
    garage.action(client,{type:"board",vehicle:"bus",seat});
  };
  board("driver","driver");
  for(let i=1;i<=9;i++)board("r"+i);
  assert.equal(new Set([...clients.values()].map(c=>JSON.stringify(c.pose))).size,10);
  assert.equal(occupants(bus()).length,10);
  assert.equal(freePassenger(bus()),undefined);
  assert.throws(()=>board("extra"),/occupied/);
  assert.throws(()=>garage.action(clients.get("r9"),{type:"drive",vehicle:"bus",turn:1,throttle:1}),/Only the driver/);
  const previous=clients.get("r5").pose;
  garage.release("r5");
  board("extra");
  assert.deepEqual(clients.get("extra").pose,previous);
  clients.delete("driver");
  garage.release("driver");
  assert.equal(occupants(bus()).length,9);
  board("new","driver");
  assert.equal(bus().driver,"new");
});

test("drive the south avenue, turn east, dismount at the mall and reverse out",()=>{
  for(const v of createVehicles()){
    if(v.kind!=="bus")Object.assign(v,{x:17.3,z:12,yaw:Math.PI});
    const start=v.kind==="bus"?4.5:v.kind==="bike"?3:3.5;
    for(let i=0;i<2400 && v.x<54;i++){
      const turn=v.z>=110-start && v.yaw<Math.PI*1.5-.1 ? 1 : 0;
      stepVehicle(v,{turn,throttle:v.speed<4?1:0},1/60);
      assert.ok(!v.blocked,v.kind+" at "+v.z);
    }
    assert.ok(v.x>=54 && Math.abs(v.z-110)<5);
    assert.ok(exitPosition(v,"driver"));
    for(let i=0;i<100;i++)stepVehicle(v,{throttle:1},1/60);
    assert.equal(v.blocked,"boundary");
    for(let i=0;i<320;i++)stepVehicle(v,{throttle:-1},1/60);
    assert.ok(v.x<42);
  }
});
