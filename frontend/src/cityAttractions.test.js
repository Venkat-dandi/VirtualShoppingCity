import assert from "node:assert/strict";
import test from "node:test";
import {createAttractionState, gates, notes, stepChimes, stepRace, tunes} from "./cityAttractions.js";

test("clockwork gates require a fresh entry in sequence and preserve the faster lap", () => {
  const s = createAttractionState();
  assert.match(stepRace(s,...gates[2],0),/gate 1/);
  assert.match(stepRace(s,...gates[0],0),/started/);
  assert.equal(stepRace(s,...gates[0],.5),null);
  for (const [x,z] of gates.slice(1)) stepRace(s,x,z,1);
  assert.equal(s.best,3.5);
  for (const [x,z] of gates) stepRace(s,x,z,2);
  assert.equal(s.best,3.5);
  stepRace(s,...gates[0],0);
  assert.match(stepRace(s,20,0,1),/start again/);
  assert.equal(s.nextGate,0);
  assert.equal(s.best,3.5);
});

test("chimes sound once per pad entry, recover from wrong notes and offer another tune", () => {
  const s = createAttractionState();
  const hit = index => stepChimes(s,notes[index].x,notes[index].z);
  hit(0);
  assert.equal(hit(0),null);
  hit(4);
  assert.equal(s.noteIndex,0);
  for(const index of tunes[0]) hit(index);
  assert.equal(s.tune,1);
  assert.equal(s.noteIndex,0);
  stepChimes(s,0,0);
  hit(tunes[1][0]);
  assert.equal(s.noteIndex,1);
  stepChimes(s,20,0);
  assert.equal(s.noteIndex,0);
});
