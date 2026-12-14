import test from 'node:test'
import assert from 'node:assert/strict'
import { bajaCoords, stopCoords, startCoord, realKm, formatCoords } from '../src/baja-map.js'
import { stops } from '../src/route.js'
import { origin, approach } from '../src/geography.js'
import { newCrawlState, stepCrawl, crawlScore } from '../src/crawl.js'
import { gates, length, path } from '../src/crawl-track.js'
import { expedition, choosePaint, jobOffer, acceptJob, settleJob, reward } from '../src/career.js'

test('baja map coordinates match real peninsula towns from San Diego to Cabo', () => {
  const start = bajaCoords(origin)
  assert.ok(Math.abs(start[0] + 117.164) < 0.005 && Math.abs(start[1] - 32.706) < 0.005)
  const border = bajaCoords(approach[1].s)
  assert.ok(Math.abs(border[0] + 117.035) < 0.005 && Math.abs(border[1] - 32.542) < 0.005)
  assert.deepEqual(
    approach.map((a) => realKm(a.s)),
    [0, 25, 29, 38, 65, 106, 148],
  )
  assert.ok(Math.hypot(start[0] - startCoord[0], start[1] - startCoord[1]) < 0.08)
  stops.forEach((st, i) => {
    const pt = bajaCoords(st.s)
    assert.ok(
      Math.hypot(pt[0] - stopCoords[i][0], pt[1] - stopCoords[i][1]) < 0.08,
      `Stop ${st.name} coordinate mismatch`,
    )
  })
  assert.deepEqual(
    stops.map((stop) => realKm(stop.s)),
    [414, 1027, 1585, 2048, 2125],
  )
  assert.deepEqual(bajaCoords(-2000), start)
  assert.deepEqual(bajaCoords(5000), stopCoords.at(-1))
  assert.match(formatCoords(bajaCoords(3560)), /23\.\d+°N, 110\.\d+°W/)
})

test('4x4 rock-crawl physics steers over boulders, toggles 4-LO/4-HI, and clears gates', () => {
  const st = newCrawlState(true)
  assert.equal(st.lowRange, true)
  // Follow the spline centerline in 4-LO to verify the full 195m trail is traversable.
  for (let i = 0; i < 12000 && !st.finished; i++) {
    const aimAngle = Math.atan2(path(st.s + 5) - st.x, 5)
    const err = aimAngle - st.angle
    const input = {
      forward: true,
      left: err < -0.06,
      right: err > 0.06,
      back: false,
    }
    stepCrawl(st, input, 0.01)
  }
  assert.equal(st.finished, true)
  assert.equal(st.s, length)
  assert.ok(st.hits >= 7, `Expected >= 7 gates cleared, got ${st.hits}/${gates.length}`)
  assert.ok(crawlScore(st) >= 500)

  // Verify 4-HI achieves higher speed than 4-LO when following the opening flat stretch.
  const low = newCrawlState(false)
  const hi = newCrawlState(false)
  hi.lowRange = false
  for (let i = 0; i < 160; i++) {
    for (const rig of [low, hi]) {
      const err = Math.atan2(path(rig.s + 5) - rig.x, 5) - rig.angle
      stepCrawl(rig, { forward: true, left: err < -0.06, right: err > 0.06 }, 0.01)
    }
  }
  assert.ok(hi.speed > low.speed)
})

test('paint finishes, local delivery jobs, and rock-crawl goal integrate with career', () => {
  const p = expedition()
  assert.equal(choosePaint(p, 1), false) // Level 2 required
  p.career.xp = 450
  assert.equal(choosePaint(p, 1), true)
  assert.equal(p.career.paint, 1)

  // Stop 0 offers Marisol's fish tacos delivery (requires a 65%+ meal cooked at stop 0).
  p.atStop = true
  p.stop = 0
  const offer = jobOffer(p)
  assert.ok(offer && offer.requiresDish)
  assert.equal(acceptJob(p), false)
  reward(p, 'cook', { quality: 80 })
  assert.equal(acceptJob(p), true)
  p.stop = 1
  p.elapsed += 25
  const payout = settleJob(p)
  assert.match(payout, /delivered/)
  assert.equal(p.career.jobs, 1)

  // Rock crawler goal pays credits once on 7+/10 gates.
  const note = reward(p, 'crawl', { score: 820, hits: 8 })
  assert.match(note, /Rock crawler/)
  assert.ok(p.missions.includes('crawl'))
})
