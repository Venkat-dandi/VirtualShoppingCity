// Shared by the local practice match and the authoritative street server.
// Distances in metres, angles in radians and all timers in seconds.
export const arenaHalf = 18
export const eyeHeight = 1.55
const radius = 0.4
const limit = arenaHalf - radius
const clamp = (n, max) => Math.max(-max, Math.min(max, n))
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Leave the x/z multiples of eight clear as continuous navigation lanes.
const quadrant = [
  {x: 12, z: 12, w: 2.4, d: 4.8, h: 2.5},
  {x: 12, z: 4, w: 5.6, d: 1.6, h: 2.1},
  {x: 4, z: 12, w: 3.4, d: 2.6, h: 1.1},
  {x: 4, z: 4, w: 2.8, d: 5.6, h: 3.2},
]
export const cover = []
for (const box of quadrant) {
  let {x, z, w, d, h} = box
  for (let turn = 0; turn < 4; turn++) {
    cover.push({x, z, w, d, h})
    ;[x, z, w, d] = [-z, x, d, w]
  }
}

function clear(x, z) {
  return !cover.some(b => Math.abs(x - b.x) < b.w / 2 + radius && Math.abs(z - b.z) < b.d / 2 + radius)
}

export function moveTagPlayer(p, {forward = 0, strafe = 0, yaw = p.yaw}, dt) {
  if (!forward && !strafe) return
  const steps = Math.ceil(dt * 30)
  const stride = 6.6 * dt / (steps * Math.max(1, Math.hypot(forward, strafe)))
  const dx = (strafe * Math.cos(yaw) - forward * Math.sin(yaw)) * stride
  const dz = (-forward * Math.cos(yaw) - strafe * Math.sin(yaw)) * stride
  for (let i = 0; i < steps; i++) {
    const x = clamp(p.x + dx, limit)
    const z = clamp(p.z + dz, limit)
    if (clear(x, p.z)) p.x = x
    if (clear(p.x, z)) p.z = z
  }
}

// Ray vs. axis-aligned box resting on the floor. Also used for bot sight.
function intersect(p, dx, dy, dz, b) {
  const x = b.x - p.x, z = b.z - p.z
  const x1 = (x - b.w / 2) / (dx || 1e-12), x2 = (x + b.w / 2) / (dx || 1e-12)
  const z1 = (z - b.d / 2) / (dz || 1e-12), z2 = (z + b.d / 2) / (dz || 1e-12)
  const y1 = -eyeHeight / (dy || 1e-12), y2 = (b.h - eyeHeight) / (dy || 1e-12)
  const near = Math.max(0, Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2))
  const far = Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2))
  return near <= far ? near : Infinity
}

function fire(p, players, id) {
  const dx = -Math.sin(p.yaw) * Math.cos(p.pitch)
  const dz = -Math.cos(p.yaw) * Math.cos(p.pitch)
  const dy = Math.sin(p.pitch)
  const edge = (pos, dir) => dir ? (Math.sign(dir) * arenaHalf - pos) / dir : Infinity
  let length = Math.min(edge(p.x, dx), edge(p.z, dz), dy < 0 ? -eyeHeight / dy : 50)
  for (const box of cover) length = Math.min(length, intersect(p, dx, dy, dz, box))
  let hit = null
  for (const target of players.values()) {
    if (target === p || target.respawn || target.shield) continue
    const t = intersect(p, dx, dy, dz, {x:target.x, z:target.z, w:0.82, d:0.82, h:1.9})
    if (t < length) {
      hit = target
      length = t
    }
  }
  if (hit) {
    hit.hp -= 25
    if (!hit.hp) {
      hit.deaths++
      hit.respawn = 2
      p.tags++
      p.score += 100 + 25 * Math.min(p.streak, 4)
      p.streak++
    }
  }
  return {id, from:p.id, age:0, x:p.x, y:eyeHeight, z:p.z, hit:hit?.id ?? null,
    tx:p.x + dx * length, ty:eyeHeight + dy * length, tz:p.z + dz * length}
}

function steerBot(p, players, time) {
  let target, nearest = Infinity, visible, sight = Infinity
  for (const other of players.values()) {
    if (other === p || other.respawn) continue
    const d = distance(p, other)
    if (d < nearest) {
      nearest = d
      target = other
    }
    if (d < sight && !other.shield &&
        !cover.some(b => intersect(p, other.x - p.x, 0, other.z - p.z, b) < 1)) {
      sight = d
      visible = other
    }
  }
  const wave = Math.sin(time * 2.4 + p.index * 3)
  if (visible) {
    // Smooth tracking error and occasional sidesteps leave time to break sight.
    const yaw = Math.atan2(p.x - visible.x, p.z - visible.z) + wave * 0.054
    return {yaw, pitch:0, forward:sight > 10 ? 0.46 : sight < 4 ? -0.4 : 0,
      strafe:0.42 * wave, fire:true}
  }
  if (!target) return {yaw:p.yaw, pitch:0}

  // Return to the closest clear lane, then pursue along its intersections.
  // Scale each axis independently so we never cut a corner through a wall.
  const lane = n => Math.round(n / 8) * 8
  const x = lane(p.x), z = lane(p.z)
  const alongX = Math.abs(z - p.z) < 0.25, alongZ = Math.abs(x - p.x) < 0.25
  const xFirst = Math.abs(lane(target.x) - x) > Math.abs(lane(target.z) - z)
  const goX = alongX && (!alongZ || xFirst)
  const goZ = alongZ && !goX
  const tx = goX ? lane(target.x) : x
  const tz = goZ ? lane(target.z) : z
  return {yaw:Math.atan2(p.x - tx, p.z - tz), pitch:0, forward:0.68}
}

