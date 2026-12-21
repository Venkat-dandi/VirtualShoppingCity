import {plaza,mallSite} from "./mallSite.js";
import {harborObstacles} from "./harbor.js";
import {cityBounds,northLamps,northTrees} from "./cityExpansion.js";
import {cityBuildings} from "./cityBuildings.js";
import {arcades} from "./arcades.js";
import {shopFootprints} from "./shopFootprints.js";
import {basketballCourt} from "./basketballCourt.js";
import {attractions,gates} from "./cityAttractions.js";
import {tablePosition} from "./breakfast.js";
import {benches,lamps,trees} from "./marketFixtures.js";
import {insideTestDrivePark,testDrivePark} from "./testDrivePark.js";
import {insideWestMarket,westStalls,westBeds,westGatePosts} from "./westMarket.js";

const gravity=16;
const carJumpHeight=20.6; // metres above the driving surface
export const busSeats=["driver","passenger",...Array.from({length:8},(_,i)=>"passenger"+(i+2))];
const pair=busSeats.slice(0,2);
const seats=v=>v.kind==="bus"?busSeats:pair;
export const roleFor=(v,id)=>id&&seats(v).find(key=>v[key]===id);
export const freePassenger=v=>seats(v).find(key=>key!=="driver"&&!v[key]);
export const occupants=v=>seats(v).map(key=>v[key]).filter(Boolean);
const specs = {
  bus:{halfWidth:1.18,halfLength:3.45,tireOffsets:[-.95,.95],axles:[-2.28,2.28],max:12,acceleration:5,turning:3.65,stability:.031},
  car:{halfWidth:.96,halfLength:1.96, tireOffsets:[-.834,.834],axles:[-1.23,1.23],max:14,acceleration:6.2,turning:2.65,stability:.029},
  bike:{halfWidth:.39,halfLength:1.10, tireOffsets:[0],axles:[-.80,.75],max:17,acceleration:8.6,turning:2.1,stability:.037}
};

export function createVehicles(){
  return ["car","bike","bus"].map(kind=>({
    id:kind,kind,x:kind==="car"?3.5:-3.5,z:10,yaw:kind==="car"?-Math.PI/2:Math.PI/2,
    ...(kind==="bus"?{x:20,z:36,yaw:Math.PI}:{}),
    speed:0,steer:0,distance:0,height:0,supportHeight:0,verticalSpeed:0,nitro:false,blocked:null,lastJumpSeq:0,driver:null,passenger:null
  }));
}

export function findRide(vehicles,id) {
  return id && vehicles?.find(v=>roleFor(v,id));
}

export function vehicleAirborne(v){
  return !!v && (Math.abs(v.verticalSpeed??0)>.001 || (v.height??0)>(v.supportHeight??0)+.001);
}

export function canBoard(v,pose) {
  const ground=v.height??0;
  return Boolean(pose && !vehicleAirborne(v) && Math.abs(v.speed)<=1.2 && pose.y>=ground-.35 && pose.y<=ground+2 &&
    (v.kind==="bus"?insideVehicle(pose,v,1.55):Math.hypot(v.x-pose.x,v.z-pose.z)<=3.2));
}

function offset(v,x,z){
  const cos=Math.cos(v.yaw), sin=Math.sin(v.yaw);
  return {x:v.x+x*cos+z*sin,z:v.z-x*sin+z*cos};
}

export function seatPosition(v,role){
  if(v.kind==="bus"){
    const index=busSeats.indexOf(role);
    const p=offset(v,index%2?.58:-.58,-2.34+Math.floor(index/2)*1.16);
    return {...p,y:(v.height??0)+.65,yaw:v.yaw};
  }
  const driver=role==="driver";
  const p=v.kind==="car" ? offset(v,driver?-.46:.46,.12) : offset(v,0,driver?-.18:.49);
  return {...p,y:(v.height??0)+(v.kind==="car"?.15:.34),yaw:v.yaw};
}

