import test from "node:test";
import assert from "node:assert/strict";
import {canBoard,createVehicles,exitPosition,seatPosition,stepVehicle,vehicleAirborne} from "./vehicles.js";
import {insideTestDrivePark,testDrivePark} from "./testDrivePark.js";

test("bike steering permits small taps, tight low-speed turns and wider arcs under nitro",()=>{
  const degrees=radians=>radians*180/Math.PI;
  for(const hz of [20,60]){
    const freshBike=(speed,steer=0)=>({...createVehicles()[1],x:92,z:10,yaw:0,speed,steer});
    const bike=freshBike(17);
    for(let i=0;i<hz*.1;i++)stepVehicle(bike,{throttle:1,turn:1},1/hz);
    assert.ok(degrees(bike.yaw)>.25 && degrees(bike.yaw)<1);
    for(let i=0;i<hz*.25;i++)stepVehicle(bike,{throttle:1,turn:0},1/hz);
    assert.equal(bike.steer,0);
    const heading=bike.yaw;
    stepVehicle(bike,{throttle:1},1/hz);
    assert.equal(bike.yaw,heading);
    for(const [speed,minRate,maxRate] of [[2.5,50,60],[17,62,72],[28.05,44,52]]){
      const v=freshBike(speed,1),nitro=speed>17;
      // Measure steady full lock away from the park boundary.
      for(let i=0;i<hz*.2;i++)stepVehicle(v,{throttle:nitro?1:speed/17,nitro,turn:1},1/hz);
      const rate=degrees(v.yaw)/.2;
      assert.ok(rate>minRate && rate<maxRate,`at ${speed} m/s: ${rate} degrees/s`);
      for(let i=0;i<Math.ceil(hz*.2);i++)stepVehicle(v,{turn:0},1/hz);
      assert.equal(v.steer,0);
    }
  }
});

test("both vehicles boost forward and clear each jump only once until the next grounded press",()=>{
  for(const v of createVehicles().filter(v=>v.kind!=="bus")){
    Object.assign(v,{x:50,z:10,yaw:-Math.PI/2});
    const normal={...v},grounded=seatPosition(v,"passenger");
    for(let i=0;i<180;i++){
      stepVehicle(normal,{throttle:1},1/60);
      stepVehicle(v,{throttle:1,nitro:true},1/60);
    }
    assert.ok(v.nitro && v.speed>normal.speed*1.5,v.kind);
    Object.assign(v,{x:45,z:10,speed:0});
    stepVehicle(v,{jumpSeq:1},.1);
    assert.ok(!v.nitro && v.height>0 && v.verticalSpeed>0);
    assert.equal(seatPosition(v,"passenger").y,grounded.y+v.height);
    assert.equal(exitPosition(v,"driver"),null);
    assert.equal(canBoard(v,{x:v.x,z:v.z,y:0}),false);
    const firstSpeed=v.verticalSpeed;
    stepVehicle(v,{jumpSeq:2},.1);
    assert.ok(v.verticalSpeed<firstSpeed);
    for(let i=0;i<210;i++)stepVehicle(v,{jumpSeq:2},1/60);
    assert.equal(v.height,0);
    assert.equal(v.verticalSpeed,0);
    assert.ok(exitPosition(v,"driver") && canBoard(v,{x:v.x,z:v.z,y:0}));
    stepVehicle(v,{jumpSeq:3,nitro:true,throttle:-1},.1);
    assert.ok(v.height>0 && !v.nitro);
  }
});

