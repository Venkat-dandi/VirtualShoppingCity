// Metres from the foul line. The head pin is 60 ft down the lane.
import R from "@dimforge/rapier3d-compat";

const length=18.29, radius=.108, fps=30, substeps=4;
let loading;
// R3F usually already owns this instance. Initializing twice would invalidate
// pointers in the running mall physics world.
function ensurePhysics(){
  if(!loading){
    try{R.version();loading=Promise.resolve();}
    catch{loading=R.init();}
  }
  return loading;
}

export function pinPosition(n){
  const row=n<2?0:n<4?1:n<7?2:3;
  return [(n-1-row*(row+1)/2-row/2)*.3048,.19,-length-row*.3048*Math.sqrt(.75)];
}

function pinBody(world,n){
  const body=world.createRigidBody(R.RigidBodyDesc.dynamic()
    .setTranslation(...pinPosition(n)).setCcdEnabled(true)
    .setAngularDamping(.55).setLinearDamping(.22).setSleeping(true));
  // Flat foot, heavy belly and light neck/head give the pin a low pivot.
  for(const [shape,y,mass] of [
    [R.ColliderDesc.cylinder(.032,.027),-.158,.38],
    [R.ColliderDesc.ball(.0605),-.084,.81],
    [R.ColliderDesc.capsule(.065,.026),.044,.19],
    [R.ColliderDesc.ball(.032),.158,.18]
  ]){
    world.createCollider(shape.setTranslation(0,y,0).setMass(mass)
      .setFriction(.38).setRestitution(.42),body);
  }
  return body;
}

const round=x=>Math.round(x*1000)/1000 || 0;
function pose(body){
  const p=body.translation(),q=body.rotation();
  return p.y<-.45 || Math.abs(p.x)>.94 || p.z< -20.4 ? null :
    [p.x,p.y,p.z,q.x,q.y,q.z,q.w].map(round);
}
function upright(body){
  const p=body.translation(),q=body.rotation();
  return Math.abs(p.x)<.55 && p.z> -19.44 && p.z< -17.6 &&
    p.y>.16 && q.x*q.x+q.z*q.z<.055;
}
function bounded(v,max,defaultValue=0,min=-max){
  return Number.isFinite(v)?Math.max(min,Math.min(max,v)):defaultValue;
}

// One isolated world per accepted delivery, replayed as transforms. The
// authority steps it synchronously so clients never have to integrate a shot.
export async function resolveShot(rack,shot){
  await ensurePhysics();
  const world=new R.World({x:0,y:-9.81,z:0});
  try{
    world.timestep=1/(fps*substeps);
    const start=bounded(shot.start,.45),aim=bounded(shot.aim,1);
    const speed=6.3+bounded(shot.power,1,.65,0)*4.4;
    const spin=bounded(shot.spin,1),mass=bounded(shot.weight,14,12,10)*.453592;
    const lane=R.ColliderDesc.cuboid(.55,.1,10.72).setTranslation(0,-.1,-8.72);
    world.createCollider(lane.setFriction(.23).setRestitution(.12));
    const ball=world.createRigidBody(R.RigidBodyDesc.dynamic().setCcdEnabled(true)
      .setTranslation(start,radius,0).setLinvel(speed*(aim-start)/length,0,-speed)
      .setAngvel({x:-speed/radius,y:spin*9,z:-speed*(aim-start)/length/radius}));
    const shell=world.createCollider(R.ColliderDesc.ball(radius).setMass(mass)
      .setFriction(.12).setRestitution(.24),ball);
    const pins=Array.from({length:10},(_,i)=>rack.includes(i+1)?pinBody(world,i+1):null);
    const frames=[];
    let gutter=false,impact=null,doneAt=null;
    for(let tick=0;tick<=5*fps*substeps;tick++){
      const t=tick*world.timestep,p=ball.translation();
      if(tick%substeps===0){
        frames.push([pose(ball),...pins.map(pin=>pin?pose(pin):null)]);
        if(doneAt!==null && t>doneAt+.55 && pins.every(pin=>{
          if(!pin || pin.translation().y<-.45)return true;
          const v=pin.linvel(),a=pin.angvel();
          return Math.hypot(v.x,v.y,v.z)<.08 && Math.hypot(a.x,a.y,a.z)<.3;
        }))break;
      }
      if(impact===null && pins.some(pin=>pin && !pin.isSleeping()))impact=t;
      if(doneAt===null && (p.z< -19.45 || p.y<-.15 || t>length/speed+.55))doneAt=t;
      // A late hook as the coverstock finds grip at the end of the oil
      // pattern. Stop steering at the deck so the ball deflects on contact.
      if(p.z> -length+.18 || (gutter && p.z> -19.45)){
        const v=ball.linvel(),side=Math.sign(p.x);
        if(gutter || (!shot.bumpers && Math.abs(p.x)>.55)){
          if(!gutter){
            gutter=true;
            shell.setSensor(true);
          }
          ball.setTranslation({x:side*.68,y:.035,z:p.z},true);
          ball.setLinvel({x:0,y:0,z:-speed},true);
        }else if(shot.bumpers && Math.abs(p.x)>.51 && side*v.x>0){
          ball.setLinvel({...v,x:-v.x*.8},true);
        }else if(spin && p.z< -8){
          ball.applyImpulse({x:mass*spin*1.12*world.timestep,y:0,z:0},true);
        }
      }
      world.step();
    }
    const standing=rack.filter(n=>upright(pins[n-1]));
    return {standing,frames,gutter,impact:round(impact??length/speed)};
  }finally{world.free();}
}