function onGround(x,z,margin=0){
  if(insideTestDrivePark(x,z,margin) || insideWestMarket(x,z,margin))return true;
  // The 14 m west opening continues to the covered passenger drop-off.
  if(x>=plaza.minX-margin && x<=57.8-margin && Math.abs(z-mallSite.z)<=7-margin)return true;
  const {minX,maxX,minZ,maxZ}=cityBounds;
  return x>=minX+margin && x<=maxX-margin && z>=minZ+margin && z<=maxZ-margin;
}

// The city floor is continuous across paint, asphalt and pale paving. Only
// physical objects at vehicle height stop travel across these surfaces.
const [clockwork,chimes,stars]=attractions;
const obstacles=[
  ...harborObstacles,
  ...[-1,1].flatMap(side=>[[57,110+side*5,.28,.28,3.55],[55,110+side*8,.35,.35,3.5,true]]),
  [0,0,4.5,3,4.1], ...shopFootprints.map(s=>[s.x,s.z,s.width/2,s.depth/2,s.height]),
  ...arcades.map(s=>[s.x,s.z,3.425,2.9,3.515+s.levels*1.85]),
  ...westStalls.map(s=>[s.x,s.z,4.06,2.12,3.20]),
  ...westBeds.map(([x,z])=>[x,z,1.7,1.2,.65]),
  ...westBeds.map(([x,z])=>[x,z,.16,.16,2.54,true]),
  ...westGatePosts.map(([x,z])=>[x,z,.17,.17,5.2]),
  ...cityBuildings.map(b=>[b.x,b.z,b.width/2,b.depth/2,b.height+[.13,1.28,.02,.03][b.style]]),
  ...trees.map(([x,z])=>[x,z,.625,.55,.31]),
  ...trees.map(([x,z])=>[x,z,.10,.10,3.4,true]),
  ...northTrees.map(([x,z])=>[x,z,.15,.15,3.5,true]),
  ...[...lamps,...northLamps].map(([x,z])=>[x,z,.12,.12,3.5,true]),
  ...benches.map(([x,z])=>[x,z,.89,.235,.85]),
  ...[[20.45,4.7],[13.65,-16.25],[13.65,-41.25],[20.95,-66.25]].map(([x,z])=>[x,z,.08,.08,2.6]),
  ...[-2.76,2.76].map(offset=>[8+offset,15.25,.08,.08,5.2]),
  ...[-2.76,2.76].map(offset=>[25.2+offset*Math.cos(.07),-3.7-offset*Math.sin(.07),.08,.08,5.2]),
  [...tablePosition,.64,.56,.78], [26,1,1.66,1.66,.30,true], [26,1,.44,.44,.76,true],
  [29,-1.14,1.42,.42,.85], [29,-1.85,.32,.29,1.65],
  ...attractions.map(a=>[a.x,a.z-6.7,2.8,.10,2.2]),
  ...gates.flatMap(([x,z])=>[-1,1].map(side=>[clockwork.x+x+side*1.09,clockwork.z+z,.095,.115,2.65])),
  [chimes.x,chimes.z-5.4,2.225,.33,.4], [stars.x,stars.z,1.62,1.62,.35,true],
  [stars.x,stars.z,1.17,1.17,.62,true], [stars.x,stars.z,.15,.15,1.60,true],
  ...[-1,1].map(side=>[basketballCourt.x,basketballCourt.z+side*9.75,.13,.13,3.1])
];

// Bucket fixed obstacles along the long axis of the city. Include adjacent
// obstacles within the maximum vehicle corner radius, even at diagonal yaw.
const bands=new Map();
const margin=Math.max(...Object.values(specs).map(s=>Math.hypot(s.halfLength,s.halfWidth)));
for(const obstacle of obstacles){
  const z=obstacle[1], reach=obstacle[3]+margin;
  for(let i=Math.floor((z-reach)/12);i<=Math.floor((z+reach)/12);i++){
    if(!bands.has(i))bands.set(i,[]);
    bands.get(i).push(obstacle);
  }
}

