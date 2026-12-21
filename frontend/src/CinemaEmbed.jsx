import React,{useEffect,useMemo,useRef} from "react";
import {useFrame,useThree} from "@react-three/fiber";
import {NoBlending,Scene,Vector3} from "three";
import {CSS3DObject,CSS3DRenderer} from "three/addons/renderers/CSS3DRenderer.js";
import {attachMoviePlayer,playerFrame} from "./cinemaPlayers.js";
import {cinemaTime,rememberDuration} from "./cinemaLayout.js";

// The transparent depth-writing plane exposes the CSS player behind WebGL.
// Chairs, avatars and walls still occlude the movie in front of that plane.
export default function CinemaEmbed({room,screen,flat=false}){
  const {gl,camera,size}=useThree(),anchor=useRef(),latest=useRef(screen);
  latest.current=screen;
  const stage=useMemo(()=>{
    const container=document.createElement("div");
    Object.assign(container.style,{width:"960px",height:"540px",background:"black",pointerEvents:"none"});
    const renderer=new CSS3DRenderer(),scene=new Scene(),movie=new CSS3DObject(container);
    container.inert=true;container.style.pointerEvents="none";
    Object.assign(renderer.domElement.style,{position:"absolute",inset:"0",pointerEvents:"none"});
    movie.matrixAutoUpdate=false;scene.add(movie);
    return {container,renderer,scene,movie,pixelScale:new Vector3().setScalar(4.8/540)};
  },[]);
  useEffect(()=>{
    const canvas=gl.domElement,previous=canvas.style.position;
    canvas.style.position="relative";canvas.before(stage.renderer.domElement);
    return ()=>{stage.renderer.domElement.remove();canvas.style.position=previous;};
  },[stage,gl]);
  useEffect(()=>stage.renderer.setSize(size.width,size.height),[stage,size.width,size.height]);
  useFrame(()=>{
    if(!anchor.current)return;
    anchor.current.updateWorldMatrix(true,false);
    stage.movie.matrix.copy(anchor.current.matrixWorld).scale(stage.pixelScale);
    stage.movie.matrixWorldNeedsUpdate=true;
    stage.renderer.render(stage.scene,camera);
  });
  useEffect(()=>{
    const controller=new AbortController(),frame=playerFrame(screen.url,screen.title);
    stage.container.replaceChildren(frame);
    let api=null,busy=false,audible=false,errorShown=false;
    const error=()=>{
      if(controller.signal.aborted || errorShown)return;
      errorShown=true;
      window.dispatchEvent(new CustomEvent("cinema-media-notice",{detail:{room,message:"Playback is unavailable. Check the video’s embedding permissions and your connection to its provider."}}));
    };
    async function sync(){
      if(!api || busy || controller.signal.aborted)return;
      busy=true;
      try{
        const [duration,position,playing]=await Promise.all([api.duration(),api.time(),api.playing()]);
        if(controller.signal.aborted)return;
        rememberDuration(room,screen.url,duration);
        const target=cinemaTime(latest.current)%(duration>0?duration:Infinity);
        if(Math.abs(target-position)>1.5)await api.seek(target);
        if(controller.signal.aborted)return;
        if(latest.current.playing && !playing)await api.play();
        if(!latest.current.playing && playing)await api.pause();
      }catch{error();}finally{busy=false;}
    }
    const check=setInterval(sync,650),timeout=setTimeout(error,24000);
    attachMoviePlayer(frame,screen.url,controller.signal,error).then(async player=>{
      if(controller.signal.aborted || !player)return;
      clearTimeout(timeout);api=player;await api.sound(audible);await sync();
    }).catch(error);
    const sound=e=>{
      if(e.detail.room!==room)return;
      audible=e.detail.enabled;
      if(api)Promise.resolve(api.sound(audible)).then(sync).catch(error);
    };
    window.addEventListener("cinema-film-sound",sound);
    return ()=>{controller.abort();clearTimeout(timeout);clearInterval(check);window.removeEventListener("cinema-film-sound",sound);frame.remove();};
  },[room,screen.url,stage]);
  return <mesh ref={anchor} position={flat?[0,0,.025]:[(room-1)*14,3.8,-10.29]}><planeGeometry args={[4.8*16/9,4.8]}/>
    <meshBasicMaterial color="black" blending={NoBlending} opacity={0} toneMapped={false}/></mesh>;
}
