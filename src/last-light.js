import { origin } from './geography.js'
import { angle, random } from './route.js'
import { drive, newTrip, park } from './trip.js'

export const beach = -430
export const fork = -1040
export const sets = 1295
export const lines = {
  coast: { name: 'Coast', gates: 6, value: 200, extra: 4 },
  slalom: { name: 'Slalom', gates: 8, value: 260, extra: 0 },
}
export const forkFlags = [{ s: fork, lane: -2 }, { s: fork, lane: 2, kind: 'coast' }]

// The set fixes both lines and the break. Neither the calendar nor the
// player's trip, upgrades or best score affect this course.
export function course(seed) {
  const rng = random(seed * 719)
  const toGates = (kind, lanes) => lanes.map((lane, i) => ({
    s: i === 0 ? fork : Math.round(fork + i * 555 / (lanes.length - 1) + rng() * 24 - 12),
    lane: lane * 2,
    kind,
  }))
  const coast = toGates('coast', rng() < 0.5 ? [1, 1, -1, -1, 1, 1] : [1, 1, 1, -1, -1, 1])
  const slalom = toGates('slalom', [-1, 1, -1, 1, -1, 1, -1, 1])
  const wave = {
    spot: 'Rosarito', board: false,
    height: (14 + Math.floor(rng() * 10)) / 10,
    wind: 4 + Math.floor(rng() * 10),
    period: 9 + Math.floor(rng() * 6),
  }
  return { coast, slalom, wave }
}

export function newRun(seed) {
  const rig = Object.assign(newTrip(), {
    practice: true, lastLight: true, routeStart: origin, s: origin, heading: angle(origin), clock: 1090,
  })
  return {
    seed, course: course(seed), rig, line: '', hits: 0, centers: 0,
    seconds: 60, started: false, ride: 0, surf: 0,
  }
}

export function roadPoints({ line, hits, centers }) {
  return hits * (lines[line]?.value || 0) + centers * 100
}

export const total = run => roadPoints(run) + run.surf
export function difference(run, target) {
  const road = roadPoints(run) - roadPoints(target)
  const wave = run.surf - target.surf
  return { road, wave, margin: road + wave }
}

export function nextFlag(run) {
  return run.line ? run.course[run.line][run.rig.gate] : forkFlags[1]
}

export function crossFlag(run) {
  const { rig } = run
  if (!run.line) {
    run.line = rig.x < 0 ? 'slalom' : 'coast'
    run.seconds += lines[run.line].extra
  }
  const gate = nextFlag(run)
  const error = Math.abs(rig.x - gate.lane)
  rig.gate++
  if (error > 1.94) return { miss: rig.x < gate.lane ? 'Too far left' : 'Too far right' }
  run.hits++
  const center = error <= 0.8
  if (center) run.centers++
  return { center, points: lines[run.line].value + (center ? 100 : 0) }
}

// Advance in simulation time, including coasting or stopping after launch.
// Consume each flag only once, even when reversing or dropping frames.
export function driveRun(run, input, dt, onGate) {
  if (!run.started && !input.forward) return
  run.started = true
  const { rig } = run
  for (let left = dt; left > 0; left -= 0.01) {
    const step = Math.min(0.01, left)
    run.seconds -= step
    rig.clock = 1090 + (60 - run.seconds) * 1.5
    const event = drive(rig, input, step)
    if (event === 'bump') onGate({ bump: true })
    const flag = nextFlag(run)
    if (flag && rig.s >= flag.s) onGate(crossFlag(run))
    if (rig.s >= beach) {
      rig.s = beach
      park(rig)
      run.ride = Math.max(1, Math.floor(run.seconds * 10))
      return 'wave'
    }
    if (run.seconds <= 0) return 'dark'
  }
}

// v1 · set (2) · line · gates · centers · tenths on the wave (2) ·
// surf score (4) · typo check (2). A friendly target, not authentication.
const digits = (n, size) => n.toString(36).padStart(size, '0')
function check(text) {
  let value = 0
  for (const ch of text) value = (value * 37 + ch.charCodeAt(0)) % 1291
  return digits(value, 2)
}

export function lightCode({ seed, line, hits, centers, ride, surf }) {
  const body = '1' + digits(seed, 2) + line[0] + hits + centers + digits(ride, 2) + digits(surf, 4)
  return body + check(body)
}

export function decodeLight(code) {
  if (typeof code !== 'string' || !/^1[0-9a-z]{2}[cs][0-8]{2}[0-9a-z]{8}$/.test(code)) return null
  if (check(code.slice(0, 12)) !== code.slice(12)) return null
  const seed = parseInt(code.slice(1, 3), 36)
  const line = code[3] === 'c' ? 'coast' : 'slalom'
  const hits = Number(code[4]), centers = Number(code[5])
  const ride = parseInt(code.slice(6, 8), 36), surf = parseInt(code.slice(8, 12), 36)
  // Even at the speed limit of the simulation, 710 m takes over 16 s.
  if (!seed || hits > lines[line].gates || centers > hits ||
      !ride || ride > (44 + lines[line].extra) * 10 || surf > ride * 150) return null
  return { seed, line, hits, centers, ride, surf }
}

export function lightFromQuery(params) {
  if (params.has('sprint') || params.getAll('ll').length !== 1) return null
  return decodeLight(params.get('ll'))
}

export function readLightInvite(text) {
  if (typeof text !== 'string' || text.length > 512) return null
  const token = text.trim().split(/\s+/).at(-1)
  if (/^https?:\/\//i.test(token)) {
    try {
      return lightFromQuery(new URL(token).searchParams)
    } catch {
      return null
    }
  }
  const code = token.replace(/^\??ll=/, '').toLowerCase()
  return decodeLight(/^([a-z0-9]{4}-){3}[a-z0-9]{2}$/.test(code) ? code.replaceAll('-', '') : code)
}
