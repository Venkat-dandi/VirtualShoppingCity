import test from "node:test";
import assert from "node:assert/strict";
import {parkPoint,floorY,padAt,pads,park,trampolineRise} from "./trampoline.js";
import {mallStoreAt} from "./mallStores.js";

function world({x,z}){
  return parkPoint(x,z);
}

test("all park beds launch repeatedly, consume one boost and stay below the ceiling",()=>{
  for(const [i,local] of pads.entries()){
    const p=world(local),c={jump:false};
    assert.equal(padAt(p),i);
    const launches=[];
    let v=0;
    let pressed=false;
    for(let f=0;f<480;f++){
      if(!pressed && v<0 && p.y<floorY+1.7){c.jump=true;pressed=true;}
      const impulse=trampolineRise(p,v,c);
      if(impulse!==null){
        v=impulse;
        launches.push(c.trampolineLanding.boost);
        assert.equal(c.trampolineLanding.pad,i);
      }
      v-=9.81/60;
      p.y=Math.max(floorY+.81,p.y+v/60);
      assert.ok(p.y+1.02<floorY+10);
    }
    assert.deepEqual(launches.slice(0,3),[false,true,false]);
  }
});

test("the entrance, gaps, lower level and street retain regular jump controls",()=>{
  assert.equal(mallStoreAt(park.x-park.sin,6.91,park.z-park.cos),park);
  const c={jump:true,boostTime:.1};
  for(const p of [world({x:0,z:-1}),world({x:0,z:-18}),{...world(pads[0]),y:.91},{x:0,y:.91,z:8}]){
    assert.equal(trampolineRise(p,0,c),null);
    assert.equal(c.jump,true);
    assert.equal(c.boostTime,0);
  }
});
