import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { random, clamp } from './route.js'
import { paint, softDisc } from './textures.js'
import { atmosphere } from './sky.js'
import { createProps } from './props.js'

const { sin, cos, abs, min, max, PI } = Math
const soft = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const ramp = (s, start, len) => soft((s - start) / len)
const bell = (s, c, w) => max(0, 1 - ((s - c) / w) ** 2) ** 2

// Cataviña -> Misión Santa María 4x4 trail centerline & 10 numbered gates.
// Gate 1 remains at 17 m so the Quick Start rock-crawl lesson works seamlessly.
const pins = [
  [0, 0],
  [17, 3.3],
  [36, -3.1],
  [56, -7.2],
  [77, 0.8],
  [96, 6.8],
  [116, 1.2],
  [136, -6.2],
  [155, -0.4],
  [176, 6.4],
  [195, 1.8],
]
export const length = pins.at(-1)[0]

export function path(s) {
  let i = 1
  while (i < pins.length - 1 && s > pins[i][0]) i++
  const [a, x] = pins[i - 1],
    [b, y] = pins[i]
  const before = pins[max(0, i - 2)][1],
    after = pins[min(i + 1, pins.length - 1)][1]
  const t = clamp((s - a) / (b - a))
  const v = (y - before) * 0.5,
    w = (after - x) * 0.5
  return x + t * (v + t * (3 * (y - x) - 2 * v - w + t * (2 * (x - y) + v + w)))
}

export const heading = (s) => Math.atan((path(s + 1) - path(s - 1)) / 2)
export const gates = pins
  .slice(1)
  .map(([s, x], i) => ({ s, x, half: [2.75, 2.38, 2.24, 2.36, 2.12, 2.42, 2.2, 2.28, 2.18, 3.0][i] }))

export function section(s) {
  if (s < 46) return 'Cataviña Boulder Field'
  if (s < 104) return 'The Widowmaker Descent'
  if (s < 148) return 'Santa María Palm Oasis'
  return 'Misión Santa María Ruins'
}

// Elevation profile modeled on the real Cataviña -> Misión Santa María 4x4 route:
// granite boulder saddle -> steep Widowmaker rocky drop -> sandy palm oasis -> mission shelf climb.
function relief(s) {
  return (
    22.0 +
    5.4 * ramp(s, 8, 34) - // Climb over the Cataviña granite saddle
    6.4 * ramp(s, 46, 20) - // Upper Widowmaker ledges
    6.2 * ramp(s, 68, 18) - // Lower Widowmaker steep granite drop
    3.6 * ramp(s, 86, 16) + // Drop into the Santa María canyon floor (y ~ 11.2 m)
    0.5 * sin(s * 0.09) * bell(s, 126, 24) + // Subtle oasis wash undulation
    4.6 * ramp(s, 148, 16) + // Climb out of the palm oasis
    5.8 * ramp(s, 165, 16) + // Upper granite steps
    2.9 * ramp(s, 182, 12) // Level out onto the 1767 Misión Santa María terrace (y ~ 24.5 m)
  )
}

// Soft decomposed-granite arroyo sand washes in the Santa María palm oasis (plus a short pocket on the approach).
export const sand = (s) => max(bell(s, 118, 13), bell(s, 138, 10), 0.55 * bell(s, 33, 6))

const stones = []
const bins = Array.from({ length: 245 }, () => [])
function rock(s, offset, w, d, h) {
  const stone = { s, x: path(s) + offset, w, d, h }
  stones.push(stone)
  for (let k = Math.floor(s - d) - 1; k <= s + d + 1; k++) bins[k + 15]?.push(stone)
}