function fixtureTop(x,z,yaw,halfWidth,halfLength){
  const cos=Math.cos(yaw),sin=Math.sin(yaw),c=Math.abs(cos),s=Math.abs(sin);
  const extentX=c*halfWidth+s*halfLength,extentZ=s*halfWidth+c*halfLength;
  let highest=0;
  for(const [ox,oz,width,depth,top,round] of bands.get(Math.floor(z/12))??[]){
    const dx=x-ox,dz=z-oz;
    if(top<=highest || Math.abs(dx)>=extentX+width || Math.abs(dz)>=extentZ+depth)continue;
    const localX=Math.abs(dx*cos-dz*sin),localZ=Math.abs(dx*sin+dz*cos);
    if(round){
      const wx=Math.max(0,localX-halfWidth),wz=Math.max(0,localZ-halfLength);
      if(wx*wx+wz*wz<width*width)highest=top;
      continue;
    }
    // The two world axes and the two body axes jointly test the rotated body.
    if(localX<halfWidth+c*width+s*depth && localZ<halfLength+s*width+c*depth)highest=top;
  }
  return highest;
}

function overlaps(a,b){
  const as=specs[a.kind], bs=specs[b.kind];
  if(Math.hypot(a.x-b.x,a.z-b.z)>as.halfLength+bs.halfLength+1)return false;
  // Test the two local axes of each rotated vehicle.
  function extent(shape,angle){
    return Math.abs(Math.cos(angle))*shape.halfWidth + Math.abs(Math.sin(angle))*shape.halfLength;
  }
  return [a.yaw,a.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2].every(axis=>{
    const gap=Math.abs((a.x-b.x)*Math.cos(axis)-(a.z-b.z)*Math.sin(axis));
    return gap<extent(as,axis-a.yaw)+extent(bs,axis-b.yaw)+.06;
  });
}

function wheelsOnGround(v){
  // Tyres must stay on the city floor or park. The full body is checked
  // separately against solid fixtures and other vehicles.
  const {tireOffsets,axles}=specs[v.kind];
  for(const axle of axles){
    for(const lateral of tireOffsets){
      const p=offset(v,lateral,axle);
      if(!onGround(p.x,p.z,.10))return false;
    }
  }
  return true;
}

// Keep the component of motion along the city boundary or park's outer ring
// when the tyres brush it. A square-on impact still requires braking/reversing.
function followBoundary(v,oldX,oldZ,oldYaw,travel){
  const onCircle=oldZ<plaza.minZ && oldX>cityBounds.maxX &&
    (oldX>testDrivePark.roadEnd || Math.abs(oldZ-testDrivePark.z)>testDrivePark.roadHalfWidth);
  const tangent=onCircle ? Math.atan2(oldZ-testDrivePark.z,testDrivePark.x-oldX)
    : Math.round(oldYaw/(Math.PI/2))*Math.PI/2;
  const alignment=Math.cos(oldYaw-tangent);
  if(Math.abs(alignment)<.6)return false;
  const heading=tangent+(alignment<0?Math.PI:0);
  const shift=travel*Math.abs(alignment);
  const angle=Math.atan2(Math.sin(heading-oldYaw),Math.cos(heading-oldYaw));
  v.yaw=oldYaw+Math.sign(angle)*Math.min(Math.abs(angle),Math.abs(travel)*.65);
  if(onCircle){
    // A straight tangent steps outside a circle on every tick. Advance around
    // the rim on an arc, rotating the wheel footprint by the same amount.
    const dx=oldX-testDrivePark.x,dz=oldZ-testDrivePark.z;
    const radius=Math.hypot(dx,dz);
    const arc=shift*Math.sign(dz*Math.sin(heading)-dx*Math.cos(heading))/radius;
    v.x=testDrivePark.x+dx*Math.cos(arc)-dz*Math.sin(arc);
    v.z=testDrivePark.z+dx*Math.sin(arc)+dz*Math.cos(arc);
    v.yaw-=arc;
    if(wheelsOnGround(v))return true;
    v.yaw=oldYaw-arc;
    return wheelsOnGround(v);
  }
  v.x=oldX-Math.sin(heading)*shift;
  v.z=oldZ-Math.cos(heading)*shift;
  return wheelsOnGround(v);
}