test("the car peaks at 20.6 m and both seats follow the full arc",()=>{
  const [car]=createVehicles();
  const groundSeats=["driver","passenger"].map(role=>seatPosition(car,role).y);
  const apexTime=Math.sqrt(2*20.6/16);
  // Sample the apex itself for both a local frame rate and the relay cadence.
  for(const hz of [60,20]){
    const v={...car};
    const frames=Math.floor(apexTime*hz);
    for(let i=0;i<frames;i++)stepVehicle(v,{jumpSeq:1},1/hz);
    stepVehicle(v,{jumpSeq:1},apexTime-frames/hz);
    assert.ok(Math.abs(v.height-20.6)<1e-9);
    assert.ok(Math.abs(v.verticalSpeed)<1e-9);
    for(const [i,role] of ["driver","passenger"].entries()){
      assert.ok(Math.abs(seatPosition(v,role).y-groundSeats[i]-20.6)<1e-9);
    }
    for(let i=0;i<=frames;i++)stepVehicle(v,{jumpSeq:1},1/hz);
    assert.equal(v.height,0);
  }
});

test("shallow contact follows adjacent arcade facades across their narrow seam",()=>{
  for(const v of createVehicles().filter(v=>v.kind!=="bus")){
    Object.assign(v,{x:-33,z:5.1,yaw:-1.34});
    for(let i=0;i<110;i++)stepVehicle(v,{throttle:1},1/60);
    assert.ok(v.x>-23 && v.z>2.9 && v.speed>10,v.kind);
    assert.equal(v.blocked,null);
  }
});

test("the car can land on the cafe, dismount at roof height, jump again and drive off",()=>{
  const [car]=createVehicles();
  Object.assign(car,{x:0,z:8,yaw:0,speed:9.5});
  for(let i=0;i<240;i++)stepVehicle(car,{jumpSeq:1},1/60);
  assert.equal(car.height,4.1);
  assert.equal(vehicleAirborne(car),false);
  const exit=exitPosition(car,"passenger");
  assert.ok(Math.hypot(exit.x-car.x,exit.z-car.z)<2);
  assert.equal(exit.y,car.height+.12);
  assert.ok(canBoard(car,exit));
  assert.equal(canBoard(car,{...exit,y:.12}),false);
  const secondJump={...car};
  stepVehicle(secondJump,{jumpSeq:2},1/60);
  assert.ok(vehicleAirborne(secondJump) && secondJump.height>car.height);
  for(let i=0;i<170;i++)stepVehicle(car,{throttle:1},1/60);
  assert.ok(car.z < -10 && car.speed>5);
  assert.equal(car.height,0);
});

test("the bike jumps the Market Street bench and a car can pass over another vehicle",()=>{
  const fleet=createVehicles(),[car,bike]=fleet;
  Object.assign(bike,{x:-2.2,z:10,yaw:Math.PI,speed:7});
  for(let i=0;i<36;i++)stepVehicle(bike,{jumpSeq:1,throttle:1},1/60);
  assert.ok(bike.z>15 && bike.speed>10);
  Object.assign(bike,{x:13,z:10,height:0,verticalSpeed:0});
  Object.assign(car,{x:5,z:10,yaw:-Math.PI/2,speed:8});
  for(let i=0;i<70;i++)stepVehicle(car,{jumpSeq:1,throttle:1},1/60,fleet);
  assert.ok(car.x>bike.x+3 && car.height>12 && car.speed>10);
});

test("road edges stop wheels, reversing gets free, and steps agree at different frame rates",()=>{
  const [a]=createVehicles(),[b]=createVehicles();
  for(let i=0;i<120;i++)stepVehicle(a,{throttle:1,turn:0},1/60);
  for(let i=0;i<40;i++)stepVehicle(b,{throttle:1,turn:0},.05);
  assert.ok(a.x>12);
  assert.ok(Math.abs(a.x-b.x)<.00001);
  for(let i=0;i<660;i++)stepVehicle(a,{throttle:1,turn:0},1/60);
  const outerEdge=testDrivePark.x+testDrivePark.radius;
  assert.ok(a.x>outerEdge-2 && a.x<outerEdge-1 && a.speed<.3);
  const limit=a.x;
  for(let i=0;i<120;i++)stepVehicle(a,{throttle:-1,turn:0},1/60);
  assert.ok(a.x < limit-4);
});

