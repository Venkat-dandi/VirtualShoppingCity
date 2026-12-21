// Paths stay on the shop side of the planters and benches. Their endpoints
// leave the approaches to the five entrances and central crossing open.
export const pedestrianRoutes = [
  { id: "cafe-circuit", from: [2, 4.65], to: [8, 4.65], speed: 1.35, pause: 1.3, turn: .9, offset: 0 },
  { id: "loom-cafe", from: [-8, 4.46], to: [-2, 4.62], speed: 1.05, pause: 2.2, turn: 1.1, offset: 10 },
  { id: "orchard-west", from: [-12.5, 15.4], to: [-7, 16.05], speed: 1.52, pause: .85, turn: .8, offset: 1.1 },
  { id: "arcade-orchard", from: [-3, 15.85], to: [3, 15.55], speed: 1.18, pause: 1.7, turn: 1, offset: 9.75 },
  { id: "square-promenade", from: [21.5, 3.7], to: [29.5, 3.55], speed: .96, pause: 2.8, turn: 1.15, offset: 2 },
  // Along the pavement at the front of each activity square, clear of its play area.
  { id: "station-stroll", from: [-20, -15.45], to: [-12, -15.45], speed: 1.26, pause: 1.8, turn: .95, offset: 3.2 },
  { id: "garden-stroll", from: [2.3, -40.48], to: [10, -40.48], speed: .99, pause: 2.35, turn: 1.1, offset: 6.1 },
  { id: "observatory-stroll", from: [23.2, -65.45], to: [30.3, -65.45], speed: 1.41, pause: 1.6, turn: .92, offset: 8.5 }
];

const rampTime = .5;

export function createPedestrianState(route = pedestrianRoutes[0]) {
  const dx = route.to[0] - route.from[0];
  const dz = route.to[1] - route.from[1];
  const length = Math.hypot(dx, dz);
  const walkTime = length / route.speed + rampTime;
  const state = {
    route, length, unitX: dx / length, unitZ: dz / length,
    outboundHeading: Math.atan2(-dx, -dz),
    walkTime, legTime: walkTime + route.pause + route.turn,
    elapsed: route.offset, pace: 1
  };
  return updatePose(state);
}

function updatePose(state) {
  const { route, walkTime, legTime } = state;
  const outbound = state.elapsed < legTime;
  const t = outbound ? state.elapsed : state.elapsed - legTime;
  state.direction = outbound ? 1 : -1;
  state.heading = state.outboundHeading + (outbound ? 0 : Math.PI);
  let distance;
  if (t < walkTime) {
    // Integrate acceleration and deceleration so poses are independent of frame rate.
    const remaining = walkTime - t;
    const acceleration = route.speed / rampTime;
    if (t < rampTime) distance = acceleration * t * t / 2;
    else if (remaining < rampTime) distance = state.length - acceleration * remaining * remaining / 2;
    else distance = route.speed * (t - rampTime / 2);
    state.phase = "walk";
    state.speed = route.speed * Math.min(1, t / rampTime, remaining / rampTime) * state.pace;
  } else {
    distance = state.length;
    state.speed = 0;
    const turn = Math.max(0, (t - walkTime - route.pause) / route.turn);
    state.phase = turn > 0 ? "turn" : "pause";
    state.heading += state.direction * Math.PI * turn * turn * (3 - 2 * turn);
  }
  const along = outbound ? distance : state.length - distance;
  state.x = route.from[0] + state.unitX * along;
  state.z = route.from[1] + state.unitZ * along;
  return state;
}

export function advancePedestrian(state, dt, player) {
  if (!Number.isFinite(dt) || dt <= 0) return state;
  // Resume locally after a backgrounded tab instead of catching up offscreen.
  const step = Math.min(dt, .25);
  let yieldToPlayer = false;
  if (player && state.phase === "walk") {
    const dx = player.x - state.x;
    const dz = player.z - state.z;
    const ahead = (dx * state.unitX + dz * state.unitZ) * state.direction;
    const across = Math.abs(dx * state.unitZ - dz * state.unitX);
    yieldToPlayer = ahead >= 0 && ahead < 1.35 && across < .7;
  }
  const previousPace = state.pace;
  state.pace = yieldToPlayer
    ? Math.max(0, state.pace - step * 3)
    : Math.min(1, state.pace + step * 3);
  state.elapsed = (state.elapsed + step * (previousPace + state.pace) / 2) % (2 * state.legTime);
  return updatePose(state);
}

