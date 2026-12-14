import test from 'node:test'
import assert from 'node:assert/strict'
import { activeRig, expedition, finishes, ownsRig, selectOrUnlockRig } from '../src/career.js'
import { newCrawlState, stepCrawl } from '../src/crawl.js'
import { gates, path } from '../src/crawl-track.js'
import { wrangler } from '../src/rig-catalog.js'
import { createRig } from '../src/rigs.js'
import { drive, surface } from '../src/trip.js'

test('the Wrangler is a free choice for new and existing trips', () => {
  const p = expedition()
  assert.equal(activeRig(p).id, 'sprinter')
  assert.equal(ownsRig(p, 'wrangler'), true)
  // A pre-Wrangler garage can already contain purchased vehicles and fitted gear.
  p.career.ownedRigs = ['sprinter', 'tacoma']
  p.career.gear = ['tires']
  assert.equal(ownsRig(p, 'wrangler'), true)
  assert.equal(selectOrUnlockRig(p, 'wrangler'), true)
  assert.equal(selectOrUnlockRig(p, 'wrangler'), true)
  assert.equal(p.career.credits, 0)
  assert.deepEqual(p.career.ownedRigs, ['sprinter', 'tacoma', 'wrangler'])
  const next = expedition(JSON.parse(JSON.stringify(p)))
  assert.equal(activeRig(next), wrangler)
  assert.deepEqual(next.career.gear, ['tires'])
  assert.equal(selectOrUnlockRig(next, 'sprinter'), true)
  const practice = expedition(next, true)
  assert.equal(selectOrUnlockRig(practice, 'wrangler'), false)
  practice.career.rig = wrangler.id
  assert.equal(activeRig(practice), wrangler)
  assert.equal(activeRig(next).id, 'sprinter')
})

test('Wrangler traction applies off pavement and stays out of stock races', () => {
  const run = (rig, x, mode = {}) => {
    const p = expedition()
    Object.assign(p, { s: 620, x }, mode)
    p.career.rig = rig
    if (rig === 'wrangler' && (p.date || p.lastLight)) {
      p.career.gear = ['tires']
      assert.equal(selectOrUnlockRig(p, 'wrangler'), false)
      assert.equal(activeRig(p).id, 'sprinter')
    }
    assert.equal(surface(p), x > 4.76 ? 'sand' : 'dirt')
    drive(p, { forward: true }, 0.01)
    return p.speed
  }
  for (const x of [2, 5]) {
    assert.ok(run('wrangler', x) > run('sprinter', x))
    for (const mode of [{ date: '2026-12-14' }, { lastLight: true }]) {
      assert.equal(run('wrangler', x, mode), run('sprinter', x, mode))
    }
  }
})

test('steering pivots and axle travel match the crawler contact patches', () => {
  const jeep = createRig('wrangler')
  const { halfWheelbase: z, halfTrack: x } = newCrawlState(false, 'wrangler').chassis
  const radius = jeep.wheelRadius
  assert.equal(radius, 0.508)
  const pivots = jeep.wheels.map((wheel) => wheel.parent)
  assert.deepEqual(
    pivots.map((p) => p.position.toArray()),
    [
      [-x, radius, -z],
      [x, radius, -z],
      [-x, radius, z],
      [x, radius, z],
    ],
  )
  assert.equal(jeep.frontWheels.length, 2)
  assert.equal(jeep.frontWheels[0], pivots[0])
  assert.equal(jeep.frontWheels[1], pivots[1])
  jeep.articulate([1, -1, 0, 0], 0, 0, 0)
  assert.ok(pivots[0].position.y > radius && pivots[0].position.y < radius + 0.1)
  assert.ok(pivots[1].position.y < radius && pivots[1].position.y > radius - 0.2)
  assert.equal(pivots[2].position.y, radius)
  assert.equal(pivots[3].position.y, radius)
  function visibleMeshes() {
    let count = 0
    jeep.group.traverseVisible((obj) => {
      if (obj.isMesh) count++
    })
    return count
  }
  const stock = visibleMeshes()
  jeep.applyUpgrades(['tires', 'board', 'lock'])
  assert.ok(visibleMeshes() > stock)
  assert.ok(jeep.wheelRadius > radius)
  for (const p of pivots) assert.equal(p.position.y, jeep.wheelRadius)
  jeep.applyUpgrades([])
  assert.equal(visibleMeshes(), stock)
  assert.equal(jeep.wheelRadius, radius)
  const finish = finishes[1].colors
  jeep.repaint(finish)
  const paint = new Set()
  jeep.group.traverseVisible((obj) => {
    if (obj.isMesh) paint.add('#' + obj.material.color.getHexString())
  })
  assert.ok(paint.has(finish[2]))
  assert.ok(paint.has(finish[4]))
})

test('the Wrangler can clear all ten rock gates with either tire setup', () => {
  for (const tires of [false, true]) {
    const st = newCrawlState(tires, 'wrangler')
    for (let i = 0; i < 12000 && !st.finished; i++) {
      const error = Math.atan2(path(st.s + 5) - st.x, 5) - st.angle
      stepCrawl(st, { forward: true, left: error < -0.06, right: error > 0.06 }, 0.01)
    }
    assert.equal(st.finished, true)
    assert.equal(st.hits, gates.length)
    assert.ok(st.integrity > 15)
  }
})
