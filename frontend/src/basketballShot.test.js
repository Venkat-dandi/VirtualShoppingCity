import test from "node:test";
import assert from "node:assert/strict";
import {aimFromDrag,createShot,defaultAim,physicsStep,previewPoint,stepShot} from "./basketballShot.js";

function simulate(aim) {
  const shot=createShot(aim);
  let scores=0, bank=false, rimBounce=false, groundBounce=false;
  while (!shot.done) {
    const {vy,vz,made}=shot;
    stepShot(shot);
    if (shot.made && !made) scores++;
    if (vz<0 && shot.vz>0 && shot.z===-9.25+.12) bank=true;
    if (shot.y>2.8 && Math.abs(shot.vy-vy)>.5 && !bank) rimBounce=true;
    if (vy<0 && shot.vy>0 && shot.y<=.241) groundBounce=true;
    assert.ok(shot.age<4);
  }
  return {scores, bank, rimBounce, groundBounce};
}

test("A centered pull scores on descent, rebounds on the court, then finishes",()=>{
  const aim=aimFromDrag(0,115,900,500);
  assert.deepEqual(aim,defaultAim);
  assert.deepEqual(simulate(aim),{scores:1,bank:false,rimBounce:false,groundBounce:true});
  assert.equal(simulate({x:1,power:.5}).scores,0);
});

test("The shot can bank in or hit the front rim and miss",()=>{
  const bank=simulate({x:0,power:.70});
  assert.ok(bank.bank);
  assert.equal(bank.scores,1);
  const miss=simulate({x:0,power:.42});
  assert.ok(miss.rimBounce);
  assert.equal(miss.scores,0);
});

test("Drag limits and trajectory dots agree with the physics",()=>{
  assert.deepEqual(aimFromDrag(-1000,-100,480,640),{x:-1,power:0});
  assert.deepEqual(aimFromDrag(1000,1000,480,640),{x:1,power:1});
  const shot=createShot({x:.4,power:.6});
  const preview=previewPoint(shot,physicsStep*35,{});
  for(let i=0;i<35;i++)stepShot(shot);
  for(const key of ["x","y","z"]) assert.ok(Math.abs(shot[key]-preview[key])<1e-8);
});
