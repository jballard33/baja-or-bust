import * as T from 'three'
import { createVan } from './van.js'

export const RIGS = [
  {
    id: 'sprinter',
    name: 'Baja Sprinter 4×4',
    level: 1,
    cost: 0,
    perk: 'Balanced highway cruiser & mobile surf camp',
    gripBonus: 0,
    crawlBonus: 0,
  },
  {
    id: 'tacoma',
    name: 'Sierra Tacoma Overland',
    level: 2,
    cost: 2,
    perk: 'Wedge rooftop tent · +10% dirt grip & faster crawl torque',
    gripBonus: 0.1,
    crawlBonus: 0.08,
  },
  {
    id: 'bronco',
    name: '’76 Baja Bronco 4×4',
    level: 3,
    cost: 4,
    perk: 'Vintage desert runner · +16% off-road grip & rock clearance',
    gripBonus: 0.16,
    crawlBonus: 0.14,
  },
]

function makePlateTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#182428'
  ctx.fillRect(0, 0, 256, 128)
  ctx.strokeStyle = '#ffbf39'
  ctx.lineWidth = 8
  ctx.strokeRect(8, 8, 240, 112)
  ctx.fillStyle = '#ffbf39'
  ctx.font = '900 54px Arial'
  ctx.textAlign = 'center'
  ctx.fillText('OR BUST', 128, 86, 224)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function makeWheelSet(root, radius, width, trackX, frontZ, rearZ) {
  const tireMat = new T.MeshLambertMaterial({ color: 0x1c1e21 })
  const rimMat = new T.MeshStandardMaterial({ color: 0x3b4349, metalness: 0.55, roughness: 0.35 })
  const lugMat = new T.MeshStandardMaterial({ color: 0xc9b48a, metalness: 0.65, roughness: 0.3 })
  const wheels = []
  const frontWheels = []

  function oneWheel() {
    const spin = new T.Group()
    const tire = new T.Mesh(new T.CylinderGeometry(radius, radius, width, 18), tireMat)
    tire.rotation.z = Math.PI / 2
    tire.castShadow = true
    spin.add(tire)
    const rim = new T.Mesh(new T.CylinderGeometry(radius * 0.6, radius * 0.6, width + 0.03, 12), rimMat)
    rim.rotation.z = Math.PI / 2
    spin.add(rim)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6
      const lug = new T.Mesh(new T.BoxGeometry(width + 0.05, 0.05, 0.05), lugMat)
      lug.position.set(0, Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34)
      spin.add(lug)
    }
    return spin
  }

  for (const [sx, sz, isFront] of [
    [-trackX, frontZ, true],
    [trackX, frontZ, true],
    [-trackX, rearZ, false],
    [trackX, rearZ, false],
  ]) {
    const pivot = new T.Group()
    pivot.position.set(sx, radius, sz)
    const spin = oneWheel()
    pivot.add(spin)
    root.add(pivot)
    wheels.push(spin)
    if (isFront) frontWheels.push(pivot)
  }
  return { wheels, frontWheels }
}

function makeSurfboard(colorHex = 0x16c2b0) {
  const g = new T.Group()
  const mat = new T.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.08 })
  const stripeMat = new T.MeshStandardMaterial({ color: 0xfff5d4, roughness: 0.3 })
  const body = new T.Mesh(new T.SphereGeometry(1, 16, 12), mat)
  body.scale.set(0.28, 0.055, 1.35)
  body.castShadow = true
  const stripe = new T.Mesh(new T.BoxGeometry(0.08, 0.115, 2.2), stripeMat)
  g.add(body, stripe)
  return { group: g, mat }
}

