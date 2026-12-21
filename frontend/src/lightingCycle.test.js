import test from "node:test";
import assert from "node:assert/strict";
import { advanceLighting, createLightingClock, cycleSeconds, sampleLighting } from "./lightingCycle.js";

function simulate(clock, mode, seconds, fps = 60) {
  for (let i = 0; i < seconds * fps; i++) advanceLighting(clock, mode, 1 / fps);
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9);

test("auto traverses four lighting periods and returns to daylight", () => {
  for (const fps of [20, 60]) {
    const clock = createLightingClock();
    for (const phase of [.25, .5, .75, 1]) {
      simulate(clock, "auto", cycleSeconds / 4, fps);
      near(Math.min(Math.abs(clock.phase - phase), Math.abs(clock.phase + 1 - phase)), 0);
    }
  }
  const sample = {};
  sampleLighting(.875, sample);
  assert.deepEqual(sample, {from: 3, to: 0, blend: .5});
});

test("hold and interrupted frames preserve the current lighting", () => {
  const clock = createLightingClock();
  simulate(clock, "auto", 8);
  const before = clock.phase;
  simulate(clock, "hold", 3);
  assert.equal(clock.phase, before);
  for (const gap of [0, 6, NaN, Infinity]) advanceLighting(clock, "auto", gap);
  assert.equal(clock.phase, before);
  advanceLighting(clock, "auto", .25);
  near(clock.phase, before + .25 / cycleSeconds);
});

test("interrupting a manual blend holds the visible instant and presets settle exactly", () => {
  const clock = createLightingClock();
  simulate(clock, "night", .5);
  assert.ok(clock.phase > 0 && clock.phase < .5);
  const before = clock.phase;
  simulate(clock, "hold", 2);
  assert.equal(clock.phase, before);
  for (const [mode, phase] of [["evening", .25], ["night", .5], ["day", 0]]) {
    simulate(clock, mode, 2);
    assert.equal(clock.phase, phase);
  }
});
