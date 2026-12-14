import test from 'node:test'
import assert from 'node:assert/strict'
import { craftDish, scoreCookout } from '../src/skillet-logic.js'
import { drive, advance, isNight } from '../src/trip.js'
import { herd, cowPosition } from '../src/wildlife.js'
import { expedition, rankTitle, recordStreak, reward, selectOrUnlockRig, activeRig, ownsRig } from '../src/career.js'
import { tripShareText } from '../src/share.js'
import { buildSprintBoard, buildCrawlBoard } from '../src/leaderboard.js'
import { STATIONS, RoadAudio } from '../src/audio.js'
import { judgeScore } from '../src/surf.js'

test('baja camp skillet crafts signature combos and scores dual-side searing', () => {
  const classic = craftDish('fish', 'slaw', 'crema')
  assert.equal(classic.title, 'Ensenada Classic Fish Tacos')
  assert.ok(classic.synergy >= 35)

  const asada = craftDish('asada', 'jalapeno', 'avocado')
  assert.equal(asada.title, 'Todos Santos Sunset Asada')
  assert.ok(asada.energyBonus >= 24)

  const perfect = scoreCookout(
    [
      { sideA: 0.85, sideB: 0.9 },
      { sideA: 0.8, sideB: 0.82 },
      { sideA: 0.88, sideB: 0.78 },
      { sideA: 0.75, sideB: 0.84 },
    ],
    classic,
    false,
  )
  assert.equal(perfect.perfectSides, 8)
  assert.equal(perfect.burntSides, 0)
  assert.equal(perfect.quality, 100)

  const burnt = scoreCookout([{ sideA: 1.45, sideB: 1.45 }], classic, false)
  assert.equal(burnt.burntSides, 2)
  assert.ok(burnt.quality < 65)
})

test('night driving spawns Mex-1 cattle hazards that can be hit or dodged', () => {
  const cow = herd[0]
  assert.ok(cow && cow.s > 100)

  // Hitting a cow directly at night triggers the 'cow' incident and stops the van.
  const hitTrip = expedition()
  hitTrip.nightDrive = true
  hitTrip.clock = 1260
  hitTrip.s = cow.s - 0.1
  hitTrip.speed = 18
  hitTrip.x = cowPosition(cow, hitTrip.elapsed, true).x
  assert.equal(isNight(hitTrip), true)
  const hitEvent = drive(hitTrip, { forward: true }, 0.01)
  assert.equal(hitEvent, 'cow')
  assert.equal(hitTrip.speed, 0)
  assert.equal(hitTrip.cowsHit, 1)

  // Swerving past a cow at speed awards a 'cow-dodge' near miss and unlocks Night Owl goal!
  const dodgeTrip = expedition()
  dodgeTrip.nightDrive = true
  dodgeTrip.clock = 1260
  dodgeTrip.s = cow.s + 0.6
  dodgeTrip.speed = 18
  const cx = cowPosition(cow, dodgeTrip.elapsed, true).x
  dodgeTrip.x = cx > 0 ? cx - 2.3 : cx + 2.3
  const dodgeEvent = drive(dodgeTrip, { forward: true }, 0.01)
  assert.equal(dodgeEvent, 'cow-dodge')
  assert.equal(dodgeTrip.cowsDodged, 1)
  assert.equal(dodgeTrip.score, 75)
  reward(dodgeTrip, 'cow-dodge')
  assert.ok(dodgeTrip.missions.includes('nightowl'))

  // Night clock crosses midnight cleanly and exits nightDrive at 6:00 AM sunrise.
  dodgeTrip.clock = 1430
  const dayBefore = dodgeTrip.day
  advance(dodgeTrip, 20)
  assert.equal(dodgeTrip.day, dayBefore + 1)
  assert.equal(dodgeTrip.clock, 10)
  assert.equal(dodgeTrip.nightDrive, true)
  advance(dodgeTrip, 360)
  assert.equal(dodgeTrip.nightDrive, false)
})

test('baja ranks, daily streaks, and viral X share cards format cleanly', () => {
  const p = expedition()
  assert.equal(rankTitle(p), 'Border Rookie')
  p.career.xp = 1650
  assert.equal(rankTitle(p), 'Scorpion Bay Local')

  assert.equal(recordStreak(p, '2026-12-13'), 1)
  assert.equal(recordStreak(p, '2026-12-13'), 1)
  assert.equal(recordStreak(p, '2026-12-14'), 2)
  assert.equal(recordStreak(p, '2026-12-17'), 1)

  p.score = 1420
  p.s = 3560
  p.stop = 3
  p.cowsDodged = 2
  p.career.dishes = ['Todos Santos Sunset Asada']
  p.career.bestDish = 96
  p.career.bestCrawl = 840
  const card = tripShareText(p)
  assert.match(card, /BAJA OR BUST/)
  assert.match(card, /Todos Santos Sunset Asada/)
  assert.match(card, /2 dodged/)
})

test('unlockable rigs, daily leaderboards, radio stations, and surf judge scores work cleanly', () => {
  const p = expedition()
  assert.equal(activeRig(p).id, 'sprinter')
  assert.equal(selectOrUnlockRig(p, 'tacoma'), false) // Level 2 or 2 credits required
  p.career.xp = 450 // Level 2
  assert.equal(selectOrUnlockRig(p, 'tacoma'), true)
  assert.equal(activeRig(p).id, 'tacoma')
  assert.equal(ownsRig(p, 'tacoma'), true)
  p.career.credits = 4
  assert.equal(selectOrUnlockRig(p, 'bronco'), true)
  assert.equal(activeRig(p).id, 'bronco')

  // Daily Sprint leaderboard ranks player & friend challenges cleanly by lowest time.
  const sprintBoard = buildSprintBoard('2026-12-13', 2350, 'Jacob', [{ name: 'Alex', ticks: 2510 }])
  assert.equal(sprintBoard[0].kind, 'you')
  assert.equal(sprintBoard[0].rank, 1)
  assert.ok(sprintBoard.some((r) => r.kind === 'friend' && r.name === 'Alex'))

  // Daily 4x4 Crawl leaderboard ranks highest score first.
  const crawlBoard = buildCrawlBoard('2026-12-13', 980, 'Jacob', '’76 Baja Bronco 4×4')
  assert.equal(crawlBoard[0].kind, 'you')
  assert.equal(crawlBoard[0].score, 980)

  // Radio stations cycle cleanly without requiring an AudioContext in Node.
  const radio = new RoadAudio()
  assert.equal(radio.currentStation().id, 'surf')
  assert.equal(radio.currentStation().label, 'FM 91.5 · Baja Surf Rock')
  const next = radio.cycleStation()
  assert.equal(next.id, 'sunset')
  assert.equal(next.label, 'FM 98.3 · Desert Psych Rock')
  const third = radio.cycleStation()
  assert.equal(third.id, 'cumbia')
  assert.equal(third.label, 'AM 1040 · Mariachi Rock')
  assert.equal(radio.cycleStation().id, 'off')
  assert.equal(radio.cycleStation().id, 'surf')
  assert.equal(STATIONS.length, 4)

  // Surf 10.0 judge scorecard rewards barrels, airs, and clean heats.
  const proHeat = judgeScore({ score: 1300, turns: 7, barrelTime: 3.2, airs: 3, wipeouts: 0 })
  const roughHeat = judgeScore({ score: 200, turns: 1, barrelTime: 0, airs: 0, wipeouts: 3 })
  assert.ok(proHeat >= 9.0 && proHeat <= 10.0)
  assert.ok(roughHeat < proHeat)
})
