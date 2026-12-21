// Metres in the Meridian GLB's local coordinates. The front door is at
// (0,12.87), and the open auditorium portals run along z=6.
const turnTime=.32;
const yawTo=(dx,dz)=>Math.atan2(-dx,-dz);
const mixYaw=(from,to,t)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*t;

function stop(x,z,wait=0,face=null,popcorn=false){
  return {x,z,wait,face,popcorn};
}

function circuit(stops,speed){
  let duration=0;
  const legs=stops.map((a,i)=>{
    const b=stops[(i+1)%stops.length],dx=b.x-a.x,dz=b.z-a.z;
    const travel=Math.hypot(dx,dz)/speed, start=duration;
    duration+=a.wait+travel;
    return {a,dx,dz,travel,start,end:duration,yaw:yawTo(dx,dz)};
  });
  return {legs,duration,speed};
}

// The east stand's long edge faces west. Customers line up from the left,
// collect their carton, and leave on its north side for Screen 3. The
// loop returns via the opposite lane of the central aisle and entrance.
const snacks=circuit([
  stop(-3.2,23.2,1),stop(-1,16.5),stop(-.85,12.05),stop(3.9,11.5),
  stop(12.8,11.45,1.8,-Math.PI/2),stop(15.45,11.34,3.8,-Math.PI/2),
  stop(16.98,11.1,4.6,yawTo(.94,.85)),stop(16.97,10.31,0,null,true),
  stop(16.85,7.65,0,null,true),stop(14.50,7.20,0,null,true),
  stop(14.50,1.1,1.7,0,true),stop(13.5,.35,1.8,0,true),
  stop(13.50,7.31),stop(3.75,7.55),stop(.94,9.60),stop(.90,15.66),
  stop(3.65,17.80),stop(3.85,21.9),stop(2.8,23.35)
],1.18);

// West ticket booth, then through the left portal. The poster and box
// office stops make the exterior and ticket lobby active as well.
const tickets=circuit([
  stop(-4.25,19.20,1.9),stop(-1.45,15.5),stop(-.89,12.15),
  stop(-4.7,11.56),stop(-14.3,11.55),stop(-16.93,10.57,4.2,Math.PI/2),
  stop(-16.55,7.43),stop(-14.52,7.17),stop(-14.52,1.03,2.8,0),
  stop(-13.52,.35),stop(-13.52,7.4),stop(-3.6,7.58),stop(.90,10.7),
  stop(.90,13.95),stop(-4.95,14.03,2.6,0),stop(-2.55,14.34),
  stop(-2.65,16.17)
],1.28);

const usher=circuit([
  stop(19.45,12.12,4.2,0),stop(18.64,12.14,2.1,0),
  stop(17.91,12.09,4.6,yawTo(-.93,-.99)),stop(18.67,12.08,1,0)
],.57);

export const cinemaWalkers=[
  {id:"first-popcorn-guest",route:snacks,offset:22},
  {id:"second-popcorn-guest",route:snacks,offset:15.45},
  {id:"late-show-guest",route:snacks,offset:45},
  {id:"ticket-buyer",route:tickets,offset:20},
  {id:"departing-guest",route:tickets,offset:48},
  {id:"popcorn-attendant",route:usher,offset:4,vendor:true}
];

export function sampleCinemaWalker(actor,seconds,target){
  const {route,offset}=actor,{legs,duration}=route;
  // Give both guest circuits the same repeat period so the two streams
  // keep their spacing through the shared entrance across successive shows.
  const rate=actor.vendor?1:duration/90;
  const time=((seconds*rate+offset)%duration+duration)%duration;
  let i=0;
  while(i<legs.length-1 && time>=legs[i].end)i++;
  const leg=legs[i],prev=legs[(i+legs.length-1)%legs.length],point=leg.a;
  const local=time-leg.start,walking=local>=point.wait;
  const travelTime=Math.max(0,local-point.wait),fraction=travelTime/leg.travel;
  target.x=point.x+leg.dx*fraction;
  target.z=point.z+leg.dz*fraction;
  const face=point.face??prev.yaw;
  target.yaw=walking ? mixYaw(point.wait?face:prev.yaw,leg.yaw,Math.min(1,travelTime/turnTime)) :
    mixYaw(prev.yaw,face,Math.min(1,local/turnTime));
  target.speed=walking?route.speed*rate:0;
  target.popcorn=point.popcorn;
  target.room=target.z<6?Math.floor((target.x+21)/14):null;
  return target;
}
