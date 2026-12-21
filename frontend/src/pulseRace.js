export const carColors=["#1ce6d2","#ff5845","#ffb926","#4083ff","#da71ff","#aeef55"];
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const gates=[[12.5,0,0],[0,-12.25,-Math.PI/2],[-12.5,0,-Math.PI],[0,12.25,Math.PI/2]];
const angle=c=>Math.atan2(c.z/12.25,c.x/13);
export function makeRace(mode,colors,open=false){
  if(open && mode!=="friends")colors=Array.from({length:6},(_,i)=>(colors[0]+i)%6);
  return {kind:"race",mode,open,countdown:mode==="solo"?0:3,time:0,done:false,seq:0,order:[],cars:colors.map((color,i)=>({
    color,hits:0,kx:0,kz:0,x:-1.3-2.45*Math.floor(i/2),z:colors.length===1?12.25:11.05+2.4*(i%2),
    yaw:Math.PI/2,...(open?spawn(i,colors.length):{}),speed:0,lap:0,next:0,start:0,reset:0,delay:0,manual:0,position:i+1
  }))};
}
function spawn(i,n){
  const a=2*Math.PI*i/n;
  return {x:10*Math.sin(a),z:10*Math.cos(a),yaw:-a};
}
// Bots alternate between crossing the floor and pursuing a moving opponent.
function bot(g,c,i){
  const t=g.time+i*2, target=g.cars[(i+1+Math.floor(t/4)%5)%6];
  const x=t%4<2?target.x:11*Math.sin(t*.6+i);
  const z=t%4<2?target.z:11*Math.cos(t*.6+i);
  const err=wrap(Math.atan2(x-c.x,c.z-z)-c.yaw);
  return {x:clamp(err*2,-1,1),z:Math.abs(err)>1.3||c.speed>9?0:-1};
}
function cue(g,event){g.event=event;g.seq++}
// Project a circular bumper against the straight edges and corner arcs of each barrier.
function barrier(g,c){
  const dx=c.x-clamp(c.x,-11,11),dz=c.z-clamp(c.z,-10.5,10.5);
  const d=Math.hypot(dx,dz),depth=5.15-d;
  if(depth>=0)return;
  c.kx=c.kz=0;
  c.x+=dx*depth/d;c.z+=dz*depth/d;
  if(depth*c.speed*(dx*Math.sin(c.yaw)-dz*Math.cos(c.yaw))<0){
    if(Math.abs(c.speed)>4)cue(g,"bump");
    c.speed*=-.23;
  }
}
function progress(g,c,x,z){
  if(g.open)return;
  const gate=c.next;
  const crossed=[
    x>8&&z>0&&c.z<=0,z<-8&&x>0&&c.x<=0,
    x< -8&&z<0&&c.z>=0,z>8&&x<0&&c.x>=0
  ];
  if(!crossed[gate])return;
  c.next=(gate+1)%4;
  if(gate!==3){cue(g,"check");return}
  c.lap++;c.last=g.time-c.start;c.start=g.time;
  c.best=Math.min(c.best??Infinity,c.last);
  cue(g,"lap");
  if(g.mode==="friends" && c.lap===3){
    c.finish=g.time;g.order.push(g.cars.indexOf(c));g.deadline??=g.time+18;
  }
}
function drive(g,c,u,dt){
  if(c.finish)return;
  if(c.delay>0){c.delay=Math.max(0,c.delay-dt);return}
  if(u.reset>c.reset){
    c.reset=u.reset;
    const [x,z,yaw]=gates[(c.next+3)%4];
    Object.assign(c,{x:x+Math.sin(yaw),z:z-Math.cos(yaw),yaw,...(g.open?spawn(g.cars.indexOf(c),g.cars.length):{}),kx:0,kz:0,speed:0,delay:1.25,manual:0,wrong:false});
    return;
  }
  const x=c.x,z=c.z,steer=u.x||0,gas=-(u.z||0);
  c.speed=clamp(c.speed+gas*(gas*c.speed<0?18:9)*dt,-5,13);
  if(!gas)c.speed*=Math.exp(-2.4*dt);
  c.manual=steer?.7:Math.max(0,c.manual-dt);
  const a=angle(c),ahead=a-.28;
  const turn=(1.55+.65*Math.min(1,Math.abs(c.speed)/4))*dt;
  if(!g.open && u.assist && !c.manual && gas>0){
    const desired=Math.atan2(13*Math.cos(ahead)-x,z-12.25*Math.sin(ahead));
    c.yaw+=clamp(wrap(desired-c.yaw),-turn,turn);
  }else c.yaw+=steer*turn*(c.speed<-.1?-1:1);
  c.yaw=wrap(c.yaw);
  c.x+=Math.sin(c.yaw)*c.speed*dt;c.z-=Math.cos(c.yaw)*c.speed*dt;
  c.x+=c.kx*dt;c.z+=c.kz*dt;
  c.kx*=Math.exp(-3.6*dt);c.kz*=Math.exp(-3.6*dt);
  barrier(g,c);
  c.wrong=!g.open && Math.abs(c.speed)>1 && wrap(angle(c)-a)>.0001;
  progress(g,c,x,z);
}
export function stepRace(g,inputs,dt){
  if(g.done)return;
  if(g.countdown>0){g.countdown=Math.max(0,g.countdown-dt);return}
  g.time+=dt;
  const cars=g.cars;
  cars.forEach((c,i)=>drive(g,c,g.open && g.mode!=="friends" && i?bot(g,c,i):inputs[i]||{},dt));
  for(let i=0;i<cars.length;i++)for(let j=0;j<i;j++){
    const a=cars[i],b=cars[j];
    if(a.finish||b.finish||a.delay||b.delay)continue;
    const dx=a.x-b.x,dz=a.z-b.z,d=Math.hypot(dx,dz);
    if(d>=1.7)continue;
    const nx=d?dx/d:1,nz=d?dz/d:0;
    if((a.cool||0)<=g.time && (b.cool||0)<=g.time){
      if(g.open){
        const va=a.speed*(nz*Math.cos(a.yaw)-nx*Math.sin(a.yaw));
        const vb=b.speed*(nx*Math.sin(b.yaw)-nz*Math.cos(b.yaw));
        if(va+vb>2){
          if(va>2)a.hits++;
          if(vb>2)b.hits++;
          const impulse=Math.min(13,(va+vb)*.85);
          a.kx=nx*impulse;a.kz=nz*impulse;
          b.kx=-a.kx;b.kz=-a.kz;
          a.speed*=.32;b.speed*=.32;
        }
      }
      a.speed*=.8;b.speed*=.8;a.cool=b.cool=g.time+.45;cue(g,"bump");
    }
    for(const c of [a,b]){
      const push=(c===a?1:-1)*(1.71-d)*.5,x=c.x,z=c.z;
      c.x+=nx*push;c.z+=nz*push;barrier(g,c);
      progress(g,c,x,z);
    }
  }
  if(g.open)return;
  const rank=c=>c.finish?100000-c.finish:4*c.lap+c.next+clamp(1-wrap(angle(c)+c.next*Math.PI/2)/(Math.PI/2),-.5,1);
  [...cars].sort((a,b)=>rank(b)-rank(a)).forEach((c,i)=>c.position=i+1);
  if(g.order.length===cars.length || g.time>=g.deadline){
    g.done=true;for(const c of cars)if(!c.finish)c.dnf=true;
  }
}
