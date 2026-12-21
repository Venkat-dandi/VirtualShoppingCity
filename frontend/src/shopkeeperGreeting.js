// World metres. The cafe faces +Z; its door is at z=3 and the front edge
// of the counter is at z=-0.31. Both coffee displays face this aisle.
const waveSeconds = 2;

export function createGreetingState() {
  return { armed: true, progress: -1 };
}

export function updateGreeting(state, dt, playerPosition) {
  if (!playerPosition || !Number.isFinite(dt) || dt <= 0) return state.progress;
  const {x, z} = playerPosition;

  // Keep a clearance beyond the walls before allowing a new visit. Stepping
  // back from a product or hovering in the doorway stays part of this visit.
  if (z >= 3.6 || z <= -3.6 || Math.abs(x) >= 5 || playerPosition.y >= 3.85) {
    state.armed = true;
    state.progress = -1;
  } else if (state.armed && x >= -.9 && x <= 3.65 && z >= -.3 && z <= 2.15) {
    state.armed = false;
    state.progress = 0;
  } else if (state.progress >= 0) {
    // Checkout pauses rendering. Limit the first step when frames resume.
    const next = state.progress + Math.min(dt, .25) / waveSeconds;
    state.progress = state.progress === 1 ? -1 : Math.min(next, 1);
  }
  return state.progress;
}