// Rig 1: Lifted Sierra Tacoma Overland 4x4 with wedge rooftop tent, snorkel & traction boards.
function createTacoma() {
  const group = new T.Group()
  const body = new T.Group()
  group.add(body)

  const paintMat = new T.MeshStandardMaterial({ color: 0xf4e6cf, roughness: 0.42, metalness: 0.14 })
  const stripe1Mat = new T.MeshStandardMaterial({ color: 0xd3501b, roughness: 0.45 })
  const stripe2Mat = new T.MeshStandardMaterial({ color: 0xf87a1f, roughness: 0.45 })
  const stripe3Mat = new T.MeshStandardMaterial({ color: 0xffb332, roughness: 0.45 })
  const trimMat = new T.MeshStandardMaterial({ color: 0x202529, roughness: 0.78 })
  const steelMat = new T.MeshStandardMaterial({ color: 0x2b3238, roughness: 0.52, metalness: 0.4 })
  const glassMat = new T.MeshStandardMaterial({ color: 0x172b33, roughness: 0.12, metalness: 0.72 })
  const tentShellMat = new T.MeshStandardMaterial({ color: 0x1f262b, roughness: 0.55 })
  const tentCanvasMat = new T.MeshLambertMaterial({ color: 0xb59f75 })
  const orangeMat = new T.MeshStandardMaterial({ color: 0xf05a24, roughness: 0.5 })
  const amberMat = new T.MeshBasicMaterial({ color: 0xffb830 })
  const headMat = new T.MeshBasicMaterial({ color: 0xfff7dc })
  const brakeMat = new T.MeshStandardMaterial({ color: 0x991914, emissive: 0xff2b18, emissiveIntensity: 0.27 })

  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = body) => {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    m.castShadow = true
    m.receiveShadow = true
    parent.add(m)
    return m
  }

  // Chassis underbody & high-clearance steel skid plate.
  add(new T.BoxGeometry(1.76, 0.24, 4.95), trimMat, 0, 0.56, 0)
  // Main hood, double-cab body & pickup bed.
  add(new T.BoxGeometry(1.94, 0.68, 5.15), paintMat, 0, 1.02, 0.05)
  add(new T.BoxGeometry(1.88, 0.24, 1.68), paintMat, 0, 1.4, -1.68, 0.06) // Sculpted hood
  add(new T.BoxGeometry(1.82, 0.8, 2.02), paintMat, 0, 1.72, -0.14) // Double cab
  // Bed interior dark liner
  add(new T.BoxGeometry(1.66, 0.45, 1.72), trimMat, 0, 1.24, 1.65)
  // Retro tri-color Baja stripes down both flanks.
  for (const sx of [-0.985, 0.985]) {
    add(new T.BoxGeometry(0.03, 0.09, 4.95), stripe1Mat, sx, 1.14, 0.05)
    add(new T.BoxGeometry(0.03, 0.08, 4.95), stripe2Mat, sx, 1.05, 0.05)
    add(new T.BoxGeometry(0.03, 0.07, 4.95), stripe3Mat, sx, 0.97, 0.05)
    // Flared black wheel arches & rock sliders.
    add(new T.BoxGeometry(0.14, 0.34, 1.12), trimMat, sx * 1.01, 0.88, -1.64)
    add(new T.BoxGeometry(0.14, 0.34, 1.12), trimMat, sx * 1.01, 0.88, 1.62)
    add(new T.BoxGeometry(0.16, 0.1, 2.1), steelMat, sx * 1.03, 0.58, 0)
  }
  // Windshield, rear cab glass & side windows.
  add(new T.BoxGeometry(1.66, 0.66, 0.08), glassMat, 0, 1.76, -1.12, -0.44)
  add(new T.BoxGeometry(1.64, 0.56, 0.08), glassMat, 0, 1.78, 0.86)
  for (const sx of [-0.92, 0.92]) add(new T.BoxGeometry(0.06, 0.56, 1.74), glassMat, sx, 1.76, -0.12)

  // Aggressive off-road grille, 3 amber raptor lights, steel bumper & skid plate.
  add(new T.BoxGeometry(1.56, 0.44, 0.14), trimMat, 0, 1.08, -2.54)
  for (const ax of [-0.3, 0, 0.3]) add(new T.BoxGeometry(0.12, 0.07, 0.08), amberMat, ax, 1.18, -2.62)
  for (const sx of [-0.74, 0.74]) add(new T.BoxGeometry(0.32, 0.2, 0.09), headMat, sx, 1.12, -2.56)
  add(new T.BoxGeometry(2.02, 0.34, 0.36), steelMat, 0, 0.74, -2.64)
  add(new T.BoxGeometry(0.95, 0.28, 0.42), steelMat, 0, 0.54, -2.55, 0.45) // Front bash skid
  for (const sx of [-0.52, 0.52]) add(new T.BoxGeometry(0.11, 0.14, 0.14), orangeMat, sx, 0.72, -2.84) // Tow shackles

  // Raised passenger-side overland snorkel.
  add(new T.BoxGeometry(0.14, 0.14, 0.82), trimMat, 1.02, 1.38, -1.45)
  add(new T.BoxGeometry(0.13, 0.92, 0.14), trimMat, 1.0, 1.82, -1.06, -0.24)
  add(new T.BoxGeometry(0.22, 0.16, 0.24), trimMat, 0.98, 2.26, -0.92)

  // Steel bed rack + Wedge Rooftop Tent (RTT) + orange traction boards + surfboard!
  for (const sx of [-0.82, 0.82]) {
    for (const sz of [0.95, 2.38]) add(new T.BoxGeometry(0.09, 0.88, 0.09), steelMat, sx, 1.76, sz)
    add(new T.BoxGeometry(0.09, 0.09, 1.62), steelMat, sx, 2.18, 1.66)
  }
  // Low-profile hard-shell wedge rooftop tent perched over the bed rack.
  add(new T.BoxGeometry(1.74, 0.28, 2.36), tentShellMat, 0, 2.34, 1.24)
  add(new T.BoxGeometry(1.68, 0.16, 2.26), tentCanvasMat, 0, 2.22, 1.24)
  // Cab roof rack + LED lightbar + side roll-out awning.
  add(new T.BoxGeometry(1.66, 0.09, 1.85), steelMat, 0, 2.18, -0.18)
  add(new T.BoxGeometry(1.36, 0.1, 0.12), headMat, 0, 2.26, -1.02)
  add(new T.BoxGeometry(0.18, 0.18, 2.65), trimMat, 0.96, 2.22, 0.35) // Side awning case
  // Orange recovery traction boards mounted on driver-side bed rack.
  add(new T.BoxGeometry(0.09, 0.34, 1.15), orangeMat, -0.92, 1.78, 1.66)

  // Surfboard strapped atop the tent/rack.
  const surf = makeSurfboard(0x14c4b2)
  surf.group.position.set(0.32, 2.54, 0.38)
  body.add(surf.group)

  // Rear steel bumper, spare tire carrier, license plate & brake lights.
  add(new T.BoxGeometry(1.98, 0.3, 0.32), steelMat, 0, 0.72, 2.66)
  const plate = new T.Mesh(
    new T.PlaneGeometry(0.42, 0.21),
    new T.MeshBasicMaterial({ map: makePlateTexture() }),
  )
  plate.position.set(0, 0.74, 2.84)
  body.add(plate)
  const brakeLights = []
  for (const sx of [-0.84, 0.84]) {
    const bl = add(new T.BoxGeometry(0.22, 0.36, 0.1), brakeMat, sx, 1.12, 2.64)
    brakeLights.push(bl)
  }

  // Optional upgrade locking expedition cargo box mounted in the bed.
  const lockBox = add(new T.BoxGeometry(1.42, 0.44, 0.75), steelMat, 0, 1.48, 2.1)
  lockBox.visible = false

  const { wheels, frontWheels } = makeWheelSet(group, 0.47, 0.34, 0.98, -1.64, 1.62)

  function repaint(colors) {
    paintMat.color.set(colors[0])
    stripe1Mat.color.set(colors[2])
    stripe2Mat.color.set(colors[3])
    stripe3Mat.color.set(colors[4])
  }

  function applyUpgrades(gear = []) {
    const hasTires = gear.includes('tires')
    const scale = hasTires ? 1.1 : 1
    wheels.forEach((w) => w.scale.set(scale, scale, scale))
    body.position.y = hasTires ? 0.08 : 0
    lockBox.visible = gear.includes('lock')
    surf.mat.color.setHex(gear.includes('board') ? 0xffc838 : 0x14c4b2)
  }

  return { group, wheels, frontWheels, brakeLights, repaint, applyUpgrades }
}

