import { clamp, random, abs, sin, cos, angle, road, stops, dirt } from './route.js'
import { herd, cowPosition } from './wildlife.js'
export const dayCode = () => new Date().toISOString().slice(0, 10)
export const isNight = (p) => Boolean(p && (p.nightDrive || p.clock >= 1190 || p.clock < 360))
export function duration(seconds) {
  const ticks = Math.round(seconds * 100)
  return Math.floor(ticks / 6000) + ':' + ((ticks % 6000) / 100).toFixed(2).padStart(5, '0')
}
export function dailyGates(date) {
  const rng = random(Number(date.replaceAll('-', '')))
  return Array.from({ length: 9 }, (_, i) => ({
    s: 84 + 65 * i + ((rng() * 12) | 0),
    lane: rng() > 0.5 ? 2.14 : -2.14,
  }))
}
export function newTrip(date = '') {
  return {
    date,
    s: 0,
    x: 2,
    speed: 0,
    heading: angle(0),
    steer: 0,
    roll: 0,
    accel: 0,
    slip: 0,
    elapsed: 0,
    clock: 16 * 60 + 20,
    day: 1,
    fuel: 100,
    energy: 92,
    meals: 3,
    cash: 120,
    spare: 1,
    wear: 0,
    stop: 0,
    atStop: false,
    solved: [],
    surf: 0,
    score: 0,
    penalty: 0,
    gate: 0,
    hits: 0,
    finished: false,
    nightDrive: false,
    highBeams: true,
    cowsSeen: [],
    cowsDodged: 0,
    cowsHit: 0,
  }
}
export function advance(trip, minutes) {
  if (trip.nightDrive) {
    const prev = trip.clock
    trip.clock = (trip.clock + minutes) % 1440
    if (prev > trip.clock) trip.day++
    if (trip.clock >= 360 && trip.clock < 600) {
      trip.nightDrive = false
    }
    return false
  }
  trip.clock += minutes
  if (trip.clock >= 1200) {
    trip.clock = 420 + ((trip.clock - 1200) % 780)
    trip.day++
    trip.energy = Math.min(100, trip.energy + 25)
    return true
  }
  return false
}
export function park(trip) {
  Object.assign(trip, { speed: 0, steer: 0, roll: 0, accel: 0, slip: 0, heading: angle(trip.s) })
}
export function surface(p) {
  return abs(p.x) > 4.76 ? 'sand' : dirt(p.s) ? 'dirt' : 'asphalt'
}
export function drive(p, input, dt, gates = []) {
  if (p.finished || p.atStop) return
  const { left, right, forward, back, brake } = input
  const terrain = surface(p),
    sand = terrain === 'sand',
    gravel = terrain === 'dirt'
  const v = p.speed,
    speed = abs(v),
    a = angle(p.s)
  const steer = (right ? 1 : 0) - (left ? 1 : 0)
  const allTerrain = !p.date && p.career?.gear.includes('tires')
  const rigId = !p.date ? p.career?.rig || 'sprinter' : 'sprinter'
  const rigGrip = rigId === 'bronco' ? 0.14 : rigId === 'tacoma' ? 0.09 : 0
  const grip = sand
    ? clamp((allTerrain ? 0.59 : 0.46) + rigGrip, 0, 0.96)
    : gravel
      ? clamp((allTerrain ? 0.86 : 0.72) + rigGrip, 0, 0.98)
      : 1
  const decay = (rate) => 1 - Math.exp(-rate * dt)
  p.steer += (steer - p.steer) * decay(steer ? 6 : 10)
  const reversing = back && v <= 0.01
  const weak = !p.date && p.energy < 18
  const thrust = (weak ? 4.1 : 7.3) * (1 - 0.47 * clamp(speed / 38)) * (0.64 + grip * 0.36)
  const drag = 0.53 + speed * speed * (sand ? 0.018 : gravel ? 0.00395 : 0.00245)
  let acc = forward ? (v < 0 ? 12 : thrust) : back ? (reversing ? -4.85 : -13) : 0
  let next = v + acc * dt
  if (brake) next = v
  p.speed = clamp(Math.sign(next) * Math.max(0, abs(next) - (drag + (brake ? 17 : 0)) * dt), -8, 42)
  if (abs(p.speed) < 0.04 && ((!forward && !back) || brake)) p.speed = 0
  p.accel += ((p.speed - v) / dt - p.accel) * decay(5)
  const delta = p.speed * dt
  const yawRate = grip * (1.05 + clamp(10 - speed, 0, 7) * 0.085) * clamp(speed / 5)
  let heading = p.heading + p.steer * yawRate * dt * Math.sign(v)
  // A speed-sensitive steering assist aims along the road, leaving some understeer on tight bends.
  const target = angle(p.s + delta)
  heading += (target - a) * (p.manual ? 0.08 : 0.7 - 0.3 * clamp(speed / 31)) * grip
  const centerRate = (steer ? 1.75 : p.manual ? 2.15 : 3.85) * grip * (brake ? 0.41 : 1)
  heading += (a - heading) * decay(centerRate)
  p.heading = a + clamp(heading - a, -0.69, 0.69)
  p.slip += (p.heading - a - p.slip) * decay(grip * (brake ? 2.9 : 9))
  p.roll += (-p.steer * clamp(speed / 18) * 0.06 - p.roll) * decay(6)
  const s = p.s + delta * cos(a + p.slip)
  p.x += delta * sin(a + p.slip) - (road(s) - road(p.s))
  p.s = Math.max(p.routeStart ?? 0, s)
  if (p.s === (p.routeStart ?? 0) && v < 0) {
    p.speed = 0
    p.x = clamp(p.x, -4, 4)
  }
  const ds = abs(delta)
  if (!ds) return
  if (!p.date && !p.lastLight) {
    p.elapsed += dt
    p.fuel = Math.max(0, p.fuel - ds * (sand ? 0.034 : 0.019))
    p.energy = Math.max(0, p.energy - ds * 0.013)
    p.wear += ds * (sand ? 0.36 : gravel ? 0.095 : 0) * clamp(speed / 22) * (allTerrain ? 0.6 : 1)
    if (advance(p, ds * 0.043)) return 'night'
  }
  if (abs(p.x) > 5.91) {
    p.x = Math.sign(p.x) * 5.24
    p.heading = angle(p.s) - Math.sign(p.x) * 0.16
    p.slip = -Math.sign(p.x) * 0.14
    p.speed *= 0.54
    p.wear += allTerrain ? 6 : 10
    p.bumps = (p.bumps || 0) + 1
    if (p.date) p.penalty += 1
    return 'bump'
  }
  if (p.lastLight) return
  if (p.date) {
    const gate = gates[p.gate]
    if (gate && p.s >= gate.s) {
      p.gate++
      if (abs(p.x - gate.lane) < 1.94) {
        p.hits++
        return 'hit'
      }
      p.penalty += 2
      return 'miss'
    }
  } else {
    if (p.wear >= 100) {
      p.wear = 0
      return 'flat'
    }
    if (p.fuel <= 0) return 'empty'
    if (p.s >= 2850 && !p.solved.includes('theft') && !p.career?.gear.includes('lock')) return 'theft'
    if (isNight(p)) {
      const seen = (p.cowsSeen ??= [])
      for (const cow of herd) {
        if (abs(p.s - cow.s) > 2.4 || seen.includes(cow.id)) continue
        const pos = cowPosition(cow, p.elapsed, true)
        if (abs(p.s - cow.s) < 2.0 && abs(p.x - pos.x) < 1.65) {
          seen.push(cow.id)
          p.cowsHit = (p.cowsHit || 0) + 1
          if (p.career) p.career.cowsHit = (p.career.cowsHit || 0) + 1
          p.speed = 0
          p.bumps = (p.bumps || 0) + 2
          return 'cow'
        }
        if (p.s > cow.s + 0.5 && abs(p.x - pos.x) < 3.6 && abs(p.speed) > 4.5) {
          seen.push(cow.id)
          p.cowsDodged = (p.cowsDodged || 0) + 1
          p.score += 75
          if (p.career) {
            p.career.cowsDodged = (p.career.cowsDodged || 0) + 1
            p.career.xp += 40
          }
          return 'cow-dodge'
        }
      }
    }
  }
  const goal = stops[p.stop]
  if (p.s >= goal.s) {
    p.s = goal.s
    park(p)
    if (p.date || p.stop === stops.length - 1) {
      p.finished = true
      return 'finish'
    }
    p.atStop = true
    p.score += 100
    return 'stop'
  }
}
