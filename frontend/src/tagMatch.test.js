import test from 'node:test'
import assert from 'node:assert/strict'
import { createTagMatch, moveTagPlayer, arenaHalf, cover } from './tagMatch.js'

function duel() {
  const m = createTagMatch()
  m.join('a', 'Amber')
  m.join('b', 'Blue')
  return m
}

test('movement uses camera yaw, normalizes diagonals, stops at cover and keeps players inside', () => {
  const p = {x:0, z:0}
  moveTagPlayer(p, {yaw:Math.PI / 2, forward:1, strafe:1}, 0.1)
  assert.ok(p.x < 0 && p.z < 0 && Math.abs(Math.hypot(p.x, p.z) - 0.66) < 1e-8)
  const q = {x:4, z:0}
  moveTagPlayer(q, {yaw:0, forward:1}, 4)
  assert.ok(q.z < -1.9 && q.z >= -2.21)
  const r = {x:0, z:0}
  moveTagPlayer(r, {yaw:0, forward:1}, 10)
  assert.ok(r.z < -17 && r.z > -arenaHalf)
})

test('fresh spawns have shields and firing removes your own shield', () => {
  const m = duel()
  m.input('a', {fire:true})
  m.step(0.05)
  const {players, shots} = m.snapshot()
  assert.equal(players[0].shield, 0)
  assert.equal(players[1].hp, 100)
  assert.equal(shots[0].hit, null)
})

test('low barrier permits line of sight and tall barrier stops the shot', () => {
  const m = duel()
  m.input('a', {strafe:1})
  m.step(0.5)
  m.input('a', {strafe:1})
  m.step(0.1)
  m.input('a', {fire:true})
  m.step(0.05)
  const beam = m.snapshot().shots[0]
  assert.ok(Math.abs(beam.tz - 6.8) < 1e-8)
  assert.equal(beam.hit, null)
})

test('both players can tag each other on the same tick', () => {
  const m = duel()
  for (let i = 0; i < 2; i++) {
    for (const id of ['a','b']) m.input(id, {fire:true})
    m.step(0.4)
  }
  for (const p of m.snapshot().players) {
    assert.equal(p.tags, 1)
    assert.equal(p.deaths, 1)
    assert.equal(p.streak, 0)
  }
})

test('fire cooldown, score, respawn, intermission and new round', () => {
  const m = duel()
  m.step(3)
  m.input('a', {fire:true})
  m.step(0.4)
  const first = m.snapshot()
  assert.equal(first.players[1].hp, 50)
  m.input('a', {fire:true})
  m.step(0.4)
  const [a,b] = m.snapshot().players
  assert.equal(a.score, 100)
  assert.equal(a.tags, 1)
  assert.equal(b.deaths, 1)
  assert.ok(b.respawn > 0)
  assert.equal(first.players[1].hp, 50)
  m.step(2)
  assert.equal(m.snapshot().players[1].hp, 100)
  assert.ok(m.snapshot().players[1].shield > 0)
  m.step(84.2)
  assert.equal(m.snapshot().phase, 'finished')
  m.step(8)
  assert.equal(m.snapshot().phase, 'playing')
  assert.equal(m.snapshot().round, 2)
  assert.equal(m.snapshot().players[0].score, 0)
  m.leave('a')
  assert.equal(m.snapshot().phase, 'waiting')
})

test('out of order messages, stale controls and malformed input cannot move players indefinitely', () => {
  const m = duel()
  m.input('a', {seq:5, forward:999, strafe:Infinity, yaw:NaN, x:77, score:88})
  m.input('a', {seq:4, forward:-1})
  m.step(3)
  const p = m.snapshot().players[0]
  assert.equal(p.x, 0)
  assert.ok(Math.abs(p.z - 12.7) < 1e-8)
  assert.equal(p.score, 0)
  assert.equal(p.seq, 5)
})

test('bots move around cover and complete a round with balanced tags and deaths', () => {
  const m = createTagMatch()
  m.join('me','You')
  m.addBots(4)
  for (let i = 0; i < 90; i++) {
    m.step(1)
    for (const {x,z} of m.snapshot().players) {
      assert.ok(Math.abs(x) < arenaHalf && Math.abs(z) < arenaHalf)
      assert.ok(cover.every(b => Math.abs(x - b.x) >= b.w / 2 || Math.abs(z - b.z) >= b.d / 2))
    }
  }
  const {players} = m.snapshot()
  const total = key => players.reduce((sum,p) => sum + p[key], 0)
  assert.ok(total('tags') > 0)
  assert.equal(total('tags'), total('deaths'))
})