test("the connector permits angled travel across both kerbs onto the pale paving and back",()=>{
  for(const v of createVehicles()){
    for(const north of [true,false]){
      Object.assign(v,{x:47,z:north?12:8,yaw:north?.94:Math.PI-.94,speed:0,steer:0});
      for(let i=0;i<240 && v.x>37.9;i++)stepVehicle(v,{throttle:1},1/60);
      assert.ok(v.x<38 && (north?v.z<6:v.z>14) && v.speed>5,v.kind);
      for(let i=0;i<300 && v.x<45;i++)stepVehicle(v,{throttle:-1},1/60);
      assert.ok(v.x>=45 && v.speed<0,v.kind);
    }
  }
});

test("both vehicles reach the park from spawn and complete a full circuit using WASD",()=>{
  for(const v of createVehicles().filter(v=>v.kind!=="bus")){
    // The bike starts facing west, so back it east before turning onto the circuit.
    const east=v.kind==="bike"?-1:1;
    const radius=testDrivePark.radius*.72;
    for(let i=0;i<1800 && v.x<testDrivePark.x-radius;i++){
      stepVehicle(v,{throttle:east},1/60);
    }
    assert.ok(v.x>=testDrivePark.x-radius,v.kind);
    let swept=0,previous=Math.atan2(v.z-testDrivePark.z,v.x-testDrivePark.x);
    for(let i=0;i<2400 && swept<2*Math.PI;i++){
      const dx=v.x-testDrivePark.x,dz=v.z-testDrivePark.z;
      const angle=Math.atan2(dz,dx);
      const target=angle+.22;
      const desired=Math.atan2(v.x-(testDrivePark.x+radius*Math.cos(target)),v.z-(testDrivePark.z+radius*Math.sin(target)));
      const error=Math.atan2(Math.sin(desired-v.yaw),Math.cos(desired-v.yaw));
      stepVehicle(v,{throttle:v.speed<7?1:0,turn:Math.abs(error)<.045?0:Math.sign(error)},1/60);
      const next=Math.atan2(v.z-testDrivePark.z,v.x-testDrivePark.x);
      swept+=Math.atan2(Math.sin(next-previous),Math.cos(next-previous));
      previous=next;
      assert.ok(insideTestDrivePark(v.x,v.z),v.kind);
    }
    assert.ok(swept>=2*Math.PI,v.kind);
    assert.ok(exitPosition(v,"passenger"),v.kind);
  }
});

test("planters stop the body and the city perimeter holds outside the park entrance",()=>{
  for(const v of createVehicles().filter(v=>v.kind!=="bus")){
    const bodyLength=v.kind==="car"?1.96:1.10;
    Object.assign(v,{x:33.1,z:10,yaw:0});
    for(let i=0;i<180;i++)stepVehicle(v,{throttle:1},1/60);
    assert.ok(v.speed<.3 && v.z-bodyLength>=5.4+.55 && v.z-bodyLength<6.05,v.kind);
    assert.equal(v.blocked,"fixture");
    stepVehicle(v,{},1/60);
    assert.equal(v.blocked,null);
    Object.assign(v,{x:38,z:-10,yaw:-Math.PI/2,speed:0,steer:0});
    for(let i=0;i<180;i++)stepVehicle(v,{throttle:1},1/60);
    assert.ok(v.speed<.3 && v.x>40 && v.x<42,v.kind);
    assert.equal(v.blocked,"boundary");
  }
});

