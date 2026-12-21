import {captureMouse,useArcadeMouse} from "./useArcadeMouse.js"
import React, { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, Matrix4, SRGBColorSpace, Vector3 } from 'three'
import { arenaHalf, cover, createTagMatch, eyeHeight, moveTagPlayer } from './tagMatch.js'
import './tagArena.css'

const cyan = '#54fff0', pink = '#ff457d', gold = '#ffcd68'
const steel = '#293552', ink = '#101529', white = '#e4efff'
const v = new Vector3()

// One batch for solid panels, one for luminous inlays. All distances are metres.
function makeCourse() {
  const solid = [], lit = []
  function panel(color, x, y, z, w, h, d, angle = 0, light = false) {
    const matrix = new Matrix4().makeRotationY(angle)
    matrix.scale(v.set(w, h, d)).setPosition(x, y, z)
    ;(light ? lit : solid).push([matrix, new Color(color)])
  }
  const side = arenaHalf * 2
  panel('#192338', 0,-.1,0,side,.2,side)
  panel(ink, 0,7.1,0,side,.2,side)
  for (let i = -arenaHalf; i <= arenaHalf; i += 2) {
    panel('#303853', i,0,0,.02,.005,side)
    panel('#303853', 0,0,i,side,.005,.02)
    if (i % 4 === 0) {
      panel(steel,i,6.95,0,.4,.2,side)
      panel('#7186cb',i,6.84,0,.06,.04,side,0,true)
    }
  }
  // Compass-coloured walls and chevrons orient the player after respawn.
  for (let n = 0; n < 4; n++) {
    const a = n * Math.PI / 2, color = [cyan, gold, pink, '#aa89ff'][n]
    const wall = (c,x,y,z,w,h,d,light) => panel(c,
      Math.cos(a)*x + Math.sin(a)*(z-arenaHalf), y,
      Math.cos(a)*(z-arenaHalf)-Math.sin(a)*x, w,h,d,a,light)
    wall(ink,0,3.5,-.17,side,7,.3)
    for (let i = -arenaHalf+2; i < arenaHalf; i+=4) {
      wall(steel,i,2.6,-.02,3.91,5.2,.04)
      wall('#344162',i,2.7,.015,3.68,3.2,.05)
      wall(color,i,4.78,.04,3.7,.075,.05,true)
      wall(color,i,.19,.04,3.8,.04,.05,true)
      wall(ink,i,3.4,.04,.72,6.8,.12)
      wall(color,i,3.2,.11,.12,2.15,.03,true)
      wall(color,i,.01,.55,2.6,.01,.095,true)
    }
    for (const s of [-1,1]) for (let j=0;j<3;j++) {
      const z = arenaHalf - 2.1 - j*.47
      panel(color,Math.cos(a)*s*.34+Math.sin(a)*z,.01,
        Math.cos(a)*z-Math.sin(a)*s*.34,.8,.012,.14,a-s*.52,true)
    }
  }
  for (const { x,z,w,d,h } of cover) {
    const color = z < 0 ? cyan : z > 0 ? pink : gold
    panel(ink,x,h/2,z,w,h,d)
    panel(steel,x,h*.5,z,w+.02,h*.7,d+.02)
    panel('#435073',x,h*.69,z,w+.03,h*.28,d+.03)
    panel(color,x,h-.14,z,w+.04,.055,d+.04,0,true)
    panel(color,x,.08,z,w+.04,.025,d+.04,0,true)
    panel(color,x,.012,z,w+.27,.01,d+.27,0,true)
    panel(ink,x,.024,z,w+.2,.015,d+.2)
    for (const dx of [-1,1]) for (const dz of [-1,1]) {
      panel(ink,x+dx*(w/2-.07),h*.5,z+dz*(d/2-.07),.22,h,.22)
      panel(color,x+dx*(w/2-.07),h-.14,z+dz*(d/2-.07),.23,.065,.23,0,true)
    }
  }
  return {solid,lit}
}

const course = makeCourse()