// Granite ledges & rounded Cataviña boulders with driveable shoulders so line choice beats brute speed.
for (const spec of [
  [9, 2.55, 1.56, 1.63, 1.38],
  [12, -3.14, 1.66, 1.68, 1.18],
  [18, -0.88, 0.78, 1.5, 0.34],
  [24, -2.45, 1.45, 2.26, 1.45],
  [28, 0.74, 1.58, 2.6, 0.45],
  [30, 3.35, 1.75, 2.4, 1.85],
  [38, -2.75, 1.9, 2.45, 1.36],
  [42, 2.86, 1.85, 2.4, 2.02],
  // The Widowmaker granite descent steps & pinch boulders
  [48, -1.72, 1.5, 1.75, 0.76],
  [52, 0.52, 1.28, 2.32, 0.48],
  [56, 2.74, 1.91, 2.09, 1.58],
  [62, -2.72, 1.78, 2.4, 1.62],
  [67, 0.65, 1.35, 2.1, 0.44],
  [73, 2.82, 1.48, 1.7, 1.76],
  [80, -2.76, 1.9, 2.6, 1.92],
  [84, 1.05, 1.46, 1.9, 0.44],
  [90, -0.92, 1.36, 1.75, 0.4],
  [93, 2.58, 1.52, 1.96, 1.52],
  [99, -2.6, 1.82, 2.4, 1.18],
  // Santa María oasis sandy wash border boulders
  [105, 2.72, 1.73, 1.64, 1.7],
  [114, -3.15, 2.1, 3.2, 1.65],
  [124, 2.6, 1.85, 2.8, 1.38],
  [132, -2.85, 1.9, 2.3, 1.42],
  [143, 2.48, 1.78, 2.4, 1.46],
  // Final granite stair-step climb to Misión Santa María ruins
  [151, 1.38, 1.72, 1.95, 0.62],
  [157, 2.72, 1.72, 2.23, 1.24],
  [161, -2.7, 1.55, 2.24, 1.34],
  [165, 0.8, 1.42, 2.38, 0.54],
  [170, -0.84, 1.38, 2.0, 0.52],
  [175, 2.28, 1.36, 2.36, 1.52],
  [182, -2.05, 1.48, 2.48, 1.36],
  [187, 1.42, 1.18, 1.59, 0.72],
  [189, -0.78, 1.12, 1.6, 0.38],
])
  rock(...spec)

const rngInit = random(259)
for (let i = 0; i < 165; i++) {
  const s = 4 + rngInit() * 191,
    side = rngInit() < 0.5 ? -1 : 1
  const scale = 0.24 + rngInit() * 0.92
  rock(s, side * (3.0 + rngInit() * 3.6), scale, scale * 1.15, scale * (0.58 + rngInit() * 0.6))
}
for (let i = 0; i < 120; i++) {
  const s = 4 + rngInit() * 190,
    d = 0.2 + rngInit() * 0.26
  rock(s, (rngInit() - 0.5) * 4.8, d, d * 1.4, d * (0.16 + rngInit() * 0.17))
}

