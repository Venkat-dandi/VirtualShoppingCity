export const cycleSeconds = 120;
const presetPhase = { day: 0, evening: .25, night: .5 };
const blendSeconds = 1.2;
const wrap = phase => phase - Math.floor(phase);
const ease = x => x * x * (3 - 2 * x);

export function createLightingClock() {
  return { phase: 0, mode: "day", start: 0, distance: 0, elapsed: 0 };
}

export function advanceLighting(clock, mode, dt) {
  if (clock.mode !== mode) {
    clock.mode = mode;
    clock.start = clock.phase;
    clock.elapsed = 0;
    if (Object.hasOwn(presetPhase, mode)) {
      const forward = wrap(presetPhase[mode] - clock.phase);
      clock.distance = forward > .5 ? forward - 1 : forward;
    }
  }
  if (!Number.isFinite(dt) || dt <= 0 || dt > .5) return;
  if (mode === "auto") {
    clock.phase = wrap(clock.phase + dt / cycleSeconds);
  } else if (Object.hasOwn(presetPhase, mode) && clock.phase !== presetPhase[mode]) {
    clock.elapsed = Math.min(blendSeconds, clock.elapsed + dt);
    clock.phase = clock.elapsed === blendSeconds ? presetPhase[mode]
      : wrap(clock.start + clock.distance * ease(clock.elapsed / blendSeconds));
  }
}

export function sampleLighting(phase, sample) {
  const quarter = wrap(phase) * 4;
  sample.from = Math.floor(quarter);
  sample.to = (sample.from + 1) % 4;
  sample.blend = ease(quarter - sample.from);
}
