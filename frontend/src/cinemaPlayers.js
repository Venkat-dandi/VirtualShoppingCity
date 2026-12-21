// Load a provider's official API only while its movie is on screen.
const loading=new Map();
function loadApi(url,available){
  if(available())return Promise.resolve(available());
  if(loading.has(url))return loading.get(url);
  const request=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    const complete=error=>{
      clearInterval(poll);clearTimeout(timeout);
      if(error){script.remove();reject(new Error("The embedded player could not load."));}
      else resolve(available());
    };
    const poll=setInterval(()=>{if(available())complete(false);},80);
    const timeout=setTimeout(()=>complete(true),15000);
    script.src=url;script.async=true;script.onerror=()=>complete(true);
    document.head.appendChild(script);
  }).catch(error=>{loading.delete(url);throw error;});
  loading.set(url,request);return request;
}

export async function attachMoviePlayer(frame,url,signal,onError){
  const vimeo=new URL(url).hostname==="player.vimeo.com";
  if(vimeo){
    const Player=await loadApi("https://player.vimeo.com/api/player.js",()=>window.Vimeo?.Player);
    if(signal.aborted)return;
    const api=new Player(frame);
    signal.addEventListener("abort",()=>api.destroy().catch(()=>{}),{once:true});
    api.on("error",onError);
    await api.ready();
    return {
      time:()=>api.getCurrentTime(),duration:()=>api.getDuration(),seek:t=>api.setCurrentTime(t),
      playing:async()=>!(await api.getPaused()),play:()=>api.play(),pause:()=>api.pause(),sound:on=>api.setMuted(!on)
    };
  }
  const Player=await loadApi("https://www.youtube.com/iframe_api",()=>window.YT?.Player);
  if(signal.aborted)return;
  return new Promise((resolve,reject)=>{
    const api=new Player(frame,{events:{
      onError:()=>{onError();reject(new Error("This YouTube video cannot be embedded."));},
      onReady:()=>resolve({
        time:()=>api.getCurrentTime(),duration:()=>api.getDuration(),seek:t=>api.seekTo(t,true),
        playing:()=>[1,3].includes(api.getPlayerState()),play:()=>api.playVideo(),pause:()=>api.pauseVideo(),
        sound:on=>on?api.unMute():api.mute()
      })
    }});
    signal.addEventListener("abort",()=>{api.destroy();resolve(null);},{once:true});
  });
}

export function playerFrame(url,title){
  const src=new URL(url);
  const youtube=src.hostname==="www.youtube-nocookie.com";
  const settings=youtube?{enablejsapi:1,origin:location.origin,controls:0,disablekb:1,fs:0,playsinline:1,mute:1}:
    {api:1,controls:0,muted:1,playsinline:1,loop:1,dnt:1};
  for(const [key,value] of Object.entries(settings))src.searchParams.set(key,value);
  const frame=document.createElement("iframe");
  frame.src=src.href;frame.title=title||"Cinema projection";frame.tabIndex=-1;frame.inert=true;
  frame.allow="autoplay; encrypted-media";frame.referrerPolicy="strict-origin-when-cross-origin";
  Object.assign(frame.style,{width:"100%",height:"100%",border:"0",pointerEvents:"none"});
  return frame;
}