function surface(x, s, tint) {
  const u = x - path(s),
    d = abs(u)
  const edge = max(0, d - 3.9)
  const bank = (0.062 * sin(s * 0.2) + 0.21 * bell(s, 54, 11) - 0.22 * bell(s, 84, 10) + 0.22 * bell(s, 162, 12)) * u
  const trail = bell(d, 0.98, 0.38)
  const rough = 0.034 * sin(2.1 * x + 1.35 * s) + 0.025 * sin(s * 3.6 - x * 0.82) + 0.052 * sin(0.72 * s + 2.0 * x)
  // Exposed stepped granite slabs on The Widowmaker and the final Mission climb.
  const shelves =
    (bell(s, 58, 12) + bell(s, 86, 10) + bell(s, 162, 10) + bell(s, 180, 9)) *
    (0.068 * sin(s * 2.25 + x * 0.34) + 0.034 * sin(s * 4.4 + x * 0.6))
  const road = relief(s) + rough + bank + shelves - 0.056 * trail

  let protrusion = 0
  if (d < 8)
    for (const r of bins[Math.floor(s) + 15] || []) {
      const dx = (x - r.x) / r.w,
        dy = (s - r.s) / r.d
      const q = dx * dx + dy * dy
      if (q >= 1) continue
      const b = min(1 - q * 0.36, 1.46 * (1 - q)) * (1 + 0.08 * dx + 0.085 * dy + 0.038 * sin(dx * 5 + dy * 4))
      protrusion = max(protrusion, r.h * b)
    }

  const oasisAmt = bell(s, 125, 24)
  if (tint) {
    // Authentic Cataviña pale decomposed granite, bleached buff sand & dusty oasis silt!
    const light = 0.84 + 0.09 * sin(0.8 * s + 0.92 * x) + 0.075 * cos(3.1 * x - s * 0.6) + 0.06 * sin(x * 9.1 + s * 13.4)
    tint.set(0xe7d4b3).lerp(new T.Color(0xc5b092), clamp((d - 1.3) * 0.38))
    tint.lerp(new T.Color(0xf4e3be), sand(s) * 0.72)
    // Lush damp sage/moss bank hint near the Santa María spring oasis.
    if (oasisAmt > 0.1 && u < -2.2) {
      tint.lerp(new T.Color(0x889e6b), oasisAmt * clamp((-u - 2.2) / 5.5) * 0.68)
    }
    tint.multiplyScalar(light * (1 - 0.16 * trail))
    if (protrusion > 0.012) {
      // Sun-bleached Cataviña pale granite boulders (warm cream-gray with mica speckle).
      const granite = new T.Color(protrusion > 0.36 ? 0xd9cbb5 : 0xc7b69d)
      granite.multiplyScalar(0.78 + 0.16 * sin(x * 4.1 + s * 8.5) + 0.28 * min(1, protrusion))
      tint.lerp(granite, clamp(12 * protrusion))
    }
  }
  // Slightly carve a shallow basin on the left side of the Santa María oasis for the spring pool.
  const poolDip = oasisAmt * clamp((-u - 4.4) / 4.2) * 1.45
  return road + protrusion + edge * (0.76 + 0.24 * sin(0.36 * s + 0.28 * x) + 0.2 * cos(s * 0.13)) - poolDip
}

export const ground = (x, s) => surface(x, s, null)

function graniteTexture(rng) {
  const tex = paint(512, 512, (c, n) => {
    c.fillStyle = '#f8f2e6'
    c.fillRect(0, 0, n, n)
    for (let i = 0; i < 24000; i++) {
      c.fillStyle = rng() < 0.5 ? '#75665429' : '#fffdf455'
      c.fillRect(rng() * 512, rng() * 512, rng() * 2 + 0.6, rng() * 2.5)
    }
    // Coarse decomposed granite quartz & biotite flecks.
    for (let i = 0; i < 820; i++) {
      const x = rng() * 512,
        y = rng() * 512,
        r = rng() ** 4 * 5.5 + 0.45
      c.fillStyle = '#5c50424d'
      c.beginPath()
      c.ellipse(x, y, r, 0.72 * r, rng(), 0, 2 * PI)
      c.fill()
      c.fillStyle = '#fff5dc88'
      c.beginPath()
      c.ellipse(x - 0.6, y - 0.7, 0.85 * r, 0.5 * r, rng(), 0, 2 * PI)
      c.fill()
    }
  })
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}

