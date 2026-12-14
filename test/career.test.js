import test from 'node:test'
import assert from 'node:assert/strict'
import {expedition,reward,goals,purchase,forecast,knowsShrimp} from '../src/career.js'
import {fireStep,newPitch,comfort} from '../src/camping.js'
import {drive} from '../src/trip.js'

test('trip objectives pay once and purchases survive a new outing',()=>{
  const first=expedition()
  assert.equal(first.career.xp,0)
  assert.equal(knowsShrimp(first),false)
  reward(first,'cook',{quality:75})
  reward(first,'cook',{quality:85})
  assert.equal(knowsShrimp(first),true)
  assert.equal(first.career.credits,2)
  assert.equal(purchase(first,'board'),false)
  assert.equal(purchase(first,'pan'),true)
  assert.equal(purchase(first,'pan'),false)
  assert.equal(first.career.credits,0)
  first.stop=4;first.finished=true
  reward(first,'arrival')
  const next=expedition(first)
  assert.equal(next.outing,2)
  assert.deepEqual(next.career.gear,['pan'])
  assert.equal(next.missions.length,0)
  assert.notEqual(goals(next)[0].text,goals(first)[0].text)
  assert.notDeepEqual(forecast(next),forecast(expedition()))
})
test('free play never changes the trip or spends gear credits',()=>{
  const p=expedition();p.career.credits=9
  const practice=expedition(p,true)
  assert.equal(purchase(practice,'pan'),false)
  reward(practice,'ride',{turns:3,score:800})
  assert.equal(p.career.bestRide,0)
  assert.equal(p.career.credits,9)
  assert.equal(practice.career.credits,9)
})
test('choosing dawn changes the forecast and enables the morning goal',()=>{
  const p=expedition(),early=forecast(p,true)
  assert.ok(early.wind<forecast(p).wind)
  p.day++;p.clock=390
  assert.deepEqual(forecast(p),early)
  reward(p,'ride',{turns:3,score:350})
  assert.ok(p.missions.includes('dawn'))
  assert.ok(p.missions.includes('ride'))
  assert.equal(purchase(p,'board'),true)
  assert.equal(forecast(p).board,true)
})
test('protective gear affects the actual road hazards',()=>{
  const p=expedition();p.s=2850;p.stop=3;p.speed=10
  const fitted=structuredClone(p)
  fitted.career.gear=['tires','lock']
  assert.equal(drive(p,{},.01),'theft')
  assert.equal(drive(fitted,{},.01),undefined)
  for(const trip of [p,fitted]){trip.s=980;drive(trip,{},.01)}
  assert.ok(fitted.wear<p.wear)
})
test('the kettle can boil on every coastal wind setting with attention',()=>{
  for(const wind of [2,7,12,16]){
    const q=Object.assign(newPitch(wind,0,1,false),{level:50,heat:.29,fuel:.85})
    for(let i=0;i<2700;i++)if(fireStep(q,.01,q.heat<.58,q.fuel<.2))break
    assert.ok(q.boil>=9)
    assert.equal(comfort(q),100)
    assert.ok(q.wood>=0)
  }
  const ignored=newPitch(12,0,1,false)
  for(let i=0;i<260;i++)fireStep(ignored,.1,false,false)
  assert.equal(comfort(ignored),0)
})
