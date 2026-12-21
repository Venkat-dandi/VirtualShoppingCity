import test from "node:test";
import assert from "node:assert/strict";
import {counterAt} from "./arcades.js";
import {products} from "./catalog.js";
import {merchantFor} from "./assortment.js";
import {containPlayer} from "./playerBounds.js";
import {createVehicles,stepVehicle} from "./vehicles.js";
import {insideWestMarket,westMarket,westStalls,counterSpacing} from "./westMarket.js";

test("walkers and both vehicles cross the western gateway in either direction",()=>{
  const body={p:{x:0,y:1,z:10},translation(){return this.p;},linvel(){return {x:-6,y:0,z:0};},
    setTranslation(p){this.p=p;},setLinvel(){}};
  for(let x=-32;x>=-90;x-=.2){
    body.p.x=x;
    containPlayer(body,{x:-6,z:0});
    assert.equal(body.p.x,x);
  }
  for(const v of createVehicles()){
    Object.assign(v,{x:-30,z:10,yaw:Math.PI/2});
    for(let i=0;i<600 && v.x>-83;i++)stepVehicle(v,{throttle:1},1/60);
    assert.ok(v.x<=-83,v.kind+" enters");
    Object.assign(v,{yaw:-Math.PI/2,speed:0});
    for(let i=0;i<600 && v.x<-30;i++)stepVehicle(v,{throttle:1},1/60);
    assert.ok(v.x>=-30,v.kind+" leaves");
  }
  body.p={x:westMarket.minX-.7,y:12,z:10};
  containPlayer(body,{x:-6,z:0});
  assert.ok(insideWestMarket(body.p.x,10,.26));
});

test("every plaza display resolves to the labeled item and merchant from the shopping aisle",()=>{
  const ids=new Set();
  for(const shop of westStalls){
    for(const [i,id] of shop.items.entries()){
      const x=shop.x+(i-1)*counterSpacing;
      assert.deepEqual(counterAt(x,shop.z+2.8*shop.facing),{id,name:shop.name});
      assert.ok(products[id]);
      assert.equal(merchantFor[id].name,shop.name);
      assert.equal(counterAt(x,shop.z-2.8*shop.facing),null);
      ids.add(id);
    }
  }
  assert.equal(ids.size,12);
});
