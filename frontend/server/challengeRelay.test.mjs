import {test} from "node:test";
import assert from "node:assert/strict";
import {createChallenges} from "./challengeRelay.mjs";

test("park boards share six independent best scores and rank ninja by lowest time",()=>{
  let time=0;
  const request=createChallenges(()=>time);
  const host=request({venue:"park",action:"create",name:"A"});
  const guest=request({venue:"park",action:"join",code:host.code,name:"B"});
  const poll=(p,zone,score)=>request({venue:"park",action:"poll",code:p.code,token:p.token,zone,score});
  for(const zone of ["free","dunk","foam","wall","ninja","dodge"]){
    poll(host,zone,2);poll(host,zone,1);
    assert.equal(poll(guest).players[0].scores[zone],zone==="ninja"?1:2);
  }
  assert.ok(request({action:"join",venue:"bow",code:host.code}).error);
  assert.ok(poll(guest,"bow",10).error);
  assert.ok(poll(guest,"dunk",Infinity).error);
  assert.ok(poll({...guest,token:"missing"}).error);
  time+=91000;
  assert.ok(poll(host).error);
});
test("archery board keeps the best round and drops departing entrants",()=>{
  const request=createChallenges();
  const {token,code}=request({venue:"bow",action:"create"});
  const guest=request({venue:"bow",action:"join",code});
  for(const score of [60,42])request({venue:"bow",action:"poll",code,token,zone:"bow",score});
  const {players}=request({venue:"bow",action:"poll",code,token:guest.token});
  assert.equal(players[0].scores.bow,60);
  assert.equal(players[1].you,true);
  request({venue:"bow",action:"leave",code,token});
  assert.equal(request({venue:"bow",action:"poll",code,token:guest.token}).players.length,1);
});
