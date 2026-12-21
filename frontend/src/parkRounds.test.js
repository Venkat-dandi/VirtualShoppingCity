import test from "node:test";
import assert from "node:assert/strict";
import {parkPoint,parkStep,trampolineRise,pads,padAt} from "./trampoline.js";
import {playCourt,platform,foamTargets,ledges,course} from "./parkRounds.js";

function court(zone,p={}){
  const g={zone,time:2,landed:1.9,x:pads[0].x,y:0,z:pads[0].z,pad:0,...p};
  playCourt(g,"use",false,false);
  assert.equal(g.phase,"playing");
  return g;
}
function tick(g,dt,values={},action=null,land=false,ground=false){
  g.time+=dt;
  Object.assign(g,values);
  playCourt(g,action,land,ground);
}
function retry(g){
  assert.equal(g.phase,"result");
  const best=g.best;
  tick(g,.1,{},"retry");
  assert.equal(g.phase,"playing");
  assert.equal(g.best,best);
  assert.equal(g.score,0);
  tick(g,.1,{},"cancel");
  assert.equal(g.phase,"idle");
  assert.equal(g.ball,null);
  assert.equal(g.warning,null);
}
test("seam is deterministic and an early press never boosts or repeats a rebound",()=>{
  const c={jump:true},p=parkPoint(0,pads[0].z,1);
  assert.equal(padAt(p),2);
  for(let i=0;i<20;i++)assert.equal(trampolineRise(p,-2,c),null);
  const contact=parkPoint(0,pads[0].z,.018);
  assert.ok(trampolineRise(contact,-11,c)>0);
  assert.equal(c.trampolineLanding.boost,false);
  assert.equal(trampolineRise(contact,-11,c),null);
  const v={x:0,z:0};
  c.parkGame={};c.parkAction="boost";
  parkStep({translation:()=>parkPoint(0,1),setTranslation(){}},v,0,c);
  assert.equal(c.parkGame,null);
  assert.equal(c.parkAction,null);
});
test("the marked route visits all 16 beds one neighbor at a time",()=>{
  const g=court("free"),seen=new Set();
  for(let i=0;i<16;i++){
    const previous=pads[g.target];
    seen.add(g.target);
    tick(g,1.45,{pad:g.target},null,true);
    const next=pads[g.target];
    assert.equal(next.type,"flat");
    assert.equal(next.zone,"free");
    assert.ok(Math.hypot(next.x-previous.x,next.z-previous.z)<2.71);
  }
  assert.equal(seen.size,16);
  assert.equal(g.target,0);
  assert.equal(g.combo,16);
});
test("chain pays a completed spin only on the correct bed and breaks on pads and misses",()=>{
  const g=court("free");
  tick(g,.1,{rise:3,y:1},"trick");
  assert.equal(g.score,0);
  tick(g,.6,{},null,true);
  assert.equal(g.score,35);
  assert.equal(g.target,1);
  tick(g,1,{pad:1},null,true);
  assert.equal(g.combo,2);
  tick(g,1,{},null,true);
  assert.equal(g.combo,0);
  tick(g,1,{pad:g.target},null,true);
  tick(g,1,{pad:-1},null,false,true);
  assert.equal(g.combo,0);
  tick(g,30);retry(g);
});
test("dunk has one scoring window per pickup and loose balls clear on exit",()=>{
  const g=court("dunk",{x:-13.5,z:-6.4});
  tick(g,.15,{y:.75,z:-14.5},"use");
  tick(g,.08,{y:1.05});
  assert.equal(g.score,1);
  for(let i=0;i<12;i++)tick(g,.09,{},"use");
  assert.equal(g.score,1);
  tick(g,20);retry(g);
  tick(g,.1,{zone:""});
  assert.equal(g.ball,null);
});
test("three airbag targets score once after launch and absorb missed jumps",()=>{
  for(const p of [...foamTargets,{x:10.5,z:-15.7,points:0}]){
    const g=court("foam",{x:13.5,z:-7.3});
    tick(g,.1,{},null,true);
    tick(g,1,{x:p.x,z:p.z},null,false,true);
    tick(g,.1,{x:11.5,z:-11.4},null,false,true);
    assert.equal(g.score,p.points);retry(g);
  }
});
test("ledge heights catch descent only, both different ledges required",()=>{
  const g=court("wall",{platform:-1});
  for(const i of [0,0,1]){
    Object.assign(g,ledges[i]);
    assert.equal(platform(g,1),null);
    assert.equal(platform(g,-6),ledges[i].y);
    tick(g,.2);
    assert.equal(g.score,i+1);
  }
  retry(g);
});
test("ninja checkpoints enforce order, charge a fall and require the final bounce",()=>{
  const g=court("ninja",{platform:0});
  tick(g,.2,{warp:null,platform:3});
  assert.equal(g.step,0);
  tick(g,.1,{platform:1});
  tick(g,.1,{platform:-1},null,false,true);
  tick(g,.2,{},null,false,true);
  assert.equal(g.warp,course[1]);
  assert.equal(g.penalty,2);
  tick(g,.1,{warp:null,platform:2});
  tick(g,.2,{platform:3});
  assert.equal(g.phase,"playing");
  tick(g,.3,{platform:-1},null,true);
  tick(g,1,{platform:3});
  assert.ok(g.score>4);
  retry(g);
});
test("dodgeball rewards lane accuracy and evasion, resets shots mid-flight",()=>{
  const g=court("dodge",{x:10.8,z:-25});
  tick(g,.1,{},"use");
  tick(g,.4);
  assert.equal(g.score,10);
  tick(g,1.6);assert.ok(g.warning);
  tick(g,1,{x:16.2});assert.ok(g.returnBall);
  tick(g,.4);assert.equal(g.score,13);
  tick(g,2);
  tick(g,1.4);assert.equal(g.score,8);
  tick(g,20);retry(g);
  tick(g,.1,{},"use");tick(g,.1,{},"use");
  assert.ok(g.shot);
  tick(g,.1,{zone:""});
  assert.equal(g.shot,null);
  assert.equal(g.returnBall,null);
  assert.equal(g.ball,null);
});

