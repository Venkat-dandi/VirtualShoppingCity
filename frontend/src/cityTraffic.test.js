import test from "node:test";
import assert from "node:assert/strict";
import {advanceTraffic, createTraffic} from "./cityTraffic.js";

test("each traffic circuit stays continuous and keeps time across frame rates",()=>{
  const peers=new Map();
  const units=createTraffic(163).filter((v,i,all)=>all.findIndex(u=>u.route===v.route)===i);
  for(const unit of units){
    const fleet=[unit];
    for(let step=0;step<1800;step++){
      const {x,z}=unit;
      advanceTraffic(fleet,1/30,{y:10},peers);
      assert.ok(Math.hypot(unit.x-x,unit.z-z)<=unit.route.cruise/30+.001);
      assert.ok(Math.abs(Math.hypot(unit.dx,unit.dz)-1)<1e-6);
    }
    const late=createTraffic(223).find(v=>v.route===unit.route);
    assert.ok(Math.hypot(unit.x-late.x,unit.z-late.z)<1e-5);
  }
});

test("traffic slows for a stopped player vehicle and resumes when the road clears",()=>{
  const unit=createTraffic(0)[0], peers=new Map();
  const player={y:1, riding:true, vehicles:[{kind:"car",x:unit.x+13,z:unit.z,yaw:-Math.PI/2}]};
  const fleet=[unit];
  for(let i=0;i<600;i++)advanceTraffic(fleet,1/60,player,peers);
  const stopped=unit.x;
  assert.ok(unit.pace<.001 && stopped<player.vehicles[0].x-3.69);
  player.vehicles=[];
  for(let i=0;i<180;i++)advanceTraffic(fleet,1/60,player,peers);
  assert.ok(unit.x>stopped+5);
});