test("a shallow approach follows the outer circuit past a quarter lap without stalling",()=>{
  for(const v of createVehicles().filter(v=>v.kind!=="bus")){
    Object.assign(v,{x:testDrivePark.x+testDrivePark.radius-1.75,z:testDrivePark.z,yaw:-.38,speed:10});
    for(let i=0;i<360;i++){
      stepVehicle(v,{throttle:1},1/60);
      assert.ok(insideTestDrivePark(v.x,v.z));
    }
    assert.ok(v.x<testDrivePark.x && v.z<testDrivePark.z && v.speed>=14,v.kind);
  }
});
test("opposing vehicles stop before overlap, seats stay separate, exits land beside the body",()=>{
  const fleet=createVehicles(),[car,bike]=fleet;
  car.yaw=Math.PI/2;
  for(let i=0;i<300;i++)stepVehicle(car,{throttle:1,turn:0},1/60,fleet);
  assert.ok(car.x-bike.x>=3.0 && car.speed<.3);
  assert.equal(car.blocked,"vehicle");
  for(const v of fleet){
    assert.notDeepEqual(seatPosition(v,"driver"),seatPosition(v,"passenger"));
    const exit=exitPosition(v,"driver",fleet);
    assert.ok(Math.hypot(exit.x-v.x,exit.z-v.z)>1 || v.kind==="bike");
    assert.ok(canBoard(v,exit));
    assert.ok(!canBoard(v,{...exit,y:5}));
  }
});

test("the car and bike turn from Market Street onto the northern avenue using digital WASD",()=>{
  for(const v of createVehicles().filter(v=>v.kind!=="bus")){
    Object.assign(v,{x:13.9,z:10,yaw:-Math.PI/2});
    for(let i=0;i<480;i++){
      const desired=Math.max(-.33,Math.min(.33,(v.x-17.3)*.3));
      const angle=desired-v.yaw;
      const turn=Math.abs(angle)<.05?0:Math.sign(angle);
      stepVehicle(v,{throttle:v.speed<5?1:0,turn},1/60);
    }
    assert.ok(v.z < -20 && Math.abs(v.x-17.3)<.5);
    Object.assign(v,{x:0,z:10,yaw:0,speed:0,steer:0});
    for(let i=0;i<120;i++)stepVehicle(v,{throttle:1,turn:0},1/60);
    const cafeFront=v.z;
    assert.ok(cafeFront>=4 && cafeFront<5.1 && v.speed<.3);
    for(let i=0;i<45;i++)stepVehicle(v,{throttle:-1,turn:0},1/60);
    assert.ok(v.z>cafeFront+1);
  }
});

test("exits avoid another rider standing in the only kerbside doorway",()=>{
  for(const v of createVehicles()){
    Object.assign(v,{x:17.3+(v.kind==="car"?1.26:1.84),z:-25,yaw:0});
    const driver=exitPosition(v,"driver",[v]);
    const passenger=exitPosition(v,"passenger",[v],[driver]);
    assert.ok(passenger);
    assert.ok(Math.hypot(passenger.x-driver.x,passenger.z-driver.z)>=.75);
  }
});

test("roadster taps are gentle, full turns predictable and countersteer responsive",()=>{
  for(const hz of [20,60,120]){
    const v={...createVehicles()[0],x:92,z:10,yaw:0,speed:14};
    const drive=(turn,seconds)=>{for(let i=0;i<hz*seconds;i++)stepVehicle(v,{throttle:1,turn},1/hz);};
    drive(1,.1);
    drive(0,.15);
    assert.ok(v.yaw>0 && v.yaw<1.2*Math.PI/180);
    assert.equal(v.steer,0);
    drive(1,.4);
    const start=v.yaw;
    drive(1,.2);
    const rate=(v.yaw-start)*180/Math.PI/.2;
    assert.ok(rate>75 && rate<90);
    drive(-1,.15);
    assert.ok(v.steer<0 && v.steer>-.25);
  }
});

test("the south avenue connects Market Street to the last waterfront junction",()=>{
  for(const v of createVehicles()){
    Object.assign(v,{x:17.3,z:10,yaw:Math.PI});
    for(let i=0;i<300 && v.z<144;i++)stepVehicle(v,{throttle:1,nitro:true},.05);
    assert.ok(v.z>=144 && !v.blocked);
    Object.assign(v,{x:-15.5,z:42,speed:0});
    for(let i=0;i<60;i++)stepVehicle(v,{throttle:1},.05);
    assert.equal(v.blocked,"fixture");
    assert.ok(v.z<49);
  }
});
