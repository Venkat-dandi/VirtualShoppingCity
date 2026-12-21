import test from "node:test";
import {once} from "node:events";
import {createServer} from "node:http";
import assert from "node:assert/strict";
import {createBowlRelay} from "./bowlRelay.mjs";
import {createCityRelay} from "./multiplayer.mjs";
import {fullRack} from "../src/bowlRules.js";

const shot={start:0,aim:0,spin:0,power:.8,weight:14};
test("real adjacent deliveries survive a practice reset and exit during a friends roll",async()=>{
  let clock=0;
  const req=createBowlRelay({now:()=>clock});
  const [host,guest]=await open(req,2);
  const {token}=await req({action:"reserve",mode:"practice",name:"Solo",lane:3});
  const [roll,practice]=await Promise.all([
    req({action:"roll",token:host,seq:0,shot:{...shot,aim:0,power:.65,weight:12}}),
    req({action:"sync",token,rack:[7,10],shot:{...shot,aim:1}})
  ]);
  assert.equal(roll.room.replay.standing.length,4);
  assert.deepEqual(practice.lanes[3].replay.standing,[7,10]);
  const spectator=await req({action:"poll"});
  assert.ok(spectator.lanes[2].replay.frames.length && spectator.lanes[3].replay.frames.length);
  clock+=800;
  await req({action:"sync",token,rack:fullRack});
  await req({action:"leave",token});
  const view=await req({action:"poll",token:guest});
  assert.equal(view.lanes[3],null);
  assert.equal(view.room.replay.seq,roll.room.replay.seq);
  clock+=8000;
  const settled=await req({action:"poll",token:host});
  assert.deepEqual(settled.room.match.rack,roll.room.replay.standing);
  assert.deepEqual(settled.room.match.players[0].rolls,[6]);
});
async function open(req,lane=0){
  const host=await req({action:"create",lane,name:"Host"});
  const guest=await req({action:"join",code:host.room.code,name:"Buddy"});
  assert.ok((await req({action:"start",token:host.token})).error);
  await req({action:"ready",token:guest.token});
  assert.ok((await req({action:"start",token:host.token})).room.match);
  return [host.token,guest.token];
}

test("one authoritative replay, two clients, adjacent games and reconnect",async()=>{
  let time=0,calls=0;
  const req=createBowlRelay({now:()=>time,resolve:async rack=>{
    calls++;
    return {frames:[[null]],gutter:false,impact:.3,standing:rack.slice(9)};
  }});
  const [a,b]=await open(req);
  const [c,d]=await open(req,1);
  const roll=(token,seq)=>req({action:"roll",token,seq,shot,standing:[]});
  const poll=(token,seen)=>req({action:"poll",token,seen});
  assert.ok((await roll(b,0)).error);
  assert.ok((await req({action:"sync",token:a,rack:[]})).error);
  assert.ok((await req({action:"reserve",lane:0,mode:"local"})).error);
  const [one,retry,two]=await Promise.all([roll(a,0),roll(a,0),roll(c,0)]);
  assert.equal(calls,2);
  assert.ok(retry.error);
  assert.deepEqual(one.room.replay.standing,[10]);
  assert.deepEqual((await poll(b)).room.replay,one.room.replay);
  assert.equal((await poll(b,one.room.replay.seq)).room.replay.frames,undefined);
  assert.deepEqual((await poll()).lanes[1].replay,two.room.replay);
  assert.ok(!(await poll()).lanes[0].code);
  time+=2000;
  assert.deepEqual((await poll(a)).room.match.rack,[10]);
  assert.ok((await roll(a,0)).error);
  await roll(a,1);
  await req({action:"leave",token:c});
  assert.equal((await poll(d)).room,null);
  time+=18000;
  assert.equal((await poll(a)).room.match.turn,1);
  assert.equal((await poll(a)).room.connected[1],false);
  const guest=await poll(b);
  assert.equal(guest.room.seat,1);
  assert.deepEqual(guest.room.match,(await poll(a)).room.match);
  assert.deepEqual(guest.room.match.players[0].rolls,[9,1]);
  assert.deepEqual(guest.room.match.rack,fullRack);
  assert.ok((await roll(b,2)).room.replay);
  time+=91000;
  assert.equal((await poll(a)).token,null);
  assert.ok((await poll()).lanes.every(l=>l===null));
});

test("private lane, rematch and stale delivery rejection",async()=>{
  let time=0;
  const req=createBowlRelay({now:()=>time,resolve:async()=>({frames:[],standing:[]})});
  const seats=await open(req);
  const poll=async()=> (await req({action:"poll",token:seats[0]})).room.match;
  for(let i=0;i<24;i++){
    const m=await poll();
    const r=await req({action:"roll",token:seats[m.turn],seq:m.seq,shot});
    assert.equal(r.error,undefined);
    time+=2100;
  }
  assert.equal((await poll()).finished,true);
  await req({action:"rematch",token:seats[0]});
  assert.equal((await poll()).finished,false);
  assert.ok((await req({action:"roll",token:seats[0],seq:0,shot})).error);
});

test("local practice reservation survives polling and is released on exit",async()=>{
  const req=createBowlRelay();
  const {token}=await req({action:"reserve",mode:"practice",name:"A",lane:1});
  const sync=await req({action:"sync",token,rack:[7,10]});
  assert.deepEqual(sync.lanes[1].rack,[7,10]);
  assert.equal((await req({action:"poll",token})).reserved,1);
  assert.equal((await req({action:"leave",token})).lanes[1],null);
});

test("city HTTP clients receive the same Rapier replay, never client-reported pinfall",async()=>{
  const city=createCityRelay();
  const server=createServer((req,res)=>city.middleware(req,res,()=>res.writeHead(404).end()));
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const origin="http://127.0.0.1:"+server.address().port;
  async function request(body){
    const response=await fetch(origin+"/api/bowling",{
      method:"POST",headers:{"Content-Type":"application/json",origin},body:JSON.stringify(body)
    });
    assert.equal(response.status,200);
    return response.json();
  }
  try{
    const [a,b]=await open(request);
    const {room}=await request({action:"roll",token:a,seq:0,shot:{...shot,aim:1,bumpers:true},standing:[]});
    assert.equal(room.replay.gutter,true);
    assert.equal(room.replay.shot.bumpers,false);
    assert.deepEqual(room.replay.standing,fullRack);
    const other=await request({action:"poll",token:b});
    assert.deepEqual(other.room.replay.frames,room.replay.frames);
  } finally {
    city.close();
    server.close();
  }
});
