import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";
import { createCityRelay } from "./multiplayer.mjs";
import {seatPosition} from "../src/vehicles.js";
import {dapDurationMs} from "../src/dap.js";
import { knockdownMs, punchDistance, fallAngle } from "../src/knockdown.js";

async function withRoom(run) {
  const relay = createCityRelay({cinemaHostCode:"fixture-host-code"});
  const server = createServer((req, res) => relay.middleware(req, res, () => res.writeHead(404).end()));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port + "/api/multiplayer/";
  const readers = [];
  async function join(name) {
    const response = await fetch(base + "events?name=" + encodeURIComponent(name));
    assert.equal(response.status, 200);
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    readers.push(reader);
    let buffer = "";
    async function nextEvent(){
      while (!buffer.includes("\n\n")) {
        const {done,value}=await reader.read();
        assert.equal(done,false);
        buffer+=value;
      }
      const end=buffer.indexOf("\n\n");
      const [kind,data]=buffer.slice(0,end).split("\n");
      buffer=buffer.slice(end+2);
      return {kind:kind.slice(7),payload:JSON.parse(data.slice(6))};
    }
    return {
      close: () => reader.cancel(),
      async untilVehicle(id, predicate){
        for(;;){
          const {kind,payload}=await nextEvent();
          if(kind!=="vehicles")continue;
          const vehicle=payload.find(v=>v.id===id);
          if(predicate(vehicle))return vehicle;
        }
      },
      async event(type) {
        const {kind,payload}=await nextEvent();
        assert.equal(kind,type);
        return payload;
      }
    };
  }
  const post = (resource, token, data, extras = {}) => fetch(base + resource, {
    method:"POST", headers:{"Content-Type":"application/json", Authorization:"Bearer " + token, ...extras},
    body:JSON.stringify(data)
  });
  try { await run({join, post, base}); }
  finally {
    relay.close();
    for (const reader of readers) await reader.cancel().catch(() => {});
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

test("one nearby player's dap pairs both avatars for both friends and spectators", {timeout:10000},async()=>{
  await withRoom(async({join,post})=>{
    const alice=await join("Alice"),a=await alice.event("welcome");
    const bob=await join("Bob"),b=await bob.event("welcome");await alice.event("join");
    const observer=await join("Observer"),c=await observer.event("welcome");
    await alice.event("join");await bob.event("join");
    const pose={x:3,y:.1,z:10,yaw:1,speed:0};
    for(const player of [a,b])assert.equal((await post("pose",player.token,pose)).status,204);
    await bob.event("pose");await alice.event("pose");await observer.event("pose");await observer.event("pose");
    // Conflicting requests and a spoofed sender cannot produce another gesture.
    const results=await Promise.all([
      post("dap",a.token,{targetId:b.id,playerId:c.id}),
      post("dap",b.token,{targetId:a.id,playerId:c.id})
    ]);
    assert.deepEqual(results.map(r=>r.status).sort(),[204,409]);
    const [event,other,observed]=await Promise.all([alice.event("dap"),bob.event("dap"),observer.event("dap")]);
    assert.deepEqual(event,other);assert.deepEqual(event,observed);
    assert.equal(event.playerId,results[0].status===204?a.id:b.id);
    assert.equal(event.durationMs,dapDurationMs);
    const [first,second]=event.players;
    assert.deepEqual([first.id,second.id],[event.playerId,event.targetId]);
    assert.ok(Math.abs(Math.hypot(first.x-second.x,first.z-second.z)-.94)<1e-6);
    assert.ok(Math.abs(Math.sin(first.yaw)+Math.sin(second.yaw))<1e-6);
    assert.ok(Math.abs(Math.cos(first.yaw)+Math.cos(second.yaw))<1e-6);
    await new Promise(resolve=>setTimeout(resolve,dapDurationMs+525));
    assert.equal((await post("dap",b.token,{targetId:a.id})).status,204);
  });
});

test("the relay checks both positions and rejects seated, distant or unavailable dap partners", {timeout:10000},async()=>{
  await withRoom(async({join,post})=>{
    const alice=await join("Alice"),a=await alice.event("welcome");
    const bob=await join("Bob"),b=await bob.event("welcome");
    const pose={x:3.5,y:.1,z:10,yaw:0,speed:0};
    const request=(from,to)=>post("dap",from.token,{targetId:to.id});
    assert.equal((await request(a,a)).status,400);
    assert.equal((await request(a,b)).status,409);
    await post("pose",a.token,pose);
    for(const diff of [{x:6},{y:1},{action:"sit"},{action:"jump"}]){
      await post("pose",b.token,{...pose,...diff});
      assert.equal((await request(b,a)).status,409);
    }
    await post("pose",b.token,pose);
    assert.equal((await post("vehicle",a.token,{type:"board",vehicle:"car",seat:"driver",pose})).status,204);
    assert.equal((await request(a,b)).status,409);
    assert.equal((await request(b,a)).status,409);
    await bob.close();await new Promise(resolve=>setTimeout(resolve,50));
    assert.equal((await request(a,b)).status,404);
  });
});

test("another client receives the authenticated court shot and a reconnect gets the flight snapshot", {timeout:10000}, async()=>{
  await withRoom(async({join,post})=>{
    const alice=await join("Alice"), a=await alice.event("welcome");
    const bob=await join("Bob");await bob.event("welcome");await alice.event("join");
    const shot={kind:"shot",spot:2,aim:{x:.12,power:.55}};
    assert.equal((await post("court",a.token,shot)).status,409);
    const pose={x:6.15,y:.1,z:-24.5,yaw:0,speed:0};
    assert.equal((await post("pose",a.token,pose)).status,204);await bob.event("pose");
    assert.equal((await post("court",a.token,shot)).status,204);
    const packet=await bob.event("court-shot");
    assert.equal(packet.playerId,a.id);assert.equal(packet.spot,2);assert.deepEqual(packet.aim,shot.aim);
    const late=await join("Courtside");
    assert.equal((await late.event("welcome")).court.shots[0].id,packet.id);
  });
});

test("friends can share all street vehicles; seats, movement and departures synchronize across clients", {timeout:10000}, async()=>{
  await withRoom(async({join,post})=>{
    const a=await join("Rider"), driver=await a.event("welcome");
    const b=await join("Pillion"), passenger=await b.event("welcome");
    assert.deepEqual(driver.vehicles,passenger.vehicles);
    await a.event("join");
    for(const v of driver.vehicles){
      const pose={x:v.x,y:.12,z:v.z+1,yaw:0,speed:0};
      for(const person of [driver,passenger])await post("pose",person.token,pose);
      const board=(p,seat)=>post("vehicle",p.token,{type:"board",vehicle:v.id,seat});
      assert.equal((await board(driver,"driver")).status,204);
      assert.equal((await board(passenger,"driver")).status,409);
      assert.equal((await board(passenger,"passenger")).status,204);
      const keys={type:"drive",vehicle:v.id,throttle:1,turn:0};
      assert.equal((await post("vehicle",passenger.token,keys)).status,409);
      assert.equal((await post("vehicle",driver.token,keys)).status,204);
      await new Promise(resolve=>setTimeout(resolve,350));
      const spectator=await join("Spectator");
      const snapshot=await spectator.event("welcome"), moving=snapshot.vehicles.find(item=>item.id===v.id);
      assert.equal(moving.passenger,passenger.id);
      assert.equal(moving.driver,driver.id);
      assert.ok(moving.speed>0 && Math.hypot(moving.x-v.x,moving.z-v.z)>.1);
      assert.equal(snapshot.players.find(p=>p.id===passenger.id).pose.action,"sit");
      await spectator.close();
      const exit=await post("vehicle",passenger.token,{type:"exit",vehicle:v.id});
      assert.equal(exit.status,200);
      assert.ok(Number.isFinite((await exit.json()).exit.x));
      await post("vehicle",driver.token,{type:"exit",vehicle:v.id});
    }
    const bike=driver.vehicles.find(v=>v.id==="bike");
    await post("pose",driver.token,{x:bike.x,y:.1,z:bike.z,yaw:0,speed:0});
    await post("vehicle",driver.token,{type:"board",vehicle:"bike",seat:"driver"});
    await a.close();await new Promise(resolve=>setTimeout(resolve,60));
    const c=await join("New driver");
    const snapshot=await c.event("welcome");
    assert.ok(snapshot.vehicles.every(v=>!v.driver && !v.passenger));
  });
});

test("passengers see a boosted jump and land safely if their driver disconnects", {timeout:10000}, async()=>{
  await withRoom(async({join,post})=>{
    const host=await join("Driver"),driver=await host.event("welcome");
    const friend=await join("Passenger"),passenger=await friend.event("welcome");
    const bike=driver.vehicles.find(v=>v.id==="bike");
    const pose={x:bike.x,y:.12,z:bike.z,yaw:0,speed:0};
    const command=(player,data)=>post("vehicle",player.token,{vehicle:"bike",...data});
    for(const [player,seat] of [[driver,"driver"],[passenger,"passenger"]]){
      assert.equal((await command(player,{type:"board",seat,pose})).status,204);
    }
    const drive={type:"drive",throttle:1,turn:0,nitro:true,jumpSeq:1,seq:1};
    assert.equal((await command(driver,{...drive,jumpSeq:-1})).status,400);
    assert.equal((await command(driver,{...drive,nitro:3})).status,400);
    assert.equal((await command(passenger,drive)).status,409);
    assert.equal((await command(driver,drive)).status,204);
    const airborne=await friend.untilVehicle("bike",v=>v.height>0);
    assert.ok(airborne.nitro && airborne.verticalSpeed>0 && airborne.passenger===passenger.id);
    assert.equal((await command(passenger,{type:"exit"})).status,409);
    await host.close();
    const landed=await friend.untilVehicle("bike",v=>!v.driver && v.height===0);
    assert.equal(landed.verticalSpeed,0);
    assert.equal(landed.nitro,false);
    assert.equal(landed.passenger,passenger.id);
    assert.equal((await command(passenger,{type:"exit"})).status,200);
  });
});

test("a friend joining during a high car jump receives both riders at the car's altitude", {timeout:10000}, async()=>{
  await withRoom(async({join,post})=>{
    const host=await join("Driver"),driver=await host.event("welcome");
    const friend=await join("Passenger"),passenger=await friend.event("welcome");
    const car=driver.vehicles.find(v=>v.id==="car");
    const pose={x:car.x,y:.12,z:car.z,yaw:0,speed:0};
    for(const [person,seat] of [[driver,"driver"],[passenger,"passenger"]]){
      assert.equal((await post("vehicle",person.token,{type:"board",vehicle:"car",seat,pose})).status,204);
    }
    assert.equal((await post("vehicle",driver.token,{type:"drive",vehicle:"car",jumpSeq:1,throttle:0,turn:0})).status,204);
    await friend.untilVehicle("car",v=>v.height>=20);
    const observer=await join("Observer"),snapshot=await observer.event("welcome");
    const airborne=snapshot.vehicles.find(v=>v.id==="car");
    assert.ok(airborne.height>18 && airborne.height<=20.6);
    for(const [person,seat] of [[driver,"driver"],[passenger,"passenger"]]){
      assert.equal(snapshot.players.find(p=>p.id===person.id).pose.y,seatPosition(airborne,seat).y);
    }
  });
});

test("a late friend receives the parked fleet, boards at its current position and rides along", {timeout:10000}, async()=>{
  await withRoom(async({join,post})=>{
    const host=await join("Driver"), driver=await host.event("welcome");
    const initial=driver.vehicles.find(v=>v.id==="car");
    const spawnPose={x:initial.x,z:initial.z,y:.12,yaw:0,speed:0};
    const command=(who,data)=>post("vehicle",who.token,{vehicle:"car",...data});
    assert.equal((await command(driver,{type:"board",seat:"driver",pose:spawnPose})).status,204);
    await host.event("vehicles");
    const drive={type:"drive",throttle:1,turn:0};
    assert.equal((await command(driver,drive)).status,204);
    let parked;
    for (;;) {
      parked=(await host.event("vehicles")).find(v=>v.id==="car");
      if (parked.x>=initial.x+3.5) break;
      assert.equal((await command(driver,drive)).status,204);
    }
    assert.equal((await command(driver,{...drive,throttle:0})).status,204);
    do { parked=(await host.event("vehicles")).find(v=>v.id==="car"); }
    while (parked.speed!==0);
    assert.ok(parked.x>initial.x+3.2);

    const late=await join("Passenger"), passenger=await late.event("welcome");
    assert.deepEqual(passenger.vehicles.find(v=>v.id==="car"),parked);
    await host.event("join");
    const board={type:"board",seat:"passenger"};
    assert.equal((await command(passenger,{...board,pose:spawnPose})).status,409);
    assert.equal((await command(passenger,{...board,pose:{x:parked.x}})).status,400);
    assert.equal((await command(passenger,{...board,pose:{...spawnPose,x:parked.x,appearance:"girl"}})).status,204);
    const seated=(await late.event("vehicles")).find(v=>v.id==="car");
    assert.equal(seated.driver,driver.id);
    assert.equal(seated.passenger,passenger.id);
    await host.event("vehicles");
    const rider=await host.event("pose");
    assert.equal(rider.id,passenger.id);
    assert.equal(rider.pose.appearance,"girl");
    assert.equal(rider.pose.action,"sit");
    assert.equal(rider.pose.x,seatPosition(seated,"passenger").x);
    assert.equal((await command(driver,{type:"drive",throttle:1,turn:0})).status,204);
    const driving=(await late.event("vehicles")).find(v=>v.id==="car");
    assert.ok(driving.x>parked.x && driving.passenger===passenger.id);
    const exit=await command(passenger,{type:"exit"});
    assert.equal(exit.status,200);
    assert.ok(Math.abs((await exit.json()).exit.x-driving.x)<3.2);
  });
});

test("friends join, see avatar poses and chat, and leave with identity revoked", {timeout:10000}, async () => {
  await withRoom(async ({join, post}) => {
    const alice = await join("Alice");
    const a = await alice.event("welcome");
    assert.deepEqual(a.players.map(p => p.name), ["Alice"]);
    const bob = await join("Bob");
    const b = await bob.event("welcome");
    assert.deepEqual(b.players.map(p => p.id), [a.id, b.id]);
    assert.ok(!JSON.stringify(b).includes(a.token));
    assert.equal((await alice.event("join")).id, b.id);
    const pose = {x:2, y:1, z:8, yaw:0.5, speed:4, action:"dance", actionSeq:3,
      outfit:{size:"M", color:"Indigo"}};
    assert.equal((await post("pose", a.token, pose)).status, 204);
    assert.deepEqual(await bob.event("pose"), {id:a.id, pose});
    assert.equal((await post("chat", b.token, {text:"Meet at Loom", name:"Spoofed"})).status, 204);
    const chat = await alice.event("chat");
    assert.equal(chat.name, "Bob");
    assert.equal(chat.text, "Meet at Loom");
    assert.deepEqual(await bob.event("chat"), chat);
    const late = await join("Charlie");
    const snapshot = await late.event("welcome");
    assert.deepEqual(snapshot.players.find(p => p.id === a.id).pose, pose);
    assert.deepEqual(snapshot.messages, [chat]);
    await alice.event("join");
    await bob.event("join");
    await bob.close();
    assert.equal((await alice.event("leave")).id, b.id);
    assert.equal((await post("chat", b.token, {text:"Stale"})).status, 401);
  });
});

test("friends solve one shopping trail together by visiting each shop", {timeout:10000}, async () => {
  await withRoom(async ({join,post})=>{
    const a=await join("Amber"), alice=await a.event("welcome");
    const b=await join("Ben"), bob=await b.event("welcome");
    await a.event("join");
    for(const member of [alice,bob]){
      assert.equal((await post("hunt",member.token,{type:"join"})).status,204);
      await a.event("hunt"); await b.event("hunt");
    }
    const round=alice.hunt.round;
    const find=(member,step,store,product,color)=>post("hunt",member.token,{type:"check",round,step,store,product,color});
    assert.equal((await find(alice,0,"clothing","clay-tee","Moss")).status,409);
    await post("pose",alice.token,{x:-8.65,y:.1,z:-5.7,yaw:0,speed:0}); await b.event("pose");
    assert.equal((await find(alice,0,"clothing","clay-tee","Clay")).status,409);
    assert.equal((await find(alice,0,"clothing","clay-tee","Moss")).status,204);
    await a.event("hunt"); await b.event("hunt");
    assert.equal((await find(alice,0,"clothing","clay-tee","Moss")).status,409);
    await post("pose",bob.token,{x:-17,y:.1,z:3.8,yaw:0,speed:0}); await a.event("pose");
    assert.equal((await find(bob,1,"jazz-record","record-brush")).status,204);
    await a.event("hunt"); await b.event("hunt");
    await post("pose",alice.token,{x:-5,y:.1,z:20,yaw:0,speed:0}); await b.event("pose");
    assert.equal((await find(alice,2,"grocery","wild-honey")).status,204);
    const finished=await a.event("hunt");
    assert.deepEqual(finished.finds.map(f=>f.name),["Amber","Ben","Amber"]);
    assert.deepEqual(await b.event("hunt"),finished);
  });
});

test("validates origin, payloads, rate and player identity", {timeout:10000}, async () => {
  await withRoom(async ({join, post, base}) => {
    assert.equal((await fetch(base + "events?name=Visitor", {headers:{Origin:"https://other.example"}})).status, 403);
    assert.equal((await fetch(base + "events?name=")).status, 400);
    const tab = await join("A visitor");
    const {token} = await tab.event("welcome");
    assert.equal((await post("chat", "invalid", {text:"Hi"})).status, 401);
    assert.equal((await post("pose", token, {x:"bad"})).status, 400);
    assert.equal((await post("chat", token, {text:"a".repeat(5000)})).status, 413);
    assert.equal((await post("chat", token, {text:"a".repeat(281)})).status, 400);
    assert.equal((await post("chat", token, {text:"Hi"}, {Origin:"https://other.example"})).status, 403);
    assert.equal((await post("chat", token, {text:"Hi"}, {"Content-Type":"text/plain"})).status, 415);
    for (let i = 0; i < 3; i++) assert.equal((await post("chat", token, {text:"Hi"})).status, 204);
    assert.equal((await post("chat", token, {text:"Rate limited"})).status, 429);
  });
});

test("relay resolves a nearby punch once and includes recovery in a late join", {timeout:10000}, async () => {
  await withRoom(async ({join, post}) => {
    const alice = await join("Alice"), a = await alice.event("welcome");
    const bob = await join("Bob"), b = await bob.event("welcome");
    await alice.event("join");
    const idle = {x:0,y:0,z:0,yaw:0,speed:0,appearance:"girl"};
    assert.equal((await post("pose", b.token, {...idle, appearance:"invalid"})).status, 400);
    assert.equal((await post("pose", b.token, {...idle,z:-1})).status, 204);
    assert.equal((await alice.event("pose")).pose.appearance,"girl");
    const punch = {...idle,action:"punch",actionSeq:1};
    assert.equal((await post("pose", a.token, punch)).status, 204);
    assert.equal((await bob.event("pose")).id, a.id);
    const hit = {id:b.id,durationMs:knockdownMs};
    assert.deepEqual(await alice.event("knockdown"),hit);
    assert.deepEqual(await bob.event("knockdown"),hit);
    await post("pose", a.token, punch);
    await bob.event("pose");
    await post("pose", b.token, {...punch,z:-1,yaw:Math.PI});
    await alice.event("pose");
    const late = await join("Observer"), {players} = await late.event("welcome");
    assert.ok(players.find(p=>p.id===b.id).downMs > 0);
    assert.equal(players.find(p=>p.id===a.id).downMs,0);
    await alice.event("join");
    await bob.event("join");
  });
});

test("punch reach respects height, direction and range, and the fallen pose expires", () => {
  const source = {x:0,y:0,z:0,yaw:0};
  for (const target of [{x:0,y:0,z:1},{x:0,y:2,z:-1},{x:0,y:0,z:-3}]) {
    assert.equal(punchDistance(source,target),Infinity);
  }
  assert.equal(punchDistance(source,{x:0,y:0,z:-1}),1);
  assert.equal(fallAngle(knockdownMs,0),0);
  assert.ok(fallAngle(knockdownMs,600)>1.4);
  assert.equal(fallAngle(knockdownMs,knockdownMs),0);
});

test("voice joins are opt-in and only the intended peer receives each signal", {timeout:10000}, async () => {
  await withRoom(async ({join,post}) => {
    const alice = await join("Alice"), a = await alice.event("welcome");
    const bob = await join("Bob"), b = await bob.event("welcome");
    await alice.event("join");
    const offer = {type:"offer", sdp:"v=0\r\n" + "a=description\r\n".repeat(310)};
    const answer = {type:"answer", sdp:"v=0\r\n"};
    assert.equal((await post("signal", a.token, {to:b.id,description:offer})).status,403);
    assert.equal((await post("voice", a.token, {enabled:true})).status,204);
    assert.deepEqual(await alice.event("voice"), {id:a.id, enabled:true});
    assert.deepEqual(await alice.event("voice-roster"), {ids:[]});
    await bob.event("voice");
    assert.equal((await post("signal", a.token, {to:b.id,description:offer})).status,404);
    const observer = await join("Observer"), snapshot = await observer.event("welcome");
    assert.equal(snapshot.players.find(player => player.id === a.id).voice,true);
    await bob.event("join");
    await alice.event("join");
    assert.equal((await post("voice", b.token, {enabled:true})).status,204);
    await Promise.all([alice.event("voice"),bob.event("voice"),observer.event("voice")]);
    assert.deepEqual(await bob.event("voice-roster"), {ids:[a.id]});
    assert.equal((await post("signal", b.token, {from:a.id,to:a.id,description:offer})).status,204);
    assert.deepEqual(await alice.event("signal"), {from:b.id,description:offer});
    assert.equal((await post("signal", a.token, {to:b.id,description:answer})).status,204);
    assert.deepEqual(await bob.event("signal"), {from:a.id,description:answer});
    const candidates = [{candidate:"candidate:1 1 udp 2122260223 192.0.2.1 49170 typ host", sdpMid:"0", sdpMLineIndex:0, usernameFragment:"abcd"}];
    assert.equal((await post("signal",a.token,{to:b.id,candidates})).status,204);
    assert.deepEqual(await bob.event("signal"),{from:a.id,candidates});
    assert.equal((await post("signal",b.token,{to:a.id,restart:true})).status,204);
    assert.deepEqual(await alice.event("signal"),{from:b.id,restart:true});
    for (const invalid of [{candidates:[]}, {candidates:Array(13).fill(candidates[0])}, {candidates:[{candidate:42}]}, {restart:false}, {restart:true,candidates}])
      assert.equal((await post("signal",a.token,{to:b.id,...invalid})).status,400);
    assert.equal((await post("signal", a.token, {to:a.id,description:offer})).status,400);
    assert.equal((await post("signal", a.token, {to:b.id,description:{type:"candidate"}})).status,400);
    assert.equal((await post("signal", a.token, {to:b.id,description:{type:"offer",sdp:"x".repeat(33000)}})).status,413);
    assert.equal((await post("voice", b.token, {enabled:false})).status,204);
    // No signaling events went to the observer. The next event is Bob leaving voice.
    assert.deepEqual(await observer.event("voice"), {id:b.id,enabled:false});
    await alice.event("voice");
    assert.equal((await post("signal", a.token, {to:b.id,description:offer})).status,404);
    assert.equal((await post("chat", b.token, {text:"Still here"})).status,204);
    assert.equal((await alice.event("chat")).text,"Still here");
  });
});

test("only the projectionist can seek and viewers retain the projector playback state", {timeout:10000},async()=>{
  await withRoom(async({join,post})=>{
    const host=await join("Projectionist"), owner=await host.event("welcome");
    const viewer=await join("Viewer"), guest=await viewer.event("welcome");
    await post("cinema-host",owner.token,{code:"fixture-host-code"});
    const seek=(token,position)=>post("cinema",token,{type:"seek",screen:0,position});
    assert.equal((await seek(guest.token,90)).status,403);
    assert.equal((await seek(owner.token,70)).status,204);
    const forward=(await viewer.event("cinema")).screens[0];
    assert.equal(forward.playing,true);
    assert.ok(forward.position>=70);
    await post("cinema",owner.token,{type:"pause",screen:0});
    await viewer.event("cinema");
    assert.equal((await seek(owner.token,15)).status,204);
    const backward=(await viewer.event("cinema")).screens[0];
    assert.equal(backward.position,15);
    assert.equal(backward.playing,false);
    const late=await join("Late viewer");
    assert.deepEqual((await late.event("welcome")).cinema.screens[0],backward);
  });
});

test("bowling video walls have independent host-only clocks and no cinema seats",async()=>{
  await withRoom(async({join,post})=>{
    const a=await (await join("Projection")).event("welcome");
    const action=body=>post("cinema",a.token,body);
    assert.equal((await action({type:"pause",screen:3})).status,403);
    assert.equal((await post("cinema-host",a.token,{code:"fixture-host-code"})).status,204);
    assert.equal((await action({type:"sit",screen:4,seat:"4-A1"})).status,409);
    assert.equal((await action({type:"load",screen:3,url:'/movie.webm',title:"League"})).status,204);
    assert.equal((await action({type:"load",screen:4,url:'<iframe src="https://player.vimeo.com/video/123456789"></iframe>'})).status,204);
    assert.equal((await action({type:"pause",screen:4})).status,204);
    assert.equal((await action({type:"seek",screen:4,position:22})).status,204);
    const {cinema:{screens}}=await (await join("Viewer")).event("welcome");
    assert.ok(screens.slice(0,3).every(s=>s.playing&&!s.url));
    assert.equal(screens[3].title,"League");
    assert.equal(screens[3].playing,true);
    assert.equal(screens[4].position,22);
    assert.equal(screens[4].kind,"embed");
  });
});

test("cinema seats are exclusive and a late friend inherits each projector's movie clock", {timeout:10000},async()=>{
  await withRoom(async({join,post})=>{
    const first=await join("Alice"),a=await first.event("welcome");
    const command=(client,body)=>post("cinema",client.token,body);
    assert.equal((await command(a,{type:"pause",screen:1})).status,403);
    assert.equal((await post("cinema-host",a.token,{code:"incorrect"})).status,403);
    assert.equal((await post("cinema-host",a.token,{code:"fixture-host-code"})).status,204);
    assert.equal((await command(a,{type:"load",screen:1,url:"javascript:void(0)"})).status,409);
    assert.equal((await command(a,{type:"load",screen:2,title:"Evening programme",url:"https://vimeo.com/123456789",kind:"video"})).status,204);
    const seat={type:"sit",screen:1,seat:"1-D6"};
    assert.equal((await command(a,seat)).status,204);
    assert.equal((await command(a,{type:"load",screen:1,url:"/movies/test.mp4",title:"Test screening"})).status,204);
    assert.equal((await command(a,{type:"seek",screen:1,position:35})).status,204);
    assert.equal((await command(a,{type:"pause",screen:1})).status,204);
    const late=await join("Bob"),b=await late.event("welcome");
    assert.equal(b.cinema.seats[seat.seat],a.id);
    assert.equal(b.cinema.screens[1].url,"/movies/test.mp4");
    assert.equal(b.cinema.screens[2].title,"Evening programme");
    assert.equal(b.cinema.screens[2].kind,"embed");
    assert.equal(b.cinema.screens[2].url,"https://player.vimeo.com/video/123456789");
    assert.equal(b.cinema.screens[1].title,"Test screening");
    assert.equal(b.cinema.screens[1].kind,"video");
    assert.equal(b.cinema.screens[1].playing,false);
    assert.ok(b.cinema.screens[1].position>=35);
    assert.equal(b.cinema.screens[0].playing,true);
    assert.equal((await command(b,seat)).status,409);
    await first.close();
    assert.deepEqual((await late.event("cinema")).seats,{});
    await late.event("leave");
    assert.equal((await command(b,seat)).status,204);
    assert.equal((await command(b,{...seat,seat:"1-D7"})).status,409);
    assert.equal((await command(b,{type:"load",screen:1,url:"javascript:void(0)"})).status,403);
  });
});

test("Neon Grid shares a match only with participants and drops disconnected opponents", {timeout:10000},async()=>{
  await withRoom(async({join,post})=>{
    const alice=await join("Alice"),a=await alice.event("welcome");
    const bob=await join("Bob"),b=await bob.event("welcome");await alice.event("join");
    const observer=await join("Observer");await observer.event("welcome");
    await alice.event("join");await bob.event("join");
    for(const player of [a,b])assert.equal((await post("tag",player.token,{type:"join"})).status,204);
    let game;
    do { game=await alice.event("tag"); } while(game.players.length<2);
    assert.deepEqual(game.players.map(p=>p.id).sort(),[a.id,b.id].sort());
    assert.equal((await bob.event("tag")).players.length,2);
    await bob.close();
    await observer.event("leave");
    assert.equal((await post("tag",a.token,{type:"leave"})).status,204);
  });
});

test("ten street sessions share a moving shuttle and a late joiner sees all seats", {timeout:10000},async()=>{
  await withRoom(async({join,post})=>{
    const riders=[];
    for(let i=0;i<11;i++){
      const stream=await join("Shuttle "+i);
      const welcome=await stream.event("welcome");
      const v=welcome.vehicles.find(v=>v.kind==="bus");
      if(i===10){
        assert.equal(new Set(welcome.players.filter(p=>p.pose?.action==="sit").map(p=>[p.pose.x,p.pose.z].join())).size,10);
      }
      const result=await post("vehicle",welcome.token,{type:"board",vehicle:"bus",seat:i?"passenger":"driver",
        pose:{x:v.x-2,y:.1,z:v.z,yaw:0,speed:0}});
      assert.equal(result.status,i===10?409:204);
      riders.push({stream,...welcome});
    }
    await post("vehicle",riders[0].token,{type:"drive",vehicle:"bus",throttle:1,turn:0});
    const moved=await riders[9].stream.untilVehicle("bus",v=>v.z>36.1);
    assert.equal(moved.passenger9,riders[9].id);
    assert.equal((await post("vehicle",riders[9].token,{type:"exit",vehicle:"bus"})).status,200);
  });
});
