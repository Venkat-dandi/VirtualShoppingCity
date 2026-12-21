import React, {useEffect, useMemo, useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {BackSide, Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MathUtils, RedFormat, RepeatWrapping} from "three";

// Draw the sky at the far plane so streets and rooftops always occlude it.
const skyVertex = `
varying vec3 direction;
void main() {
  direction = position;
  vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = clip.xyww;
}`;

const skyFragment = `
uniform vec3 sky, haze, cloudLight, cloudShade;
uniform float drift;
uniform vec2 offset;
varying vec3 direction;
uniform sampler2D cloudNoise;
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return texture2D(cloudNoise, (i + f + 0.5) / 128.0).r;
}
void main() {
  vec3 d = normalize(direction);
  float height = max(d.y, 0.0);
  vec3 color = mix(haze,sky,smoothstep(0.0,0.68,height));
  if (height > 0.035) {
    vec2 p = (d.xz / (height+0.055) + offset) * vec2(1.45,2.1);
    p.x -= drift;
    float field = 0.57*noise(p) + 0.28*noise(p*2.13+4.6) + 0.15*noise(p*4.49+8.3);
    float cover = smoothstep(0.51,0.64,field) * smoothstep(0.035,0.22,height);
    vec3 cloud = mix(cloudShade,cloudLight,smoothstep(0.52,0.76,field));
    color = mix(color,cloud,cover);
  }
  gl_FragColor = vec4(color,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const dayLight = new Color("#fffaf0"), eveningLight = new Color("#ffd5b6"), nightLight = new Color("#636f88");
const dayShade = new Color("#d4e0e5"), eveningShade = new Color("#ceafaf"), nightShade = new Color("#36445c");

function CloudSky({dusk}) {
  // Bake the cloud noise lattice once. The sampler interpolates its four neighbours.
  const noise = useMemo(()=>{
    const data = new Uint8Array(128*128);
    for(let y=0;y<128;y++) for(let x=0;x<128;x++){
      const value=Math.sin(x*127.1+y*311.7)*43758.5453;
      data[y*128+x]=Math.round((value-Math.floor(value))*255);
    }
    const texture=new DataTexture(data,128,128,RedFormat);
    texture.wrapS=texture.wrapT=RepeatWrapping;
    texture.magFilter=LinearFilter;
    texture.minFilter=LinearMipmapLinearFilter;
    texture.generateMipmaps=true;
    texture.needsUpdate=true;
    return texture;
  },[]);
  useEffect(()=>()=>noise.dispose(),[noise]);
  const uniforms = useMemo(()=>({
    cloudNoise:{value:noise},
    sky:{value:new Color()}, haze:{value:new Color()}, cloudLight:{value:new Color()},
    cloudShade:{value:new Color()}, drift:{value:0}, offset:{value:[0,0]}
  }),[noise]);
  useFrame(({scene,camera},dt)=>{
    uniforms.sky.value.copy(scene.background);
    uniforms.haze.value.copy(scene.fog.color);
    const twilight = Math.min(1,dusk.current/.65);
    const night = MathUtils.smoothstep(dusk.current,.65,1);
    uniforms.cloudLight.value.lerpColors(dayLight,eveningLight,twilight).lerp(nightLight,night);
    uniforms.cloudShade.value.lerpColors(dayShade,eveningShade,twilight).lerp(nightShade,night);
    uniforms.drift.value += Math.min(dt,.1)*.018;
    uniforms.offset.value[0] = camera.position.x*.002;
    uniforms.offset.value[1] = camera.position.z*.002;
  });
  return <mesh name="Cloud sky" frustumCulled={false} renderOrder={1000}>
    <sphereGeometry args={[1,24,16]}/>
    <shaderMaterial side={BackSide} depthWrite={false} uniforms={uniforms}
      vertexShader={skyVertex} fragmentShader={skyFragment}/>
  </mesh>;
}

// Each flock circles a different block in world space. A single mesh carries
// all wing silhouettes, including the staggered flaps and occasional glides.
const routes = [[0,-9,14,16,9],[-16,-39,19,15,11],[18,-68,22,17,9],[-8,-91,19,14,8]];
const birdsPerFlock = 4;
function CityBirds({sky}) {
  const positions = useMemo(()=>new Float32Array(routes.length*birdsPerFlock*18),[]);
  const attribute = useRef(null), time = useRef(0);
  useFrame((_,dt)=>{
    if(!sky.current?.visible)return;
    const t = time.current += Math.min(dt,.1);
    let i = 0;
    routes.forEach(([cx,cz,altitude,rx,rz],flock)=>{
      for(let bird=0;bird<birdsPerFlock;bird++){
        const phase=t*.14+flock*1.9-bird*.095;
        const lane=(bird%2 ? -.55 : .55)*bird;
        const x=cx+(rx+lane)*Math.cos(phase), z=cz+(rz+lane)*Math.sin(phase);
        const y=altitude+.55*Math.sin(phase*2+bird);
        const heading=Math.atan2(-rx*Math.sin(phase),rz*Math.cos(phase));
        const sideX=Math.cos(heading), sideZ=-Math.sin(heading);
        const flap=.08+.28*Math.sin(t*9+bird*1.7)*MathUtils.smoothstep(Math.sin(t*.9+bird),-.75,.15);
        for(const side of [-1,1]){
          positions[i++]=x-sideZ*.25; positions[i++]=y; positions[i++]=z+sideX*.25;
          positions[i++]=x+side*sideX*.52+sideZ*.13; positions[i++]=y+flap; positions[i++]=z+side*sideZ*.52-sideX*.13;
          positions[i++]=x+sideZ*.21; positions[i++]=y-.045; positions[i++]=z-sideX*.21;
        }
      }
    });
    attribute.current.needsUpdate=true;
  });
  return <mesh name="City birds" frustumCulled={false}>
    <bufferGeometry><bufferAttribute ref={attribute} attach="attributes-position" args={[positions,3]}/></bufferGeometry>
    <meshBasicMaterial color="#344450" side={DoubleSide}/>
  </mesh>;
}

export default function CitySky({dusk,sky}){
  return <><CloudSky dusk={dusk}/><CityBirds sky={sky}/></>;
}
