const key="market-street.trampoline.v1";
let records={};
try{
  const saved=JSON.parse(globalThis.window?.localStorage?.getItem(key)||"{}");
  for(const [id,value] of Object.entries(saved))if(Number.isFinite(value) && value>0)records[id]=value;
}catch{/* session only */}
const startLabel={free:"Chain beds · 30s",dunk:"Take ball · 20s",foam:"Launch for points",
  wall:"Reach both ledges",ninja:"Start timed course",dodge:"Take ball · 20s"};
// Continuous circuit through the 4 × 4 field. Every step is one adjacent bed.
const ring=[0,1,2,3,7,11,15,14,13,12,8,9,10,6,5,4];
export const hoop={x:-13.5,y:3.05,z:-15.6};
export const launcher={x:13.5,y:3,z:-32};
export const foamEdge=-9.9;
export const foamTargets=[{x:11.5,z:-11.4,points:10},{x:13.5,z:-13,points:25},{x:15.5,z:-14.7,points:50}];

export const ledges=[
  {x:-15,z:-32,y:1.7,w:2.8,d:2.5,color:"#79ffd4"},
  {x:-12,z:-32,y:3.25,w:2.8,d:2.5,color:"#ffe56b"}
];
export const course=[
  {x:-6,z:-23,y:.19,w:3,d:2.9,color:"#8bf4f2"},
  {x:-6,z:-28.8,y:.42,w:3.2,d:3.1,color:"#bca0ff"},
  {x:-1.55,z:-29,y:.72,w:5.9,d:1.27,color:"#f883cf"},
  {x:5,z:-23,y:.95,w:4,d:3,color:"#ffdc5e"}
];
export const dodgeTargets=[10.8,13.5,16.2].map((x,i)=>({x,y:i===1?3.95:1.75,z:launcher.z}));

