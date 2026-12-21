import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {createServer} from "node:http";
import {createCityRelay} from "./multiplayer.mjs";

// Exercise the public POST routes with the same Host and Origin as a tunnel.
test("forwarded room requests allow two players at every mall activity",async t=>{
  const relay=createCityRelay();
  const server=createServer((req,res)=>{
    req.headers.host="city.example";
    relay.middleware(req,res,()=>res.writeHead(405,{Allow:"GET, HEAD"}).end());
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>{relay.close();server.close()});
  for(const [game,options] of [
    ["pulse",{station:0}],["pulse",{station:1}],["pulse",{station:2}],
    ["pulse",{station:4}],["pulse",{station:4,open:true}],
    ["bowling",{lane:0}],["challenges",{venue:"park"}],["challenges",{venue:"bow"}]
  ]){
    async function post(action,fields){
      const res=await fetch("http://127.0.0.1:"+server.address().port+"/api/"+game,{
        method:"POST",headers:{Origin:"https://city.example","Content-Type":"application/json"},
        body:JSON.stringify({action,venue:options.venue,...fields})
      });
      assert.equal(res.status,200,game+" "+action);
      const data=await res.json();
      assert.ok(!data.error,data.error);
      return data;
    }
    const host=await post("create",{...options,name:"Host"});
    const code=host.room?.code??host.code;
    assert.ok(code);
    const guest=await post("join",{code,name:"Guest"});
    assert.notEqual(host.token,guest.token);
    if(game==="challenges"){
      const zone=options.venue==="bow"?"bow":"free";
      await post("poll",{code,token:host.token,zone,score:5});
      const board=await post("poll",{code,token:guest.token});
      assert.equal(board.players[0].scores[zone],5);
    }else{
      await post("ready",{token:guest.token});
      const {room}=await post("start",{token:host.token});
      assert.ok(room.game||room.match);
      assert.equal(room.names.length,2);
    }
    if(game==="challenges")await post("leave",{code,token:guest.token});
    await post("leave",{code,token:host.token});
  }
});