function terrain(scene, rng) {
  const texture = graniteTexture(rng)
  const mat = new T.MeshStandardMaterial({ map: texture, vertexColors: true, flatShading: true, roughness: 0.94 })
  const color = new T.Color()
  for (let sector = 0; sector < 12; sector++) {
    const cols = 72,
      rows = 103
    const g = new T.PlaneGeometry(1, 1, cols, rows)
    const pos = g.attributes.position,
      uv = g.attributes.uv
    const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const index = j * (cols + 1) + i
        const u = (i / cols - 0.5) * 2
        const s = -14 + sector * 21 + (j / rows) * 21 + (j && j < rows ? (rng() - 0.5) * 0.12 : 0)
        const x = path(s) + 5.5 * u + u ** 13 * 22 + (j && j < rows ? (rng() - 0.5) * 0.07 : 0)
        pos.setXYZ(index, x, surface(x, s, color), -s)
        uv.setXY(index, x / 5, s / 5)
        colors.setXYZ(index, color.r, color.g, color.b)
      }
    g.setAttribute('color', colors)
    const indices = g.index.array
    for (let j = 0; j < indices.length; j += 3) {
      const tmp = indices[j]
      indices[j] = indices[j + 1]
      indices[j + 1] = tmp
    }
    const tile = new T.Mesh(g, mat)
    tile.receiveShadow = tile.castShadow = true
    scene.add(tile)
  }
}

// Iconic Cataviña rounded pale granite domes, tors & boulder fields (replaces red Utah mesas!).
function graniteTors(scene, rng) {
  const baseGeo = new T.IcosahedronGeometry(1, 1)
  const mat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    flatShading: true,
    map: graniteTexture(rng),
  })
  const count = 240
  const mesh = new T.InstancedMesh(baseGeo, mat, count)
  const dummy = new T.Object3D()
  const col = new T.Color()
  const tones = [0xdfd1b8, 0xd4c2a6, 0xcab89d, 0xe6dac5, 0xbda98e]

  for (let i = 0; i < count; i++) {
    const far = i >= 145
    const side = i % 2 ? 1 : -1
    const s = -16 + rng() * 252
    const rx = far ? 9 + rng() * 17 : 2.3 + rng() * 5.2
    const ry = far ? 8 + rng() * 16 : 2.0 + rng() * 4.8
    const rz = rx * (0.72 + rng() * 0.55)
    // Keep the oasis pool and the Mission ruins plaza clear on the immediate left/summit.
    const inOasisLeft = side < 0 && s > 102 && s < 146 && !far
    const offset = (far ? 22 + rng() * 40 : (inOasisLeft ? 13 : 7.6) + rng() * 8.5) + rx * 0.72
    const x = path(s) + side * offset
    const y = relief(s) + (far ? ry * 0.25 : ry * 0.16) - 1.2
    dummy.position.set(x, y, -s)
    dummy.scale.set(rx, ry, rz)
    dummy.rotation.set((rng() - 0.5) * 0.35, rng() * PI * 2, (rng() - 0.5) * 0.35)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    col.setHex(tones[i % tones.length]).multiplyScalar(0.86 + rng() * 0.22)
    mesh.setColorAt(i, col)
  }
  mesh.castShadow = true
  mesh.receiveShadow = true
  scene.add(mesh)
}

// Iconic Baja Cirio (Boojum) trees — tall tapered desert spires unique to the Cataviña / Valle de los Cirios!
function cirios(scene, rng) {
  const trunkMat = new T.MeshLambertMaterial({ color: 0xb5ab7f })
  const twigMat = new T.MeshLambertMaterial({ color: 0x7b8853 })
  const group = new T.Group()

  for (let i = 0; i < 42; i++) {
    const s = -6 + rng() * 214
    // Cirios thrive on the dry rocky granite slopes (avoid the wet palm oasis floor).
    if (s > 106 && s < 144) continue
    const side = rng() < 0.5 ? -1 : 1
    const d = 5.4 + rng() * 15
    const x = path(s) + side * d
    const y = ground(x, s)
    const h = 6.2 + rng() * 5.8
    const tree = new T.Group()
    tree.position.set(x, y - 0.15, -s)
    const segs = 4
    let cy = 0,
      cx = 0
    const lean = (rng() - 0.5) * 0.26
    for (let k = 0; k < segs; k++) {
      const sh = h / segs
      const rBot = 0.34 * (1 - k / (segs + 0.5))
      const rTop = 0.34 * (1 - (k + 1) / (segs + 0.5))
      const seg = new T.Mesh(new T.CylinderGeometry(max(0.05, rTop), rBot, sh + 0.08, 7), trunkMat)
      seg.position.set(cx, cy + sh * 0.5, 0)
      seg.rotation.z = lean * (k + 1) * 0.35
      seg.castShadow = true
      tree.add(seg)
      // Fine bristly twig tufts along the upper spire.
      if (k >= 1) {
        const tuft = new T.Mesh(new T.DodecahedronGeometry(0.28 + (segs - k) * 0.06, 0), twigMat)
        tuft.position.set(cx + (k % 2 ? 0.18 : -0.18), cy + sh * 0.65, (rng() - 0.5) * 0.22)
        tuft.scale.set(1.4, 0.65, 1.4)
        tree.add(tuft)
      }
      cx -= Math.sin(seg.rotation.z) * sh * 0.9
      cy += Math.cos(seg.rotation.z) * sh * 0.95
    }
    tree.rotation.y = rng() * PI * 2
    group.add(tree)
  }
  scene.add(group)
}

