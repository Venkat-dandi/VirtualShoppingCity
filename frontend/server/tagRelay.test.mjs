import test from 'node:test'
import assert from 'node:assert/strict'
import { createTagRelay } from './tagRelay.mjs'

test('arena accepts only participant input and cleans up on leave', t => {
  const frames = []
  const relay = createTagRelay((client,event,frame) => frames.push({client,event,frame}))
  t.after(() => relay.close())
  const a = {id:'a',name:'Amber'}, b = {id:'b',name:'Blue'}
  const join = {type:'join'}
  assert.ok(relay.act(a,{type:'input',seq:1}))
  assert.equal(relay.act(a,join), null)
  assert.equal(relay.act(a,join), null)
  assert.equal(frames.at(-1).frame.players.length, 1)
  assert.equal(relay.act(b,join), null)
  assert.equal(frames.at(-1).event, 'tag')
  assert.equal(frames.at(-1).frame.phase, 'playing')
  assert.ok(relay.act(b,{type:'input',seq:NaN}))
  assert.equal(relay.act(a,{type:'input',seq:0,forward:1}), null)
  relay.disconnect(a.id)
  relay.act(b,join)
  assert.equal(frames.at(-1).frame.phase, 'waiting')
  assert.equal(relay.act(b,{type:'leave'}), null)
  assert.ok(relay.act(b,{type:'input',seq:2}))
})