function note(g,text,type,seconds=.85){
  g.notice=text;g.until=g.time+seconds;
  if(type)g.sound={type};
}
function reset(g){
  Object.assign(g,{warning:null,returnBall:null,mask:0,step:0,penalty:0,attempt:-1,held:false,
    launchTime:-10,floorSince:null,release:0});
  Object.assign(g,{phase:"idle",score:0,combo:0,best:records[g.zone]||0,progress:"",prompt:"",
    seconds:null,target:-1,ball:null,shot:null,spin:null,armed:false,until:0,pitHit:null,warp:null});
}
function finish(g,label,type="finish"){
  g.warning=g.returnBall=null;
  g.phase="result";g.prompt="";g.ball=null;g.shot=null;g.spin=null;g.target=-1;
  g.progress=label;
  if(g.zone==="ninja"? !g.best || g.score<g.best : g.score>g.best){
    g.best=records[g.zone]=g.score;
    g.progress+=" · New best!";
    try{globalThis.window?.localStorage?.setItem(key,JSON.stringify(records));}catch{/* session only */}
  }
  note(g,label,type);
}
function begin(g){
  reset(g);g.phase="playing";g.start=g.time;
  if(g.zone==="free")g.target=ring.includes(g.pad)?g.pad:0;
  if(g.zone==="dunk"){
    if(g.z<=-9.5)g.warp={x:hoop.x,z:-6.4};
    g.held=true;
  }
  if(g.zone==="wall" && g.platform<0)g.progress="Steer onto both shelves";
  if(g.zone==="ninja")g.warp=course[0];
  if(g.zone==="wall" && g.platform>=0)g.warp={x:-13.5,z:-26.8};
  if(g.zone==="dodge"){g.target=0;g.nextThrow=g.time+2;}
  if(g.zone==="foam"){
    if(g.z<=foamEdge)g.warp={x:13.5,z:-7.3};
    else g.armed=g.pad>=0 && g.time-g.landed<2;
  }
}
function chain(g,action,land,ground){
  g.progress="Land on the lit bed";
  if(action==="trick" && !g.spin && g.y>.23 && g.rise>1)g.spin={start:g.time};
  if(!land && !ground)return;
  if(land && g.pad===g.target){
    const trick=g.spin && g.time-g.spin.start>=.43;
    const points=10*Math.min(5,++g.combo)+(trick?25:0);
    g.score+=points;
    g.target=ring[(ring.indexOf(g.target)+1)%ring.length];
    note(g,(trick?"Spin! ":"")+"+"+points,"checkpoint");
  }else{
    if(g.combo)note(g,"Chain broken","miss");
    g.combo=0;
  }
  g.spin=null;
}
function dunk(g,action){
  if(g.shot){
    const t=(g.time-g.shot.time)/.7;
    if(t<1){
      const k=Math.min(1,t*2);
      g.ball={x:g.shot.x+(hoop.x-g.shot.x)*k,z:g.shot.z+(hoop.z-g.shot.z)*k,
        y:g.shot.y+(hoop.y-g.shot.y)*k+Math.sin(Math.PI*k)*.44-Math.max(0,t-.5)*4};
      g.progress="Return to the striped bed";return;
    }
    g.shot=g.ball=null;
  }
  if(!g.held){
    g.progress="Back to the front bed";
    if(g.z> -9.5){g.prompt="Take ball";if(action==="use")g.held=true;}
    return;
  }
  g.ball={x:g.x+.29,y:g.y+1.23,z:Math.max(hoop.z-.33,g.z-.24)};
  g.progress="Bounce down the runway";
  if(Math.hypot(g.z-hoop.z,g.x-hoop.x)<2.16){
    g.prompt="Dunk";
    if(action==="use")g.attempt=g.time;
    if(g.time-g.attempt<.24 && g.y>.94 && g.time-g.landed<2){
      g.shot={...g.ball,time:g.time};g.held=false;g.score++;
      note(g,"Slam! +1","dunk");
    }
  }
}
function foam(g,land,ground,action){
  g.progress=g.armed?"Aim for a circle":"Bounce on the launch bed";
  if(land)g.armed=true;
  if(ground && g.z<=foamEdge){
    g.pitHit=g.time;
    if(!g.armed){
      g.prompt="Climb out";
      if(action==="use")begin(g);
      return;
    }
    const hit=foamTargets.find(t=>Math.hypot(t.x-g.x,t.z-g.z)<=1);
    g.score=hit?.points??0;
    finish(g,hit?"Soft landing +"+g.score:"Outside the rings","foam");
  }else if(ground)g.armed=false;
}

const over=(g,p)=>Math.abs(g.x-p.x)<p.w/2+.055 && Math.abs(g.z-p.z)<p.d/2+.055;

