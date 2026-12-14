import test from 'node:test'
import assert from 'node:assert/strict'
import {
  course, sets, lines, beach, newRun, nextFlag, driveRun, crossFlag, roadPoints, total, difference,
  lightCode, decodeLight, lightFromQuery, readLightInvite,
} from '../src/last-light.js'
import { lightInvite, sendLight } from '../src/share.js'
import { surfSession } from '../src/surf.js'

const example = { seed: 342, line: 'coast', hits: 3, centers: 1, ride: 376, surf: 1590 }

test('Last Light sets reproduce both lines and the swell without trip or calendar inputs', () => {
  const start = newRun(342)
  assert.equal(start.rig.s, -1140)
  assert.equal(start.rig.career, undefined)
  assert.deepEqual(start.course, course(342))
  assert.notDeepEqual(start.course, course(343))
  for (let seed = 1; seed <= sets; seed++) {
    const layout = course(seed)
    for (const [line, rules] of Object.entries(lines)) {
      const gates = layout[line]
      assert.equal(gates.length, rules.gates)
      assert.ok(gates.at(-1).s < beach)
      assert.ok(gates.every((g,i) => !i || g.s - gates[i - 1].s > 50))
      assert.deepEqual(decodeLight(lightCode({ ...example, seed, line })), { ...example, seed, line })
    }
  }
})

test('first flag selects the line, centers include the edge, misses are recoverable and never double count', () => {
  const run = newRun(2)
  run.rig.x = -1.2
  assert.deepEqual(crossFlag(run), { center: true, points: 360 })
  assert.equal(run.line, 'slalom')
  assert.equal(run.seconds, 60)
  run.rig.x = 3.94
  assert.deepEqual(crossFlag(run), { center: false, points: 260 })
  run.rig.x = -3.941
  assert.equal(crossFlag(run).miss, 'Too far left')
  run.rig.x = 2
  assert.equal(crossFlag(run).points, 360)
  assert.equal(roadPoints(run), 980)
  assert.equal(run.rig.gate, 4)
  const coast = newRun(2)
  const cross = () => {
    coast.rig.s = -1040.1
    coast.rig.speed = 15
    driveRun(coast, { forward: true }, 0.1, () => {})
  }
  cross()
  assert.equal(coast.line, 'coast')
  assert.ok(coast.seconds > 63.8)
  cross()
  assert.equal(coast.hits, 1)
  assert.equal(coast.seconds.toFixed(1), '63.8')
})

function play(line, dt = 0.1) {
  const run = newRun(342), r = run.rig
  let end
  for (let i = 0; i < 5000 && !end; i++) {
    const x = run.line ? nextFlag(run)?.lane ?? 2 : line === 'slalom' ? -2 : 2
    const error = x - r.x - r.speed * (r.slip * 0.41 + r.steer * 0.026)
    const input = { forward: true, left: !!line && error < -0.68, right: !!line && error > 0.68 }
    end = driveRun(run, input, dt, () => {})
  }
  assert.equal(end, 'wave')
  assert.equal(r.s, beach)
  assert.equal(r.fuel, 100)
  assert.equal(r.speed, 0)
  return run
}

test('steering beats holding gas, coast buys time, slalom offers a higher ceiling', () => {
  const gas = play(null), coast = play('coast'), slalom = play('slalom')
  assert.equal(gas.line, 'coast')
  assert.equal(slalom.line, 'slalom')
  assert.ok(roadPoints(gas) < roadPoints(coast))
  assert.ok(roadPoints(coast) < roadPoints(slalom))
  assert.ok(coast.ride > slalom.ride)
  assert.ok(slalom.ride > 300)
  const slowFrames = play(null, 0.12)
  assert.equal(roadPoints(slowFrames), roadPoints(gas))
  assert.equal(slowFrames.ride, gas.ride)
})

