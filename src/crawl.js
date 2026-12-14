import * as T from 'three'
import { canyon, gates, ground, heading, length, path, sand, section } from './crawl-track.js'
import { rigSpec } from './rig-catalog.js'
import { createRig } from './rigs.js'
import { finishes } from './career.js'
import { clamp } from './route.js'
import { softDisc } from './textures.js'

const { sin, cos, abs, max, min, atan2, PI } = Math

// Retain the established contact patch and tuning for existing rigs.
const standard = { halfTrack: 0.88, halfWheelbase: 1.82, clearance: 0.35, lowTorque: 1 }

export function newCrawlState(tires = false, rigId = 'sprinter') {
  const s = 0
  const x = path(0)
  const angle = heading(0)
  const y = ground(x, s)
  return {
    s,
    x,
    y,
    angle,
    speed: 0,
    steer: 0,
    pitch: 0,
    roll: 0,
    chassis: rigSpec(rigId).crawl ?? standard,
    lowRange: true, // Start in 4-LO for technical boulders
    tires,
    gate: 0,
    hits: 0,
    misses: 0,
    penalty: 0,
    scrapes: 0,
    integrity: 100,
    elapsed: 0,
    started: false,
    finished: false,
    slip: 0,
    sandDepth: 0,
    scrapeCooldown: 0,
    sectionName: section(0),
    hint: 'Hold ↑ to crawl · Aim between the flags',
    hintTimer: 3.5,
  }
}

export function sampleRig(x, s, angle, { halfTrack, halfWheelbase } = standard) {
  const fx = sin(angle),
    fs = cos(angle)
  const rx = cos(angle),
    rs = -sin(angle)
  const fl = ground(x + fx * halfWheelbase - rx * halfTrack, s + fs * halfWheelbase - rs * halfTrack)
  const fr = ground(x + fx * halfWheelbase + rx * halfTrack, s + fs * halfWheelbase + rs * halfTrack)
  const rl = ground(x - fx * halfWheelbase - rx * halfTrack, s - fs * halfWheelbase - rs * halfTrack)
  const rr = ground(x - fx * halfWheelbase + rx * halfTrack, s - fs * halfWheelbase + rs * halfTrack)

  // Sample ahead of front wheels to measure ledge/boulder step resistance.
  const aheadL = ground(
    x + fx * (halfWheelbase + 0.52) - rx * halfTrack,
    s + fs * (halfWheelbase + 0.52) - rs * halfTrack,
  )
  const aheadR = ground(
    x + fx * (halfWheelbase + 0.52) + rx * halfTrack,
    s + fs * (halfWheelbase + 0.52) + rs * halfTrack,
  )
  const stepSlope = max((aheadL - fl) / 0.52, (aheadR - fr) / 0.52)

  // Sample center & axle bellies for skid-plate / rocker-panel clearance checks.
  const center = ground(x, s)
  const frontDiff = ground(x + fx * 0.9, s + fs * 0.9)
  const rearDiff = ground(x - fx * 0.9, s - fs * 0.9)
  const belly = max(center, frontDiff, rearDiff)

  // Chassis plane sits on the 4 suspension corners with slight flex over uneven boulders.
  const frontAvg = (fl + fr) * 0.5
  const rearAvg = (rl + rr) * 0.5
  const leftAvg = (fl + rl) * 0.5
  const rightAvg = (fr + rr) * 0.5
  const y = (frontAvg + rearAvg) * 0.5
  const pitch = atan2(frontAvg - rearAvg, halfWheelbase * 2)
  const roll = atan2(leftAvg - rightAvg, halfTrack * 2)
  return { y, pitch, roll, belly, stepSlope, fl, fr, rl, rr }
}

