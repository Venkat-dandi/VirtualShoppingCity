import test from "node:test";
import assert from "node:assert/strict";
import RAPIER from "@dimforge/rapier3d-compat";
import { cityBounds } from "./cityExpansion.js";
import { containPlayer, playerRadius, playerSpawn } from "./playerBounds.js";

await RAPIER.init();

function physics(t) {
  const world = new RAPIER.World({x:0,y:-9.81,z:0});
  t.after(() => world.free());
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().lockRotations().setCcdEnabled(true));
  world.createCollider(RAPIER.ColliderDesc.capsule(.55,playerRadius),body);
  return {world,body};
}

test("sprinting diagonally above the perimeter keeps the capsule inside every corner", t => {
  const {world,body} = physics(t);
  for (const x of [cityBounds.minX,cityBounds.maxX]) for (const z of [cityBounds.minZ,cityBounds.maxZ]) {
    const dx = Math.sign(x), dz = Math.sign(z);
    const movement = {x:1200*dx,z:1200*dz};
    body.setTranslation({x:x-dx,y:150,z:z-dz},true);
    body.setLinvel({...movement,y:50},true);
    world.step();
    assert.equal(containPlayer(body,movement),false);
    const p = body.translation();
    assert.ok(Math.abs(p.x-x)>=playerRadius && Math.abs(p.z-z)>=playerRadius);
    assert.ok((x-p.x)*dx>0 && (z-p.z)*dz>0 && p.y>150);
    assert.deepEqual(movement,{x:0,z:0});
    assert.ok(body.linvel().y>49);
  }
});

test("edge correction preserves motion parallel to the edge or back toward the city", t => {
  const {body} = physics(t);
  body.setTranslation({x:cityBounds.minX-1,y:25,z:0},true);
  body.setLinvel({x:10,y:12,z:16},true);
  const movement = {x:10,z:16};
  containPlayer(body,movement);
  assert.deepEqual({...body.linvel()},{x:10,y:12,z:16});
  assert.deepEqual(movement,{x:10,z:16});
});

test("a rider can dismount and walk across the gateway and park, and slide along the outer edge",t=>{
  const {body}=physics(t);
  const movement={x:6,z:3};
  for(const x of [41,42,47,55,92,130]){
    body.setTranslation({x,y:.92,z:10},true);
    containPlayer(body,movement);
    assert.equal(body.translation().x,x);
  }
  body.setTranslation({x:135,y:18,z:10},true);
  body.setLinvel({x:6,y:2,z:3},true);
  containPlayer(body,movement);
  assert.ok(body.translation().x<134-playerRadius);
  assert.deepEqual({...body.linvel()},{x:0,y:2,z:3});
});

test("fall recovery restores the street spawn and clears motion", t => {
  const {body} = physics(t);
  body.setTranslation({x:52,y:-100,z:-138},true);
  body.setLinvel({x:3,y:-60,z:16},true);
  const movement = {x:3,z:16};
  assert.equal(containPlayer(body,movement),true);
  assert.deepEqual(Object.values(body.translation()),playerSpawn.map(Math.fround));
  assert.deepEqual({...body.linvel()},{x:0,y:0,z:0});
  assert.deepEqual(movement,{x:0,z:0});
});

test("a fast descending capsule lands on a thin roof and walks along it", t => {
  const {world,body} = physics(t);
  const roof = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,7,0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(4,.05,3),roof);
  body.setTranslation({x:0,y:16,z:0},true);
  body.setLinvel({x:0,y:-700,z:0},true);
  for (let i=0;i<30;i++) world.step();
  assert.ok(Math.abs(body.translation().y-(7.05+.55+playerRadius))<.03);
  for (let i=0;i<12;i++) {
    body.setLinvel({x:8,y:body.linvel().y,z:0},true);
    world.step();
  }
  assert.ok(body.translation().x>1.4 && body.translation().y>7.8);
});
