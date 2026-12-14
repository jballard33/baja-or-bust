import test from 'node:test'
import assert from 'node:assert/strict'
import { fleet, vehicleGeometry } from '../src/traffic-models.js'
import { trafficFlow } from '../src/traffic.js'
import { expedition, goals, reward } from '../src/career.js'
import { angle } from '../src/route.js'
import { herd } from '../src/wildlife.js'

test('traffic bodies have two axles, separate glass and working lamps at the nose', () => {
  const shapes = new Set()
  for (const id of Object.keys(fleet)) {
    const { body, glass, lamps, wheel, nose, axles, radius } = vehicleGeometry(id)
    for (const mesh of [body, glass, lamps, wheel]) {
      mesh.computeBoundingBox()
      assert.ok(mesh.attributes.position.count > 0)
      assert.equal(mesh.attributes.color.count, mesh.attributes.position.count)
      assert.ok(mesh.attributes.position.array.every(Number.isFinite))
    }
    assert.ok(lamps.boundingBox.max.z >= nose)
    assert.ok(axles[1] - axles[0] > 2 && axles[1] < nose)
    assert.ok(Math.abs(wheel.boundingBox.max.y - radius) < 0.005)
    shapes.add(nose)
  }
  assert.ok(shapes.size >= 4)
})

test('regional traffic, pauses and travel between modes keep the road consistent', () => {
  const flow = trafficFlow()
  const p = expedition()
  for (const [s, type] of [
    [-1140, 'sedan'],
    [-780, 'colectivo'],
    [-430, 'vocho'],
    [1516, 'pickup'],
  ]) {
    p.s = s
    const cars = flow.update(p, 0.03)
    assert.equal(new Set(cars.map((c) => c.id)).size, cars.length)
    const first = cars[0]
    assert.equal(flow.greet(s), type)
    assert.equal(flow.greet(s), undefined)
    const atRest = structuredClone(cars)
    flow.update(p, 0)
    assert.equal(first.s, atRest[0].s)
    assert.equal(first.reply, 0)
    flow.update(p, 0.1)
    assert.ok(first.s < atRest[0].s && first.travel > 0)
    assert.ok(first.reply > 0)
  }
  p.s = herd[0].s - 4
  flow.update(p, 0.03)
  assert.equal(flow.greet(p.s), 'cow')
  for (const excluded of [{ date: '2026-12-14' }, { practice: true }, { lastLight: true }, { finished: true }]) {
    assert.deepEqual(flow.update({ ...p, ...excluded }, 0.1), [])
    assert.equal(flow.greet(p.s), undefined)
  }
})

test('traffic gives both stamp lanes room to pass and stays in order', () => {
  for (const x of [-2, 2]) {
    const p = { ...expedition(), x, speed: 28 }
    const flow = trafficFlow()
    let passes = 0
    const dt = 1 / 30
    while (p.s < 4610) {
      const cars = flow.update(p, dt)
      for (const [i, car] of cars.entries()) {
        if (i) assert.ok(car.s - cars[i - 1].s >= 9.99)
        if (Math.abs(car.s - p.s) < 2) {
          const clearance = Math.abs(car.x - x) * Math.cos(angle(car.s))
          assert.ok(clearance > 2.28, `Insufficient clearance at ${p.s}: ${clearance}`)
          passes++
        }
      }
      p.s += p.speed * dt
    }
    assert.ok(passes > 60)
  }
})

test('Road friends counts distinct replies, awards one credit once and respects save boundaries', () => {
  const oldSave = expedition()
  delete oldSave.friends
  for (const p of [expedition(oldSave, true), { ...oldSave, date: '2026-12-14' }]) {
    const before = structuredClone(p)
    assert.equal(reward(p, 'honk', { reply: 'pickup' }), '')
    assert.deepEqual(p, before)
  }
  const hello = (p, reply) => reward(p, 'honk', { reply })
  assert.equal(hello(oldSave, 'unknown'), '')
  hello(oldSave, 'pickup')
  assert.equal(hello(oldSave, 'pickup'), '')
  hello(oldSave, 'colectivo')
  assert.equal(oldSave.career.credits, 0)
  const resumed = JSON.parse(JSON.stringify(oldSave))
  assert.match(hello(resumed, 'cow'), /Road friends/)
  assert.ok(goals(resumed).find((g) => g.id === 'neighbors').done)
  assert.equal(hello(resumed, 'sedan'), '')
  assert.equal(resumed.career.credits, 1)
  assert.equal(resumed.career.xp, 45)
  const next = expedition(resumed)
  assert.equal(next.career.credits, 1)
  assert.equal(goals(next).find((g) => g.id === 'neighbors').done, false)
})