function insideVehicle(p,v,clearance){
  const {halfWidth,halfLength}=specs[v.kind], dx=p.x-v.x,dz=p.z-v.z;
  return Math.abs(dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw))<halfWidth+clearance &&
    Math.abs(dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw))<halfLength+clearance;
}

export function exitPosition(v,role,vehicles=[v],pedestrians=[]){
  if(vehicleAirborne(v))return null;
  const side=role==="driver"?-1:1;
  const {halfWidth:w,halfLength:l}=specs[v.kind];
  const options=[[side*(w+.56),.1],[-side*(w+.56),.1],[0,l+.56],[0,-l-.56]];
  // Also try the neighbouring lane when another vehicle obstructs the door.
  for(let radius=1.4;radius<=12;radius+=.6){
    for(let n=0;n<12;n++)options.push([radius*Math.cos(n*Math.PI/6),radius*Math.sin(n*Math.PI/6)]);
  }
  let ledgeExit=null;
  for(const [x,z] of options){
    const p=offset(v,x,z);
    const top=fixtureTop(p.x,p.z,0,.32,.32),height=v.height??0;
    if(top>height+.02 || !onGround(p.x,p.z,.32) || vehicles.some(other=>insideVehicle(p,other,.32)) ||
       pedestrians.some(person=>person && Math.abs(person.y-height)<1.8 && Math.hypot(p.x-person.x,p.z-person.z)<.75))continue;
    if(height-top<.5)return {...p,y:top+.12};
    // On a narrow ledge, step out beside the vehicle at its current elevation.
    ledgeExit??={...p,y:height+.12};
    if(ledgeExit && Math.hypot(x,z)>3.1)break;
  }
  return ledgeExit;
}

function approach(value,target,amount){
  return value+Math.sign(target-value)*Math.min(amount,Math.abs(target-value));
}

function bodyHeight(v){
  return v.kind==="bus"?2.65:v.kind==="car"?1.48:1.7;
}

function collision(v,vehicles){
  if(!wheelsOnGround(v))return "boundary";
  const {halfWidth,halfLength}=specs[v.kind];
  if(fixtureTop(v.x,v.z,v.yaw,halfWidth,halfLength)>v.height+.001)return "fixture";
  for(const other of vehicles){
    const y=other.height??0;
    if(other.id!==v.id && v.height<y+bodyHeight(other)-.001 && y<v.height+bodyHeight(v)-.001 && overlaps(v,other))return "vehicle";
  }
  return null;
}

function supportBelow(v,vehicles,ceiling){
  const {halfWidth,halfLength}=specs[v.kind];
  const fixture=fixtureTop(v.x,v.z,v.yaw,halfWidth,halfLength);
  let support=fixture<=ceiling+.001?fixture:0;
  for(const other of vehicles){
    const top=(other.height??0)+bodyHeight(other);
    if(other.id!==v.id && top>support && top<=ceiling+.001 && overlaps(v,other))support=top;
  }
  return support;
}

// Turning can bring a bumper into contact even when there is space to pull
// away. Retain the previous body angle, then try sliding along the touched face.
function slideAlongFixture(v,vehicles,oldX,oldZ,oldYaw,travel){
  const dx=v.x-oldX,dz=v.z-oldZ;
  const desiredYaw=v.yaw;
  v.yaw=oldYaw;
  if(desiredYaw!==oldYaw && !collision(v,vehicles))return true;
  for(const alongX of [Math.abs(dx)>=Math.abs(dz),Math.abs(dx)<Math.abs(dz)]){
    if(Math.abs(alongX?dx:dz)<Math.abs(travel)*.3)continue;
    v.x=oldX+(alongX?dx:0);
    v.z=oldZ+(alongX?0:dz);
    const heading=alongX?-Math.sign(dx/travel)*Math.PI/2:(dz/travel<0?0:Math.PI);
    const angle=Math.atan2(Math.sin(heading-oldYaw),Math.cos(heading-oldYaw));
    v.yaw=oldYaw+Math.sign(angle)*Math.min(Math.abs(angle),Math.abs(travel)*.9);
    if(!collision(v,vehicles))return true;
    v.yaw=oldYaw;
    if(!collision(v,vehicles))return true;
  }
  return false;
}

