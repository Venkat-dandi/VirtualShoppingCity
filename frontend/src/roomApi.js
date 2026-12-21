export async function roomPost(game,body,timeout=5500,keepalive=false){
  const url=new URL("/api/"+game,window.cityServer||location.origin);
  let response;
  try{
    response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},
      body,signal:AbortSignal.timeout(timeout),keepalive});
  }catch(e){
    throw Error(e.name==="TimeoutError"?"Room server timed out. It may be starting up. Try again shortly.":
      "Cannot connect to "+url.host+". Check the connection and allowed site origins.");
  }
  const message="Room service missing at "+url.host+url.pathname+". "+
    (window.cityServer ? "Deploy the latest city server." :
      "Ask the host to restart npm start in frontend and check the tunnel port. Then refresh.");
  if(response.status===404 || response.status===405)throw Error(message);
  if(!response.ok)throw Error("Room service returned HTTP "+response.status+" from "+url.host+".");
  try{return await response.json()}catch{throw Error(message)}
}
