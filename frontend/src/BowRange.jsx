import ChallengeBoard from "./ChallengeBoard.jsx"
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Canvas,useFrame} from '@react-three/fiber'
import * as THREE from 'three'
import {rounds,eye,center,radius,launch,targetX,position,impact} from './bowFlight'
import './bowRange.css'

function terrain() {
  const blocks=[], peaks=[]
  for (let i=0;i<19;i++){
    const h=13+Math.sin(i*31)*6, x=(i-9)*7,z=-62+5*Math.cos(i)
    peaks.push([x,h/2,z,13,h,13,i%2?'#69879c':'#608096'],
      [x,h*.85,z,4,h*.31,4,'#faf6ef'])
  }
  for(const sign of [-1,1]){
    for(let i=0;i<76;i++){
      const x=sign*(7+Math.sin(i*17)*2.3+i%4*2.5),z=-3-i*.58
      const h=4+Math.cos(i*25.7)*2
      blocks.push([x,1,z,.24,2,.24,'#654f42'])
      for(let j=0;j<3;j++)
        peaks.push([x,h*(.38+j*.2),z,h*(.27-j*.04),h*.58,h*(.27-j*.04),
          i%6===0?'#eb9845':['#165452','#21685b','#338167'][j]])
    }
    blocks.push([sign*12,-.4,-26,14,.8,52,'#96ac61'],
      [sign*2.5,.04,-16,.14,.14,32,'#784431'])
    for(let i=0;i<8;i++){
      const z=-4-i*4
      blocks.push([sign*2.5,.26,z,.2,.7,.2,'#62372a'],
        [sign*2.5,.64,z,.23,.1,.23,'#ffce7b'])
    }
    blocks.push([sign*5,4,-35,.55,8,.55,'#b93725'],
      [sign*5,8.5,-35,.82,1,.8,'#222f36'])
  }
  blocks.push([0,8,-35,15,.65,.84,'#c74626'],[0,8.46,-35,16,.34,1,'#283639'],
    [0,6.7,-35,13,.42,.5,'#b13521'],[0,7.3,-35,1.3,1.8,1,'#eaad4d'],
    [0,-.65,-30,120,.2,86,'#4abfb9'])
  for(let i=0;i<64;i++)blocks.push([0,-.11,-i*.5,5,.22,.489,i%2?'#c58959':'#cd9360'])
  return {blocks,peaks}
}

function Batch({items,children}){
  const ref=useRef()
  useEffect(()=>{
    const temp=new THREE.Object3D()
    items.forEach(([x,y,z,w,h,d,c],i)=>{
      temp.position.set(x,y,z)
      temp.scale.set(w,h,d)
      temp.updateMatrix()
      ref.current.setMatrixAt(i,temp.matrix)
      ref.current.setColorAt(i,new THREE.Color(c))
    })
    ref.current.instanceMatrix.needsUpdate=true
    ref.current.instanceColor.needsUpdate=true
    ref.current.computeBoundingSphere()
  },[items])
  return <instancedMesh ref={ref} args={[null,null,items.length]}>{children}<meshLambertMaterial/></instancedMesh>
}

function Valley(){
  const {blocks,peaks}=useMemo(terrain,[])
  return <>
    <color attach="background" args={['#ffedcc']}/>
    <fog attach="fog" args={['#ffedcc',14,77]}/>
    <hemisphereLight args={['#fffcfc','#dec5b2',1.8]}/>
    <directionalLight position={[5,8,2]} intensity={2}/>
    <Batch items={blocks}><boxGeometry/></Batch>
    <Batch items={peaks}><coneGeometry args={[1,1,7]}/></Batch>
  </>
}

function Board(){
  return <>
    <mesh position={[0,-1.1,-.2]}><boxGeometry args={[.2,2.2,.2]}/><meshLambertMaterial color="#714229"/></mesh>
    <mesh position={[0,0,-.11]} rotation={[Math.PI/2,0,0]}>
      <cylinderGeometry args={[radius+.06,radius+.06,.2,64]}/><meshLambertMaterial color="#794729"/>
    </mesh>
    {['#fff4d9','#fff4d9','#1a2335','#1a2335','#008bc4','#008bc4','#e33139','#e33139','#ffcc32','#ffcc32'].map((c,i)=>
      <mesh key={i}>
        <ringGeometry args={[radius*(9-i)/10,radius*(10-i)/10-.006,72]}/>
        <meshBasicMaterial color={c}/>
      </mesh>)}
  </>
}

function fresh(){
  return {index:0,t:0,score:0,streak:0,x:0,y:.05,power:0,phase:'aim',results:[]}
}