// Santa María Palm Oasis: shimmering turquoise desert spring pool & lush Baja fan palms.
function oasis(scene, rng, props) {
  const pool = new T.Mesh(
    new T.PlaneGeometry(14, 34).rotateX(-PI / 2),
    new T.MeshStandardMaterial({
      color: 0x1a9ea6,
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.88,
    }),
  )
  pool.position.set(path(125) - 7.8, relief(125) - 0.55, -125)
  pool.receiveShadow = true
  scene.add(pool)

  // Dense grove of Baja blue fan palms framing the oasis arroyo!
  const palmModel = props.palm.children[0]
  const palmCount = 34
  const palms = new T.InstancedMesh(palmModel.geometry, palmModel.material, palmCount)
  const dummy = new T.Object3D()
  for (let i = 0; i < palmCount; i++) {
    const s = 102 + rng() * 46
    const side = i < 24 ? -1 : 1
    const d = side < 0 ? 4.4 + rng() * 9.5 : 4.8 + rng() * 8.5
    const x = path(s) + side * d
    const sc = 0.85 + rng() * 0.72
    dummy.position.set(x, ground(x, s) - 0.15, -s)
    dummy.scale.set(sc, sc * (0.95 + rng() * 0.3), sc)
    dummy.rotation.y = rng() * PI * 2
    dummy.updateMatrix()
    palms.setMatrixAt(i, dummy.matrix)
  }
  palms.castShadow = true
  palms.receiveShadow = true
  scene.add(palms)
}