const spawns = [[0,16], [0,-16], [16,0], [-16,0], [16,16], [-16,-16], [16,-16], [-16,16]]
function spawn(p, players, start) {
  let best = -1
  for (const [x, z] of start ? [start] : spawns) {
    let gap = Infinity
    for (const other of players.values()) {
      if (other !== p && other.hp) gap = Math.min(gap, distance({x,z}, other))
    }
    if (gap > best) {
      best = gap
      Object.assign(p, {x, z, yaw:Math.atan2(x, z)})
    }
  }
  Object.assign(p, {hp:100, respawn:0, shield:2, pitch:0, cooldown:0, input:null, pending:false})
}

export function createTagMatch() {
  const players = new Map()
  let round = 1, phase = 'waiting', remaining = 90, shots = [], shotId = 0
  function reset() {
    phase = players.size >= 2 ? 'playing' : 'waiting'
    remaining = 90
    shots = []
    let slot = 0
    for (const p of players.values()) {
      Object.assign(p, {score:0, tags:0, streak:0, deaths:0})
      spawn(p, players, spawns[slot++])
    }
  }
  function join(id, name, bot = false) {
    if (players.has(id)) return true
    if (players.size >= spawns.length) return false
    const p = {id, name, bot, index:players.size, score:0, tags:0, deaths:0, streak:0, seq:-1}
    spawn(p, players)
    players.set(id, p)
    if (players.size === 2 && phase === 'waiting') reset()
    return true
  }
  function input(id, data) {
    const p = players.get(id)
    if (!p || p.bot || p.respawn || phase === 'finished') return
    if (data.seq !== undefined) {
      if (!Number.isSafeInteger(data.seq) || data.seq <= p.seq) return
      p.seq = data.seq
    }
    const axis = n => Number.isFinite(n) ? clamp(n, 1) : 0
    p.input = {forward:axis(data.forward), strafe:axis(data.strafe),
      yaw:Number.isFinite(data.yaw) ? data.yaw % (2 * Math.PI) : p.yaw,
      pitch:Number.isFinite(data.pitch) ? clamp(data.pitch, 1.5) : p.pitch, fire:data.fire === true}
    p.inputLife = 0.5
    p.pending ||= p.input.fire && !p.cooldown
  }
  function tick(dt) {
    if (phase !== 'waiting') remaining = Math.max(0, remaining - dt)
    if (remaining < 1e-8) {
      if (phase === 'finished') {
        round++
        reset()
      } else {
        phase = 'finished'
        remaining = 8
        shots = []
      }
      return
    }
    if (phase === 'finished') return
    shots = shots.filter(s => (s.age += dt) < 0.16)
    const shooters = []
    for (const p of players.values()) {
      if (p.respawn) {
        p.respawn -= dt
        if (p.respawn <= 1e-8) spawn(p, players)
        continue
      }
      p.shield = p.shield - dt < 1e-8 ? 0 : p.shield - dt
      p.cooldown = p.cooldown - dt < 1e-8 ? 0 : p.cooldown - dt
      if (p.bot) p.input = steerBot(p, players, 90 - remaining)
      if (!p.input) continue
      p.yaw = p.input.yaw
      p.pitch = p.input.pitch
      moveTagPlayer(p, p.input, dt)
      if ((p.pending || p.input.fire) && !p.cooldown) {
        shooters.push(p)
        p.shield = 0
        p.pending = false
        p.cooldown = p.bot ? 0.55 + 0.05 * (p.index % 3) : 0.2
      }
      if (!p.bot && (p.inputLife -= dt) < 1e-8) p.input = null
    }
    // Commit aim, movement and shield drops together, before resolving hits.
    // This allows mutual tags independent of which friend joined first.
    for (const p of shooters) shots.push(fire(p, players, ++shotId))
    for (const p of players.values()) if (p.respawn) p.streak = 0
  }
  return {
    join, input,
    leave(id) {
      if (players.delete(id) && players.size < 2) reset()
    },
    addBots(count) {
      const names = ['Vega', 'Bolt', 'Nova', 'Pixel', 'Comet', 'Spark', 'Orbit']
      names.slice(0, count).forEach((name, i) => join('bot-' + i, name, true))
    },
    step(dt) {
      if (!Number.isFinite(dt) || dt <= 0) return
      const steps = Math.ceil(dt * 60)
      for (let i = 0; i < steps; i++) tick(dt / steps)
    },
    snapshot() {
      return {phase, remaining, round, shots:shots.map(s => ({...s})),
        players:Array.from(players.values(), ({input,inputLife,index,cooldown,pending,...p}) => p)}
    },
  }
}