test('sunset waits for launch, then counts stopped time and ends a stranded run', () => {
  const run = newRun(10)
  driveRun(run, { back: true }, 0.12, () => {})
  assert.equal(run.seconds, 60)
  driveRun(run, { forward: true }, 0.1, () => {})
  let event
  for (let i = 0; i < 600 && !event; i++) event = driveRun(run, { brake: true }, 0.1, () => {})
  assert.equal(event, 'dark')
  assert.equal(run.ride, 0)
  const close = newRun(10)
  close.seconds = 0.01
  close.line = 'coast'
  Object.assign(close.rig, { s: beach - 0.02, speed: 12, gate: 6 })
  assert.equal(driveRun(close, { forward: true }, 0.01, () => {}), 'wave')
  assert.equal(close.ride, 1)
})

test('Last Light auto drop-in has no idle bonuses, rewards timed snaps and ends once', () => {
  function ride(strategy) {
    const results = []
    const session = surfSession({
      renderer: { domElement: { width: 900, height: 600 }, render() {} },
      cue() {}, done: result => results.push(result), conditions: course(342).wave, rideSeconds: 12,
    })
    for (let i = 0; i < 125; i++) {
      const up = Math.floor(i / 9) % 2 === 1
      const input = strategy ? { forward: up, back: !up, brake: strategy === 'snap' && i % 9 === 0 } : {}
      session.step(0.1, input)
    }
    session.dispose()
    assert.equal(results.length, 1)
    return results[0]
  }
  const idle = ride(), carve = ride('carve'), snap = ride('snap')
  assert.equal(idle.score, 0)
  assert.ok(idle.wipeouts > 0)
  assert.ok(carve.turns > 4)
  assert.ok(snap.score > carve.score)
})

test('surf cues anticipate the edge, then call the scoring direction over the previous caption', () => {
  const wave = surfSession({
    renderer: { domElement: { width: 320, height: 568 }, render() {} },
    cue() {}, done() {}, conditions: course(342).wave, rideSeconds: 12,
  })
  let state = wave.step(0, {})
  assert.equal(state.turn, 'down')
  assert.match(state.hint, /^↓ Drop/)
  assert.equal(state.reverse, false)
  for (let i = 0; i < 8; i++) {
    const goingUp = i % 2 === 1
    const held = { forward: goingUp, back: !goingUp }
    let approaching = false
    for (let tick = 0; tick < 30 && !state.reverse; tick++) {
      state = wave.step(tick % 4 === 3 ? 0.12 : 0.05, held)
      if (state.turnProgress > 0 && state.turnProgress < 1) approaching = true
    }
    assert.ok(approaching && state.reverse)
    assert.equal(state.turnProgress, 1)
    assert.equal(state.turn, goingUp ? 'down' : 'up')
    assert.match(state.hint, goingUp ? /^↓ Drop/ : /^↑ Climb/)
    const points = state.score
    state = wave.step(0.05, { forward: !goingUp, back: goingUp, brake: true })
    assert.ok(state.score > points + 100)
    assert.match(state.hint, /Snap\s+\+/)
    assert.equal(state.reverse, false)
    assert.equal(state.turnProgress, 0)
  }
  wave.dispose()
})

test('an air and a wipeout clear the turn prompt until the rider is back on the wave', () => {
  const wave = surfSession({
    renderer: { domElement: { width: 568, height: 320 }, render() {} },
    cue() {}, done() {}, conditions: course(342).wave, rideSeconds: 16,
  })
  let state = wave.step(0, {})
  for (let i = 0; i < 15 && !state.reverse; i++) state = wave.step(0.1, { back: true })
  for (let i = 0; i < 20 && !state.airborne; i++) state = wave.step(0.1, { forward: true, brake: true })
  assert.equal(state.action, 'Grab')
  assert.equal(state.turn, '')
  for (let i = 0; i < 40 && state.action !== 'Recover'; i++) state = wave.step(0.1, { back: true })
  assert.equal(state.action, 'Recover')
  assert.equal(state.turn, '')
  assert.equal(state.reverse, false)
  for (let i = 0; i < 15 && !state.turn; i++) state = wave.step(0.1, {})
  assert.equal(state.turn, 'down')
  assert.match(state.hint, /^↓ Drop/)
  wave.dispose()
})

