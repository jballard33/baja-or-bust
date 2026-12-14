import * as T from 'three'
import { road, ground, stops, random, clamp, sin, cos, abs } from './route.js'

// Deterministic Baja free-range cattle along Mex-1.
// During the day they graze safely off the shoulder; at night they wander onto the dark asphalt!
export const herd = (() => {
  const rng = random(4109)
  const list = []
  let id = 0
  for (let s = 140; s < 4520; s += 135 + Math.floor(rng() * 55)) {
    // Keep stop turnouts & plazas clear of cattle.
    if (stops.some((st) => abs(s - st.s) < 58)) continue
    const coat = rng() < 0.62 ? 'black' : rng() < 0.85 ? 'brindle' : 'spotted'
    list.push({
      id: id++,
      s,
      baseX: (rng() - 0.5) * 4.4,
      daySide: rng() < 0.5 ? -1 : 1,
      amp: 1.45 + rng() * 1.4,
      phase: rng() * Math.PI * 2,
      speed: 0.36 + rng() * 0.24,
      coat,
      scale: 1.12 + rng() * 0.2,
    })
  }
  return list
})()

export function cowPosition(cow, elapsed, isNight) {
  if (!isNight) {
    // Grazing peacefully off the paved shoulder in daylight.
    const x = cow.daySide * (7.2 + (cow.id % 3) * 1.1)
    return { x, yaw: cow.daySide > 0 ? -Math.PI * 0.55 : Math.PI * 0.55, walking: false }
  }
  const wave = sin(elapsed * cow.speed + cow.phase)
  const vel = cos(elapsed * cow.speed + cow.phase)
  const x = clamp(cow.baseX + wave * cow.amp, -3.7, 3.7)
  // Face across the highway in the direction of travel so headlights catch its profile & eyes.
  const yaw = vel >= 0 ? Math.PI * 0.45 : -Math.PI * 0.45
  return { x, yaw, walking: abs(vel) > 0.15 }
}

// Build one stylized low-poly Baja free-range steer with reflective night eyes.
function buildCowMesh(coat) {
  const g = new T.Group()
  const bodyHex = coat === 'black' ? 0x2a2428 : coat === 'brindle' ? 0x5c3929 : 0xefe5d4
  const patchHex = coat === 'spotted' ? 0x261e1d : 0x3b2c25
  const bodyMat = new T.MeshLambertMaterial({ color: bodyHex })
  const patchMat = new T.MeshLambertMaterial({ color: patchHex })
  const hornMat = new T.MeshLambertMaterial({ color: 0xf7ebd2 })
  const muzzleMat = new T.MeshLambertMaterial({ color: coat === 'black' ? 0x4b4042 : 0xd3a192 })
  const eyeMat = new T.MeshBasicMaterial({ color: 0xffee75 }) // Tapetum eye-shine in high beams!

  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    m.castShadow = true
    m.receiveShadow = true
    g.add(m)
    return m
  }

  // Barrel torso & shoulders.
  add(new T.BoxGeometry(0.84, 0.86, 1.72), bodyMat, 0, 1.16, 0)
  add(new T.BoxGeometry(0.88, 0.42, 0.56), patchMat, 0, 1.38, 0.36)
  if (coat === 'spotted') {
    add(new T.BoxGeometry(0.87, 0.44, 0.62), patchMat, 0, 1.15, -0.35)
  }
  // Neck, boxy ranch-steer head, ears, snout & curved horns.
  const head = new T.Group()
  head.position.set(0, 1.46, 0.96)
  g.add(head)
  const hAdd = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    m.castShadow = true
    head.add(m)
    return m
  }
  hAdd(new T.BoxGeometry(0.48, 0.52, 0.46), bodyMat, 0, -0.05, -0.1, 0.25)
  hAdd(new T.BoxGeometry(0.44, 0.42, 0.58), bodyMat, 0, 0.04, 0.26, 0.18)
  hAdd(new T.BoxGeometry(0.38, 0.24, 0.26), muzzleMat, 0, -0.08, 0.56, 0.12)
  for (const s of [-1, 1]) {
    // Ears
    hAdd(new T.BoxGeometry(0.28, 0.11, 0.16), bodyMat, s * 0.32, 0.16, 0.12, 0, 0, s * 0.28)
    // Desert longhorn curves
    hAdd(new T.CylinderGeometry(0.02, 0.048, 0.42, 6), hornMat, s * 0.34, 0.32, 0.12, 0.2, 0, -s * 1.05)
    // Reflective eyes that glint in the Sprinter's headlights at night!
    const eye = new T.Mesh(new T.SphereGeometry(0.075, 8, 8), eyeMat)
    eye.position.set(s * 0.23, 0.11, 0.41)
    head.add(eye)
  }

  // Four animated legs.
  const legs = []
  for (const [lx, lz] of [
    [-0.28, 0.58],
    [0.28, 0.58],
    [-0.28, -0.58],
    [0.28, -0.58],
  ]) {
    const leg = add(new T.BoxGeometry(0.18, 0.84, 0.19), bodyMat, lx, 0.42, lz)
    legs.push(leg)
  }
  // Swishing tail.
  const tail = add(new T.BoxGeometry(0.08, 0.62, 0.08), patchMat, 0, 1.02, -0.94, 0.25)
  g.userData = { legs, head, tail, eyeMat }
  return g
}

// Pool of 6 reusable 3D cattle positioned around the player along Mex-1.
export function createCattle(scene) {
  const pool = [
    buildCowMesh('black'),
    buildCowMesh('black'),
    buildCowMesh('brindle'),
    buildCowMesh('black'),
    buildCowMesh('spotted'),
    buildCowMesh('black'),
  ]
  for (const cow of pool) {
    cow.visible = false
    scene.add(cow)
  }

  return function updateCattle(p, time, isNight) {
    // Find nearest 6 cows within [-25m, +160m] of the Sprinter.
    const nearby = []
    for (const c of herd) {
      if (c.s >= p.s - 25 && c.s <= p.s + 160) {
        nearby.push(c)
        if (nearby.length === pool.length) break
      }
    }
    for (let i = 0; i < pool.length; i++) {
      const mesh = pool[i]
      const c = nearby[i]
      if (!c) {
        mesh.visible = false
        continue
      }
      mesh.visible = true
      const pos = cowPosition(c, p.elapsed || time, isNight)
      const wx = road(c.s) + pos.x
      const wy = ground(c.s, pos.x)
      mesh.position.set(wx, wy, -c.s)
      mesh.rotation.y = pos.yaw
      mesh.scale.setScalar(c.scale)

      const { legs, head, tail, eyeMat } = mesh.userData
      const stride = pos.walking ? sin(time * 5.2 + c.phase) * 0.24 : 0
      legs[0].rotation.x = stride
      legs[3].rotation.x = stride
      legs[1].rotation.x = -stride
      legs[2].rotation.x = -stride
      head.rotation.x = pos.walking ? 0.06 * sin(time * 2.4 + c.phase) : 0.42 + 0.08 * sin(time * 1.8 + c.phase)
      tail.rotation.z = sin(time * 3.6 + c.phase) * 0.22
      // Bright amber eye-shine pops vividly in the dark!
      eyeMat.color.setHex(isNight ? 0xfff08a : 0x221c18)
    }
  }
}
