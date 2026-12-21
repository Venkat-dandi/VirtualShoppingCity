import assert from "node:assert/strict";
import test from "node:test";
import {createCourtRelay} from "./courtRelay.mjs";
import {basketballCourt} from "../src/basketballCourt.js";

const player=id=>({id,name:id,pose:{x:basketballCourt.x,y:.1,z:basketballCourt.z}});
const shot=(spot,x=0)=>({kind:"shot",spot,aim:{x,power:.5}});

test("shootaround shares the launch with spectators and late joiners",()=>{
  const events=[],room=createCourtRelay((type,data)=>events.push({type,data}));
  const alice=player("Alice");
  room.act(alice,shot(2));
  assert.equal(events[0].type,"court-shot");
  assert.equal(room.snapshot().shots[0].id,events[0].data.id);
  assert.deepEqual(room.snapshot().shots[0].aim,{x:0,power:.5});
  assert.throws(()=>room.act(alice,shot(2)),/return/);
  assert.throws(()=>room.act({...alice,pose:null},shot(2)),/court/);
  room.disconnect(alice.id);assert.equal(room.snapshot().shots.length,0);
});

test("HORSE enforces turns and matching spots, scores misses, and finishes at five",t=>{
  t.mock.timers.enable({apis:["setTimeout","Date"],now:100000});
  const room=createCourtRelay(()=>{}),a=player("Alice"),b=player("Bob");
  room.act(a,{kind:"join"});room.act(b,{kind:"join"});
  const state=()=>room.snapshot().state;
  assert.equal(state().turn,a.id);
  assert.throws(()=>room.act(b,shot(1)),/turn/);
  for(let letter=1;letter<=5;letter++){
    room.act(a,shot(1));
    t.mock.timers.tick(4200);assert.equal(state().matchSpot,1);
    assert.throws(()=>room.act(b,shot(2)),/marked spot/);
    room.act(b,shot(1,.95));t.mock.timers.tick(4200);
    assert.equal(state().players[1].letters,letter);
    if(letter<5){room.act(b,shot(0,.95));t.mock.timers.tick(4200);}
  }
  assert.equal(state().winner,"Alice wins HORSE");assert.equal(state().turn,null);
  room.act(b,{kind:"join"});room.act(a,{kind:"join"});
  room.act(b,shot(2));room.disconnect(a.id);t.mock.timers.tick(5000);
  assert.equal(state().winner,"Bob wins by forfeit");
  room.disconnect(b.id);assert.deepEqual(state().players,[]);
});
