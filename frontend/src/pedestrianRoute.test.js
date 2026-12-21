import assert from "node:assert/strict";
import test from "node:test";
import { advancePedestrian, createPedestrianState, pedestrianRoutes } from "./pedestrianRoute.js";
import { blocks, northLamps, northTrees, avenues, crossStreets, avenueHalfWidth, streetHalfWidth, northEntrance } from "./cityExpansion.js";
import { cityBuildings } from "./cityBuildings.js";

test("pedestrian reaches both endpoints, pauses, turns in place, and repeats", () => {
  const state = createPedestrianState();
  const changes = [];
  const dt = 1/60;
  for (let tick = 0; tick < 900; tick++) {
    const {phase, x, heading} = state;
    advancePedestrian(state, dt);
    assert.equal(state.z, 4.65);
    assert.ok(state.x >= 2 && state.x <= 8);
    assert.ok(Math.abs(x - state.x) <= 1.351 * dt);
    assert.ok(Math.abs(state.heading - heading) < 0.1);
    if (state.phase !== "walk") {
      assert.equal(state.speed, 0);
      assert.equal(state.x, state.direction === 1 ? 8 : 2);
    }
    if (phase !== state.phase) changes.push(state.phase);
  }
  assert.deepEqual(changes, ["pause","turn","walk","pause","turn","walk"]);
});

test("equal simulated durations give equal poses across frame rates", () => {
  const simulate = hz => {
    const state = createPedestrianState();
    for (let tick = 0; tick < 13.5 * hz; tick++) advancePedestrian(state, 1 / hz);
    return state;
  };
  const slow = simulate(24), fast = simulate(120);
  for (const key of ["x","heading","speed"]) assert.ok(Math.abs(slow[key]-fast[key]) < 1e-9);
  assert.equal(slow.phase, fast.phase);
});

test("yields before a shopper in its lane and resumes when they step aside", () => {
  const state = createPedestrianState();
  const player = {x: 5, z: 4.65};
  for (let tick = 0; tick < 300; tick++) advancePedestrian(state, 1/60, player);
  assert.equal(state.speed, 0);
  assert.ok(player.x - state.x > 0.7);
  const stoppedAt = state.x;
  advancePedestrian(state, 1/60, player);
  assert.equal(state.x, stoppedAt);
  player.z += 1.5;
  for (let tick = 0; tick < 60; tick++) advancePedestrian(state, 1/60, player);
  assert.ok(state.x > stoppedAt + 0.8);
});

test("invalid time leaves the pose intact and long interruptions cannot jump a leg", () => {
  const state = createPedestrianState();
  for (const dt of [NaN, -1, Infinity, 0]) advancePedestrian(state, dt);
  assert.deepEqual(state, createPedestrianState());
  advancePedestrian(state, 60);
  assert.ok(state.x > 2 && state.x < 2.2);
});

test("all routes remain clear of fixtures, entrances and other walkers over a full cycle", () => {
  const states = pedestrianRoutes.map(createPedestrianState);
  assert.equal(states.length, 8);
  assert.equal(new Set(pedestrianRoutes.map(route => route.id)).size, 8);
  assert.equal(new Set(pedestrianRoutes.map(route => route.speed)).size, 8);
  // Conservative outer bounds of curbside furniture including the tree crowns.
  const shopDoors = [[-10,3], [0,3], [10,3], [-5,17], [5,17]];
  const northFurnitureEdge = 4.99;
  const southFurnitureEdge = 15.01;
  const radius = .29;
  const duration = Math.max(...states.map(state => state.legTime * 2));
  const northernFootprints = [...cityBuildings, ...blocks.filter(plot => plot.activity)];
  for (let i = 0; i < Math.ceil(60 * duration); i++) {
    for (const state of states) {
      advancePedestrian(state, 1/60);
      assert.ok(Math.hypot(state.x-26, state.z-1) > 1.66 + radius);
      assert.ok(state.z < northFurnitureEdge - radius || state.z > southFurnitureEdge + radius);
      for (const [x,z] of shopDoors) {
        assert.ok(Math.abs(state.x - x) > 1.3 || Math.abs(state.z - z) > 3);
      }
      if (state.z < northEntrance) {
        for (const x of avenues) assert.ok(Math.abs(state.x - x) > avenueHalfWidth + radius);
        for (const z of crossStreets) assert.ok(Math.abs(state.z - z) > streetHalfWidth + radius);
        for (const plot of northernFootprints) {
          assert.ok(Math.abs(state.x - plot.x) > plot.width/2 + .1 + radius ||
            Math.abs(state.z - plot.z) > plot.depth/2 + .1 + radius);
        }
        for (const [x,z] of northTrees) assert.ok(Math.hypot(state.x-x,state.z-z) > 1.15 + radius);
        for (const [x,z] of northLamps) assert.ok(Math.hypot(state.x-x,state.z-z) > .15 + radius);
      }
    }
    for (let a = 0; a < states.length; a++) {
      for (let b = a+1; b < states.length; b++) {
        assert.ok(Math.hypot(states[a].x - states[b].x, states[a].z - states[b].z) > 2 * radius);
      }
    }
  }
});

test("each walker yields on both legs and resumes when the shopper steps aside", () => {
  for (const route of pedestrianRoutes) {
    for (const direction of [-1, 1]) {
      const state = createPedestrianState(route);
      for (let i = 0; i < 1800; i++) {
        if (state.direction === direction && state.phase === "walk" &&
            Math.hypot(state.x-route.from[0], state.z-route.from[1]) > 2 &&
            Math.hypot(state.x-route.to[0], state.z-route.to[1]) > 2) break;
        advancePedestrian(state, 1/60);
      }
      assert.equal(state.direction, direction);
      const player = {x: state.x + direction*state.unitX, z: state.z + direction*state.unitZ};
      for (let i = 0; i < 90; i++) advancePedestrian(state, 1/60, player);
      assert.equal(state.speed, 0);
      assert.ok(Math.hypot(player.x - state.x, player.z - state.z) > .65);
      player.z += 1.8;
      for (let i = 0; i < 60; i++) advancePedestrian(state, 1/60, player);
      assert.ok(state.speed > .7);
    }
  }
});
