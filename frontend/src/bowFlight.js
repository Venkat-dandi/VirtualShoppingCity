// World metres, seconds. Travel is along -Z, with a constant crosswind.
export const rounds = [
  {distance:11,wind:0,swing:0},
  {distance:14,wind:0,swing:0},
  {distance:16,wind:0,swing:1},
  {distance:17,wind:2,swing:0},
  {distance:19,wind:-2,swing:1.7},
  {distance:21,wind:2.5,swing:2},
  {distance:22,wind:-3,swing:2.3},
  {distance:25,wind:3.5,swing:2.6},
  {distance:28,wind:-4,swing:3}
];
export const radius=1.5, eye=1.72, center=2.1;
export function targetX(round,t){
  return round.swing*Math.sin(t*1.25);
}
export function launch(round,xSlope,ySlope,power){
  const speed=20+24*Math.min(1,Math.max(0,power));
  const forward=speed/Math.hypot(1,xSlope,ySlope);
  return {vx:xSlope*forward,vy:ySlope*forward,forward,wind:round.wind,
    duration:round.distance/forward};
}
export function position(shot,t,out={}){
  out.x=t*(shot.vx+.5*shot.wind*t);
  out.y=eye+t*(shot.vy-4.905*t);
  out.z=-shot.forward*t;
  return out;
}
export function impact(round,shot,time,streak){
  const {x,y}=position(shot,shot.duration);
  const distance=Math.hypot(x-targetX(round,time+shot.duration),y-center);
  const ring=distance>radius ? 0 : Math.max(1,10-Math.floor(distance*10/radius));
  const bonus=ring ? Math.min(streak,4)*2 : 0;
  return {ring,bonus,points:ring*10+bonus,streak:ring?streak+1:0};
}