function sound(ctx,from,to,duration){
  if(!ctx)return
  const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
  osc.frequency.setValueAtTime(from,t).exponentialRampToValueAtTime(to,t+duration)
  gain.gain.setValueAtTime(.1,t).exponentialRampToValueAtTime(.001,t+duration)
  osc.connect(gain).connect(ctx.destination)
  osc.start()
  osc.stop(t+duration)
}

function Field({game,refresh,meter,audio,soundEnabled}){
  const board=useRef(),arrow=useRef(),bow=useRef(),dots=useRef(),shaft=useRef()
  const string=useRef()
  const temp=useMemo(()=>new THREE.Object3D(),[])
  useFrame(({camera},delta)=>{
    const g=game.current, r=rounds[g.index]
    const dt=Math.min(.06,delta)
    const aiming=g.phase==='aim'||g.phase==='draw'
    if(g.phase!=='result'&&g.phase!=='end')g.t+=dt
    board.current.position.set(targetX(r,g.t),center,-r.distance)
    dots.current.visible=bow.current.visible=aiming
    arrow.current.visible=!aiming
    if(aiming){
      camera.position.set(0,eye,0)
      if(g.phase==='draw')g.power=Math.min(1,g.power+dt*1.25)
      meter.current.style.transform='scaleX('+g.power+')'
      const v=Math.tan(camera.fov*Math.PI/360)
      g.scaleX=v*camera.aspect
      g.scaleY=v
      const shot=g.shot=launch(r,g.x*v*camera.aspect,g.y*v,g.power)
      const sx=shot.vx/shot.forward, sy=shot.vy/shot.forward
      bow.current.position.set(.19+sx*.8,eye-.14+sy*.8,-.8)
      bow.current.rotation.set(Math.atan(sy),-Math.atan(sx),-.23,'YXZ')
      const pull=.29*g.power
      shaft.current.position.z=.12+pull-.36
      for(const arm of string.current.children){
        const sign=Math.sign(arm.position.y)
        arm.position.z=.12+pull/2
        arm.rotation.x=-sign*Math.atan(pull/.48)
        arm.scale.y=Math.hypot(pull,.48)
      }
      for(let i=0;i<18;i++){
        position(shot,shot.duration*(i+1)/18,temp.position)
        temp.scale.setScalar(-temp.position.z*(i===17?.005:.0016))
        temp.updateMatrix()
        dots.current.setMatrixAt(i,temp.matrix)
      }
      dots.current.instanceMatrix.needsUpdate=true
      return
    }
    const shot=g.shot,t=Math.min(g.t-g.start,shot.duration)
    position(shot,t,arrow.current.position)
    arrow.current.rotation.set(Math.atan((shot.vy-9.81*t)/shot.forward),-Math.atan((shot.vx+shot.wind*t)/shot.forward),0)
    if(g.phase==='flight' && g.t>=g.start+shot.duration){
      g.t=g.start+shot.duration
      board.current.position.x=targetX(r,g.t)
      const hit=impact(r,shot,g.start,g.streak)
      g.score+=hit.points
      g.results.push(hit)
      g.streak=hit.streak
      g.phase='result'
      g.elapsed=0
      if(soundEnabled)sound(audio.current,hit.ring?480:120,hit.ring?560+hit.ring*75:50,.32)
      refresh()
    }
    if(g.phase==='result'){
      g.elapsed+=dt
      if(g.elapsed>1.55){
        if(g.index===rounds.length-1)g.phase='end'
        else {g.index++;g.phase='aim';g.power=0}
        refresh()
      }
    }
    const zoom=.72*THREE.MathUtils.smoothstep(t/shot.duration,0,1)*
      (1-THREE.MathUtils.smoothstep(g.elapsed||0,.95,1.55))
    camera.position.set(board.current.position.x*zoom,eye+(center-eye)*zoom,-r.distance*zoom)
  })
  const curve=useMemo(()=>new THREE.CatmullRomCurve3([-.48,-.38,-.19,0,.19,.38,.48].map(y=>
    new THREE.Vector3(0,y,Math.abs(y)>.4?.12:Math.abs(y)*.19))),[])
  return <>
    <Valley/>
    <group ref={board}><Board/></group>
    <instancedMesh ref={dots} frustumCulled={false} args={[null,null,18]}>
      <sphereGeometry args={[1,10,8]}/><meshBasicMaterial color="#75ffda" fog={false}/>
    </instancedMesh>
    <group ref={bow}>
      <mesh><tubeGeometry args={[curve,40,.012,8]}/><meshLambertMaterial color="#5f3024"/></mesh>
      <mesh><cylinderGeometry args={[.02,.02,.19]}/><meshLambertMaterial color="#183134"/></mesh>
      {[-1,1].map(sign=><mesh key={sign} position={[0,sign*.1,0]}>
        <cylinderGeometry args={[.023,.023,.021]}/><meshLambertMaterial color="#f2b443"/>
      </mesh>)}
      <group ref={string}>
        {[-1,1].map(sign=><mesh key={sign} position={[0,sign*.24,0]}>
          <boxGeometry args={[.002,1,.002]}/><meshBasicMaterial color="#ffdf99"/>
        </mesh>)}
      </group>
      <group ref={shaft}>
        <mesh rotation-x={Math.PI/2}><cylinderGeometry args={[.005,.005,.72]}/><meshLambertMaterial color="#e99737"/></mesh>
        <mesh position={[0,0,-.36]} rotation-x={-Math.PI/2}><coneGeometry args={[.022,.08,4]}/><meshLambertMaterial color="#253e44"/></mesh>
        <mesh position={[0,0,.3]}><boxGeometry args={[.004,.037,.084]}/><meshLambertMaterial color="#da4729"/></mesh>
      </group>
    </group>
    <group ref={arrow}>
      <mesh rotation-x={Math.PI/2} position={[0,0,.46]}><cylinderGeometry args={[.023,.023,.92]}/><meshBasicMaterial color="#1e2436"/></mesh>
      <mesh position={[0,0,.83]}><boxGeometry args={[.15,.06,.2]}/><meshBasicMaterial color="#ed4a20"/></mesh>
    </group>
  </>
}