// Pure, deterministic 4x4 crawl physics step so tests and gameplay share identical mechanics.
export function stepCrawl(st, input, dt) {
  if (st.finished) return null
  const { left, right, forward, back } = input
  if (forward || back) st.started = true
  if (st.started) st.elapsed += dt
  st.scrapeCooldown = max(0, st.scrapeCooldown - dt)
  st.hintTimer = max(0, st.hintTimer - dt)

  const rig = sampleRig(st.x, st.s, st.angle, st.chassis)
  const steerCmd = (right ? 1 : 0) - (left ? 1 : 0)
  const ease = (rate) => 1 - Math.exp(-rate * dt)
  st.steer += (steerCmd - st.steer) * ease(steerCmd ? 7 : 11)

  const wash = sand(st.s)
  st.sandDepth = wash
  const atBonus = st.tires ? 1 : 0
  const maxFwd = st.lowRange ? 5.6 + atBonus * 0.45 : 13.4 + atBonus * 0.9
  const maxRev = st.lowRange ? 3.5 : 5.2

  // Gravity along chassis pitch + boulder ledge drag + deep sand wash resistance.
  const grade = sin(rig.pitch)
  const stepResist = st.speed >= -0.05 ? max(0, rig.stepSlope - (st.lowRange ? 0.34 : 0.22)) : 0
  const sandDrag = wash * (st.tires ? 2.3 : 3.85) * (st.lowRange ? 1.25 : 0.72)

  // 4-LO delivers massive crawl torque & wheel-bite; 4-HI delivers speed for sand washes.
  const baseTorque = st.lowRange ? (8.8 + atBonus * 1.4) * st.chassis.lowTorque : 6.1 + atBonus * 0.9
  let traction = 1 - wash * (st.tires ? 0.14 : 0.28)
  if (!st.lowRange && rig.stepSlope > 0.36) traction *= 0.48 // Spin tires on ledges in 4-HI
  const thrust = baseTorque * traction

  let acc = 0
  if (forward) acc = st.speed < -0.1 ? 12 : thrust
  else if (back) acc = st.speed > 0.1 ? -12 : -(st.lowRange ? 6.2 : 4.8)

  // Engine braking in 4-LO holds the rig controlled down The Widowmaker's steep granite ledges!
  const downhill = grade < -0.06
  const engineBrake = !forward && !back ? (st.lowRange ? (downhill ? 9.5 : 6.5) : 1.7) : 0.45
  const gravityForce = -9.81 * grade * (st.lowRange ? (downhill ? 0.28 : 0.48) : 0.92)
  const ledgeForce = -stepResist * (st.lowRange ? 4.4 : 11.2)

  let v = st.speed + (acc + gravityForce + ledgeForce) * dt
  const dragTotal = (engineBrake + sandDrag + abs(st.speed) * 0.14) * dt
  if (abs(v) <= dragTotal && !forward && !back) v = 0
  else v -= Math.sign(v) * min(abs(v), dragTotal)
  v = clamp(v, -maxRev, maxFwd)

  // Wheel slip indicator (spinning on rocks in 4-HI or bogging in sand).
  const spinning = forward && abs(v) < 1.1 && (rig.stepSlope > 0.35 || wash > 0.4)
  st.slip += ((spinning ? 1 : 0) - st.slip) * ease(6)
  if (spinning && st.hintTimer <= 0) {
    if (!st.lowRange && rig.stepSlope > 0.35) {
      st.hint = 'Wheels spinning · Shift to 4-LO'
      st.hintTimer = 2.2
    } else if (st.lowRange && wash > 0.42) {
      st.hint = 'Soft sand wash — switch to 4-HI for momentum!'
      st.hintTimer = 2.2
    }
  }

  // Underbody skid-plate / belly clearance check (frame-rate independent drag).
  const clearance = st.chassis.clearance + (st.tires ? 0.09 : 0)
  const intrusion = rig.belly - (rig.y + clearance)
  let event = null
  if (intrusion > 0.05) {
    const severity = clamp(intrusion / 0.45)
    // Heavy rock drag on forward high-center; reversing smoothly backs off the rock.
    if (v > 0) {
      const scrapeDrag = (st.lowRange ? 5.5 : 9.5) * severity
      v *= Math.exp(-scrapeDrag * dt)
      if (intrusion > 0.55) v = min(v, 0.25)
    }
    if (st.scrapeCooldown <= 0 && abs(st.speed) > 0.45) {
      st.scrapes++
      st.integrity = max(15, st.integrity - Math.round(4 + severity * 8))
      st.scrapeCooldown = 1.15
      st.hint = 'Scrape! Put a tire on the rock or go around'
      st.hintTimer = 2.4
      event = 'scrape'
    }
  }

  st.speed = v

  // Turning radius scales smoothly with forward/reverse motion (slow-speed precision).
  const yawRate = (st.lowRange ? 1.08 : 0.88) * clamp(abs(st.speed) / 2.2, 0.25, 1)
  if (abs(st.speed) > 0.03) {
    st.angle += st.steer * yawRate * dt * Math.sign(st.speed)
  }
  const trailAngle = heading(st.s)
  st.angle = trailAngle + clamp(st.angle - trailAngle, -1.05, 1.05)

  const ds = st.speed * dt * cos(st.angle)
  const dx = st.speed * dt * sin(st.angle)
  let nextS = max(0, st.s + ds)
  let nextX = st.x + dx

  // Canyon walls keep the rig inside the navigable rock corridor.
  const center = path(nextS)
  const maxOff = 4.65
  if (abs(nextX - center) > maxOff) {
    nextX = center + Math.sign(nextX - center) * maxOff
    st.speed *= 0.45
    if (st.scrapeCooldown <= 0) {
      st.scrapeCooldown = 0.8
      event = 'scrape'
    }
  }

  // Prevent climbing sheer vertical boulder cliffs (> 0.92m step in 0.5m).
  const nextRig = sampleRig(nextX, nextS, st.angle, st.chassis)
  if (nextRig.y - rig.y > 0.58 && st.speed > 0) {
    st.speed = -0.35
    if (st.scrapeCooldown <= 0) {
      st.scrapeCooldown = 0.9
      st.hint = 'Boulder wall too steep — back up and steer around the shoulder'
      st.hintTimer = 2.2
      event = 'scrape'
    }
  } else {
    st.s = nextS
    st.x = nextX
    st.y += (nextRig.y - st.y) * ease(14)
    st.pitch += (nextRig.pitch - st.pitch) * ease(11)
    st.roll += (nextRig.roll - st.roll) * ease(11)
  }

  // Announce real Cataviña -> Misión Santa María trail landmarks as you enter each zone.
  const currentSec = section(st.s)
  if (currentSec !== st.sectionName) {
    st.sectionName = currentSec
    if (currentSec.includes('Widowmaker')) {
      st.hint = 'Stay in 4-LO for engine braking on the descent'
      st.hintTimer = 3.2
    } else if (currentSec.includes('Oasis')) {
      st.hint = 'Use 4-HI to keep moving in soft sand'
      st.hintTimer = 3.2
    } else if (currentSec.includes('Ruins')) {
      st.hint = 'Use 4-LO for the final granite steps'
      st.hintTimer = 3.2
    }
  }

  // Check trail gates.
  const gate = gates[st.gate]
  if (gate && st.s >= gate.s) {
    st.gate++
    if (abs(st.x - gate.x) <= gate.half + 0.7) {
      st.hits++
      st.hint = `Gate ${st.gate} / ${gates.length} cleared!`
      st.hintTimer = 1.5
      event = 'hit'
    } else {
      st.misses++
      st.penalty += 4
      st.hint = `Missed gate ${st.gate} · +4s penalty`
      st.hintTimer = 1.8
      event = 'miss'
    }
  }

  if (st.s >= length) {
    st.s = length
    st.finished = true
    st.speed = 0
    return 'finish'
  }
  return event
}