export function stepVehicle(v,input,dt,vehicles=[v]){
  if(!Number.isFinite(dt) || dt<=0)return;
  const s=specs[v.kind];
  const throttle=Math.max(-1,Math.min(1,input?.throttle||0)), turn=Math.max(-1,Math.min(1,input?.turn||0));
  v.height??=0;
  v.supportHeight??=0;
  v.verticalSpeed??=0;
  if(!throttle)v.blocked=null;
  v.nitro=v.kind!=="bus" && input?.nitro===true && throttle>0;
  if(v.kind!=="bus" && Number.isSafeInteger(input?.jumpSeq) && input.jumpSeq>(v.lastJumpSeq??0)){
    v.lastJumpSeq=input.jumpSeq;
    if(!vehicleAirborne(v))v.verticalSpeed=v.kind==="bike"?8.6:Math.sqrt(2*gravity*carJumpHeight);
  }
  // Substeps keep the road-edge and other-vehicle checks continuous.
  const duration=Math.min(dt,.25), count=Math.ceil(duration*60), h=duration/count;
  for(let n=0;n<count;n++){
    if(v.height>0 || v.verticalSpeed>0){
      v.supportHeight=supportBelow(v,vehicles,v.height);
      v.height=Math.max(v.supportHeight,v.height+v.verticalSpeed*h-.5*gravity*h*h);
      v.verticalSpeed=v.height>v.supportHeight?v.verticalSpeed-gravity*h:0;
    }
    // A brief key tap nudges the heading. A held key still gives full lock.
    // Unwind quickly before ramping up the opposite direction.
    const ratio=Math.min(Math.abs(v.speed)/s.max,1);
    const unwind=turn*v.steer<0 ? Math.min(h,Math.abs(v.steer)/10) : 0;
    if(unwind)v.steer=approach(v.steer,0,10*unwind);
    const steeringRate=turn===0 ? 8 : 5.2-2.4*ratio;
    v.steer=approach(v.steer,turn,steeringRate*(h-unwind));
    const topSpeed=v.nitro?s.max*1.65:s.max;
    const goal=throttle*(throttle<0?4.5:topSpeed);
    const acceleration=v.nitro?s.acceleration*2:s.acceleration;
    const rate=throttle===0 ? 6.2 : v.speed*goal<0 ? 14 : acceleration;
    v.speed=approach(v.speed,goal,rate*h);
    const travel=v.speed*h;
    if(!travel)continue;
    const oldX=v.x,oldZ=v.z,oldYaw=v.yaw;
    const speed=Math.abs(v.speed);
    const lock=v.steer*(.35+.65*Math.abs(v.steer));
    const radius=s.turning+.1*speed+s.stability*speed*speed;
    v.yaw+=travel*lock/radius;
    v.x-=Math.sin(v.yaw)*travel;v.z-=Math.cos(v.yaw)*travel;
    let reason=collision(v,vehicles);
    if(reason==="boundary" && followBoundary(v,oldX,oldZ,oldYaw,travel))reason=collision(v,vehicles);
    if(reason==="fixture" && throttle*v.speed>=0 && slideAlongFixture(v,vehicles,oldX,oldZ,oldYaw,travel))reason=null;
    if(!reason){
      v.distance+=Math.sign(travel)*Math.hypot(v.x-oldX,v.z-oldZ);
      if(v.height>0)v.supportHeight=supportBelow(v,vehicles,v.height);
      v.blocked=null;
    }else{
      v.x=oldX;v.z=oldZ;v.yaw=oldYaw;v.speed=0;
      v.blocked=throttle?reason:null;
    }
  }
}