function Batch({ boxes, bright }) {
  const ref = useRef()
  useLayoutEffect(() => {
    boxes.forEach(([mat, color],i) => {
      ref.current.setMatrixAt(i,mat)
      ref.current.setColorAt(i,color)
    })
    ref.current.instanceMatrix.needsUpdate = ref.current.instanceColor.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [boxes])
  return <instancedMesh ref={ref} args={[null,null,boxes.length]}>
    <boxGeometry />
    {bright ? <meshBasicMaterial toneMapped={false}/> : <meshLambertMaterial />}
  </instancedMesh>
}

function Part({ p, size, c, lit, r }) {
  return <mesh position={p} rotation={r}>
    <boxGeometry args={size}/>
    {lit ? <meshBasicMaterial color={c} toneMapped={false}/> : <meshLambertMaterial color={c}/>}
  </mesh>
}

function CallSign({ name }) {
  const ref = useRef()
  useLayoutEffect(()=>{
    const canvas = document.createElement('canvas')
    canvas.width = 384
    canvas.height = 64
    const ctx = canvas.getContext('2d')
    ctx.font = 'bold 42px system-ui'
    ctx.textAlign = 'center'
    ctx.fillStyle = 'white'
    ctx.lineWidth = 7
    ctx.strokeStyle = ink
    ctx.strokeText(name,192,48,372)
    ctx.fillText(name,192,48,372)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    const material = ref.current
    material.map = map
    material.needsUpdate = true
    return ()=>map.dispose()
  },[name])
  return <sprite position={[0,2.37,0]} scale={[1.94,.32,1]}>
    <spriteMaterial ref={ref} depthWrite={false} toneMapped={false}/>
  </sprite>
}

function Scout({ player, game }) {
  const body = useRef(), bar = useRef(), shield = useRef(), legs = useRef()
  useFrame((_,dt) => {
    const p = game.state?.players.find(t => t.id === player.id)
    const b = body.current
    if (!p || p.respawn > 0) { b.visible = false; return }
    const to = v.set(p.x,0,p.z)
    const distance = b.position.distanceTo(to)
    b.position.lerp(to,!b.visible || distance>2 ? 1 : 1-Math.exp(-24*dt))
    b.visible = true
    b.rotation.y = p.yaw
    shield.current.visible = p.shield>0
    bar.current.quaternion.copy(b.quaternion).invert().multiply(game.camera.quaternion)
    bar.current.children[1].scale.x = Math.max(.001,p.hp/100)
    const stride = Math.min(.55,distance*2)*Math.sin(game.time*14)
    legs.current.children[0].rotation.x = stride
    legs.current.children[1].rotation.x = -stride
  })
  return <group ref={body} visible={false}>
    <CallSign name={player.name}/>
    <mesh ref={shield} position={[0,1,0]} scale={[.72,1.08,.72]}>
      <icosahedronGeometry args={[1,1]}/><meshBasicMaterial transparent opacity={.29} depthWrite={false} color={gold} wireframe/>
    </mesh>
    <group ref={bar} position={[0,2.14,0]}>
      <Part p={[0,0,0]} size={[.92,.09,.02]} c={ink}/>
      <Part p={[0,0,.015]} size={[.88,.055,.02]} c={pink} lit/>
    </group>
    <group ref={legs} position={[0,.82,0]}>
      {[-1,1].map(s=><group key={s} position={[s*.16,0,0]}>
        <Part p={[0,-.4,0]} size={[.21,.8,.26]} c={steel}/>
        <Part p={[0,-.48,0]} size={[.22,.06,.27]} c={pink} lit/>
      </group>)}
    </group>
    <Part p={[0,1.08,0]} size={[.5,.63,.38]} c="#c33d65"/>
    <Part p={[0,1.25,0]} size={[.54,.09,.39]} c={pink} lit/>
    <Part p={[0,1.63,0]} size={[.46,.42,.46]} c={white}/>
    <Part p={[0,1.62,0]} size={[.48,.22,.5]} c={ink}/>
    <Part p={[0,1.61,-.26]} size={[.41,.08,.03]} c={pink} lit/>
    {[-1,1].map(s=><Part key={s} p={[s*.34,1.18,-.13]} size={[.17,.24,.52]} c={white}/>)}
    <Part p={[.23,1.24,-.49]} size={[.17,.17,.74]} c={ink}/>
    <Part p={[.23,1.24,-.84]} size={[.18,.18,.09]} c={pink} lit/>
  </group>
}

function PulseRifle({ game }) {
  const rig = useRef(), muzzle = useRef(), barrel = useRef()
  useFrame(({camera}) => {
    rig.current.position.copy(camera.position)
    rig.current.quaternion.copy(camera.quaternion)
    muzzle.current.visible = game.kick > .4
    barrel.current.position.z = -.4 + game.kick*.063
    barrel.current.position.y = -.195 + game.bob + game.kick*.018
    barrel.current.rotation.x = game.kick*.075
    rig.current.visible = game.me?.hp>0 && game.state?.phase!=='finished'
  })
  return <group ref={rig} scale={.3}>
    <group ref={barrel} position={[.23,-.195,-.4]} rotation={[0,.075,-.08]}>
      <Part p={[0,-.07,.04]} size={[.11,.18,.28]} c={steel}/>
      <Part p={[0,0,-.12]} size={[.145,.14,.58]} c={ink}/>
      <Part p={[0,.055,-.09]} size={[.124,.06,.49]} c={white}/>
      <Part p={[0,.09,-.11]} size={[.04,.012,.35]} c={cyan} lit/>
      <Part p={[0,0,-.48]} size={[.096,.09,.24]} c={steel}/>
      <Part p={[0,0,-.57]} size={[.108,.1,.024]} c={cyan} lit/>
      <Part p={[0,.026,.175]} size={[.108,.064,.016]} c={steel}/>
      {[-1,0,1].map(i=><Part key={i} p={[i*.03,.026,.186]} size={[.022,.034,.01]} c={cyan} lit/>)}
      {[-1,1].map(i=><Part key={i} p={[i*.046,.1,.069]} size={[.026,.05,.065]} c={ink}/>)}
      {[0,1,2,3,4].map(i=><Part key={i} p={[-.073,.006,-.31+i*.047]} r={[.34,0,0]} size={[.01,.068,.018]} c={cyan} lit/>)}
      <mesh ref={muzzle} position={[0,0,-.62]}>
        <octahedronGeometry args={[.105]}/><meshBasicMaterial color={cyan} transparent opacity={.8}/>
      </mesh>
    </group>
  </group>
}

function Tracers({game}) {
  const beams = useRef()
  useFrame(() => {
    const shots = game.state?.shots || []
    beams.current.children.forEach((b,i) => {
      const shot = shots[shots.length-1-i]
      b.visible = !!shot
      if (!shot) return
      const mine = shot.from===game.id
      if (mine) b.position.set(.19,-.17,-.93).applyQuaternion(game.camera.quaternion).add(game.camera.position)
      else b.position.set(shot.x,shot.y-.19,shot.z)
      v.set(shot.tx,shot.ty,shot.tz)
      b.lookAt(v)
      b.scale.z = b.position.distanceTo(v)
      b.position.lerp(v,.5)
      b.material.color.set(mine ? cyan : pink)
      b.material.opacity = Math.max(0,1-shot.age/.16)
    })
  })
  return <group ref={beams}>{Array.from({length:16},(_,i)=><mesh key={i} visible={false}>
    <boxGeometry args={[.023,.023,1]}/><meshBasicMaterial transparent depthWrite={false} toneMapped={false}/>
  </mesh>)}</group>
}

function tone(g, from, to, volume = .045) {
  const ac = g.audio
  if (!g.sound || !ac || ac.state !== 'running') return
  const osc = ac.createOscillator(), gain = ac.createGain(), t = ac.currentTime
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(from,t)
  osc.frequency.exponentialRampToValueAtTime(to,t+.12)
  gain.gain.setValueAtTime(volume,t)
  gain.gain.exponentialRampToValueAtTime(.001,t+.15)
  osc.connect(gain).connect(ac.destination)
  osc.start(t)
  osc.stop(t+.16)
}

function clearInput(g) {
  g.keys.clear()
  g.pointerFire = g.tap = false
}

function useControls(game, surface) {
  useEffect(() => {
    const el = surface.current
    const key = e => {
      if (!['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Tab'].includes(e.code)) return
      if (e.target.closest?.('input,textarea,button,[contenteditable=true]')) return
      e.preventDefault()
      if (e.type==='keydown') {
        game.keys.add(e.code)
        if (e.code==='Space' && !e.repeat) game.tap = true
      } else game.keys.delete(e.code)
    }
    const aim = e => {
      if (document.pointerLockElement!==el) return
      game.yaw -= e.movementX*.0031*game.gain
      game.pitch = Math.max(-1.15,Math.min(1.15,game.pitch-e.movementY*.00265*game.gain))
    }
    const fire = e => {
      if (e.button!==0 || game.state?.phase==='finished') return
      if (game.sound && window.AudioContext) {
        try {
          game.audio ??= new AudioContext()
          game.audio.resume().catch(()=>{})
        } catch { /* Muted on restricted browsers. */ }
      }
      if (document.pointerLockElement!==el && el.requestPointerLock) {
        captureMouse(el)
        return
      }
      game.tap = game.pointerFire = true
    }
    const stop = () => { game.pointerFire = false }
    const clear = () => clearInput(game)
    const lock = () => {
      game.locked = document.pointerLockElement===el
      if (!game.locked) clear()
    }
    el.addEventListener('mousedown',fire)
    document.addEventListener('pointerlockchange',lock)
    window.addEventListener('mousemove',aim)
    window.addEventListener('mouseup',stop)
    window.addEventListener('blur',clear)
    window.addEventListener('keydown',key)
    window.addEventListener('keyup',key)
    return () => {
      el.removeEventListener('mousedown',fire)
      document.removeEventListener('pointerlockchange',lock)
      window.removeEventListener('mousemove',aim)
      window.removeEventListener('mouseup',stop)
      window.removeEventListener('blur',clear)
      window.removeEventListener('keydown',key)
      window.removeEventListener('keyup',key)
      if (document.pointerLockElement===el) document.exitPointerLock()
      game.audio?.close().catch(()=>{})
      game.audio = null
    }
  },[game,surface])
}

function controls(g,dt) {
  const down = k => Number(g.keys.has(k))
  g.yaw += (down('ArrowLeft')-down('ArrowRight'))*dt*2.3
  g.pitch = Math.min(1.15,Math.max(-1.15,g.pitch+(down('ArrowUp')-down('ArrowDown'))*dt*1.65))
  return {
    forward:down('KeyW')-down('KeyS'), strafe:down('KeyD')-down('KeyA'),
    yaw:g.yaw, pitch:g.pitch, fire:g.tap || g.pointerFire || !!down('Space')
  }
}

function frame(g, camera, dt, publish) {
  g.camera = camera
  g.time += dt
  const input = controls(g,dt)
  if (g.match) {
    g.match.input(g.id,input)
    g.match.step(dt)
    g.tap = false
  } else if (g.me && g.time>=g.sendAt && !g.error && g.pending<4 && g.state.phase!=='finished') {
    g.sendAt = g.time+.05
    g.pending++
    g.send({type:'input',seq:++g.seq,...input}).catch(g.fail).finally(()=>{ g.pending-- })
    g.tap = false
  }
  const state = g.match ? g.match.snapshot() : g.world.current.tag
  const me = state?.players.find(p=>p.id===g.id)
  if (!me) return
  const prev = g.me
  const spawn = !prev || g.state.round!==state.round || g.state.phase!==state.phase || (prev.respawn>0 && !me.respawn)
  if (spawn) {
    g.yaw = me.yaw
    g.pitch = me.pitch
    g.pos = {x:me.x,z:me.z}
    g.seq = Math.max(g.seq,me.seq || 0)
  }
  if (!g.match && !spawn && me.hp>0 && state.phase!=='finished') {
    // Predict locally between server ticks, then ease back to authoritative positions.
    moveTagPlayer(g.pos,input,dt)
    const blend = Math.hypot(me.x-g.pos.x,me.z-g.pos.z)>1.75 ? 1 : 1-Math.exp(-9*dt)
    g.pos.x += (me.x-g.pos.x)*blend
    g.pos.z += (me.z-g.pos.z)*blend
  } else {
    g.pos.x = me.x
    g.pos.z = me.z
  }
  g.bob = (input.forward || input.strafe) ? Math.sin(g.time*14)*.006 : 0
  camera.rotation.set(g.pitch,g.yaw,0,'YXZ')
  camera.position.set(g.pos.x,eyeHeight,g.pos.z)
  g.kick *= Math.exp(-16*dt)
  if (state !== g.state) {
    if (state.phase==='finished' && g.state?.phase!=='finished') {
      if (g.locked) document.exitPointerLock()
      clearInput(g)
    }
    for (const shot of state.shots) {
      if (g.seen.has(shot.id)) continue
      if (shot.from===g.id) {
        tone(g,870,88)
        g.kick = 1
        if (shot.hit) {
          g.hit = g.time+.16
          tone(g,960,1580)
        }
      } else if (shot.hit===g.id) {
        g.hurt = g.time+.28
        g.bearing = Math.atan2(shot.x-me.x,me.z-shot.z)
        tone(g,200,41,.09)
      } else {
        const range = Math.hypot(shot.x-me.x,shot.z-me.z)
        if (range<14) tone(g,420,120,.018*(1-range/14))
      }
    }
    g.seen = new Set(state.shots.map(s=>s.id))
    if (me.score>prev?.score) {
      g.bonus = me.score-prev.score
      g.bonusUntil = g.time+1
      tone(g,490,1900,.095)
    }
    g.state = state
    g.me = me
  }
  if (g.time>=g.nextHUD || spawn) {
    g.nextHUD = g.time+.05
    publish({state,me,locked:g.locked,hit:g.hit>g.time,hurt:g.hurt>g.time,bearing:g.bearing+g.yaw,
      bonus:g.bonusUntil>g.time && g.bonus, board:g.keys.has('Tab')})
  }
}

const Stage = memo(function Stage({game, publish, roster}) {
  useFrame(({camera},dt)=>frame(game,camera,Math.min(dt,.08),publish),-1)
  return <>
    <color attach="background" args={['#101529']}/>
    <fog attach="fog" args={['#202343',9,50]}/>
    <hemisphereLight intensity={1.75} color="#e4edff" groundColor="#ac80eb"/>
    <directionalLight intensity={1.55} position={[4,9,-6]}/>
    <pointLight position={[0,4,0]} color="#3fbcff" intensity={42} distance={14}/>
    <Batch boxes={course.solid}/>
    <Batch boxes={course.lit} bright/>
    {roster.map(player=><Scout key={player.id} player={player} game={game}/>)}
    <PulseRifle game={game}/>
    <Tracers game={game}/>
  </>
}, (a,b) => a.game===b.game && a.roster.length===b.roster.length &&
    a.roster.every((p,i)=>p.id===b.roster[i].id && p.name===b.roster[i].name))

function newGame(mode,multiplayer) {
  const game = {id:multiplayer.session.id,send:multiplayer.tagAction,world:multiplayer.world,keys:new Set(),
    time:0,nextHUD:0,sendAt:0,pending:0,seq:0,yaw:0,pitch:0,seen:new Set(),kick:0,bob:0}
  if (mode==='bots') {
    game.match = createTagMatch()
    game.id = 'me'
    game.match.join(game.id,'You')
    game.match.addBots(4)
  }
  return game
}

function clock(seconds) {
  const s = Math.max(0,Math.ceil(seconds))
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}

export default function TagArena({mode,multiplayer,onExit,soundEnabled}) {
  const [game] = useState(()=>newGame(mode,multiplayer))
  const surface = useRef()
  const [hud,publish] = useState({})
  const [problem,setProblem] = useState('')
  const {gain}=useArcadeMouse(surface,!problem && hud.state?.phase!=="finished","neon")
  game.gain=gain/100
  useControls(game,surface)
  useEffect(()=>{ game.sound = soundEnabled },[game,soundEnabled])
  useEffect(()=>{
    if (game.match) return
    let active = true, sent = false
    game.fail = e=>{
      if (!active) return
      if (game.locked) document.exitPointerLock()
      game.error = true
      setProblem(e.message || 'Could not connect to this match.')
    }
    const timer = setTimeout(()=>{
      sent = true
      game.send({type:'join'}).catch(game.fail)
    },0)
    const timeout = setTimeout(()=>{
      if (!game.me) game.fail(new Error('No response from the arena. Check the city server and rejoin.'))
    },12000)
    return ()=>{
      active = false
      clearTimeout(timer)
      clearTimeout(timeout)
      if (sent) game.send({type:'leave'}).catch(()=>{})
    }
  },[game])
  useEffect(()=>{
    if (!game.match && (multiplayer.session.status!=='online' || multiplayer.session.id!==game.id)) {
      game.fail(new Error('Street disconnected. Reconnect and enter the arena again.'))
    }
  },[game,multiplayer.session.status,multiplayer.session.id])
  const {state,me,locked,hit,hurt,bonus,board} = hud
  const finished = state?.phase==='finished', waiting = state?.phase==='waiting'
  const ranks = state ? [...state.players].sort((a,b)=>b.score-a.score || b.tags-a.tags || a.deaths-b.deaths) : []
  return <div className="tag-arena">
    <div className="tag-surface" ref={surface}>
      <Canvas dpr={[1,1.3]} gl={{antialias:true}} camera={{fov:73,near:.035,far:62}}>
        <Stage game={game} publish={publish} roster={state?.players.filter(p=>p.id!==game.id) || []}/>
      </Canvas>
    </div>
    <div className={'tag-overlay'+(hurt?' tag-damage':'')}>
      {problem ? <div className="tag-message">{problem}</div> : !me ?
        <div className="tag-message">Entering Neon Grid…</div> : <>
        <div className="tag-mode"><small>Neon Grid</small>{mode==='bots'?'Bot match':'Friends'} · {ranks.length} players</div>
        <div className="tag-clock">{waiting?'Lobby':finished?'Final':clock(state.remaining)}</div>
        <div className="tag-points"><small>Score</small>{me.score} <span>#{ranks.indexOf(me)+1}</span></div>
        {finished || board ? <div className="tag-message">
          <small>{finished?'Round complete':'Standings'}</small>
          <strong>{finished ? ranks[0].score===ranks[1]?.score ? 'Draw' : ranks[0].id===me.id?'Victory':ranks[0].name+' wins' : 'Neon Grid'}</strong>
          <div className="tag-rank"><span>Player</span><span>Tags</span><span>Outs</span><span>Score</span></div>
          {ranks.map(p=><div key={p.id} className={'tag-rank'+(p.id===me.id?' tag-you':'')}>
            <span>{p.name}</span><span>{p.tags}</span><span>{p.deaths}</span><b>{p.score}</b>
          </div>)}
          {finished && <p>Next round in {Math.ceil(state.remaining)}s</p>}
        </div> : me.respawn>0 ? <div className="tag-message"><small>Tagged</small>Back in {Math.ceil(me.respawn)}s</div> : <>
          <div className={'tag-reticle'+(hit?' tag-hit':'')}/>
          {hurt && <div className="tag-bearing" style={{transform:'translate(-50%,-50%) rotate('+hud.bearing+'rad)'}}/>}
          {waiting && <div className="tag-wait">Waiting for a friend to join Laser Tag</div>}
          {bonus && <div className="tag-bonus">+{bonus} · {me.streak>1?me.streak+' in a row':'Tagged'}</div>}
        </>}
        {!finished && <>
          <div className="tag-vitals">
            <small>{me.shield>0?'Shielded':'Energy'} · {me.hp}</small>
            <div><i style={{width:me.hp+'%',background:me.hp<=25?pink:me.shield>0?gold:cyan}}/></div>
          </div>
          <div className="tag-help">{!locked && <b>Click to capture mouse · </b>}M {locked?"unlock":"lock"} / [ ] {gain}% / WASD move · Mouse / arrows aim · Click / Space fire · Tab scores</div>
        </>}
      </>}
    </div>
    <button type="button" className="tag-exit" onClick={onExit}>← Exit arena</button>
  </div>
}
