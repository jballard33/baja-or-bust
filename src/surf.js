import * as T from 'three'
import { ocean } from './surf-ocean.js'
import { surfer } from './surf-rider.js'

const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const ease = (x, goal, rate, dt) => x + (goal - x) * (1 - Math.exp(-rate * dt))

// Pure California-Games / WSL-style 10.0 Judge Scorecard calculation.
export function judgeScore({ score = 0, turns = 0, barrelTime = 0, airs = 0, wipeouts = 0 }) {
  const raw =
    2.4 +
    Math.min(3.8, score / 340) +
    Math.min(1.6, turns * 0.22) +
    Math.min(1.6, barrelTime * 0.45) +
    Math.min(1.2, airs * 0.45) -
    wipeouts * 0.55
  return +clamp(raw, 1.0, 10.0).toFixed(1)
}

// Upgraded Baja Surfing: 2D face + pocket/barrel stalling, interactive mid-air
// grabs & 360/720 spins, combo trick chains, and 10.0 judge scorecards.
export function surfSession({ renderer, cue, done, conditions, rideSeconds, onPaddle }) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(44, 1, 0.055, 600)
  const { height, period, wind, board } = conditions
  const rollingStart = rideSeconds != null
  const duration = rideSeconds ?? Math.round(38 + period * 0.7)
  const rider = surfer(scene, board)
  const water = ocean(scene, conditions)

  let phase = 'wait',
    time = 0,
    remaining = duration,
    timer = 0,
    distance = 0,
    travel = 0
  let speed = 0,
    score = 0,
    turns = 0,
    wipeouts = 0,
    airs = 0,
    combo = 0,
    last = 0
  let line = 0.53,
    pocket = 0.05, // -1 (deep behind curl) .. 0 (sweet pocket) .. +1 (out on open shoulder)
    velocity = 0,
    load = 0,
    danger = 0,
    cooldown = 0,
    heightGain = 0
  let thrust = 0,
    stood = 0,
    lean = 0,
    yaw = 0.55,
    charge = 0,
    jump = 0,
    jumpMax = 1.05,
    spin = 0,
    airSpins = 0,
    airGrab = false,
    airSpinAngle = 0
  let message = '',
    show = 0,
    wasBrake = false,
    wasUp = false,
    wasLeft = false,
    wasRight = false,
    ended = false
  let splash = 0,
    best = 0,
    drift = 0,
    aimY = 1.5,
    rideTime = 0,
    tube = 0,
    idle = 0
  let inBarrel = false,
    barrelRun = 0,
    barrelTotal = 0,
    barrelScore = 0
  const trickChain = []
  let airReady = true, lastInput = -Infinity, snapUntil = 0
  const bottom = rollingStart ? 0.3 : 0.23
  const lip = rollingStart ? 0.69 : 0.76

  const origin = new T.Vector3(),
    target = new T.Vector3()

  const addTrick = (name) => {
    trickChain.push(name)
    if (trickChain.length > 4) trickChain.shift()
  }

  const signal = (text, sound, dur = 1.15) => {
    message = text
    show = dur
    if (sound) cue(sound)
  }

  function standUp() {
    phase = 'ride'
    timer = idle = danger = 0
    velocity = -0.36
    pocket = 0.05
    speed = board ? 7.6 : 6.9
    last = 1
    best = line
    airReady = true
    lastInput = -Infinity
    snapUntil = 0
  }

  // Last Light runs straight from the road onto the set wave. The clock
  // keeps ticking through wipeouts, but a beginner gets back up automatically.
  if (rollingStart) {
    line = 0.82
    standUp()
  }

  // The turn signal and scoring must agree, even during recovery and cooldown.
  function scoringEdge() {
    const edge = line < bottom ? -1 : line > lip ? 1 : 0
    return edge !== last && cooldown <= 0 && timer > 0.36 ? edge : 0
  }

  const fall = (reason = 'Wipeout!') => {
    phase = 'fall'
    timer = jump = airSpins = airSpinAngle = 0
    airGrab = false
    inBarrel = false
    barrelRun = barrelScore = 0
    wipeouts++
    combo = last = 0
    trickChain.length = 0
    velocity = charge = 0
    splash = 1
    signal(reason, 'splash', 1.2)
  }

  function update(dt, input) {
    time += dt
    timer += dt
    show -= dt
    cooldown -= dt
    splash = Math.max(0, splash - dt * 1.9)

    const up = !!input.forward
    const down = !!input.back
    const left = !!input.left // Stall / tuck deep into the barrel!
    const right = !!input.right // Pump / race ahead down the line!
    const tap = !!input.brake && !wasBrake
    const pressUp = up && !wasUp
    const tapSpin = (left && !wasLeft) || (right && !wasRight)
    wasBrake = !!input.brake
    wasUp = up
    wasLeft = left
    wasRight = right

    if (phase !== 'wait') remaining = Math.max(0, remaining - dt)
    if (phase === 'wait' && (up || input.brake || down || right)) {
      onPaddle?.()
      phase = 'paddle'
      timer = 0
      cue('splash')
    }

    if (phase === 'paddle') {
      const paddle = up || input.brake || down || right
      thrust = ease(thrust, +paddle, 6, dt)
      charge = clamp(charge + (paddle ? (board ? 1.05 : 0.85) : -0.08) * dt)
      speed = 1 + charge * 4.2
      line = ease(line, 0.49 + 0.31 * charge, 3, dt)
      if (charge >= 1) {
        phase = 'ready'
        timer = 0
        cue('pickup')
      }
    } else if (phase === 'ready') {
      thrust = ease(thrust, 0, 6, dt)
      line = ease(line, 0.82, 3, dt)
      if (timer > 0.08 && (tap || down || pressUp)) {
        standUp()
        score += 35
        addTrick('Drop In')
        signal('On your feet  +35', 'success', 0.85)
      } else if (timer > 3.8) {
        phase = 'paddle'
        charge = 0.55
        cue('bump')
      }
    } else if (phase === 'fall') {
      speed = ease(speed, 0, 3, dt)
      line = ease(line, 0.49, 3, dt)
      pocket = ease(pocket, 0.15, 2, dt)
      if (timer > 1.35) {
        phase = 'paddle'
        charge = 0.42
        spin = heightGain = 0
        if (rollingStart) {
          standUp()
          signal('↓ Drop · Back on the wave!', null)
        }
      }
    } else if (phase === 'ride') {
      rideTime += dt
      const direction = +up - +down
      const horizontal = +right - +left
      if (tap && !jump) snapUntil = rideTime + 0.35
      if (direction || horizontal) lastInput = rideTime
      // The automatic drop-in alone shouldn't earn a barrel or distance bonus.
      const active = !rollingStart || rideTime - lastInput < 1.2
      const previous = velocity
      const compression = input.brake ? 1 : 0
      load = ease(load, compression, 7, dt)
      const agility = (0.62 + speed * 0.028) * (board ? 1.14 : 1)
      idle = direction ? 0 : idle + dt

      const desired = direction
        ? direction * agility
        : idle > 1.15
          ? -0.1 + 0.022 * Math.sin(rideTime * 2)
          : (0.49 - line) * 0.31
      const turn = direction && Math.sign(previous) !== direction
      velocity = ease(velocity, desired, turn ? 6.0 + 4 * load : 4.4, dt)
      const priorLine = line
      line = clamp(line + velocity * dt, 0.025, 1)

      // 2D pocket positioning: ← stalls back into the barrel, → races down the line!
      const pocketDrift = (speed - 6.8) * 0.045
      pocket = clamp(pocket + (horizontal * 0.82 + pocketDrift) * dt, -0.92, 0.92)
      if (right && !jump) {
        // Pumping forward boosts speed slightly while in the power pocket.
        speed = Math.min(14.6, speed + dt * (Math.abs(pocket) < 0.45 ? 1.35 : 0.45))
      } else if (left && !jump) {
        // Stalling drags hand in the face to let the barrel pitch over you!
        speed = Math.max(4.4, speed - dt * 2.1)
      }

      if (jump > 0) {
        // INTERACTIVE MID-AIR TRICK PHASE!
        jump = Math.max(0, jump - dt)
        const u = 1 - jump / jumpMax
        if (tapSpin && airSpins < 2 && u < 0.82) {
          airSpins++
          cue('click')
          signal(airSpins === 2 ? '720 SUPERMAN!!' : '360 AIR REVERSE!', null, 0.55)
        }
        if (input.brake && u > 0.12 && u < 0.88) {
          if (!airGrab) {
            airGrab = true
            cue('pickup')
            signal(airSpins ? '360 TAIL GRAB!!' : 'INDY TAIL GRAB!', null, 0.55)
          }
        }
        const targetSpin = Math.max(0.55, airSpins) * u
        airSpinAngle = ease(airSpinAngle, targetSpin, 10, dt)
        spin = airSpinAngle
        heightGain = (3.8 + (airGrab ? 0.55 : 0)) * u * (1 - u)
        line = 0.96 - 0.38 * u * u
        velocity = -0.52

        if (jump <= 0) {
          spin = heightGain = airSpinAngle = 0
          splash = 0.92
          turns++
          airs++
          combo = Math.min(8, combo + 1 + (airSpins > 0 && airGrab ? 1 : 0))
          let trickName = 'Lip Air'
          let base = 135
          if (airSpins >= 2 && airGrab) {
            trickName = '720 Tail Grab'
            base = 440
          } else if (airSpins >= 2) {
            trickName = '720 Air'
            base = 340
          } else if (airSpins === 1 && airGrab) {
            trickName = '360 Tail Grab'
            base = 320
          } else if (airSpins === 1) {
            trickName = '360 Air Reverse'
            base = 220
          } else if (airGrab) {
            trickName = 'Indy Tail Grab'
            base = 190
          }
          const pts = Math.round(base * (1 + (combo - 1) * 0.22))
          score += pts
          addTrick(trickName)
          signal(`${trickName}!  +${pts}`, 'success', 1.15)
          airSpins = 0
          airGrab = false
          last = 1
          best = line
          cooldown = 0.4
        }
      } else {
        const deltaY = height * (line * line - priorLine * priorLine)
        speed = Math.sqrt(Math.max(4, speed * speed - 18 * deltaY))
        const pocketBoost = Math.max(0, 1 - Math.abs(pocket) * 1.4) * 1.15
        speed = ease(
          speed,
          5.6 + height * 0.68 + period * 0.055 + pocketBoost - wind * 0.04 - 0.65 * load,
          0.46,
          dt,
        )

        const edge = scoringEdge()
        best = last > 0 ? Math.min(line, best) : Math.max(line, best)
        if (edge && direction === -edge) {
          const depth = edge < 0 ? bottom - best : best - lip
          const snap = rollingStart ? rideTime <= snapUntil : load > 0.38
          snapUntil = 0
          combo = Math.min(8, combo + 1)
          turns++
          const inSweetPocket = Math.abs(pocket) < 0.42
          const pts = Math.round(
            (58 + depth * 235 + 16 * height + (snap ? 45 : 0) + (inSweetPocket ? 30 : 0)) *
              (1 + (combo - 1) * 0.22),
          )
          score += pts
          speed = Math.min(14.5, speed + 1.35 + 0.42 * load + depth * 4.2)
          splash = snap ? 0.92 : 0.56
          const name = edge < 0 ? (snap && rollingStart ? 'Bottom Snap' : 'Bottom Turn') : snap ? 'Roundhouse Snap' : 'Cutback'
          addTrick(name)
          signal(`${name}  +${pts}`, 'pickup', 0.85)
          last = edge
          best = line
          cooldown = 0.52
        }

        // Launch Lip Air with Space (or high-speed boost off the lip)!
        if (line < 0.45) airReady = true
        if (airReady && line > 0.85 && direction > 0 && (input.brake || speed >= 10.6) && speed >= 7.1 && cooldown <= 0 && timer > 0.48) {
          if (rollingStart) airReady = false
          jumpMax = 1.05 + clamp((speed - 7.5) * 0.05, 0, 0.25)
          jump = jumpMax
          airSpins = 0
          airGrab = false
          danger = 0
          speed *= 0.93
          signal(rollingStart ? 'Air! Tap ← or → to spin · Hold Grab' :
            'AIR! Tap ←/→ to 360 · Hold Space to Grab!', 'air', 0.85)
        }

        const exposed = line < 0.065 || line > 0.955 || (tube > 0.78 && pocket < -0.78)
        danger = clamp(danger + dt * (exposed ? 0.88 + wind * 0.015 : -3.1))
        if (danger >= 1) fall(pocket < -0.75 ? 'Clamped by the barrel!' : 'Wipeout!')
      }

      // Pitching hollow barrel sections: stall with ← into the pocket to get shacked!
      const section = Math.sin((rideTime * Math.PI * 2) / (period * 0.72) - 1.45)
      tube = ease(tube, clamp((section - 0.3) * 1.95), 4, dt)
      const shackZone = tube > 0.62 && line > 0.24 && line < 0.68 && pocket > -0.68 && pocket < 0.38 && jump <= 0
      if (active && shackZone && phase === 'ride') {
        if (!inBarrel) {
          inBarrel = true
          barrelRun = 0
          barrelScore = 0
        }
        barrelRun += dt
        barrelTotal += dt
        const rate = 88 + combo * 16
        const tickPts = dt * rate
        score += tickPts
        barrelScore += tickPts
        if (show <= 0) {
          message = `IN THE BARREL! ${barrelRun.toFixed(1)}s  +${Math.round(barrelScore)}`
          show = 0.22
        }
      } else if (inBarrel) {
        // Shot cleanly out of the barrel spit!
        if (barrelRun >= 0.75 && phase === 'ride') {
          combo = Math.min(8, combo + 2)
          const spitBonus = Math.round((160 + barrelRun * 95) * (1 + (combo - 1) * 0.15))
          score += spitBonus
          turns++
          splash = 1
          addTrick(`Barrel ${barrelRun.toFixed(1)}s`)
          signal(`BARREL SPIT OUT!  +${spitBonus}`, 'spit', 1.35)
        }
        inBarrel = false
        barrelRun = barrelScore = 0
      }

      if (active) score += speed * dt * 0.55
      distance += speed * dt
    }

    if (phase !== 'ride') {
      load = ease(load, 0, 5, dt)
      tube = ease(tube, 0, 3, dt)
      inBarrel = false
    }
    travel += speed * dt
    stood = ease(stood, +(phase === 'ride'), phase === 'fall' ? 1.9 : 6.8, dt)
    lean = ease(lean, clamp(velocity * 1.38 + (airGrab ? 0.55 : 0), -1, 1), 7, dt)
    yaw = ease(yaw, phase === 'ride' ? -0.9 * velocity + (left ? 0.24 : right ? -0.18 : 0) : 0.53, 5, dt)
    drift = ease(drift, lean * 0.45 + tube * 0.55 - pocket * 0.75, 2.8, dt)
  }

  function status() {
    let hint, action
    let turn = '', turnProgress = 0, reverse = false
    if (phase === 'wait' || phase === 'paddle') {
      hint =
        phase === 'wait'
          ? 'Hold ↑ or Space to paddle into the set wave'
          : 'Paddling in  ·  ' + Math.floor(charge * 100) + '%'
      action = 'Paddle'
    } else if (phase === 'ready') {
      hint = 'Tap ↓ or Space to pop up!'
      action = 'Pop up'
    } else if (phase === 'fall') {
      hint = message || 'Wipeout!  ·  Paddling back out'
      action = 'Recover'
    } else if (jump > 0) {
      hint = show > 0 ? message : rollingStart ? 'Tap ← or → to spin · Hold Grab' :
        'Mid-air! Tap ←/→ to 360 · Hold Space for Grab'
      action = 'Grab'
    } else if (rollingStart) {
      // Keep the direction lit through the whole traverse. At the opposite
      // edge, a live turn takes priority over the previous trick's caption.
      const edge = scoringEdge()
      reverse = !!edge
      turn = (edge || last) > 0 ? 'down' : 'up'
      turnProgress = clamp((last > 0 ? lip - line : line - bottom) / (lip - bottom))
      const move = turn === 'up' ? '↑ Climb' : '↓ Drop'
      action = 'Snap'
      if (danger > 0.15 && pocket < -0.68) hint = '→ Pump out of the barrel!'
      else if (reverse) hint = move + (edge > 0 && airReady && speed >= 7.1 ?
        ' or hold ↑ + Snap for air' : ' now · Tap Snap')
      else if (show > 0) hint = message
      else if (tube > 0.52) hint = 'Barrel forming · Hold ← to stall'
      else hint = move + ' · Hold until the arrow flips'
    } else {
      turn = line < bottom ? 'up' : line > lip ? 'down' : ''
      action = airReady && line > 0.72 && speed >= 7.1 ? 'Launch Air' : 'Snap'
      if (danger > 0.15) hint = pocket < -0.68 ? '→ Race out of the closeout!' : line > 0.5 ? '↓ Drop back down!' : '↑ Carve back up!'
      else if (show > 0) hint = message
      else if (tube > 0.52) hint = 'BARREL FORMING! Hold ← to stall inside the green room!'
      else if (line < bottom) hint = '↑ Bottom turn  ·  → Pump for speed'
      else if (line > lip) {
        hint = '↓ Cutback down the face'
        if (airReady && speed >= 7.1) hint = '↑ + Space for Lip Air (←/→ 360!) or ↓ Cutback'
      }
      else hint = '↑/↓ Carve  ·  ← Stall for barrel  ·  → Pump speed  ·  Space Snap/Air'
    }
    const mult = combo > 1 ? ` · ×${(1 + 0.22 * (combo - 1)).toFixed(1)}` : ''
    return {
      score: Math.floor(score),
      remaining,
      airborne: jump > 0,
      turn, turnProgress, reverse,
      detail: `${Math.ceil(remaining)}s · ${Math.round(speed * 3.6)} km/h${mult}${inBarrel ? ' · SHACKED!' : ''}`,
      chain: trickChain.join(' → '),
      tube: inBarrel ? 1 : tube * 0.45,
      hint,
      action,
    }
  }

  function step(dt, input) {
    if (ended) return status()
    dt = Math.min(0.12, dt, remaining)
    const ticks = Math.max(1, Math.ceil(dt * 90))
    for (let i = 0; i < ticks; i++) update(dt / ticks, input)

    const falling = phase === 'fall' ? timer : 0
    const pose = {
      line,
      lean,
      yaw,
      stood,
      thrust,
      time,
      distance: travel,
      speed,
      heightGain,
      spin,
      falling,
      load: airGrab ? 1 : load,
      tube,
      splash,
      sunset: rollingStart ? 1 - remaining / duration : -1,
    }
    const contact = water.animate(dt, pose)
    rider.animate(pose, contact)

    const size = renderer.domElement
    const aspect = size.width / size.height
    camera.aspect = aspect
    // Dynamic barrel zoom-in + high-speed FOV rush!
    camera.fov = 43 + Math.max(0, 1.45 - aspect) * 22 + speed * 0.34 - (inBarrel ? 4.5 : 0)
    camera.updateProjectionMatrix()
    const zoom = Math.max(1, 0.65 / aspect) * (inBarrel ? 0.84 : 1)
    aimY = ease(aimY, contact.y * 0.53 + 0.62 + stood * 0.37 + heightGain * 0.45, 3.8, dt)
    const range = 1 + speed * 0.015
    origin.set(
      -3.1 * range * zoom + drift,
      aimY + 0.9 + 0.22 * (1 - stood) + Math.sin(time * 1.4) * 0.055 - (inBarrel ? 0.22 : 0),
      1.62 + 5.01 * range * zoom + 0.33 * (contact.z - 1.5),
    )
    target.set(0.66 * Math.min(aspect, 1.5) - pocket * 0.45, aimY, contact.z - 0.14)
    camera.position.copy(origin)
    camera.lookAt(target)
    camera.rotateZ(0.028 * lean)
    renderer.render(scene, camera)

    const result = status()
    if (remaining <= 0 && !ended) {
      ended = true
      const judge = judgeScore({ score: Math.floor(score), turns, barrelTime: barrelTotal, airs, wipeouts })
      done({
        score: Math.floor(score),
        turns,
        distance: Math.round(distance),
        wipeouts,
        airs,
        barrelTime: +barrelTotal.toFixed(1),
        judge,
      })
    }
    return result
  }

  function dispose() {
    ended = true
    const trash = new Set()
    scene.traverse((o) => {
      if (o.geometry) trash.add(o.geometry)
      if (o.material) {
        for (const mat of [o.material].flat()) {
          if (mat.map) trash.add(mat.map)
          for (const u of Object.values(mat.uniforms || {})) if (u.value?.isTexture) trash.add(u.value)
          trash.add(mat)
        }
      }
    })
    for (const item of trash) item.dispose()
    scene.clear()
  }
  return { step, dispose }
}