// One-way platforms over the existing solid gallery. Catch a descending capsule
// crossing a top face, or step up a short riser. Never pin horizontal movement.
export function platform(g,rise){
  const wall=g.zone==="wall";
  const index=(wall?ledges:course).findIndex(p=>over(g,p));
  g.platform=-1;
  if(index<0 || rise>.1)return null;
  const p=(wall?ledges:course)[index];
  const step=Math.max(wall || index===3 ? .09 : .38,-rise/60+.015);
  if(g.y<p.y-step || g.y>p.y+.035)return null;
  g.platform=index;
  return p.y;
}
function climb(g){
  const i=g.platform;
  g.progress=g.score===0?"Steer onto the mint or gold shelf":g.mask===1?"Reach the high gold shelf":"Reach the low mint shelf";
  if(g.warp || i<0 || (g.mask & (1<<i)))return;
  g.mask|=1<<i;
  if(++g.score===2)finish(g,"Both ledges reached");
  else note(g,"Ledge secured","checkpoint");
}
function ninja(g,land,ground){
  g.seconds=g.time-g.start+g.penalty;
  if(g.warp)return;
  if(g.platform===g.step+1 && (g.step<2 || g.time-g.launchTime<2)){
    g.step++;
    if(g.step===3){
      g.score=g.seconds=Math.round(g.seconds*100)/100;
      finish(g,"Finish · "+g.seconds+"s");return;
    }
    note(g,"Checkpoint "+g.step,"checkpoint");
  }
  if(land && g.step===2)g.launchTime=g.time;
  g.progress=["1 / Space + forward to the violet step","2 / Cross the pink beam","3 / Bounce to the yellow finish"][g.step];
  // A brief grace period lets a walking player step off a platform to jump.
  if(!ground || g.platform>=0){g.floorSince=null;return;}
  g.floorSince??=g.time;
  if(g.time-g.floorSince>.15){
    g.penalty+=2;g.warp=course[g.step];g.floorSince=null;g.launchTime=-10;
    note(g,"Fall · +2s","miss");
  }
}
function dodge(g,action){
  const target=dodgeTargets[g.target];
  const aligned=Math.abs(g.x-target.x)<.88;
  g.progress=aligned?"On target · Throw!":g.x<target.x?"Move right to line up":"Move left to line up";
  if(g.time>=g.release && !g.shot){
    g.prompt="Throw";
    g.ball={x:g.x,y:g.y+1.24,z:Math.max(target.z+.35,g.z-.21)};
    if(action==="use")g.shot={...g.ball,time:g.time,aligned};
  }
  if(g.shot){
    const s=g.shot,t=Math.min(1,(g.time-s.time)/.37);
    g.ball={x:s.aligned?s.x+(target.x-s.x)*t:s.x,z:s.z+(target.z-s.z)*t,y:s.y+(target.y-s.y)*t+Math.sin(t*Math.PI)*.4};
    if(t>=1){
      if(s.aligned){
        g.score+=10;g.target=(g.target+2)%3;
        note(g,"Target +10","checkpoint");
      }else note(g,"Line up with the light","miss");
      g.shot=g.ball=null;g.release=g.time+.38;
    }
  }
  if(g.time>=g.nextThrow){
    g.warning={x:g.x,z:g.z,radius:1.1};
    g.nextThrow=g.time+3.1;g.incoming=g.time+1.28;
    note(g,"Return! Move off the ring","warning",1.22);
  }
  if(g.warning){
    const w=g.warning,t=1-(g.incoming-g.time)/.65;
    if(t>=0)g.returnBall={x:launcher.x+(w.x-launcher.x)*t,z:launcher.z+(w.z-launcher.z)*t,y:launcher.y+(.68-launcher.y)*t};
    if(t>=1){
      if(Math.hypot(w.x-g.x,w.z-g.z)<w.radius && g.y<1.03){
        g.score=Math.max(0,g.score-5);note(g,"Hit · −5","miss");
      }else{g.score+=3;note(g,"Dodged +3","checkpoint");}
      g.warning=g.returnBall=null;
    }
  }
}

// Called once per fixed physics step, including when no challenge is running.
export function playCourt(g,action,land,ground){
  if(g.zone!==g.lastZone || action==="cancel"){
    reset(g);g.lastZone=g.zone;
  }
  g.prompt="";
  if(!startLabel[g.zone])return;
  if(action==="retry" || (action==="use" && g.phase!=="playing")){
    begin(g);action=null;
  }
  if(g.phase==="idle"){
    g.prompt=startLabel[g.zone];
    if(g.zone==="foam" && g.z<=foamEdge && ground && g.pitHit==null){
      g.pitHit=g.time;note(g,"Soft landing","foam");
    }
    return;
  }
  if(g.phase==="result"){
    if(g.zone==="foam")g.prompt="Climb out & retry";
    return;
  }
  if(["free","dunk","dodge"].includes(g.zone)){
    g.seconds=Math.max(0,(g.zone==="free"?30:20)-(g.time-g.start));
    if(!g.seconds){
      const unit=g.zone==="dunk"?"basket":"point";
      finish(g,g.score+" "+unit+(g.score===1?"":"s"));return;
    }
  }
  if(g.zone==="free")chain(g,action,land,ground);
  if(g.zone==="dunk")dunk(g,action);
  if(g.zone==="foam")foam(g,land,ground,action);
  if(g.zone==="wall")climb(g);
  if(g.zone==="ninja")ninja(g,land,ground);
  if(g.zone==="dodge")dodge(g,action);
}
