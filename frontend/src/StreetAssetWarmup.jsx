import React,{Component,Suspense,useMemo,useRef,useState} from "react";
import {useFrame,useLoader} from "@react-three/fiber";
import {ImageLoader,Mesh,TextureLoader} from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import circuit from "../../blender/output/circuit-showroom.glb?url";
import orchard from "../../blender/output/orchard-showroom.glb?url";
import arcade from "../../blender/output/arcade-showroom.glb?url";
import loom from "../../blender/output/loom-studio.glb?url";
import tees from "../../blender/output/loom-tee.glb?url";
import retail from "../../blender/output/retail-products.glb?url";
import coffee from "../../blender/output/cafe-products.glb?url";
import gramophone from "../../blender/output/needle-gramophone.glb?url";
import signatures from "../../blender/output/arcade-signatures.glb?url";
import cinema from "../../blender/output/meridian-cinema.glb?url";
import portrait from "./assets/mayor-venkat.jpg";
import coPortrait from "./assets/co-mayor-venkatesh.jpg";
import sheriffPortrait from "./assets/city-sheriff.jpg";
import {arcades} from "./arcades.js";
import {merchantFor} from "./assortment.js";
import {photo} from "./StoreCatalog.jsx";
import {cinemaGround} from "./cinemaSite.js";

// These models all mount on the opening street. Start their normal cached
// loader requests while Rapier initializes, before any component suspends.
for(const model of [circuit,orchard,arcade,loom,tees,retail,coffee,gramophone]){
  useLoader.preload(GLTFLoader,model);
}
useLoader.preload(ImageLoader,[portrait,coPortrait,sheriffPortrait]);

// Background loading is optional. A failed speculative request must not close
// the street scene before the player reaches the building.
class WarmupBoundary extends Component {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?null:this.props.children;}
}

function CinemaUploads({near,onComplete}){
  const {scene}=useLoader(GLTFLoader,cinema);
  const {resources,surfaces}=useMemo(()=>{
    const textures=new Set(),geometries=new Set();
    const surfaces=new Map();
    scene.traverse(part=>{
      if(!part.isMesh || part.name.startsWith("COLLIDER_"))return;
      geometries.add(part.geometry);
      const materials=Array.isArray(part.material)?part.material:[part.material];
      for(const material of materials){
        if(!surfaces.has(material)){
          const sample=new Mesh(part.geometry,material);
          sample.receiveShadow=true;
          surfaces.set(material,sample);
        }
        for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
      }
    });
    return {resources:[...textures,...geometries],surfaces:[...surfaces.values()]};
  },[scene]);
  const next=useRef(0),proxy=useRef(null);
  const shaders=useRef({next:0,pending:false,uploadTurn:false,parallel:null});
  useFrame(({gl,camera,scene:street},dt)=>{
    proxy.current.visible=false;
    if(!near.current || document.hidden || dt>.08)return;
    const jobs=shaders.current;
    jobs.parallel??=gl.extensions.has("KHR_parallel_shader_compile");
    const hasShaders=jobs.parallel && jobs.next<surfaces.length;
    const hasUploads=next.current<resources.length;
    if(!hasShaders && !hasUploads && !jobs.pending){onComplete();return;}
    if(hasShaders && !jobs.pending && (!jobs.uploadTurn || !hasUploads)){
      jobs.pending=true;
      jobs.uploadTurn=true;
      // Compile against the real street's fog, shadow map and light slots.
      // Limit submissions to one material at a time while uploads continue.
      gl.compileAsync(surfaces[jobs.next++],camera,street)
        .catch(()=>{jobs.parallel=false;})
        .finally(()=>{jobs.pending=false;});
      return;
    }
    if(!hasUploads)return;
    jobs.uploadTurn=false;
    const resource=resources[next.current++];
    if(resource.isTexture)gl.initTexture(resource);
    else {
      // Three uploads the attached geometry's shared attributes and index when
      // preparing this draw. Zero instances submit no triangles or fragments.
      proxy.current.geometry=resource;
      proxy.current.visible=true;
    }
  });
  return <instancedMesh ref={proxy} args={[resources.at(-1),undefined,0]}
    name="Cinema buffer preparation" visible={false} frustumCulled={false}>
    <meshBasicMaterial/>
  </instancedMesh>;
}

function approachingCinema(x,z){
  return x<cinemaGround.maxX+28 && x>cinemaGround.minX-28 &&
    z>cinemaGround.minZ-9 && z<cinemaGround.maxZ+20;
}

export default function StreetAssetWarmup({poseRef}){
  const warmed=useRef(new Set());
  const [cinemaStage,setCinemaStage]=useState("idle");
  const previous=useRef(null),nearCinema=useRef(false);
  useFrame(()=>{
    if(navigator.connection?.saveData){nearCinema.current=false;return;}
    const time=performance.now()*.001,last=previous.current;
    if(last && time-last.time<.25)return;
    const {x,z}=poseRef.current;
    previous.current={x,z,time};
    // Measure displacement because vehicle passengers have no walking speed.
    // Cap the projection at a city block for jumps, teleports and tab resumes.
    const dx=last?x-last.x:0,dz=last?z-last.z:0;
    const lead=last?Math.min(1.4/(time-last.time),28/Math.max(.001,Math.hypot(dx,dz))):0;
    const aheadX=x+dx*lead,aheadZ=z+dz*lead;
    nearCinema.current=approachingCinema(x,z) || approachingCinema(aheadX,aheadZ);
    if(cinemaStage==="idle" && nearCinema.current){
      useLoader.preload(GLTFLoader,cinema);
      setCinemaStage("preparing");
    }
    for(const shop of arcades){
      if(warmed.current.has(shop.id))continue;
      const doorZ=shop.z+3*shop.facing;
      if(Math.hypot(x-shop.x,z-doorZ)>8)continue;
      warmed.current.add(shop.id);
      useLoader.preload(GLTFLoader,signatures);
      for(const id of merchantFor[shop.id].items){
        if(id!==shop.id)useLoader.preload(TextureLoader,photo(id));
      }
    }
  });
  return cinemaStage==="preparing" && <WarmupBoundary><Suspense fallback={null}>
    <CinemaUploads near={nearCinema} onComplete={()=>setCinemaStage("ready")}/>
  </Suspense></WarmupBoundary>;
}
