import test from "node:test";
import assert from "node:assert/strict";
import {makeSports, stepSports, hoopsLaunch} from "./pulseSports.js";

function advance(g, ticks, input = []) {
  for (let i = 0; i < ticks; i++) stepSports(g, input, 1/60);
}
function start(kind, mode) {
  const g = makeSports(kind, mode);
  advance(g, 180);
  assert.equal(g.countdown, 0);
  assert.equal(g.time, 0);
  return g;
}

test("Hockey counts goals once, ignores replays and plays to seven", () => {
  const g = start("hockey", "friends");
  const other = start("hockey", "friends");
  for (let fire = 1; fire <= 7; fire++) {
    advance(g, 120, [{fire}, {x: 1}]);
    assert.deepEqual(g.scores, [fire, 0]);
    assert.equal(g.done, fire === 7);
  }
  assert.equal(g.winner, 0);
  advance(g, 180, [{fire: 8}]);
  assert.deepEqual(g.scores, [7,0]);
  assert.deepEqual(other, start("hockey", "friends"));
});

test("Hockey practice continues after seven and recovers lost or stopped pucks", () => {
  const g = makeSports("hockey", "practice");
  for (let fire=1; fire<=9; fire++) advance(g, 100, [{fire}]);
  assert.deepEqual(g.scores,[9,0]);
  assert.ok(!g.done);
  g.serve = -1;
  advance(g, 60);
  assert.equal(g.serve, 0);
  g.puck.z = 3;
  advance(g, 1);
  assert.equal(g.puck.z, .76);
  assert.deepEqual(g.scores,[9,0]);
});

test("End rails reject edge shots and own goals belong to the other player", () => {
  const g = start("hockey","friends");
  Object.assign(g.puck, {z: 1.47, x: .24, vz: 6.6});
  advance(g, 1);
  assert.ok(g.puck.vz < 0);
  Object.assign(g.puck, {z: 1.47, x: .1, vz: 6.6});
  advance(g, 12);
  assert.deepEqual(g.scores, [0,1]);
  assert.equal(g.serve, 1);
});

test("A fast puck banks, hits a defender and cannot tunnel", () => {
  const g = start("hockey","friends");
  Object.assign(g.puck,{x:.72, z:.35, vx:5, vz:-2});
  advance(g,1);
  assert.ok(g.puck.vx<0 && g.puck.vz<0);
  Object.assign(g.puck,{x:0,z:-1,vx:0,vz:-6.6});
  advance(g,1,[{}, {z:-1}]);
  assert.ok(g.puck.vz > 0 && g.puck.vz <= 6.6);
  assert.equal(g.event,"hit");
});

test("Paddle serves are legal on either side and cannot be replaced by a fire input mid-play", () => {
  const g = start("hockey", "friends");
  advance(g, 7, [{z:-1}]);
  assert.equal(g.serve,-1);
  assert.ok(g.puck.vz < -5);
  advance(g, 1, [{fire:1,aim:1}]);
  assert.equal(g.puck.vx,0);
  Object.assign(g.puck,{x:0,z:1.54,vz:3});
  advance(g,60);
  assert.equal(g.serve,1);
  advance(g,7,[{},{z:-1}]);
  assert.ok(g.puck.vz > 5);
});

test("Mirrored controls respect half, speed and pointer limits", () => {
  const g = start("hockey","friends");
  const move = [{x:1,z:-1}, {tx:4,tz:-2.79}];
  advance(g,1,move);
  for (const [i,m] of g.paddles.entries()) assert.ok(Math.hypot(m.x, Math.abs(m.z)-1.21) <= (i?6.6:3.1)/60+1e-8);
  advance(g,60,move);
  for (const [i,m] of g.paddles.entries()) {
    assert.ok(Math.abs(m.x - (i ? -.69 : .69)) < 1e-8);
    assert.equal(m.z, i ? -.11 : .11);
  }
});

test("CPU reacts on a delay with bounded movement", () => {
  const g = start("hockey","cpu");
  advance(g,1);
  g.puck.x=.56;
  advance(g,6);
  assert.equal(g.paddles[1].x,0);
  advance(g,5);
  assert.ok(g.paddles[1].x>0 && g.paddles[1].x<1.72*5/60);
});

test("Practice supports repeatable swishes, rim-outs, banks and misses", () => {
  const g = makeSports("hoops","practice");
  let fire=0;
  function shot(aim,power) {
    const input=[{fire:++fire,aim,power}];
    const events = new Set();
    for(let n=0;n<200;n++) {
      advance(g,1,input);
      events.add(g.event);
    }
    assert.equal(g.balls[0],null);
    return [...events];
  }
  assert.deepEqual(shot(0,.6),["shot","basket","return"]);
  assert.deepEqual(shot(0,.50),["shot","rim","return"]);
  assert.deepEqual(shot(0,.75),["shot","board","basket","return"]);
  assert.deepEqual(shot(.7,.6),["shot","return"]);
  assert.deepEqual(g.scores,[4,0]);
  advance(g,3000);
  assert.ok(!g.done);
});

test("An upward pass and an already-scored descending ball cannot score", () => {
  const g = makeSports("hoops","practice");
  g.balls[0]={...hoopsLaunch(), y:2.49,z:-1.45,vz:0,vy:3};
  advance(g,1);
  assert.equal(g.scores[0],0);
  Object.assign(g.balls[0],{y:2.51,vy:-3,scored:true});
  advance(g,1);
  assert.equal(g.scores[0],0);
});

test("Two stations shoot independently and late releases resolve after the buzzer", () => {
  const g = start("hoops","friends");
  advance(g,2699,[{fire:1,aim:1,power:.6},{fire:1,aim:0,power:.6}]);
  assert.deepEqual(g.scores,[0,2]);
  advance(g,1,[{fire:2,aim:0,power:.6}]);
  assert.equal(g.remaining,0);
  assert.ok(!g.done);
  advance(g,200,[{}, {fire:2,aim:0,power:.6}]);
  assert.ok(g.done);
  assert.deepEqual(g.scores,[2,2]);
  assert.equal(g.winner,-1);
  const solo=start("hoops","solo");
  advance(solo,2700,[{fire:1,aim:0,power:.6}]);
  assert.equal(solo.winner,0);
  assert.equal(solo.done,true);
});
