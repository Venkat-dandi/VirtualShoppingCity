import test from "node:test";
import assert from "node:assert/strict";
import {scorecard, newMatch, deliver, fullRack} from "./bowlRules.js";

test("ten-pin cumulative totals, marks and pending bonuses",()=>{
  for(const [rolls,total] of [
    [Array(12).fill(10),300],
    [Array(10).fill([9,0]).flat(),90],
    [Array(21).fill(5),150],
    [Array(20).fill(0),0]
  ]){
    const card=scorecard(rolls);
    assert.equal(card.finished,true);
    assert.equal(card.score,total);
    assert.equal(card.frames[9].total,total);
  }
  const card=scorecard([10,10,5]);
  assert.deepEqual(card.frames.slice(0,3),[
    {marks:["X"],total:25},{marks:["X"],total:null},{marks:["5"],total:null}
  ]);
  assert.equal(scorecard([5,5]).frames[0].total,null);
  assert.deepEqual(scorecard([0,10,4]).frames[0],{marks:["–","/"],total:14});
});

test("tenth fills, marks and fresh rack rules",()=>{
  for(const [rolls,racks,marks,total] of [
    [[4,3],[10,6],["4","3"],7],
    [[4,6,10],[10,6,10],["4","/","X"],20],
    [[10,6,4],[10,10,4],["X","6","/"],20],
    [[10,10,8],[10,10,10],["X","X","8"],28],
    [[10,0,10],[10,10,10],["X","–","/"],20]
  ]){
    let m=newMatch(["A"]);
    for(let i=0;i<18;i++)m=deliver(m,fullRack);
    for(const [i,n] of rolls.entries()){
      assert.equal(m.finished,false);
      assert.equal(m.rack.length,racks[i]);
      m=deliver(m,m.rack.slice(n));
    }
    assert.ok(m.finished);
    assert.deepEqual(scorecard(m.players[0].rolls).frames[9],{marks,total});
  }
});

test("two players alternate frames through strikes, opens and fills",()=>{
  let m=newMatch(["One","Two"]);
  for(let i=0;i<10;i++){
    for(let j=0;j<(i===9?3:1);j++){
      assert.equal(m.turn,0);
      m=deliver(m,[]);
    }
    assert.equal(m.turn,1);
    m=deliver(m,[7]);
    assert.deepEqual(m.rack,[7]);
    assert.equal(m.turn,1);
    m=deliver(m,[7]);
  }
  assert.equal(m.finished,true);
  assert.deepEqual(m.players.map(p=>scorecard(p.rolls).score),[300,90]);
  assert.throws(()=>deliver(m,[]));
  assert.equal(newMatch(m.players.map(p=>p.name)).seq,0);
});