test("personal records survive module reload and a shorter run cannot overwrite a best",async t=>{
  const data=new Map();
  const old=globalThis.window;
  t.after(()=>{if(old===undefined)delete globalThis.window;else globalThis.window=old;});
  globalThis.window={localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}};
  const {playCourt:start}=await import("./parkRounds.js?first");
  const first={time:0,zone:"free",pad:0};
  start(first,"use",true,false);
  first.pad=first.target;
  first.time=1;
  start(first,null,true,false);
  first.time=31;
  start(first,null,false,false);
  const {playCourt:reopen}=await import("./parkRounds.js?reload");
  const second={time:0,zone:"free",pad:0};
  reopen(second,"use",true,false);
  assert.equal(second.best,first.score);
  second.time=31;
  reopen(second,null,false,false);
  assert.equal(second.score,10);
  assert.equal(second.best,first.score);
});

test("walking into the exit clears the active round, pending inputs and rebound state",()=>{
  let p=parkPoint(-13.5,-6.4);
  const body={translation:()=>p,setTranslation(next){p=next;}},v={x:0,z:0},c={parkAction:"use"};
  assert.ok(parkStep(body,v,-6,c)>0);
  assert.ok(c.parkGame.ball);
  p=parkPoint(-8,-6.4);
  parkStep(body,v,-2,c);
  assert.equal(c.parkGame.ball,null);
  assert.equal(c.parkGame.phase,"idle");
  c.parkAction="use";
  p=parkPoint(0,-.3);
  assert.equal(parkStep(body,v,0,c),0);
  assert.ok(p.y<10);
  assert.equal(c.parkGame,null);
  assert.equal(c.parkAction,null);
  assert.equal(c.boostTime,0);
  p=parkPoint(0,-.9);
  parkStep(body,v,0,c);
  assert.equal(c.parkGame.bounces,0);
});