export default function BowRange({onExit,soundEnabled,player}){
  const game=useRef(fresh()),meter=useRef(),audio=useRef()
  const [,setTick]=useState(0)
  const refresh=()=>setTick(n=>n+1)
  useEffect(()=>()=>{audio.current?.close()},[])
  const g=game.current,r=rounds[g.index],hit=g.results.at(-1)
  function aim(e){
    const b=e.currentTarget.getBoundingClientRect()
    g.x=(e.clientX-b.left)*2/b.width-1
    g.y=1-(e.clientY-b.top)*2/b.height
  }
  function press(e){
    if(e.button!==0||!e.isPrimary||g.phase!=='aim'||!g.shot)return
    e.currentTarget.setPointerCapture(e.pointerId)
    aim(e)
    g.phase='draw'
    if(soundEnabled&&window.AudioContext){
      audio.current??=new AudioContext()
      audio.current.resume().catch(()=>{})
    }
  }
  function release(e){
    if(!e.isPrimary||g.phase!=='draw')return
    aim(e)
    g.shot=launch(r,g.x*g.scaleX,g.y*g.scaleY,g.power)
    g.start=g.t
    g.elapsed=0
    g.phase='flight'
    if(soundEnabled)sound(audio.current,640,92,.16)
    refresh()
  }
  return <div className="bow-range">
    <div className="bow-world" onPointerDown={press} onPointerMove={aim} onPointerUp={release}
      onLostPointerCapture={()=>{if(g.phase==='draw'){g.phase='aim';g.power=0}}}>
      <Canvas camera={{fov:42,near:.035,far:110,position:[0,eye,0],rotation:[0,0,0]}} dpr={[1,1.5]}>
        <Field {...{game,refresh,meter,audio,soundEnabled}}/>
      </Canvas>
    </div>
    <ChallengeBoard venue="bow" zone="bow" finished={g.phase==="end"} score={g.score} player={player}/>
    <header><button onClick={onExit}>← Arcade</button><strong>Pine Pass</strong><b>{g.score} pts</b></header>
    <aside>Arrow {g.index+1} / {rounds.length}　·　{r.distance} m　·　{r.wind?'Wind '+(r.wind>0?'→ ':'← ')+Math.abs(r.wind):'Calm'}</aside>
    <footer hidden={g.phase==='end'}>
      <div><i ref={meter}/></div>
      {g.phase==='result'?hit.ring?(hit.ring===10?'Bullseye':'Ring '+hit.ring)+'　+'+hit.points+(hit.bonus?'　•　Streak ×'+g.streak:''):'Miss　•　Try again':g.phase==='flight'?'In flight…':'Hold to draw · Aim the last dot · Release to fire'}
    </footer>
    {g.phase==='end'&&<section>
      <strong>Range complete</strong><h2>{g.score} pts</h2>
      <p>{g.results.filter(h=>h.ring).length} hits　·　{g.results.filter(h=>h.ring===10).length} bullseyes</p>
      <button onClick={()=>{game.current=fresh();refresh()}}>Play again</button>
    </section>}
  </div>
}