// Sun-weathered 1767 adobe ruins of Misión Santa María de los Ángeles at the trail summit!
function missionRuins(scene) {
  const ruins = new T.Group()
  const sx = path(203),
    sy = relief(203)
  ruins.position.set(sx + 0.5, sy - 0.1, -204)
  ruins.rotation.y = 0.18

  const adobe = new T.MeshLambertMaterial({ color: 0xd6b78d })
  const adobeDark = new T.MeshLambertMaterial({ color: 0xb69369 })
  const stone = new T.MeshLambertMaterial({ color: 0xc2b29b })
  const timber = new T.MeshLambertMaterial({ color: 0x6b472b })

  const box = (mat, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    m.castShadow = m.receiveShadow = true
    ruins.add(m)
    return m
  }

  // Stone mission terrace foundation & crumbled perimeter walls.
  box(stone, 0, 0.25, -4, 15.5, 0.6, 13.5)
  // Front adobe nave facade with open historic doorway.
  box(adobe, -3.4, 2.3, 1.8, 4.2, 4.4, 0.85)
  box(adobe, 3.4, 2.0, 1.8, 4.2, 3.8, 0.85)
  box(adobeDark, 0, 4.15, 1.8, 3.2, 1.15, 0.88) // Stepped adobe lintel arch top
  box(timber, 0, 3.48, 1.8, 3.1, 0.24, 0.96) // Weathered wooden beam lintel
  // Side & back ruined adobe walls with uneven eroded tops.
  box(adobe, -5.2, 1.85, -3.2, 0.85, 3.5, 10.6)
  box(adobeDark, 5.2, 1.45, -2.5, 0.85, 2.7, 9.2)
  box(adobe, 0, 2.5, -8.2, 11.2, 4.8, 0.9)
  // Fallen rubble & timber crossbeams inside the ruined nave.
  box(timber, -1.6, 3.9, -2.2, 7.6, 0.2, 0.22, 0, 0.14, -0.06)
  box(timber, 1.2, 3.6, -5.6, 8.2, 0.2, 0.22, 0, -0.08, 0.05)
  box(adobeDark, 4.4, 0.65, 2.4, 1.2, 0.7, 1.1, 0.12, 0.4)
  box(stone, -4.6, 0.55, 2.7, 1.4, 0.6, 1.0, -0.08, 0.8)

  // Iconic weathered wooden mission cross standing beside the adobe doorway.
  box(timber, -6.8, 2.5, 2.2, 0.24, 4.8, 0.24)
  box(timber, -6.8, 3.75, 2.2, 2.2, 0.22, 0.22)

  // Hand-painted historic trail marker sign.
  const tex = paint(512, 128, (c) => {
    c.fillStyle = '#4e3522'
    c.fillRect(0, 0, 512, 128)
    c.strokeStyle = '#f5dfb2'
    c.lineWidth = 6
    c.strokeRect(8, 8, 496, 112)
    c.fillStyle = '#ffefca'
    c.font = 'bold 42px Georgia'
    c.textAlign = 'center'
    c.fillText('MISIÓN SANTA MARÍA', 256, 62)
    c.font = 'bold 28px Arial'
    c.fillStyle = '#ffca58'
    c.fillText('1767 · CATAVIÑA, BAJA CALIFORNIA', 256, 102)
  })
  const sign = new T.Mesh(new T.BoxGeometry(3.8, 0.96, 0.1), new T.MeshLambertMaterial({ map: tex }))
  sign.position.set(5.4, 1.8, 3.2)
  sign.rotation.y = -0.25
  ruins.add(sign)
  box(timber, 5.4, 0.9, 3.2, 0.14, 1.8, 0.14)

  scene.add(ruins)
}

function plants(scene, rng, props) {
  const dummy = new T.Object3D()
  for (const [key, n, scale] of [
    ['cactus', 58, 1.08],
    ['prickly', 105, 0.9],
    ['yucca', 110, 0.96],
    ['grass', 540, 0.94],
    ['rock', 680, 0.25],
    ['scrub', 120, 0.86],
  ]) {
    const model = props[key].children[0]
    const group = new T.InstancedMesh(model.geometry, model.material, n)
    for (let i = 0; i < n; i++) {
      const s = rng() * 218 - 7
      let d = key === 'rock' && i % 3 === 0 ? rng() * 3.5 : (key === 'cactus' ? 4.4 : 3.25) + rng() * 4.8
      const x = path(s) + (rng() < 0.5 ? -d : d)
      const r = scale * (0.5 + rng() * 0.88) * (d < 3.5 ? 0.48 : 1)
      dummy.position.set(x, ground(x, s) - 0.03, -s)
      dummy.scale.set(r, r * (key === 'rock' ? 0.55 : 1), r)
      dummy.rotation.y = rng() * PI * 2
      dummy.updateMatrix()
      group.setMatrixAt(i, dummy.matrix)
    }
    group.castShadow = key !== 'grass'
    group.receiveShadow = true
    scene.add(group)
  }
}