// Rig 2: Vintage '76 Baja Bronco 4x4 desert runner with white hardtop, KC rally lights & swing-out spare.
function createBronco() {
  const group = new T.Group()
  const body = new T.Group()
  group.add(body)

  const paintMat = new T.MeshStandardMaterial({ color: 0xd95f2e, roughness: 0.4, metalness: 0.14 })
  const topMat = new T.MeshStandardMaterial({ color: 0xfff4da, roughness: 0.45 })
  const accentMat = new T.MeshStandardMaterial({ color: 0xffb838, roughness: 0.42 })
  const trimMat = new T.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.78 })
  const chromeMat = new T.MeshStandardMaterial({ color: 0xd9e0df, roughness: 0.25, metalness: 0.78 })
  const glassMat = new T.MeshStandardMaterial({ color: 0x182f36, roughness: 0.12, metalness: 0.72 })
  const headMat = new T.MeshBasicMaterial({ color: 0xfff7dc })
  const amberMat = new T.MeshBasicMaterial({ color: 0xffc53b })
  const brakeMat = new T.MeshStandardMaterial({ color: 0x991914, emissive: 0xff2b18, emissiveIntensity: 0.27 })

  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = body) => {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    m.castShadow = true
    m.receiveShadow = true
    parent.add(m)
    return m
  }

  // Short-wheelbase classic boxy Bronco lower tub & long flat hood.
  add(new T.BoxGeometry(1.74, 0.24, 4.25), trimMat, 0, 0.56, 0)
  add(new T.BoxGeometry(1.94, 0.78, 4.44), paintMat, 0, 1.08, 0)
  add(new T.BoxGeometry(1.88, 0.14, 1.56), paintMat, 0, 1.5, -1.36)
  // Iconic white horizontal heritage side panel & chrome trim bar.
  for (const sx of [-0.985, 0.985]) {
    add(new T.BoxGeometry(0.035, 0.28, 4.3), topMat, sx, 1.12, 0)
    add(new T.BoxGeometry(0.045, 0.05, 4.32), chromeMat, sx, 1.28, 0)
    add(new T.BoxGeometry(0.045, 0.05, 4.32), chromeMat, sx, 0.96, 0)
    // Cut-out Baja desert fender flares.
    add(new T.BoxGeometry(0.18, 0.36, 1.15), trimMat, sx * 1.02, 0.88, -1.38)
    add(new T.BoxGeometry(0.18, 0.36, 1.15), trimMat, sx * 1.02, 0.88, 1.38)
  }

  // Iconic boxy white removable hardtop + upright vintage greenhouse.
  add(new T.BoxGeometry(1.86, 0.82, 2.74), topMat, 0, 1.86, 0.72)
  add(new T.BoxGeometry(1.92, 0.1, 2.82), topMat, 0, 2.28, 0.72)
  // Upright windshield, side windows & rear hatch glass.
  add(new T.BoxGeometry(1.66, 0.64, 0.08), glassMat, 0, 1.84, -0.66, -0.22)
  add(new T.BoxGeometry(1.56, 0.56, 0.08), glassMat, 0, 1.88, 2.1)
  for (const sx of [-0.94, 0.94]) add(new T.BoxGeometry(0.06, 0.58, 2.38), glassMat, sx, 1.86, 0.74)

  // Classic white recessed front grille + round headlights + tubular Baja prerunner bumper!
  add(new T.BoxGeometry(1.76, 0.46, 0.12), topMat, 0, 1.18, -2.2)
  add(new T.BoxGeometry(1.22, 0.24, 0.14), trimMat, 0, 1.18, -2.22)
  for (const sx of [-0.68, 0.68]) {
    const hl = add(new T.CylinderGeometry(0.15, 0.15, 0.12, 12), headMat, sx, 1.2, -2.24, Math.PI / 2)
    hl.castShadow = false
    add(new T.BoxGeometry(0.18, 0.08, 0.08), amberMat, sx, 0.98, -2.24)
  }
  // Prerunner tubular bumper + front skid plate.
  add(new T.BoxGeometry(2.04, 0.2, 0.24), trimMat, 0, 0.78, -2.38)
  add(new T.BoxGeometry(1.02, 0.34, 0.16), trimMat, 0, 1.02, -2.44)
  add(new T.BoxGeometry(0.95, 0.3, 0.42), chromeMat, 0, 0.56, -2.26, 0.45)

  // 4 round KC-style desert rally lights across the roof bar!
  add(new T.BoxGeometry(1.74, 0.08, 0.08), trimMat, 0, 2.38, -0.52)
  for (const lx of [-0.54, -0.18, 0.18, 0.54]) {
    add(new T.CylinderGeometry(0.12, 0.12, 0.14, 12), trimMat, lx, 2.48, -0.54, Math.PI / 2)
    add(new T.CylinderGeometry(0.1, 0.1, 0.04, 12), amberMat, lx, 2.48, -0.61, Math.PI / 2)
  }

  // Roof safari basket + surfboard.
  add(new T.BoxGeometry(1.56, 0.12, 2.1), trimMat, 0, 2.38, 0.85)
  const surf = makeSurfboard(0x16c2b0)
  surf.group.position.set(0.15, 2.5, 0.72)
  body.add(surf.group)

  // Rear swing-out spare tire, red Baja jerry can, bumper, plate & brake lights!
  add(new T.BoxGeometry(2.0, 0.26, 0.28), trimMat, 0, 0.74, 2.32)
  const spare = add(new T.CylinderGeometry(0.45, 0.45, 0.3, 16), trimMat, -0.42, 1.32, 2.44, Math.PI / 2)
  add(new T.CylinderGeometry(0.24, 0.24, 0.32, 10), chromeMat, -0.42, 1.32, 2.44, Math.PI / 2)
  spare.castShadow = true
  // Red jerry can on right swing arm
  add(new T.BoxGeometry(0.36, 0.48, 0.22), accentMat, 0.48, 1.34, 2.38)
  const plate = new T.Mesh(
    new T.PlaneGeometry(0.42, 0.21),
    new T.MeshBasicMaterial({ map: makePlateTexture() }),
  )
  plate.position.set(0.44, 0.76, 2.48)
  body.add(plate)
  const brakeLights = []
  for (const sx of [-0.88, 0.88]) {
    brakeLights.push(add(new T.BoxGeometry(0.16, 0.38, 0.1), brakeMat, sx, 1.18, 2.24))
  }

  // Optional upgrade rear expedition vault box.
  const lockBox = add(new T.BoxGeometry(0.65, 0.36, 0.34), trimMat, 0.48, 1.1, 2.42)
  lockBox.visible = false

  const { wheels, frontWheels } = makeWheelSet(group, 0.49, 0.36, 0.99, -1.38, 1.38)

  function repaint(colors) {
    paintMat.color.set(colors[2])
    topMat.color.set(colors[1])
    accentMat.color.set(colors[3])
  }

  function applyUpgrades(gear = []) {
    const hasTires = gear.includes('tires')
    const scale = hasTires ? 1.1 : 1
    wheels.forEach((w) => w.scale.set(scale, scale, scale))
    body.position.y = hasTires ? 0.08 : 0
    lockBox.visible = gear.includes('lock')
    surf.mat.color.setHex(gear.includes('board') ? 0xffc838 : 0x16c2b0)
  }

  return { group, wheels, frontWheels, brakeLights, repaint, applyUpgrades }
}

export function createRig(rigId = 'sprinter') {
  if (rigId === 'tacoma') return createTacoma()
  if (rigId === 'bronco') return createBronco()
  const van = createVan()
  // Visible upgrade hook on the Sprinter too (lifted AT tires look + heavy-duty front skid/bull bar).
  const bullBar = new T.Mesh(
    new T.BoxGeometry(1.38, 0.28, 0.18),
    new T.MeshStandardMaterial({ color: 0x22272c, roughness: 0.55, metalness: 0.45 }),
  )
  bullBar.position.set(0, 0.92, -3.14)
  bullBar.visible = false
  van.group.add(bullBar)
  return {
    ...van,
    applyUpgrades(gear = []) {
      const hasTires = gear.includes('tires')
      const s = hasTires ? 1.08 : 1
      van.wheels.forEach((w) => w.scale.set(s, s, s))
      bullBar.visible = hasTires || gear.includes('lock')
    },
  }
}
