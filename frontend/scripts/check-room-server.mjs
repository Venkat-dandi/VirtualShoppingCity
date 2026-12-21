import assert from "node:assert/strict";
const base=process.argv[2]||"https://virtual-city-server.onrender.com";
const origin=process.argv[3]||(process.argv[2]?new URL(base).origin:"https://venkat-shopping-city.netlify.app");
for(const path of ["pulse","bowling","challenges"]){
  const url=new URL("/api/"+path,base);
  const res=await fetch(url,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},
    body:JSON.stringify({action:"poll",venue:"park"}),signal:AbortSignal.timeout(70000)});
  console.log(url.href,res.status);
  if(!res.ok){
    if([404,405].includes(res.status))console.error("Missing POST route. Restart the city server or redeploy the backend. Check the tunnel target.");
    process.exitCode=1;continue
  }
  if(origin!==url.origin)assert.equal(res.headers.get("access-control-allow-origin"),origin);
  const data=await res.json();
  assert.ok(path==="challenges"?data.error?.includes("room code"):Array.isArray(data[path==="pulse"?"stations":"lanes"]));
}