function markers(scene) {
  const metal = new T.MeshStandardMaterial({ color: 0x262128 })
  const pole = new T.CylinderGeometry(0.036, 0.054, 2.75, 8)
  // Keep the gate number readable in both the chase and front spotter views.
  const face = new T.PlaneGeometry(0.57, 2.26)
  const cloth = mergeGeometries([face, face.clone().rotateY(PI)])
  const flags = []
  for (const [i, gate] of gates.entries()) {
    const finish = i === gates.length - 1
    const map = paint(128, 512, (c) => {
      c.fillStyle = finish ? '#f8e8c8' : '#ffad0a'
      c.fillRect(0, 0, 128, 512)
      c.fillStyle = '#382713'
      for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) if ((j + k) % 2 === 0) c.fillRect(j * 32, k * 32, 32, 32)
      c.font = '900 88px Arial'
      c.textAlign = 'center'
      c.fillText(String(i + 1), 64, 249, 111)
      for (let k = 0; k < 3; k++) {
        const y = 318 + k * 68
        c.beginPath()
        c.moveTo(12, y)
        c.lineTo(64, y - 34)
        c.lineTo(116, y)
        c.lineTo(116, y + 31)
        c.lineTo(64, y - 3)
        c.lineTo(12, y + 31)
        c.fill()
      }
    })
    const fabric = new T.MeshBasicMaterial({ map })
    const group = new T.Group()
    for (const side of [-1, 1]) {
      const x = gate.x + side * gate.half,
        s = gate.s,
        y = ground(x, s)
      const shaft = new T.Mesh(pole, metal)
      shaft.position.set(x, y + 1.28, -s)
      shaft.castShadow = true
      group.add(shaft)
      const banner = new T.Mesh(cloth, fabric)
      banner.position.set(x + side * 0.285, y + 1.479, -s)
      banner.rotation.y = -heading(s)
      group.add(banner)
    }
    scene.add(group)
    flags.push(fabric)
  }
  return flags
}

export function canyon(scene) {
  const rng = random(1854)
  scene.fog = new T.FogExp2(0xffe0b8, 0.0115)
  scene.add(new T.HemisphereLight(0xfffaf0, 0xd8c3a5, 1.75))
  const key = new T.DirectionalLight(0xffe8bd, 2.15)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 0.5, far: 110 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.022
  key.shadow.bias = -0.00022
  scene.add(key, key.target)
  const sky = atmosphere(scene)
  // Hide the coastal ocean plane so inland Cataviña feels authentically in the central desert.
  for (const child of scene.children) {
    if (child.isMesh && child.geometry?.type === 'PlaneGeometry') child.visible = false
  }
  const props = createProps()
  terrain(scene, rng)
  graniteTors(scene, rng)
  cirios(scene, rng)
  oasis(scene, rng, props)
  missionRuins(scene)
  plants(scene, rng, props)
  const flags = markers(scene)
  const haze = softDisc()
  const dust = Array.from({ length: 24 }, () => {
    const m = new T.Sprite(new T.SpriteMaterial({ color: 0xf2dfc0, map: haze, opacity: 0.22, depthWrite: false }))
    scene.add(m)
    m.visible = false
    return { m, t: 1 }
  })
  return (camera, t, dt, state) => {
    const { x, s, y, gate, speed, angle } = state
    key.position.set(x - 25, y + 36, -s + 1)
    key.target.position.set(x, y, -s - 7)
    sky(camera, t, 0.16, s, 0)
    flags.forEach((m, i) => m.color.set(i < gate ? 0x42eda0 : 0xffffff))
    for (const puff of dust) {
      const sprite = puff.m
      puff.t += dt * 1.72
      if (puff.t > 1 && abs(speed) > 0.92 && rng() < 0.11) {
        puff.t = 0
        const side = rng() < 0.5 ? -1 : 1
        sprite.position.set(x - sin(angle) * 1.73 + side * 0.96, y + 0.25, -s + cos(angle) * 1.73)
      }
      sprite.visible = puff.t <= 1
      if (sprite.visible) {
        sprite.position.y += dt * 0.68
        sprite.material.opacity = (1 - puff.t) * min(0.28, 0.035 * abs(speed) + 0.18 * sand(s))
        sprite.scale.setScalar(0.35 + puff.t * 1.28)
      }
    }
  }
}
