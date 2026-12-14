import test from 'node:test'
import assert from 'node:assert/strict'
import { expedition } from '../src/career.js'
import { origin, realKm, bajaCoords } from '../src/geography.js'
import { angle, elevation, ground, shore, stops } from '../src/route.js'
import { driveStamp, nextStamp, stamps } from '../src/passport.js'
import { drive, newTrip } from '../src/trip.js'
import { tripShareText } from '../src/share.js'

function cross(p, st, speed, x = st.lane) {
  Object.assign(p, { s: st.s, x, speed: speed / 3.6 })
  return driveStamp(p, st.s - 0.1)
}

test('the southbound tour starts in San Diego and the daily sprint stays in Ensenada', () => {
  const p = expedition()
  for (let i = 0; i < 80; i++) drive(p, { back: true }, 0.01)
  assert.equal(p.s, origin)
  assert.equal(p.speed, 0)
  assert.equal(realKm(p.s), 0)
  const sprint = newTrip('2026-12-13')
  assert.equal(sprint.s, 0)
  assert.deepEqual(bajaCoords(sprint.s), [-116.61699, 31.86803])
  assert.equal(nextStamp(sprint), undefined)
  assert.equal(nextStamp(expedition(p, true)), undefined)
  assert.equal(shore(origin, 1), 1)
  assert.equal(shore(-740, 1), 0)
  assert.equal(shore(3790, 1), 1)
  assert.deepEqual(
    stamps.map((st) => st.id),
    stamps
      .slice()
      .sort((a, b) => a.s - b.s)
      .map((st) => st.id),
  )
})

test('a first-time driver can earn the opening stamp, reach all five stops and finish in Cabo', () => {
  const p = expedition()
  const visits = []
  for (let i = 0; i < 42000 && !p.finished; i++) {
    const previous = p.s
    const code = drive(p, { forward: true }, 0.01)
    driveStamp(p, previous)
    assert.ok(Number.isFinite(ground(p.s, p.x)))
    if (code === 'theft') p.solved.push('theft')
    if (code === 'empty') p.fuel = 100
    if (code === 'stop' || code === 'finish') {
      visits.push(p.s)
      if (!p.finished) {
        p.atStop = false
        p.stop++
      }
    }
  }
  assert.equal(p.finished, true)
  assert.equal(p.stamps[0], 0)
  assert.ok(p.stamps.length < 5)
  assert.deepEqual(
    visits,
    stops.map((st) => st.s),
  )
})

test('the coast road has a continuous grade, consistent surface and monotonic map distance', () => {
  for (let s = origin; s <= 4610; s++) {
    assert.ok(realKm(s) >= realKm(s - 1))
    assert.ok(Math.abs(elevation(s) - elevation(s - 1)) < 0.3)
    assert.ok(Math.abs(angle(s) - angle(s - 1)) < 0.08)
    assert.equal(ground(s, 0), elevation(s))
    assert.ok(Number.isFinite(ground(s, -60) + ground(s, 120)))
  }
})

test('speed, lane, photo and streak rewards persist once per stamp and reset on the next trip', () => {
  let p = expedition()
  assert.equal(cross(p, stamps[0], 45).points, 75)
  assert.equal(cross(p, stamps[0], 45), undefined)
  assert.equal(cross(p, stamps[1], 50).miss, 'Too fast')
  assert.equal(p.chain, 0)
  assert.equal(cross(p, stamps[1], 30).points, 75)
  assert.equal(cross(p, stamps[2], 55, 2).miss, 'Wrong lane')
  assert.equal(cross(p, stamps[2], 55).points, 75)
  assert.equal(cross(p, stamps[3], 40), undefined)
  assert.equal(cross(p, stamps[3], 0).points, 150)
  assert.equal(cross(p, stamps[3], 0), undefined)
  assert.equal(cross(p, stamps[4], 43).miss, 'Too slow')
  assert.match(cross(p, stamps[4], 82).note, /2 gear credits/)
  p = JSON.parse(JSON.stringify(p))
  assert.equal(nextStamp(p), stamps[5])
  assert.equal(p.career.credits, 2)
  assert.equal(p.longestChain, 2)
  assert.match(tripShareText(p), /5 road stamps/)
  for (const st of stamps.slice(5)) {
    const result = cross(p, st, st.kind === 'photo' ? 0 : st.speed || 60)
    assert.ok(result.points > 0 && result.points <= 300)
  }
  assert.equal(p.career.credits, 2)
  assert.equal(p.stamps.length, stamps.length)
  assert.equal(nextStamp(p), undefined)
  const next = expedition(p)
  assert.deepEqual(next.stamps, [])
  assert.equal(next.chain, 0)
  assert.equal(next.career.credits, 2)
})
