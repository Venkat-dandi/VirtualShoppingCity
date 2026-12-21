import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {createServer} from "node:http";
import {createCityRelay} from "./multiplayer.mjs";
import {createPulseRelay} from "./pulseRelay.mjs";

function pair(req, station) {
  const host = req({action:"create", station, name:"Host"});
  const guest = req({action:"join", code:host.room.code.toLowerCase(), name:"Guest"});
  assert.ok(req({action:"start",token:host.token}).error);
  const ready = {action:"ready",token:guest.token,requestId:"toggle"+guest.token};
  req(ready);
  assert.deepEqual(req(ready).room.ready,[true,true]);
  assert.ok(req({action:"start",token:guest.token}).error);
  assert.ok(req({action:"start",token:host.token}).room.game);
  return [host.token,guest.token];
}

test("independent simultaneous tables, paired cabinets, one winning goal and an isolated rematch",()=>{
  let time = 0;
  const req = createPulseRelay({now:()=>time});
  const [a,b] = pair(req,0);
  const [c,d] = pair(req,1);
  const [e,f] = pair(req,3);
  const poll = (token,input) => req({action:"poll",token,seq:time,round:1,input}).room;
  assert.ok(req({action:"reserve",station:2,mode:"practice"}).error);
  assert.ok(req({action:"reserve",station:3,mode:"practice"}).error);
  for (time=50;time<=50000;time+=50) {
    poll(a,{fire:time});
    poll(b,{x:1});
    poll(c); poll(d);
    poll(e,{fire:1+(time>=3100),power:.6});
    poll(f,{fire:1+(time>=47900),power:.6});
  }
  const view = req({action:"poll"});
  assert.ok(!view.token && !view.room);
  for (const station of view.stations.filter(Boolean)) {
    assert.ok(!station.code && !station.token && !station.seats);
  }
  assert.deepEqual(view.stations[0].game.scores,[7,0]);
  assert.deepEqual(view.stations[1].game.scores,[0,0]);
  assert.deepEqual(view.stations[2].game.scores,[2,2]);
  assert.deepEqual(view.stations[3].game,view.stations[2].game);
  assert.equal(view.stations[2].game.winner,-1);
  assert.ok(view.stations[2].game.done);
  assert.deepEqual(poll(a).game,poll(b).game);
  assert.deepEqual(poll(e).game,poll(f).game);
  const retried = req({action:"rematch",token:a}).room;
  assert.equal(retried.round,2);
  assert.deepEqual(retried.game.scores,[0,0]);
  assert.equal(poll(a,{fire:10000}).seq,0);
  assert.deepEqual(poll(e).game,view.stations[2].game);
  const left = req({action:"leave",token:f});
  assert.deepEqual(left.stations.slice(2,4),[null,null]);
  assert.ok(req({action:"poll",token:e}).error);
  assert.ok(poll(c).game);
});

test("brief disconnect freezes clocks, reclaim restores the seat, expiry frees equipment",()=>{
  let time = 0;
  const req = createPulseRelay({now:()=>time});
  const [a,b] = pair(req,2);
  const poll = token=>req({action:"poll",token});
  time = 6000;
  const paused = poll(a).room;
  assert.ok(paused.paused);
  assert.deepEqual(paused.connected,[true,false]);
  time += 4000;
  const recovered = poll(b).room;
  assert.equal(recovered.seat,1);
  assert.deepEqual(recovered.game,paused.game);
  assert.equal(recovered.paused,false);
  time += 500;
  assert.ok(poll(a).room.game.time > recovered.game.time);
  time += 91000;
  assert.deepEqual(poll(a).stations,Array(5).fill(null));
  assert.ok(poll(b).error);
});

test("single cabinet reservations and retried commands do not leak or revive a seat",()=>{
  const req = createPulseRelay();
  const reserve = {action:"reserve",mode:"practice",station:3,requestId:"retry"};
  const {token} = req(reserve);
  assert.equal(req(reserve).token,token);
  assert.ok(req({action:"create",station:2}).error);
  assert.ok(req({action:"reserve",station:2,mode:"practice"}).token);
  const leave = {action:"leave",token,requestId:"exit"};
  req(leave);
  assert.ok(!req(leave).error);
  assert.ok(!req(reserve).token);
  assert.equal(req({action:"poll"}).stations[3],null);
});

test("private open floor shares head-on impacts and ignores steering help",()=>{
  let time=0;
  const req=createPulseRelay({now:()=>time});
  const [a,b]=pair(body=>req({...body,open:body.action==="create"}),4);
  const poll=token=>req({action:"poll",token,round:1,seq:time,input:{z:-1,assist:true}}).room;
  for(time=50;time<4650;time+=50){poll(a);poll(b)}
  const host=poll(a),guest=poll(b);
  assert.ok(guest.open && host.game.open);
  assert.deepEqual(host.game,guest.game);
  assert.deepEqual(host.game.cars.map(c=>c.hits),[1,1]);
  assert.ok(host.game.cars[0].kz>0&&host.game.cars[1].kz<0);
});

test("race capacity, car choice, stale and untrusted input",()=>{
  let time = 0;
  const req = createPulseRelay({now:()=>time});
  const {room,token} = req({action:"create",station:4,color:4});
  const join = () => req({action:"join",code:room.code,color:4});
  const guest = join().token;
  assert.ok(req({action:"color",token:guest,color:4}).error);
  assert.equal(req({action:"color",token:guest,color:3}).room.colors[1],3);
  req({action:"ready",token:guest});
  for(let i=2;i<6;i++) req({action:"ready",token:join().token});
  assert.ok(join().error);
  const start = req({action:"start",token}).room;
  assert.equal(new Set(start.colors).size,6);
  assert.ok(start.game);
  const input = {x:1e99,z:"NaN",cars:[],done:true,lap:3,reset:-1};
  const poll = seq=>req({action:"poll",token,input,seq,round:1}).room;
  assert.equal(poll(6).seq,6);
  time += 3200;
  assert.equal(poll(5).seq,6);
  time += 100;
  assert.equal(poll(7).game.done,false);
  assert.equal(req({action:"leave",token}).stations[4],null);
});

test("POST /api/pulse via city relay supports two independent callers",async t=>{
  const city = createCityRelay();
  const server = createServer((req,res)=>city.middleware(req,res,()=>res.writeHead(404).end()));
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>{city.close(); server.close();});
  const url = "http://127.0.0.1:"+server.address().port+"/api/pulse";
  const post = b=>fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).then(r=>r.json());
  const host = await post({action:"create",station:0});
  const guest = await post({action:"join",code:host.room.code});
  await post({action:"ready",token:guest.token});
  await post({action:"start",token:host.token});
  const snapshot = await post({action:"poll",token:guest.token});
  assert.equal(snapshot.room.game.kind,"hockey");
  assert.equal(snapshot.room.seat,1);
  assert.equal((await fetch(url)).status,405);
});
