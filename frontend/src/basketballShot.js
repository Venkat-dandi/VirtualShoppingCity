export const rim = {x:0, y:3.05, z:-8.7, radius:.31};
export const launch = {x:0, y:1.65, z:-3.8};
export const shotSpots = [
  {label:"Free throw", ...launch},
  {label:"Left wing", x:-3.6,y:1.65,z:-3.2},
  {label:"Right wing", x:3.6,y:1.65,z:-3.2},
  {label:"Long range", x:0,y:1.65,z:.8}
];
export const ballRadius = .12;
export const defaultAim = Object.freeze({x:0, power:.5});
export const physicsStep = 1 / 120;
const ground = .12 + ballRadius;
const gravity = 9.81;
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

// Pull down roughly a quarter of the viewport for a straight foul shot.
export function aimFromDrag(dx, dy, width, height) {
  return {
    x:clamp(dx / Math.max(1, Math.min(width * .28, 240)), -1, 1),
    power:clamp(dy / Math.max(1, Math.min(height * .46, 320)), 0, 1)
  };
}

export function createShot(aim = defaultAim, spot = 0) {
  const origin = shotSpots[spot];
  const power = clamp(aim.power,0,1), flightTime = 1.12 + .2 * power;
  const dx=rim.x-origin.x, dz=rim.z-origin.z, range=Math.hypot(dx,dz);
  const sideways=2.9*clamp(aim.x,-1,1), extra=(power-.5)*5.4;
  return {
    x:origin.x,y:origin.y,z:origin.z,
    vx:(dx+(extra*dx-sideways*dz)/range)/flightTime,
    vy:(rim.y - origin.y) / flightTime + .5 * gravity * flightTime,
    vz:(dz+(extra*dz+sideways*dx)/range)/flightTime,
    age:0, made:false, done:false
  };
}

// The dots trace the same initial trajectory as the released ball.
export function previewPoint(shot, t, out) {
  out.x = launch.x + shot.vx * t;
  out.y = launch.y + shot.vy * t - .5 * gravity * t * t;
  out.z = launch.z + shot.vz * t;
  return out;
}

function bounceOnRim(s) {
  const dx = s.x-rim.x, dz = s.z-rim.z;
  const radial = Math.hypot(dx,dz);
  if (radial < .001) return;
  const nearestX = rim.x+rim.radius*dx/radial, nearestZ = rim.z+rim.radius*dz/radial;
  const dy = s.y-rim.y, distance = Math.hypot(s.x-nearestX, dy, s.z-nearestZ);
  const contact = ballRadius+.018;
  if (distance >= contact || distance < .00001) return;
  const nx = (s.x-nearestX)/distance, ny = dy/distance, nz = (s.z-nearestZ)/distance;
  s.x = nearestX + nx*contact;
  s.y = rim.y + ny*contact;
  s.z = nearestZ + nz*contact;
  const inward = s.vx*nx + s.vy*ny + s.vz*nz;
  if (inward < 0) {
    s.vx -= 1.66*inward*nx;
    s.vy -= 1.66*inward*ny;
    s.vz -= 1.66*inward*nz;
  }
}

// Call at physicsStep so even fast shots cannot skip the thin steel ring.
export function stepShot(s, dt = physicsStep, contact) {
  if (s.done) return;
  const prevX = s.x, prevY = s.y, prevZ = s.z;
  s.age += dt;
  s.x += s.vx*dt;
  s.y += s.vy*dt-.5*gravity*dt*dt;
  s.z += s.vz*dt;
  s.vy -= gravity*dt;
  const board = -9.25 + ballRadius;
  if (s.vz < 0 && prevZ >= board && s.z <= board &&
      Math.abs(s.x) <= .915+ballRadius && s.y >= 2.92-ballRadius && s.y <= 4.10+ballRadius) {
    s.z = board;
    s.vz *= -.68;
    s.vy *= .94;
    contact?.("board",s,Math.min(1,Math.abs(s.vz)/4));
  }
  bounceOnRim(s);
  if (!s.made && prevY > rim.y && s.y <= rim.y && s.vy < 0) {
    const f = (prevY-rim.y)/(prevY-s.y);
    const x = prevX+(s.x-prevX)*f, z = prevZ+(s.z-prevZ)*f;
    s.made = Math.hypot(x-rim.x,z-rim.z) <= rim.radius-ballRadius;
    if(s.made)contact?.("net",s,1);
  }
  if (s.y <= ground && s.vy < 0) {
    if(s.vy<-.9)contact?.("bounce",s,Math.min(1,-s.vy/7));
    s.y = ground;
    s.vy *= -.62;
    s.vx *= .76;
    s.vz *= .76;
  }
  if (s.z < -10.15 && s.vz < 0) {
    s.z = -10.15;
    s.vz *= -.57;
  }
  s.done = s.age >= 3.7 || Math.abs(s.x)>6.5;
}
