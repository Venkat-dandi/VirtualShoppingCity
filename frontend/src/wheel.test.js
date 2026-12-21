import test from "node:test";
import assert from "node:assert/strict";
import {wheel,nextCabin,riderPosition,stepWheel} from "./wheel.js";

test("next upright cabin boards near the platform within one spacing",()=>{
  for(let now=0;now<50000;now+=37){
    const {index,delay}=nextCabin(now);
    assert.ok(index>=0&&index<wheel.count&&delay>=0&&delay<4030);
    const p=riderPosition(index,now+delay);
    assert.ok(Math.abs(p.z-wheel.z)<.51 && p.y<1.7);
    assert.ok(riderPosition(index,now+delay+Math.PI*1000/wheel.rate).y>19.6);
  }
});
test("ride disables gravity, exits safely and restores camera and walking",()=>{
  let enabled=true,gravity=1,p;
  const body={setLinvel(){},setGravityScale:g=>gravity=g,collider:()=>({setEnabled:v=>enabled=v}),setTranslation:v=>p=v};
  const c={wheel:{index:0,start:100,yaw:1,pitch:.24}};
  const step=now=>stepWheel(c,body,{},()=>{},now);
  step(1);assert.ok(enabled);
  step(100);assert.ok(!enabled && !gravity && c.seated);
  c.wheel.exit=true;
  step(101);assert.ok(enabled && gravity && !c.seated && !c.wheel);
  assert.ok(p.x>wheel.x+2.7 && p.y===1);
  assert.deepEqual([c.yaw,c.pitch],[1,.24]);
  assert.equal(step(102),false);
});