test('v1 code fixes the target splits and derives a signed comparison, including a tie', () => {
  assert.equal(lightCode(example), '19ic31ag0186bl')
  assert.deepEqual(readLightInvite('19IC-31AG-0186-BL'), example)
  assert.equal(total(example), 2290)
  const rival = { ...example, line: 'slalom', hits: 5, surf: 810 }
  assert.deepEqual(difference(example, rival), { road: -700, wave: 780, margin: 80 })
  assert.deepEqual(difference(rival, example), { road: 700, wave: -780, margin: -80 })
  assert.equal(difference({ ...rival, surf: 890 }, example).margin, 0)
  assert.equal(total(decodeLight(lightCode(rival))), total(rival))
})

test('reject corrupt, impossible, oversized, duplicate and conflicting invitations', () => {
  const code = lightCode(example)
  for (const value of [null, true, 123, '', '2' + code.slice(1), code + 'x', code.slice(1), '<b>1234</b>', 'a'.repeat(5000)]) {
    assert.equal(decodeLight(value), null)
    assert.equal(readLightInvite(value), null)
  }
  for (let i = 0; i < code.length; i++) {
    assert.equal(decodeLight(code.slice(0,i) + (code[i] === '1' ? '0' : '1') + code.slice(i+1)), null)
  }
  for (const invalid of [{seed:0}, {ride:0}, {ride:500}, {hits:7}, {centers:4}, {surf:999999}]) {
    assert.equal(decodeLight(lightCode({ ...example, ...invalid })), null)
  }
  for (const tail of ['&ll=' + code, '&sprint=2026-12-13', '%3Cscript%3E', '%00', '%0A']) {
    assert.equal(lightFromQuery(new URLSearchParams('ll=' + code + tail)), null)
  }
})

test('links keep host, port and subpath, removing credentials, player data, prior query and fragment', () => {
  for (const address of ['https://baja-or-bust.pacificrun.workers.dev/', 'https://jballard33.github.io/baja-or-bust/',
    'http://user:secret@play.example:4000/custom%20build/index.html']) {
    const page = new URL(address + '?name=bad&ghost=old#profile')
    const invite = lightInvite({ ...example, name: 'private' }, page)
    assert.equal(invite.url, page.origin + page.pathname + '?ll=' + lightCode(example))
    assert.ok(!JSON.stringify(invite).includes('private'))
    assert.deepEqual(readLightInvite(invite.text + '\n' + invite.url), example)
  }
  for (const address of ['file:///Users/account/Baja/index.html','http://localhost:5173/', 'http://127.0.0.1/', 'http://[::1]/']) {
    const invite = lightInvite(example, new URL(address))
    assert.equal(invite.url, undefined)
    assert.ok(!invite.text.includes('account'))
    assert.deepEqual(readLightInvite(invite.text), example)
    assert.deepEqual(readLightInvite(lightCode(example).toUpperCase()), example)
  }
})

test('share cancellation is final, permission errors fall back to copy or manual selection', async () => {
  const data = lightInvite(example, new URL('https://example.com/sub/'))
  const copied = []
  const device = { clipboard: { writeText: text => copied.push(text) } }
  assert.equal(await sendLight(data, true, device), 'copied')
  device.share = item => assert.deepEqual(item, data)
  assert.equal(await sendLight(data, true, device), 'shared')
  device.share = () => { throw new DOMException('cancel', 'AbortError') }
  assert.equal(await sendLight(data, true, device), 'cancelled')
  assert.deepEqual(copied, [data.url])
  device.share = () => { throw new Error('denied') }
  assert.equal(await sendLight(data, true, device), 'copied')
  assert.deepEqual(copied, [data.url, data.url])
  assert.equal(await sendLight(data, false, {}), 'manual')
})
