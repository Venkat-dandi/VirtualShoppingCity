import test from "node:test";
import assert from "node:assert/strict";
import {resolveShot,pinPosition} from "./bowlPhysics.js";

const full=[1,2,3,4,5,6,7,8,9,10];
test("pocket hits transfer energy through the rack, thin hits leave a spare",async()=>{
  const [strike,thin]=await Promise.all([.07,.46].map(aim=>resolveShot(full,{aim,power:.65})));
  assert.deepEqual(strike.standing,[]);
  assert.deepEqual(thin.standing,full.slice(0,-1));
  assert.deepEqual(strike.frames[0][1].slice(0,3),pinPosition(1));
  assert.ok(strike.impact>1 && strike.impact<3);
  assert.ok(strike.frames.length<=151);
  assert.deepEqual((await resolveShot([10],{aim:.46})).standing,[]);
});

test("gutters miss, bumpers redirect, spin hooks late, and replays are reproducible",async()=>{
  const gutter=await resolveShot(full,{aim:1});
  assert.ok(gutter.gutter);
  assert.deepEqual(gutter.standing,full);
  assert.deepEqual(gutter,await resolveShot(full,{aim:1}));
  const bumper=await resolveShot(full,{aim:1,bumpers:true});
  assert.ok(!bumper.gutter && bumper.standing.length<10);
  const hook=await resolveShot([7,10],{spin:1});
  assert.equal(hook.frames[10][0][0],0);
  assert.ok(hook.frames[58][0][0]>.3);
  assert.equal(hook.frames[0][1],null);
});