export function crawlScore(st) {
  const totalTime = st.elapsed + st.penalty
  const gateBonus = st.hits * 60
  const speedBonus = Math.round(clamp(1 - totalTime / 145) * 320)
  const cleanBonus = Math.round((st.integrity / 100) * 180)
  return max(50, gateBonus + speedBonus + cleanBonus)
}

export function crawlSession({ renderer, rigId = 'sprinter', gear = [], paintIndex = 0, tires = false, cue, done }) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(56, 1, 0.14, 2000)
  const updateCanyon = canyon(scene)
  const van = createRig(rigId)
  if (paintIndex && finishes[paintIndex]) van.repaint(finishes[paintIndex].colors)
  van.applyUpgrades?.(gear)
  scene.add(van.group)

  const disc = softDisc()
  const blob = new T.Mesh(
    new T.PlaneGeometry(4.0, 7.6).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      color: 0x1a100c,
      map: disc,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  )
  scene.add(blob)

  const st = newCrawlState(tires, rigId)
  let time = 0,
    camMode = 0, // 0: Chase, 1: Spotter (wheel view), 2: High Line
    shake = 0,
    wasBrake = false,
    ended = false
  const camPos = new T.Vector3(st.x, st.y + 4.5, -st.s + 9)
  const camTarget = new T.Vector3(st.x, st.y + 1.4, -st.s - 4)

  const camNames = ['Chase', 'Spotter', 'High Line']

  function toggleLow() {
    st.lowRange = !st.lowRange
    st.hint = st.lowRange
      ? '4-LO + Diff Lock · High torque for boulders'
      : '4-HI · Extra speed for sand washes'
    st.hintTimer = 1.9
    cue('click')
  }

  function toggleCam() {
    camMode = (camMode + 1) % camNames.length
    st.hint = camNames[camMode] + ' camera'
    st.hintTimer = 1.4
    cue('click')
    return camNames[camMode]
  }

  function recover() {
    st.x = path(st.s)
    st.angle = heading(st.s)
    st.speed = 0
    st.y = ground(st.x, st.s)
    st.penalty += 3
    st.hint = 'Winched back to trail centerline · +3s'
    st.hintTimer = 2.0
    cue('bump')
  }

  function step(dt, input) {
    time += dt
    const tapLow = !!input.brake && !wasBrake
    wasBrake = !!input.brake
    if (tapLow && !ended) toggleLow()

    for (let rem = dt; rem > 0 && !ended; rem -= 1 / 100) {
      const ev = stepCrawl(st, input, min(0.01, rem))
      if (ev === 'scrape') {
        shake = 1
        cue('bump')
      } else if (ev === 'hit') {
        cue('pickup')
      } else if (ev === 'miss') {
        cue('error')
      } else if (ev === 'finish') {
        ended = true
        cue('success')
        const score = crawlScore(st)
        done({
          score,
          elapsed: st.elapsed,
          penalty: st.penalty,
          hits: st.hits,
          totalGates: gates.length,
          integrity: st.integrity,
          scrapes: st.scrapes,
        })
      }
    }

    shake *= Math.exp(-dt * 7)
    // Position the body on the suspension plane, then flex the axles.
    van.group.position.set(st.x, st.y + 0.05, -st.s)
    van.group.rotation.set(st.pitch, -st.angle, -st.roll, 'YXZ')
    if (van.articulate) {
      const { fl, fr, rl, rr } = sampleRig(st.x, st.s, st.angle, st.chassis)
      van.articulate([fl, fr, rl, rr], van.group.position.y, st.pitch, st.roll)
    }
    blob.position.set(st.x, st.y + 0.04, -st.s)
    blob.rotation.set(st.pitch, -st.angle, -st.roll, 'YXZ')

    for (const light of van.brakeLights) {
      light.material.emissiveIntensity = input.back ? 2 : 0.27
    }
    const wheelSpin = st.speed + (st.slip > 0.3 ? 3.5 * st.slip : 0)
    for (const w of van.wheels) w.rotation.x -= (wheelSpin * dt) / (van.wheelRadius ?? 0.445)
    for (const p of van.frontWheels) p.rotation.y = -st.steer * 0.48

    // Camera framing tailored to rock crawling.
    const fx = sin(st.angle),
      fz = -cos(st.angle)
    const rx = cos(st.angle),
      rz = sin(st.angle)
    const desired = new T.Vector3()
    const look = new T.Vector3()
    if (camMode === 0) {
      // Close 4x4 Trail Chase
      desired.set(st.x - fx * 9.8, st.y + 4.3, -st.s - fz * 9.8)
      look.set(st.x + fx * 5.2, st.y + 1.35, -st.s + fz * 5.2)
    } else if (camMode === 1) {
      // Spotter Front-Quarter Wheel Cam (watch front tire climb ledges!)
      desired.set(st.x + fx * 4.9 + rx * 4.4, st.y + 2.05, -st.s + fz * 4.9 + rz * 4.4)
      look.set(st.x + fx * 0.6, st.y + 0.85, -st.s + fz * 0.6)
    } else {
      // High Line Overhead Cam (read boulder lines and gates ahead)
      desired.set(st.x - fx * 12.2, st.y + 11.4, -st.s - fz * 12.2)
      look.set(st.x + fx * 7.8, st.y + 0.5, -st.s + fz * 7.8)
    }
    const floor = ground(desired.x, -desired.z) + 0.85
    desired.y = max(desired.y, floor)
    const k = 1 - Math.exp(-dt * 7.5)
    camPos.lerp(desired, k)
    camTarget.lerp(look, k)
    camera.position.copy(camPos)
    camera.position.y += shake * sin(time * 72) * 0.14
    camera.aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight)
    camera.fov = camera.aspect < 0.9 ? 66 : 56
    camera.updateProjectionMatrix()
    camera.lookAt(camTarget)

    updateCanyon(camera, time, dt, st)
    renderer.render(scene, camera)

    return {
      progress: Math.round((st.s / length) * 100),
      distance: st.s, gate: st.gate, hits: st.hits,
      gates: `${st.hits}/${gates.length}`,
      gear: st.lowRange ? '4-LO' : '4-HI',
      speed: Math.round(abs(st.speed) * 3.6),
      pitch: Math.round((st.pitch * 180) / PI),
      roll: Math.round((st.roll * 180) / PI),
      integrity: st.integrity,
      sand: st.sandDepth > 0.35,
      section: st.sectionName,
      elapsed: st.elapsed + st.penalty,
      cam: camNames[camMode],
      hint: st.hint,
    }
  }

  function dispose() {
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose?.()
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) {
          m.map?.dispose?.()
          m.dispose?.()
        }
      }
    })
  }

  return { step, toggleLow, toggleCam, recover, dispose }
}
