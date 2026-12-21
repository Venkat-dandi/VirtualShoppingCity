import test from "node:test";
import assert from "node:assert/strict";
import {Group, Vector3} from "three";
import {RenderBranch} from "./RenderBranch.js";

test("hidden venue skips traversal, supports explicit queries and refreshes on return",()=>{
  const scene=new Group(), venue=new RenderBranch(), child=new Group();
  scene.add(venue);
  venue.add(child);
  venue.visible=false;
  child.position.x=2;
  scene.updateMatrixWorld(true);
  assert.equal(child.matrixWorld.elements[12],2);
  scene.position.x=5;
  scene.updateMatrixWorld(true);
  assert.equal(child.matrixWorld.elements[12],2);
  assert.equal(child.getWorldPosition(new Vector3()).x,7);
  scene.position.x=10;
  scene.updateMatrixWorld(true);
  venue.visible=true;
  scene.updateMatrixWorld();
  assert.equal(child.matrixWorld.elements[12],12);
});
