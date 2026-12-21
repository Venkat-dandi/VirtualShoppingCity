import test from "node:test";
import assert from "node:assert/strict";
import {cinemaWalkers,sampleCinemaWalker} from "./cinemaCrowdRoutes.js";

test("cinema patrons loop without jumps or overlaps through the shared doors",()=>{
  const guests=cinemaWalkers.filter(actor=>!actor.vendor);
  let previous;
  for(let i=0;i<=900;i++){
    const points=guests.map(actor=>sampleCinemaWalker(actor,i/10,{}));
    points.forEach((p,index)=>{
      if(previous){
        const last=previous[index];
        assert.ok(Math.hypot(p.x-last.x,p.z-last.z)<.15);
      }
      for(const q of points.slice(0,index))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.65);
    });
    previous=points;
  }
});

test("popcorn pickup occurs at concessions before the guest carries it into Screen 3",()=>{
  const guest=cinemaWalkers[0],pose={};
  let ordered=false,delivered=false;
  for(let i=0;i<900;i++){
    assert.equal(sampleCinemaWalker(guest,i/10,pose),pose);
    if(pose.speed===0 && pose.x>16.9 && pose.z>11 && !pose.popcorn)ordered=true;
    if(ordered && pose.room===2 && pose.popcorn)delivered=true;
  }
  assert.ok(delivered);
});
