import test from "node:test";
import assert from "node:assert/strict";
import {products} from "./catalog.js";
import {merchantFor} from "./assortment.js";
import {mallProduct,mallStores,mallStoreAt} from "./mallStores.js";
import {rideEscalator,deck} from "./mallAccess.js";
import {containPlayer} from "./playerBounds.js";

test("both storeys map every counter to an inspectable cart product",()=>{
  assert.equal(mallStores.length,32);
  assert.equal(mallStores.filter(s=>s.kind==="food").length,6);
  for(const shop of mallStores){
    const y=.91+6*shop.level;
    const at=(u,v)=>[shop.x+u*shop.cos+v*shop.sin,y,shop.z-u*shop.sin+v*shop.cos];
    assert.equal(mallStoreAt(...at(0,-1)),shop);
    assert.equal(mallStoreAt(...at(0,2.5)),null);
    if(["washroom","trampoline","bowling"].includes(shop.kind))assert.equal(mallProduct(...at(0,-1)),null);
    else assert.equal(shop.displays.length,3);
    for(const {x,z,id} of shop.displays){
      assert.ok(products[id] && merchantFor[id],id);
      assert.equal(mallProduct(...at(x,z+1.1)),id);
    }
  }
  assert.equal(mallStoreAt(-33,.91,0),null);
});

test("automatic rides clear the side rails at both landings",()=>{
  for(const dir of [1,-1]){
    const p={x:100-dir*16,z:110-6.5*dir};
    p.y=deck(p.z-110)+.81;
    let v={x:0,y:0,z:0};
    const b={translation:()=>p,linvel:()=>v,setLinvel:next=>{v=next;}};
    for(let i=0;i<400 && rideEscalator(b,{});i++){
      p.z+=v.z/60;p.y+=v.y/60;
    }
    assert.ok((p.z-110)*dir>7.4);
    assert.ok(Math.abs(p.y-(dir>0?6.91:.91))<.02);
  }
});

test("walkers cross the east opening both ways and stay on the plaza",()=>{
  for(const dir of [1,-1]){
    let p={x:42-dir,y:.91,z:110}, v={x:dir*6,y:0,z:0};
    const body={translation:()=>p,linvel:()=>v,setTranslation:next=>{p=next;},setLinvel:next=>{v=next;}};
    for(let i=0;i<20;i++){p.x+=v.x/60;containPlayer(body,{});}
    assert.ok((p.x-42)*dir>.9);
    p={x:144.99,y:20,z:100};v={x:9,y:0,z:1};
    containPlayer(body,{});
    assert.ok(p.x<144.75 && p.x>144);
    assert.equal(v.x,0);
  }
});
