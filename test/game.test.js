import test from 'node:test'
import assert from 'node:assert/strict'
import { newTrip, drive, dailyGates, advance, duration, park, surface } from '../src/trip.js'
import { angle, stops, ground } from '../src/route.js'
import { encode, decode, ghostAt, record, proGhost, ghostDelta } from '../src/ghost.js'

test('the trip reaches every stop and resolves road hazards without losing distance', () => {
  const p = newTrip()
  const visits = [],
    events = []
  for (let tick = 0; tick < 45000 && !p.finished; tick++) {
    const result = drive(p, { forward: true }, 0.01)
    assert.ok(Number.isFinite(ground(p.s, p.x)) && Math.abs(p.x) <= 5.91)
    if (!result) continue
    events.push(result)
    if (result === 'stop' || result === 'finish') {
      assert.equal(p.speed, 0)
      visits.push(p.s)
      if (!p.finished) {
        p.atStop = false
        p.x = 2
        p.stop++
      }
    }
    if (result === 'theft') p.solved.push('theft')
    if (result === 'empty') p.fuel = 40
    if (['empty', 'flat', 'theft', 'night'].includes(result)) park(p)
  }
  assert.deepEqual(
    visits,
    stops.map((place) => place.s),
  )
  assert.equal(events.filter((e) => e === 'theft').length, 1)
  assert.ok(events.includes('flat'))
})
test('brakes stop the van, steering moves it, reverse respects the start', () => {
  const p = newTrip()
  for (let i = 0; i < 180; i++) drive(p, { forward: true }, 0.01)
  const lateral = p.x
  for (let i = 0; i < 35; i++) drive(p, { left: true }, 0.01)
  assert.ok(p.x < lateral)
  for (let i = 0; i < 130; i++) drive(p, { brake: true }, 0.01)
  assert.equal(p.speed, 0)
  for (let i = 0; i < 650; i++) drive(p, { back: true }, 0.01)
  assert.equal(p.s, 0)
})
test('all gates are reproducible and scored exactly once', () => {
  const p = newTrip('2026-12-13'),
    gates = dailyGates(p.date)
  assert.deepEqual(gates, dailyGates(p.date))
  assert.notDeepEqual(gates, dailyGates('2026-12-14'))
  gates.forEach(({ s, lane }, i) => {
    Object.assign(p, { s: s - 0.01, speed: 12, heading: angle(s), x: i % 2 ? -lane : lane })
    assert.equal(drive(p, {}, 0.01, gates), i % 2 ? 'miss' : 'hit')
    assert.equal(drive(p, {}, 0.01, gates), undefined)
  })
  assert.equal(p.hits, 5)
  assert.equal(p.penalty, 8)
  p.s = 649.99
  assert.equal(drive(p, {}, 0.01, gates), 'finish')
  assert.equal(p.fuel, 100)
})
test('clock and resource limits', () => {
  const p = newTrip()
  p.clock = 1199
  assert.ok(advance(p, 2))
  assert.equal(p.clock, 421)
  assert.equal(p.day, 2)
  assert.equal(p.energy, 100)
  p.fuel = 0.0001
  p.speed = 13
  assert.equal(drive(p, {}, 0.01), 'empty')
  p.s = 980
  assert.equal(surface(p), 'dirt')
  p.x = -5
  assert.equal(surface(p), 'sand')
  assert.equal(duration(59.999), '1:00.00')
})
test('the shared ghost follows the original run within the encoding tolerance', () => {
  const list = []
  for (let i = 0; i < 100; i++) record(list, { elapsed: i * 0.25, s: 6.52 * i, x: Math.sin(i) * 4 })
  const points = decode(encode(list))
  assert.equal(points.length, list.length)
  for (let i = 0; i < points.length; i++) {
    assert.ok(Math.abs(list[i].s - points[i].s) < 0.17)
    assert.ok(Math.abs(list[i].x - points[i].x) <= 0.201)
  }
  assert.ok(Math.abs(ghostAt(points, 0.125).s - 3.26) < 0.11)
  assert.equal(ghostAt(points, 30), null)
  for (const malformed of ['!', '#bad', 'a'.repeat(4000), '____']) assert.deepEqual(decode(malformed), [])
  const pro = proGhost(dailyGates('2026-12-14'), 24.5)
  assert.ok(pro.length > 90 && pro.at(-1).s === 650)
  assert.equal(decode(encode(pro)).length, pro.length)
  assert.equal(ghostDelta({ s: 120 }, { s: 105 }).state, 'ahead')
  assert.equal(ghostDelta({ s: 90 }, { s: 112 }).state, 'behind')
  assert.equal(ghostDelta({ s: 100 }, { s: 101 }).state, 'even')
})
