import test from "node:test";
import assert from "node:assert/strict";
import { cityEnvironment, sourceLevels, stepInterval } from "./citySound.js";

test("footsteps follow moving, grounded avatars and accelerate with a sprint",()=>{
  const pose={speed:2, grounded:true, seated:false};
  assert.ok(stepInterval({...pose,speed:4})<stepInterval(pose));
  for (const stop of [{grounded:false},{speed:.02},{seated:true}]) {
    assert.equal(stepInterval({...pose,...stop}),Infinity);
  }
});

test("landmark sources fade with distance and pan relative to camera yaw",()=>{
  const pose={x:0,z:0,yaw:0};
  assert.equal(sourceLevels(pose,0,0,12).gain,1);
  assert.equal(sourceLevels(pose,15,0,12).gain,0);
  assert.equal(sourceLevels(pose,6,0,12).gain,.25);
  assert.ok(sourceLevels(pose,6,0,12).pan>0);
  assert.ok(sourceLevels({...pose,yaw:Math.PI},6,0,12).pan<0);
});

test("city ambience follows daylight, garden, shoreline and indoor boundaries",()=>{
  const at=(x,z,extra={})=>cityEnvironment({x,z,y:1,yaw:0,...extra});
  assert.equal(at(6.15,-49.5).park,1);
  assert.equal(at(6.15,-49.5).night,0);
  assert.equal(at(6.15,-49.5,{dusk:1}).night,1);
  assert.ok(at(0,8,{dusk:.65}).night>0 && at(0,8,{dusk:.65}).night<1);
  assert.ok(at(0,160).surf>at(0,148).surf);
  assert.equal(at(0,110).surf,0);
  assert.equal(at(0,2,{inside:true}).cafe,1);
  assert.equal(at(0,2,{inside:true}).outdoors,false);
  assert.equal(at(55,110).outdoors,true);
  assert.equal(at(67,110).outdoors,false);
  assert.ok(at(67,110).crowd>0);
  assert.equal(at(-70,-21).screening,true);
  assert.equal(at(-70,-21).crowd,0);
  assert.ok(at(-70,-11).crowd>0);
});
