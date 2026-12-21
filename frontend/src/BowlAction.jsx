import React,{useEffect,useMemo,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {CanvasTexture,Color,Float32BufferAttribute,LatheGeometry,MathUtils,Object3D,Quaternion,Vector2,BufferGeometry} from "three";
import {ballColors,laneCount,laneX} from "./bowlLayout.js";
import {pinPosition} from "./bowlPhysics.js";
import {elapsed,myTurn} from "./bowling.js";
import {fullRack} from "./bowlRules.js";

const foul=-12;
const rack=fullRack.map(n=>[...pinPosition(n),0,0,0,1]);
const rows=Array.from({length:laneCount},(_,i)=>i);
const smooth=(t,a,b)=>MathUtils.smoothstep(t,a,b);
function guideShape(){
  const vertices=[];
  for(let i=0;i<16;i++){
    const z=-.12-i*.34,tip=z-.21;
    vertices.push(-.013,0,z,.013,0,z,.013,0,tip,-.013,0,z,.013,0,tip,-.013,0,tip);
  }
  return new BufferGeometry().setAttribute("position",new Float32BufferAttribute(vertices,3));
}
function pinShape(){
  const profile=[[0,0],[26,0],[28,3],[36,29],[53,62],[60,85],[60,104],
    [55,134],[44,167],[31,201],[24,230],[22,246],[22,247],[22,261],[22,262],
    [23,274],[23,275],[26,289],[26,290],[31,309],[33,332],[30,351],[24,366],[14,376],[0,380]];
  const geo=new LatheGeometry(profile.map(([r,y])=>new Vector2(r/1000,y/1000-.19)),18);
  const colors=[],red=new Color("#f1233d"),white=new Color("#fffdfa");
  for(let i=0;i<geo.attributes.position.count;i++){
    const y=profile[i%profile.length][1];
    colors.push(...((y>=247&&y<=261 || y>=275&&y<=289)?red:white).toArray());
  }
  geo.setAttribute("color",new Float32BufferAttribute(colors,3));
  return geo;
}

function ballMap(){
  const canvas=document.createElement("canvas");
  canvas.width=512;canvas.height=256;
  const c=canvas.getContext("2d");
  c.fillStyle="#fff";c.fillRect(0,0,512,256);
  for(let i=-2;i<12;i++){
    c.beginPath();c.moveTo(i*54,0);
    c.bezierCurveTo(i*54-120,94,i*54+140,166,i*54,256);
    c.strokeStyle="#bbb";c.lineWidth=4;c.stroke();
  }
  for(const [x,y,r] of [[368,122,9],[400,122,9],[384,155,11]]){
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle="#141414";c.fill();
    c.strokeStyle="#999";c.lineWidth=2;c.stroke();
  }
  return new CanvasTexture(canvas);
}

// Replay the authority's recorded transforms. No second physics simulation
// runs on spectators or on any of the other lanes.
export default function BowlAction({controls}){
  const pins=useRef(),shadows=useRef(),balls=useRef([]),sweeps=useRef([]),guide=useRef(),rails=useRef();
  const shape=useMemo(pinShape,[]),map=useMemo(ballMap,[]),dashes=useMemo(guideShape,[]);
  const obj=useMemo(()=>new Object3D(),[]),q=useMemo(()=>new Quaternion(),[]);
  useEffect(()=>()=>{shape.dispose();map.dispose();dashes.dispose();},[shape,map,dashes]);
  useFrame(()=>{
    const b=controls.current.bowling;
    if(!b)return;
    let visible=0,shadowCount=0;
    const turn=myTurn(b);
    guide.current.visible=rails.current.visible=false;
    for(const i of rows){
      const x=laneX(i),r=b.replays[i],active=b.lane===i&&turn;
      const shot=r?.shot??b.shot;
      const live=b.lanes[i]?.rack??fullRack;
      const time=r?elapsed(r):0,frame=Math.max(0,time*30);
      const f=r&&Math.min(Math.floor(frame),r.frames.length-1);
      const a=r?.frames[f],d=r?.frames[f+1]??a,mix=frame%1;
      const sweep=r?time-r.duration+1.3:-1;
      const push=smooth(sweep,.22,.78),lift=smooth(sweep,0,.18)-smooth(sweep,.91,1.23);
      const bar=sweeps.current[i];
      bar.visible=sweep>=0&&sweep<1.16;
      if(bar.visible)bar.position.set(x,.095+.82*(1-smooth(sweep,0,.22)+smooth(sweep,.78,1.14)),-29.72-1.84*push);
      function interpolate(p,j){
        const next=d?.[j]??p;
        obj.position.set(x+MathUtils.lerp(p[0],next[0],mix),MathUtils.lerp(p[1],next[1],mix),foul+MathUtils.lerp(p[2],next[2],mix));
        obj.quaternion.fromArray(p,3).slerp(q.fromArray(next,3),mix);
      }
      function shadow(size){
        obj.scale.set(size,1,size*1.48);
        obj.position.y=.008;
        obj.quaternion.identity();
        obj.updateMatrix();
        shadows.current.setMatrixAt(shadowCount++,obj.matrix);
      }
      for(const n of fullRack){
        const p=r?a[n]:live.includes(n)?rack[n-1]:null;
        if(!p)continue;
        interpolate(p,n);
        if(sweep>=0){
          if(r.standing.includes(n))obj.position.y+=.46*lift;
          else{
            if(push>=1)continue;
            obj.position.z=Math.min(obj.position.z,bar.position.z-.08);
          }
        }
        obj.scale.setScalar(1);obj.updateMatrix();
        pins.current.setMatrixAt(visible++,obj.matrix);
        shadow(.068);
      }
      const ball=balls.current[i];
      ball.visible=!!r||active;
      if(!ball.visible)continue;
      ball.material.color.set(ballColors[shot.weight]);
      if(shot.bumpers){
        rails.current.visible=true;rails.current.position.x=x;
      }
      if(active&&!r&&b.assist){
        guide.current.visible=true;
        const delta=shot.aim-shot.start;
        guide.current.position.set(x+shot.start,.019,foul);
        guide.current.rotation.y=-Math.atan2(delta,18.29);
      }
      if(!r||time<0){
        const wind=r?smooth(time,-.62,0):0;
        ball.position.set(x+shot.start,.75-.642*wind,-9.67-2.33*wind);
        ball.rotation.set(-.55+wind*3,0,.35);
      }else if(sweep>=0){
        const t=smooth(sweep,.06,1.16);
        ball.position.set(x+(i%2?-1.9:1.9),.64,-10.85+.65*t);
        ball.rotation.set(6*t,0,0);
      }else if(a[0]){
        interpolate(a[0],0);ball.position.copy(obj.position);ball.quaternion.copy(obj.quaternion);
        if(obj.position.y>0 && Math.abs(obj.position.x-x)<.55)shadow(.102);
      }else ball.visible=false;
    }
    pins.current.count=visible;shadows.current.count=shadowCount;
    pins.current.instanceMatrix.needsUpdate=shadows.current.instanceMatrix.needsUpdate=true;
  });
  return <>
    <instancedMesh ref={pins} args={[shape,undefined,10*laneCount]} frustumCulled={false}>
      <meshStandardMaterial vertexColors roughness={.23} emissive="#726666" emissiveIntensity={.4}/>
    </instancedMesh>
    <instancedMesh ref={shadows} args={[undefined,undefined,11*laneCount]} frustumCulled={false}>
      <cylinderGeometry args={[1,1,.001,12]}/><meshBasicMaterial color="#38291c" transparent opacity={.49} depthWrite={false}/>
    </instancedMesh>
    {rows.map(i=><React.Fragment key={i}>
      <mesh ref={el=>balls.current[i]=el} visible={false}>
        <sphereGeometry args={[.108,36,24]}/>
        <meshStandardMaterial map={map} roughness={.13} metalness={.15}/>
      </mesh>
      <group ref={el=>sweeps.current[i]=el} visible={false}>
        <mesh><boxGeometry args={[1.59,.18,.075]}/><meshStandardMaterial color="#192237"/></mesh>
        <mesh position={[0,0,.04]}><boxGeometry args={[1.51,.032,.01]}/><meshBasicMaterial color="#64fff3" toneMapped={false}/></mesh>
      </group>
    </React.Fragment>)}
    <mesh ref={guide} geometry={dashes} visible={false}><meshBasicMaterial color="#c8fffb" toneMapped={false}/></mesh>
    <group ref={rails} visible={false}>
      {[-1,1].map(s=><mesh key={s} position={[s*.66,.084,-21.05]}>
        <boxGeometry args={[.088,.15,18.1]}/><meshBasicMaterial color="#51dcde" toneMapped={false}/>
      </mesh>)}
    </group>
  </>;
}
