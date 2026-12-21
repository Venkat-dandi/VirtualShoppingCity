// Shared by the offline controller and the room server. Units are metres and seconds.
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const axis = n => Number.isFinite(n) ? clamp(n, -1, 1) : 0;
const small = 1e-8;

function signal(g, event, by) {
  g.seq++;
  g.event = event;
  g.by = by;
}

export function makeSports(kind, mode) {
  const g = {
    kind, mode, countdown: mode === "practice" ? 0 : 3, time: 0,
    done: false, winner: -1, scores: [0, 0], fires: [0, 0],
    seq: 0, event: "", by: -1
  };
  if (kind === "hoops") {
    g.balls = [null, null];
    g.remaining = mode === "practice" ? null : 45;
  } else {
    g.paddles = [{x: 0, z: 1.21}, {x: 0, z: -1.21}];
    g.cpu = {delay: 0, tx: 0, tz: 1.21};
    resetPuck(g, 0, 0);
  }
  return g;
}

// Consume edges even during cooldowns so a retransmission cannot shoot twice.
function fired(g, i, input) {
  if (!Number.isSafeInteger(input.fire) || input.fire <= g.fires[i]) return false;
  g.fires[i] = input.fire;
  return true;
}

export function stepSports(g, inputs, dt) {
  if (g.done || !(dt > 0)) return;
  if (g.countdown > 0) {
    g.countdown -= dt;
    if (g.countdown < small) g.countdown = 0;
    for (let i = 0; i < 2; i++) fired(g, i, inputs[i] ?? {});
    return;
  }
  if (g.kind === "hoops") stepHoops(g, inputs, dt);
  else {
    g.time += dt;
    stepTable(g, inputs, dt);
  }
}

const puckRadius = .052, paddleRadius = .11, tableX = .8, tableZ = 1.55, mouth = .28;
const direction = i => i === 0 ? 1 : -1;

function resetPuck(g, seat, pause) {
  g.puck = {x: 0, z: .76 * direction(seat), vx: 0, vz: 0};
  g.serve = seat;
  g.pause = pause;
  g.slow = 0;
  g.rally = 0;
}

function cpuTarget(g, dt) {
  const c = g.cpu, p = g.puck;
  c.delay -= dt;
  if (c.delay <= 0) {
    c.delay = .16;
    const chase = p.z < -.12 && p.vz < .6;
    // Offset the strike slightly so a centre serve doesn't ping-pong forever.
    c.tx = chase ? -(p.x + p.vx * .07) + .042 * Math.sin(g.time * 4) : -p.x * .45;
    c.tz = chase ? clamp(-p.z - .12, .2, 1.26) : 1.26;
  }
  return c;
}

export const strikerSpeed=6.6;
function movePaddle(m, input, side, speed, h) {
  let dx = axis(input.x), dz = axis(input.z);
  const pointer = Number.isFinite(input.tx) && Number.isFinite(input.tz);
  if (pointer) {
    dx = input.tx - side * m.x;
    dz = input.tz - side * m.z;
  }
  if(pointer && speed===3.1)speed=strikerSpeed;
  const scale = speed * h / Math.max(Math.hypot(dx, dz), pointer ? speed * h : 1);
  const oldX = m.x, oldZ = m.z;
  m.x = clamp(oldX + dx * scale * side, -tableX + paddleRadius, tableX - paddleRadius);
  m.z = side * clamp(oldZ * side + dz * scale, paddleRadius, tableZ - paddleRadius);
  m.vx = (m.x - oldX) / h;
  m.vz = (m.z - oldZ) / h;
}

function strike(g, m, i) {
  const p = g.puck, dx = p.x - m.x, dz = p.z - m.z;
  const d = Math.hypot(dx, dz), contact = puckRadius + paddleRadius;
  if (d >= contact) return;
  const nx = d ? dx / d : 0, nz = d ? dz / d : -direction(i);
  p.x = m.x + nx * contact;
  p.z = m.z + nz * contact;
  const approach = (m.vx - p.vx) * nx + (m.vz - p.vz) * nz;
  if (approach <= 0) return;
  p.vx += nx * approach * 1.94;
  p.vz += nz * approach * 1.94;
  const cap = Math.max(1, Math.hypot(p.vx, p.vz) / 6.6);
  p.vx /= cap;
  p.vz /= cap;
  g.serve = -1;
  if (approach > .18) {
    g.rally = 0;
    signal(g, "hit", i);
  }
}

