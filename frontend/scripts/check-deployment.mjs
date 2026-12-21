import assert from "node:assert/strict";
import {once} from "node:events";
import {readFile,access} from "node:fs/promises";
import {randomUUID} from "node:crypto";

const html=await readFile("dist/index.html","utf8");
assert.ok(html.includes("<body data-netlify>"));
assert.match(html,/<script src="\/city-server\.js"><\/script>/);
const config=await readFile("dist/city-server.js","utf8");
assert.match(config,/^window\.cityServer = "https:\/\/[^/"]+\/";\s*$/);
const assets=[...html.matchAll(/(?:href|src)="\/(assets\/[^"]+)"/g)];
assert.ok(assets.length);
for(const [,path] of assets)await access("dist/"+path);

const origins=["https://venkat-shopping-city.netlify.app","https://venkat-shopping-city.venkatldandi.workers.dev"];
Object.assign(process.env,{CITY_ORIGIN:origins.join(","),CITY_CINEMA_HOST_CODE:randomUUID(),PORT:"0",CITY_BIND_HOST:"127.0.0.1"});
const {server}=await import("./render-city.mjs");
try {
  if(!server.listening)await once(server,"listening");
  const base="http://127.0.0.1:"+server.address().port;
  assert.equal((await fetch(base)).status,200);
  for(const origin of origins){
    for(const game of ["pulse","bowling","challenges"]){
      const post=async fields=>{
        const res=await fetch(base+"/api/"+game,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},
          body:JSON.stringify({venue:"park",...fields})});
        assert.equal(res.status,200);
        assert.equal(res.headers.get("access-control-allow-origin"),origin);
        const data=await res.json();
        assert.ok(!data.error,data.error);
        return data;
      };
      const host=await post({action:"create",name:"Host",station:0,lane:0});
      const code=host.room?.code??host.code;
      assert.ok(code);
      const guest=await post({action:"join",code,name:"Guest"});
      assert.ok(guest.token && guest.token!==host.token);
      await post({action:"leave",token:host.token,code});
      if(game==="challenges")await post({action:"leave",token:guest.token,code});
    }
  }
  assert.equal((await fetch(base+"/api/pulse",{method:"OPTIONS",headers:{Origin:"https://unlisted.example"}})).status,403);
  console.log("Netlify files and local Render room creation, joining, and origin checks passed.");
}finally{server.close()}
