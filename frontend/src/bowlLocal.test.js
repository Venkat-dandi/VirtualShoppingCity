import test from "node:test";
import assert from "node:assert/strict";
import {bowlStep,command,openLane,setRack,readyToRoll} from "./bowling.js";
import {bowlDoor,bowlFloor,laneX} from "./bowlLayout.js";
import {scorecard,fullRack} from "./bowlRules.js";

// Exercise the controller and real shot resolver, skipping only wall-clock
// delays between animation milestones. A network outage must allow local play.
function enter(t,lane){
  let clock=0;
  for(const [k,value] of Object.entries({document:{},location:{origin:"http://localhost"},window:{performance}})){
    const desc=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{configurable:true,value});
    t.after(()=>{if(desc)Object.defineProperty(globalThis,k,desc);else delete globalThis[k];});
  }
  t.mock.method(globalThis,"fetch",async()=>{throw new Error("offline")});
  // Keep Rapier's internal timer independent of the replay clock.
  const timer=globalThis.performance;
  globalThis.performance={now:()=>clock};
  t.after(()=>{globalThis.performance=timer});
  let p={x:bowlDoor.x-bowlDoor.sin,y:.91,z:bowlDoor.z-bowlDoor.cos};
  const body={translation:()=>p,setTranslation:q=>{p=q},setLinvel(){}};
  const c={keys:new Set()},v={x:0,z:0};
  const step=()=>bowlStep(body,c,v);
  step();
  assert.equal(p.y,bowlFloor+.81);
  p={x:100+laneX(lane),y:p.y,z:120};
  step();
  const b=c.bowling;
  assert.equal(b.near,lane);
  openLane(b,b.near);
  async function roll(aim){
    b.shot.aim=aim;
    assert.ok(readyToRoll(b));
    await command(b,"roll");
    const replay=b.replays[lane];
    assert.ok(replay,b.error);
    await command(b,"roll");
    assert.equal(b.replays[lane],replay);
    clock=(replay.start+.01)*1000;step();
    assert.equal(b.sound.type,"roll");
    clock=(replay.start+replay.duration-.1)*1000;step();
    assert.equal(b.sound.type,"return");
    clock+=200;step();step();
    assert.equal(b.replays[lane],null);
    return b.last;
  }
  async function leave(){
    await command(b,"leave");
    step();
    assert.equal(b.mode,"walk");
    assert.equal(b.lanes[lane],null);
    p={x:100,y:p.y,z:126.8};step();
    assert.equal(c.bowling,null);
    assert.equal(p.y,.1+.81);
    assert.ok(Math.hypot(p.x-bowlDoor.x,p.z-bowlDoor.z)<1.4);
    assert.equal(step(),false);
  }
  return {b,roll,leave};
}

test("practice preserves spare pins, counts gutters and releases the offline lane",async t=>{
  const {b,roll,leave}=enter(t,0);
  await command(b,"practice",{names:["Trial"]});
  assert.equal(b.mode,"practice");
  setRack(b,"7–10 split");
  assert.deepEqual(b.rack,[7,10]);
  assert.equal((await roll(.46)).count,1);
  assert.deepEqual(b.rack,[7]);
  assert.equal((await roll(1)).count,0);
  assert.deepEqual(b.rack,[7]);
  setRack(b,b.layout);
  assert.deepEqual(b.rack,[7,10]);
  setRack(b,"Full rack");
  assert.deepEqual(b.rack,fullRack);
  assert.equal(b.throws,2);assert.equal(b.total,1);
  await leave();
  assert.equal(b.throws,0);
});

test("shared screen alternates a perfect game with ten open frames then rematches",async t=>{
  const {b,roll,leave}=enter(t,1);
  const names=["Riya","Max"];
  await command(b,"local",{names});
  for(let frame=1;frame<=10;frame++){
    for(let ball=0;ball<(frame===10?3:1);ball++){
      assert.equal(b.match.turn,0);
      assert.equal((await roll(.07)).count,10);
    }
    assert.equal(b.match.turn,1);
    assert.equal((await roll(.46)).count,1);
    assert.equal(b.match.turn,1);
    assert.equal((await roll(1)).count,0);
  }
  assert.equal(b.match.finished,true);
  assert.equal(readyToRoll(b),false);
  assert.deepEqual(b.match.players.map(p=>scorecard(p.rolls).score),[300,10]);
  await command(b,"rematch");
  assert.deepEqual(b.match.players,names.map(name=>({name,rolls:[]})));
  assert.equal(b.match.turn,0);
  assert.deepEqual(b.rack,fullRack);
  assert.ok(readyToRoll(b));
  await leave();
});