function stepTable(g, inputs, dt) {
  const p = g.puck;
  const first = inputs[0] ?? {}, second = g.mode === "friends" ? inputs[1] ?? {} : cpuTarget(g, dt);
  const serve = [fired(g, 0, first), fired(g, 1, second)];
  if (!Number.isFinite(p.x + p.z + p.vx + p.vz) || Math.abs(p.x) > tableX || Math.abs(p.z) > tableZ) {
    resetPuck(g, 0, .3);
    return;
  }
  if (g.pause > 0) {
    g.pause = Math.max(0, g.pause - dt);
    return;
  }
  if (g.serve >= 0 && (serve[g.serve] || (g.serve === 1 && g.mode === "cpu"))) {
    const i = g.serve;
    p.vx = axis((i ? second : first).aim) * 2.4 * direction(i);
    p.vz = -4.25 * direction(i);
    signal(g, "serve", i);
    g.serve = -1;
  }
  // At 360 Hz the fastest legal puck and paddle close by < 4 cm per substep.
  const steps = Math.ceil(dt * 360), h = dt / steps;
  for (let j = 0; j < steps; j++) {
    movePaddle(g.paddles[0], first, 1, 3.1, h);
    if (g.mode !== "practice") movePaddle(g.paddles[1], second, -1, g.mode === "cpu" ? 1.72 : 3.1, h);
    p.x += p.vx * h;
    p.z += p.vz * h;
    p.vx *= 1 - .15 * h;
    p.vz *= 1 - .15 * h;
    strike(g, g.paddles[0], 0);
    if (g.mode !== "practice") strike(g, g.paddles[1], 1);
    if (Math.abs(p.x) >= tableX - puckRadius) {
      const sign = Math.sign(p.x);
      p.x = sign * (tableX - puckRadius);
      if (p.vx * sign > 0) {
        p.vx *= -.96;
        signal(g, "rail", -1);
      }
    }
    if (Math.abs(p.z) >= tableZ - puckRadius) {
      const sign = Math.sign(p.z);
      if (Math.abs(p.x) > mouth - puckRadius) {
        p.z = sign * (tableZ - puckRadius);
        if (p.vz * sign > 0) {
          p.vz *= -.96;
          signal(g, "rail", -1);
        }
      } else if (p.z * sign >= tableZ && p.vz * sign > 0) {
        const scorer = sign > 0 ? 1 : 0;
        g.scores[scorer]++;
        signal(g, "goal", scorer);
        if (g.mode !== "practice" && g.scores[scorer] >= 7) {
          g.done = true;
          g.winner = scorer;
        } else resetPuck(g, g.mode === "practice" ? 0 : scorer, .85);
        return;
      }
    }
  }
  if (g.serve < 0) {
    g.slow = Math.hypot(p.vx, p.vz) < .2 ? g.slow + dt : 0;
    g.rally += dt;
    if (g.slow > .8 || g.rally > 25) resetPuck(g, g.mode === "friends" && p.z < 0 ? 1 : 0, .3);
  }
}

const hoopY = 2.5, hoopZ = -1.45, rim = .235, radius = .115, gravity = 9.81;
export function hoopsLaunch(aim = 0, power = .6) {
  const extra = clamp(Number.isFinite(power) ? power : .6, 0, 1) - .6;
  const flight = .98 + extra * .18;
  return {x: 0, y: 1.6, z: 1.45, vx: axis(aim) * .8 / flight,
    vy: (hoopY - 1.6) / flight + .5 * gravity * flight, vz: (-2.9 - extra * 2.85) / flight,
    age: 0, returning: false, scored: false};
}

// Closest point on the circular rim tube. Resolve overlap before testing the scoring plane.
function rimContact(g, b, i) {
  const r = Math.hypot(b.x, b.z - hoopZ);
  if (r < small) return;
  const d = Math.hypot(r - rim, b.y - hoopY);
  if (d >= radius + .015 || d < small) return;
  const nx = (r - rim) * b.x / (r * d), ny = (b.y - hoopY) / d, nz = (r - rim) * (b.z - hoopZ) / (r * d);
  const overlap = radius + .015 - d;
  b.x += nx * overlap;
  b.y += ny * overlap;
  b.z += nz * overlap;
  const speed = b.vx * nx + b.vy * ny + b.vz * nz;
  if (speed < 0) {
    b.vx -= 1.61 * speed * nx;
    b.vy -= 1.61 * speed * ny;
    b.vz -= 1.61 * speed * nz;
    if (speed < -.3) signal(g, "rim", i);
  }
}

function stepBall(g, i, h) {
  const b = g.balls[i];
  b.age += h;
  if (b.returning) {
    b.z += 6.6 * h;
    b.x *= 1 - 8 * h;
    b.y = .72 - .12 * b.z + radius;
    if (b.z >= 1.45) {
      g.balls[i] = null;
      signal(g, "return", i);
    }
    return;
  }
  const prevY = b.y;
  b.x += b.vx * h;
  b.y += b.vy * h - .5 * gravity * h * h;
  b.vy -= gravity * h;
  b.z += b.vz * h;
  if (Math.abs(b.x) > .83 - radius) {
    b.x = Math.sign(b.x) * (.83 - radius);
    b.vx *= -.36;
  }
  if (b.z < -1.75 + radius && b.vz < 0) {
    b.z = -1.75 + radius;
    if (b.y > 2.36 - radius && b.y < 3.25 + radius) {
      b.vz *= -.73;
      signal(g, "board", i);
    } else b.vz *= -.23;
  }
  if (!b.scored) {
    rimContact(g, b, i);
    if (prevY > hoopY && b.y <= hoopY && b.vy < 0 && Math.hypot(b.x, b.z - hoopZ) <= rim - radius) {
      g.scores[i] += 2;
      b.scored = true;
      b.vx *= .2;
      b.vz *= .2;
      signal(g, "basket", i);
    }
  }
  if (b.y <= .72 - .12 * b.z + radius || b.age >= 2.6 || b.z > 1.5) {
    b.returning = true;
    b.y = .72 - .12 * b.z + radius;
  }
}

function stepHoops(g, inputs, dt) {
  const count = g.mode === "friends" ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const input = inputs[i] ?? {};
    if (fired(g, i, input) && !g.balls[i] && g.remaining !== 0) {
      g.balls[i] = hoopsLaunch(input.aim, input.power);
      signal(g, "shot", i);
    }
    const steps = Math.ceil(dt * 240);
    for (let n = 0; g.balls[i] && n < steps; n++) stepBall(g, i, dt / steps);
  }
  g.time += dt;
  if (g.mode === "practice") return;
  g.remaining = 45 - g.time;
  if (g.remaining < small) {
    g.time = 45;
    g.remaining = 0;
    if (!g.balls.some(Boolean)) {
      g.done = true;
      g.winner = g.scores[0] === g.scores[1] ? -1 : g.scores[0] > g.scores[1] ? 0 : 1;
    }
  }
}
