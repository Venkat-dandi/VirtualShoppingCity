import test from "node:test";
import assert from "node:assert/strict";
import {rounds,launch,targetX,position,impact,center,eye} from "./bowFlight.js";

test("all nine rounds allow a full draw bullseye with gravity, lead and wind",()=>{
  for(const round of rounds){
    let shot=launch(round,0,0,1);
    for(let i=0;i<10;i++){
      const t=shot.duration;
      shot=launch(round,(targetX(round,2+t)-.5*round.wind*t*t)/round.distance,
        (center-eye+4.905*t*t)/round.distance,1);
    }
    assert.equal(impact(round,shot,2,5).points,108);
    assert.ok(Math.abs(position(shot,shot.duration).z+round.distance)<1e-8);
  }
});
test("a partial draw increases drop, and misses reset the streak",()=>{
  const r=rounds.at(-1),slow=launch(r,0,0,0),fast=launch(r,0,0,1);
  assert.ok(position(slow,slow.duration).y<position(fast,fast.duration).y);
  assert.equal(impact(r,slow,0,4).streak,0);
});
