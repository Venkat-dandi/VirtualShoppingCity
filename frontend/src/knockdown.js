export const knockdownMs = 1650;
export const recoveryGraceMs = 1200;
export const punchCooldownMs = 550;

export function fallAngle(deadline, now = performance.now()) {
  if (!deadline || deadline <= now) return 0;
  const elapsed = knockdownMs - (deadline - now);
  const progress = Math.max(0, Math.min(1, elapsed / 230, (deadline - now) / 500));
  return 1.48 * progress * progress * (3 - 2 * progress);
}

// Avatar forward is local -Z. Accept only targets near the same floor.
export function punchDistance(source, target) {
  const dx = target.x - source.x, dz = target.z - source.z;
  const distance = Math.hypot(dx, dz);
  if (Math.abs(target.y - source.y) > .85 || distance > 1.65) return Infinity;
  const forward = -dx * Math.sin(source.yaw) - dz * Math.cos(source.yaw);
  return forward >= .45 * distance ? distance : Infinity;
}
