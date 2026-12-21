import {test} from "node:test";
import assert from "node:assert/strict";
import {makeRace,stepRace} from "./pulseRace.js";

const throttle = {z:-1,assist:true};
function run(g,ticks,inputs=g.cars.map(()=>throttle)) {
  for (let i=0; i<ticks && !g.done; i++) stepRace(g,inputs,1/60);
}

test("Time Trial continues past lap three, records last and best and restarts clean",()=>{
  const g = makeRace("solo",[1]);
  const car = g.cars[0];
  run(g,2100);
  assert.ok(car.lap>=4);
  assert.ok(car.best>0 && car.best<=car.last);
  assert.equal(g.done,false);
  assert.equal(makeRace("solo",[1]).cars[0].lap,0);
});

test("crossing without gates, reverse finish and reverse checkpoints never grant laps",()=>{
  const g = makeRace("solo",[0]), car = g.cars[0];
  for (let next=0;next<3;next++) {
    Object.assign(car,{next,x:-.01,z:12,yaw:Math.PI/2,speed:8});
    run(g,1,[{}]);
    assert.ok(car.x>0);
    assert.equal(car.lap,0);
    assert.equal(car.next,next);
  }
  Object.assign(car,{next:3,x:.01,z:12,yaw:-Math.PI/2,speed:8});
  run(g,1,[{}]);
  assert.ok(car.wrong && car.x<0);
  assert.equal(car.lap,0);
  assert.equal(car.next,3);
  Object.assign(car,{next:0,x:12,z:-.01,yaw:Math.PI,speed:8});
  run(g,1,[{}]);
  assert.ok(car.wrong && car.z>0);
  assert.equal(car.next,0);
});

test("recovery after any gate preserves progress, delays movement and consumes each edge once",()=>{
  for(let next=0;next<=3;next++) {
    const g = makeRace("solo",[2]), car = g.cars[0];
    Object.assign(car,{lap:2,next,speed:10});
    const input = [{...throttle,reset:1}];
    run(g,1,input);
    assert.ok(car.delay>0);
    const {x,z} = car;
    run(g,25,input);
    assert.equal(car.x,x);
    assert.equal(car.z,z);
    run(g,60,input);
    assert.ok(car.speed>0 && car.delay===0);
    assert.equal(car.next,next);
    assert.equal(car.lap,2);
  }
});

test("countdown freezes grid and assisted drivers finish in stable order at each capacity",()=>{
  for(let n=2;n<=6;n++) {
    const g = makeRace("friends",Array.from({length:n},(_,i)=>i));
    const initial = structuredClone(g.cars);
    run(g,150);
    assert.deepEqual(g.cars,initial);
    run(g,2100);
    assert.ok(g.done);
    assert.equal(new Set(g.order).size,n);
    g.order.forEach((seat,i)=>{
      const car = g.cars[seat];
      assert.equal(car.lap,3);
      assert.equal(car.position,i+1);
      assert.ok(car.finish>0 && !car.dnf);
      if (i) assert.ok(car.finish>=g.cars[g.order[i-1]].finish);
    });
    const frozen = structuredClone(g);
    stepRace(g,[{reset:1}],1/60);
    assert.deepEqual(g,frozen);
  }
});

test("a late driver gets a finite finish window and DNF",()=>{
  const g = makeRace("friends",[0,1]);
  run(g,1500,[throttle,{}]);
  assert.deepEqual(g.order,[0]);
  assert.ok(!g.done && g.deadline>g.time);
  const first = g.cars[0].finish;
  run(g,1500,[throttle,{}]);
  assert.ok(g.done && g.cars[1].dnf);
  assert.deepEqual(g.order,[0]);
  assert.equal(g.cars[0].finish,first);
});

test("collision slows and separates cars, rails contain both forward and reverse travel",()=>{
  const g = makeRace("friends",[2,3]);
  g.countdown = 0;
  const [a,b] = g.cars;
  Object.assign(a,{speed:10,z:8});
  Object.assign(b,{speed:10,z:9});
  run(g,1,[{},{}]);
  assert.ok(a.speed<9 && b.speed<9);
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=1.7);
  for(let i=0;i<2000;i++) {
    run(g,1,[{z:-1},{z:1}]);
    for(const c of g.cars) {
      assert.ok(c.speed>=-5 && c.speed<=13);
      assert.ok(Math.abs(c.x)<=16.151 && Math.abs(c.z)<=15.651);
    }
  }
});

test("both modes can cross the old island without receiving a checkpoint",()=>{
  for(const open of [true,false]){
    const g=makeRace("friends",[2,4],open);
    g.countdown=0;
    Object.assign(g.cars[0],{x:0,z:7,yaw:0});
    Object.assign(g.cars[1],{x:12,z:0});
    run(g,120,[{z:-1,assist:open},{}]);
    assert.ok(g.cars[0].z< -7);
    assert.equal(g.cars[0].next,0);
    assert.equal(g.cars[0].lap,0);
  }
});

test("bumper practice has five moving opponents, impact feedback and no lap limit",()=>{
  const g=makeRace("practice",[4],true);
  assert.equal(new Set(g.cars.map(c=>c.color)).size,6);
  const start=structuredClone(g.cars);
  run(g,420,[throttle]);
  assert.ok(g.cars.every((c,i)=>Math.hypot(c.x-start[i].x,c.z-start[i].z)>1));
  assert.ok(g.cars[0].hits>0);
  assert.ok(g.cars[0].z<-12);
  run(g,3000,[throttle]);
  assert.ok(g.cars.every(c=>!c.lap&&!c.wrong&&Math.abs(c.z)<=15.651));
  assert.equal(g.done,false);
});
