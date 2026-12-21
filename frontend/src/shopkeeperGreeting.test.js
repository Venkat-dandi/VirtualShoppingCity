import assert from "node:assert/strict";
import test from "node:test";
import { createGreetingState, updateGreeting } from "./shopkeeperGreeting.js";

const dt = 1 / 60;
const approach = {x: 0, z: 2.15};
const shelf = {x: 0, z: .6};

test("one complete greeting per visit, even when the shopper revisits both displays", () => {
  const state = createGreetingState();
  for (const z of [8.2, 3.5, 2.95, 2.16]) {
    assert.equal(updateGreeting(state, dt, {x: 0, z}), -1);
  }
  assert.equal(updateGreeting(state, dt, approach), 0);
  for (let i = 1; i < 120; i++) {
    assert.ok(Math.abs(updateGreeting(state, dt, shelf) - i / 120) < 1e-9);
  }
  for (let i = 0; i < 4; i++) updateGreeting(state, dt, shelf);
  for (const position of [shelf, {x: 2.25, z: .5}, {x: 0, z: 3.5}, approach]) {
    assert.equal(updateGreeting(state, dt, position), -1);
  }
  updateGreeting(state, dt, {x: 0, z: 3.61});
  assert.equal(updateGreeting(state, dt, approach), 0);
});

test("street, storefront windows, adjacent shops and the staff aisle do not trigger a wave", () => {
  const state = createGreetingState();
  for (const position of [{x: 2.25, z: 3.25}, {x: 4.6, z: 1}, {x: 10, z: 1}, {x: 0, z: -3.2}, {x: 1, z: -1.8}]) {
    assert.equal(updateGreeting(state, dt, position), -1);
  }
});

test("checkout and suspended frames preserve a single wave without skipping its animation", () => {
  const state = createGreetingState();
  assert.equal(updateGreeting(state, 0, approach), -1);
  updateGreeting(state, dt, approach);
  const before = updateGreeting(state, .2, shelf);
  for (const pausedDelta of [0, -1, NaN, Infinity]) {
    assert.equal(updateGreeting(state, pausedDelta, shelf), before);
  }
  assert.equal(updateGreeting(state, .1, null), before);
  assert.equal(updateGreeting(state, 60, shelf), before + .125);
  assert.equal(updateGreeting(state, dt, {x: 0, z: 4}), -1);
  assert.equal(updateGreeting(state, dt, approach), 0);
});
