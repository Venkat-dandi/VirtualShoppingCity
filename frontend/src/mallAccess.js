export const lifts=[-16,16];
export const tilt=-Math.atan(.5);
export const length=Math.hypot(12,6);
export const beltSpeed=2.65;
export const deck=z=>.1+Math.max(0,Math.min(6,(z+6)/2));

// A continuous ramp supports the player even if animation stalls. The rail
// volumes fence the gallery cutout independently of the sloping handrails.
export const liftSolids=[];
for(const x of lifts){
  const slab=(position,half,angle=0)=>liftSolids.push({position,half,angle});
  slab([x,3.1-.16*Math.cos(tilt),-.16*Math.sin(tilt)],[1.46,.16,length/2],tilt);
  slab([x,5.95,6.5],[1.6,.15,.5]);
  slab([x,6.57,-7],[1.6,.58,.07]);
  for(const side of [-1,1]){
    slab([x+side*1.54,6.57,0],[.06,.58,7]);
    slab([x+side*1.32,3.56,0],[.11,.55,length/2],tilt);
    for(const end of [-1,1])slab([x+side*1.32,deck(end*6)+1.4,end*6.5],[.11,1.4,.5]);
  }
}

// Called at 60 Hz after the walking input and before the jump check. Guide
// the capsule smoothly rather than moving its transform or disabling gravity.
export function rideEscalator(body,movement){
  const p=body.translation(),z=p.z-110;
  if(Math.abs(z)>7.65)return false;
  const x=p.x-100;
  const lane=x<0?lifts[0]:lifts[1];
  if(Math.abs(x-lane)>1.12)return false;
  const direction=lane<0?1:-1;
  const distance=z*direction;
  // Users can walk past the exit without being captured again.
  if(distance>7.55 || distance< -6.65)return false;
  const target=deck(z)+.81;
  if(Math.abs(p.y-target)>.22 || body.linvel().y>3)return false;
  const vz=direction*beltSpeed;
  const vy=(deck(z+vz/60)-deck(z))*60;
  movement.x=movement.z=0;
  body.setLinvel({x:(lane-x)*2,y:vy+(target-p.y)*5,z:vz},true);
  return true;
}
