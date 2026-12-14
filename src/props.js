import * as THREE from 'three'

const TAU = Math.PI * 2
const point = (x, y, z) => new THREE.Vector3(x, y, z)
const up = point(0, 1, 0)
const xAxis = point(1, 0, 0)
const zAxis = point(0, 0, 1)
const radial = (a) => point(Math.cos(a), 0, Math.sin(a))
const offset = (p, dir, distance) => p.clone().addScaledVector(dir, distance)
const tint = (hex, brightness) => new THREE.Color(hex).multiplyScalar(brightness)

// Build directly into one flat-shaded geometry per species, ready for InstancedMesh.
function model(name, material, draw) {
  const positions = [],
    colors = []
  let seed = 1307
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (list) => list[Math.floor(random() * list.length)]
  const color = new THREE.Color()
  function tri(a, b, c, paint) {
    color.set(paint)
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z)
      colors.push(color.r, color.g, color.b)
    }
  }
  function quad(a, b, c, d, paint) {
    tri(a, b, c, paint)
    tri(c, d, a, paint)
  }
  function cap(ring, paint, reverse = false) {
    const pts = reverse ? [...ring].reverse() : ring
    for (let i = 2; i < pts.length; i++) tri(pts[0], pts[i - 1], pts[i], paint)
  }
  function join(bottom, top, paint) {
    for (let i = 0; i < bottom.length; i++) {
      const j = (i + 1) % bottom.length
      quad(bottom[i], top[i], top[j], bottom[j], typeof paint === 'function' ? paint(i) : paint)
    }
  }
  function beam(from, to, width, depth, paint) {
    const normal = to.clone().sub(from).normalize()
    const u = Math.abs(normal.z) > 0.99 ? xAxis.clone() : normal.clone().cross(zAxis).normalize()
    const v = u
      .clone()
      .cross(normal)
      .multiplyScalar(depth / 2)
    u.multiplyScalar(width / 2)
    const corners = (p) => [
      p.clone().sub(u).sub(v),
      p.clone().add(u).sub(v),
      p.clone().add(u).add(v),
      p.clone().sub(u).add(v),
    ]
    const lower = corners(from),
      upper = corners(to)
    join(lower, upper, paint)
    cap(lower, paint)
    cap(upper, paint, true)
  }
  function bud(p, r, h, paint) {
    const crown = offset(p, up, h)
    const base = offset(p, up, -h * 0.6)
    const edge = ring(p, 4, r)
    for (let j = 0; j < 4; j++) {
      tri(crown, edge[(j + 1) % 4], edge[j], paint)
      tri(base, edge[j], edge[(j + 1) % 4], paint)
    }
  }

  draw({ tri, quad, cap, join, beam, bud, random, pick })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  const group = new THREE.Group()
  const mesh = new THREE.Mesh(geometry, material)
  group.name = mesh.name = name
  mesh.castShadow = mesh.receiveShadow = true
  return group.add(mesh)
}

function ring(p, n, radius, u = xAxis, v = zAxis) {
  return Array.from({ length: n }, (_, i) => {
    const a = (TAU * i) / n
    const r = typeof radius === 'function' ? radius(i) : radius
    return offset(p, u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r)
  })
}

function palm({ join, tri, quad, bud, random, pick }) {
  const trunk = (t) => point(1.3 * t - 0.29 * Math.sin(t * TAU), 6.5 * t, 0.45 * t * t)
  let last = ring(trunk(-0.04), 8, 0.45)
  const bark = [0x916047, 0xaf8061, 0xac7454, 0xb28465, 0x95634d]
  for (let i = 1; i <= 14; i++) {
    const t = i / 14
    const r = 0.245 - 0.06 * t + 0.12 * Math.pow(1 - t, 8) + 0.1 * t ** 6
    const rim = ring(trunk(t), 8, r + 0.036)
    rim.forEach((p) => {
      p.y -= random() * 0.065
    })
    join(last, rim, () => pick(bark))
    const next = ring(trunk(t + 0.009), 8, r)
    join(rim, next, i > 11 ? 0x68462b : 0x795037)
    last = next
  }

  const crown = trunk(1)
  // Split each arched frond down its keel. A few uneven wedges cut into both edges.
  function frond(angle, length, lift, drop, breadth, paint, divisions) {
    const out = radial(angle),
      side = radial(angle + Math.PI / 2)
    const sweep = (random() - 0.5) * length * 0.45
    const twist = (random() - 0.5) * 0.85
    const spine = (t) =>
      offset(crown, out, length * t)
        .addScaledVector(up, lift * t - drop * t * t)
        .addScaledVector(side, sweep * t * t)
    const edge = (t, amount, sign) => {
      const w = (0.1 + Math.sin(t * Math.PI) ** 0.76) * breadth * amount
      return spine(Math.min(1, t + (0.11 + 0.06 * t) * amount))
        .addScaledVector(side, w * sign)
        .addScaledVector(up, w * (sign * twist - 0.5 - t * 0.42))
    }
    for (const sign of [-1, 1]) {
      let a = crown,
        b = edge(0, 0.36, sign)
      for (let i = 1; i < divisions; i++) {
        const t = i / divisions,
          cut = i > 1 && random() < 0.72
        const c = spine(t)
        const d = edge(t, 0.83 + random() * 0.22, sign)
        const shade = tint(paint, (sign === 1 ? 1.06 : 0.85) * (0.76 + 0.34 * t + 0.15 * random()))
        quad(a, b, d, c, shade)
        if (cut) {
          const notch = edge(t, 0.22 + random() * 0.3, sign)
          const tip = edge(t + 0.05, 1, sign)
          tri(c, notch, tip, shade)
          b = tip
        } else b = d
        a = c
      }
      tri(a, b, spine(1), paint)
    }
  }
  for (let i = 0; i < 11; i++)
    frond(
      i * 2.4,
      0.56 + random() * 0.68,
      -0.32,
      0.8 + random() * 0.98,
      0.24,
      pick([0xb07b36, 0x9a6536, 0xe0ac53]),
      3,
    )
  for (let i = 0; i < 9; i++)
    frond(
      (i * TAU) / 9 + random() * 0.25,
      2.65 + random() * 0.74,
      1.95,
      3.42 + random() * 0.7,
      0.44,
      pick([0x507438, 0x60813b, 0x7c9336, 0x859232]),
      8,
    )
  for (let i = 0; i < 8; i++)
    frond(
      (i * TAU) / 8 + 0.38,
      2.7 + random() * 0.84,
      3.78,
      3.15 + random() * 1.14,
      0.43,
      pick([0x779a35, 0x608633, 0x799635, 0x527d3d]),
      8,
    )
  for (let i = 0; i < 6; i++)
    frond(
      (i * TAU) / 6 + 0.71,
      1.24 + random(),
      4.43,
      2.4 + random() * 0.64,
      0.33,
      pick([0xa5b537, 0x94b444, 0x739538, 0xb4bd38]),
      6,
    )
  for (let i = 0; i < 7; i++) {
    const p = offset(crown, radial(i * 2.4), 0.37)
    p.y -= 0.14 + random() * 0.35
    bud(p, 0.17, 0.25, pick([0xa25e2b, 0xc9862f, 0x90612c]))
  }
}

function cactus({ join, cap, bud, pick }) {
  // Sweep a fluted section through each bend so the ribs follow the elbow.
  function stalk(angle, profile, count, color, bloom) {
    const out = radial(angle),
      side = radial(angle + Math.PI / 2)
    let last, center
    for (let k = 0; k < profile.length; k++) {
      const [distance, height, radius] = profile[k]
      const prev = profile[Math.max(k - 1, 0)],
        next = profile[Math.min(k + 1, profile.length - 1)]
      const tangent = out
        .clone()
        .multiplyScalar(next[0] - prev[0])
        .addScaledVector(up, next[1] - prev[1])
        .normalize()
      const axis = tangent.cross(side)
      center = offset(point(0, height, 0), out, distance)
      const current = ring(center, count, (i) => radius * (i % 2 ? 0.81 : 1), axis, side)
      if (last) join(last, current, (i) => tint(color, (i % 2 ? 0.77 : 1.08) * (k === 1 ? 0.84 : 1)))
      last = current
    }
    cap(last, 0x9eae51, true)
    if (bloom) {
      for (let j = 0; j < 3; j++) {
        const fruit = offset(center, radial(j * 2.1), 0.075)
        bud(fruit, 0.051, 0.105, pick([0xfa6741, 0xd64736, 0xf4892f]))
      }
    }
  }
  stalk(
    0,
    [
      [0, -0.2, 0.25],
      [0, 0.46, 0.32],
      [0, 2.07, 0.3],
      [0.055, 4.21, 0.236],
      [0.055, 4.37, 0.182],
      [0.055, 4.44, 0.084],
    ],
    16,
    0x508b5c,
    true,
  )
  function arm(angle, base, extent, top, size, paint, bloom) {
    stalk(
      angle,
      [
        [0, base, 0.9 * size],
        [extent * 0.6, base + 0.1, size],
        [extent * 0.91, base + 0.32, size],
        [extent, base + 0.63, size],
        [extent * 1.02, top - 0.14, size * 0.91],
        [extent * 1.02, top, size * 0.44],
      ],
      12,
      paint,
      bloom,
    )
  }
  arm(3.44, 1.03, 1.03, 3.83, 0.197, 0x508150, true)
  arm(0.11, 1.83, 0.83, 3.48, 0.181, 0x659851, false)
  arm(2.03, 1.42, 0.75, 2.76, 0.149, 0x578d53, true)
  arm(5.13, 0.74, 0.9, 2.07, 0.16, 0x577f47, false)
}

function prickly({ tri, join, bud, pick }) {
  function pad(start, angle, lean, length, size, paint, flowers = false) {
    const across = radial(angle),
      face = radial(angle + Math.PI / 2)
    const axis = up.clone().multiplyScalar(Math.cos(lean)).addScaledVector(across, Math.sin(lean))
    const width = across.clone().multiplyScalar(Math.cos(lean)).addScaledVector(up, -Math.sin(lean))
    const center = offset(start, axis, length * 0.52)
    const outline = ring(
      center,
      8,
      1,
      width.multiplyScalar(size),
      axis.clone().multiplyScalar(length * 0.5),
    )
    const near = outline.map((p) => offset(p, face, 0.024)),
      far = outline.map((p) => offset(p, face, -0.024))
    join(near, far, 0x839c44)
    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8
      tri(near[i], near[next], offset(center, face, 0.069), paint)
      tri(far[next], far[i], offset(center, face, -0.069), paint)
    }
    if (flowers)
      for (const i of [1, 2, 3]) {
        const base = offset(outline[i], axis, 0.016)
        bud(base, 0.046, 0.078, pick([0xf34d5b, 0xf9811e, 0xd82e4c]))
      }
    return offset(start, axis, length * 0.86)
  }
  const base = point(0, -0.08, 0)
  const a = pad(base, 0.06, -0.13, 0.54, 0.21, 0x587932)
  const b = pad(a, 0.42, -0.68, 0.5, 0.18, 0x88a43e)
  const c = pad(a, -0.36, 0.54, 0.51, 0.19, 0x639044)
  pad(b, -0.34, 0.14, 0.41, 0.145, 0x8ead4e, true)
  pad(b, 0.1, -1.28, 0.41, 0.149, 0x749d4a)
  pad(c, 0.24, 0.38, 0.46, 0.165, 0x95b34e, true)
  const d = pad(base, 0.26, 1.01, 0.62, 0.179, 0x658034)
  pad(d, 1.06, 0.31, 0.49, 0.174, 0x799a3f, true)
  const e = pad(base, 2.44, 1.16, 0.58, 0.177, 0x6b8833)
  pad(e, 2.24, 0.62, 0.47, 0.17, 0x82a043)
}

function yucca({ tri, random, pick }) {
  const origin = point(0, -0.034, 0)
  for (let i = 0; i < 28; i++) {
    const t = i / 28,
      a = i * 2.4
    const length = 0.77 + random() * 0.32,
      spread = (1 - t) * length
    const reach = length * Math.sqrt(t)
    const out = radial(a),
      side = radial(a + Math.PI / 2)
    const middle = offset(point(0, reach * 0.52 + 0.13, 0), out, spread * 0.35)
    const left = offset(middle, side, 0.088),
      right = offset(middle, side, -0.088)
    const ridge = offset(middle, out, 0.051).addScaledVector(up, -0.05)
    const tip = offset(point(0, reach + 0.13, 0), out, spread)
    const paint = t < 0.18 ? pick([0xa9a445, 0xb38d3f]) : pick([0x548468, 0x75a772, 0x609570, 0x719654])
    tri(origin, left, ridge, tint(paint, 0.66))
    tri(origin, ridge, right, tint(paint, 0.86))
    tri(left, tip, ridge, paint)
    tri(right, ridge, tip, tint(paint, 1.24))
  }
}

function scrub({ tri, bud, random, pick }) {
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4,
      out = radial(a),
      side = radial(a + Math.PI / 2)
    const radius = 0.1 + 0.48 * Math.sqrt(i / 14)
    const top = offset(point(0, 0.71 - radius * 0.63 + random() * 0.13, 0), out, radius)
    const root = offset(point(0, -0.05, 0), out, radius * 0.32)
    tri(offset(root, side, 0.034), offset(root, side, -0.034), top, 0x876138)
    const shade = pick([0x8e923c, 0x919447, 0x707d31, 0x9e9f56, 0x787f40])
    bud(top, 0.167 + random() * 0.09, 0.127 + random() * 0.095, shade)
    for (let j = 0; j < 4; j++) {
      const edge = offset(top, radial(a + j * 1.57), 0.125)
      const tip = offset(edge, up, random() * 0.15 + 0.09).addScaledVector(out, 0.093)
      tri(
        offset(edge, side, -0.096),
        offset(edge, side, 0.096),
        tip,
        j === 0 && i % 3 === 0 ? 0xe3b440 : tint(shade, 1.24),
      )
    }
  }
}

function grass({ tri, random, pick }) {
  for (let i = 0; i < 31; i++) {
    const a = i * 2.4,
      out = radial(a),
      side = radial(a + Math.PI / 2)
    const r = random()
    const root = offset(point(0, -0.055, 0), out, 0.18 * r)
    const tip = offset(point(0.095, 0.12 + random() * 0.24 + 0.26 * (1 - r), 0), out, 0.43 * r)
    tri(
      offset(root, side, -0.044),
      offset(root, side, 0.044),
      tip,
      pick([0xe4b95e, 0xc2943e, 0xf8d277, 0xb79546, 0xe2bd70]),
    )
  }
}

function rock({ join, tri, random, pick }) {
  const outline = Array.from({ length: 9 }, (_, i) =>
    radial(((i + random() * 0.45) * TAU) / 9).multiplyScalar(0.75 + random() * 0.25),
  )
  const level = (y, scale, drift, jitter) =>
    outline.map((p) => point(p.x * scale + drift, y + random() * jitter, p.z * scale * 0.82))
  const bottom = level(-0.26, 0.93, 0, 0.12)
  const waist = level(0.12, 1, -0.02, 0.22)
  const shoulder = level(0.55, 0.77, 0.092, 0.29)
  const peak = point(0.26, 0.91, 0.03)
  join(bottom, waist, () => pick([0xaf6043, 0xa85e45, 0x954f36]))
  join(waist, shoulder, () => pick([0xc98559, 0xce8355, 0xc27750, 0xd68a5d]))
  for (let i = 0; i < 9; i++) {
    tri(peak, shoulder[(i + 1) % 9], shoulder[i], pick([0xe49f6d, 0xdf9a68, 0xe8a871]))
  }
}

function pole({ join, cap, beam, pick }) {
  const top = ring(point(0, 7.91, 0), 8, 0.119)
  join(ring(point(0, -0.32, 0), 8, 0.184), top, () => pick([0x805033, 0x90603d, 0x72402c, 0x855033]))
  cap(top, 0xab7d51, true)
  beam(point(-1.7, 7.38, 0), point(1.7, 7.38, 0), 0.18, 0.18, 0x935534)
  for (const sign of [-1, 1]) {
    beam(point(0, 6.53, 0.093), point(1.08 * sign, 7.38, 0.093), 0.065, 0.055, 0x584945)
  }
  for (const [x, y] of [
    [-1.45, 7.85],
    [0, 8.28],
    [1.45, 7.85],
  ]) {
    beam(point(x, y - 0.43, 0), point(x, y + 0.035, 0), 0.08, 0.08, 0x423834)
    for (const dy of [-0.25, -0.13]) {
      const foot = ring(point(x, y + dy, 0), 6, 0.137)
      const crown = ring(point(x, y + dy + 0.098, 0), 6, 0.077)
      join(foot, crown, 0x9ab8ac)
      cap(foot, 0x4a6265)
      cap(crown, 0xd1d1ac, true)
    }
  }
  join(ring(point(0, 1.28, 0), 8, 0.179), ring(point(0, 1.46, 0), 8, 0.179), 0xe8a727)
}

function chevron({ join, cap, beam, quad }) {
  beam(point(0, -0.18, 0), point(0, 1.91, 0), 0.102, 0.085, 0x9a9483)
  const board = (x, y, z) =>
    [
      [-x + 0.052, -y],
      [x - 0.052, -y],
      [x, -y + 0.052],
      [x, y - 0.052],
      [x - 0.052, y],
      [-x + 0.052, y],
      [-x, y - 0.052],
      [-x, -y + 0.052],
    ].map(([u, v]) => point(u, 1.61 + v, z))
  const back = board(0.429, 0.524, 0.045),
    face = board(0.429, 0.524, 0.083)
  join(face, back, 0x524e44)
  cap(back, 0x959784, true)
  // Tile the face, rather than stacking decals that would shimmer down the highway.
  join(board(0.397, 0.49, 0.083), face, 0x262321)
  for (const sign of [-1, 1]) {
    const p = (x, y) => point(x, 1.61 + y * sign, 0.083)
    cap([p(-0.397, 0), p(-0.365, 0), p(0.079, 0.49), p(-0.345, 0.49), p(-0.397, 0.438)], 0xffbc0c)
    quad(p(-0.365, 0), p(0.079, 0.49), p(0.338, 0.49), p(-0.045, 0), 0x211f1d)
    cap([p(-0.045, 0), p(0.397, 0), p(0.397, 0.438), p(0.345, 0.49), p(0.338, 0.49)], 0xffbc0c)
  }
}

function marker({ join, cap, quad }) {
  const at = (y) => [
    point(-0.077, y, -0.062),
    point(0.077, y, -0.062),
    point(0.077, y, 0.062),
    point(-0.077, y, 0.062),
  ]
  join(at(-0.11), at(0.77), 0xfff2d3)
  join(at(0.77), at(1.045), 0x332e2a)
  join(at(1.045), at(1.11), 0xfff2d3)
  cap(at(1.11), 0xfff2d3, true)
  for (const z of [0.072, -0.072]) {
    quad(
      point(-0.046, 0.84, z),
      point(0.046, 0.84, z),
      point(0.046, 0.97, z),
      point(-0.046, 0.97, z),
      0xff7e18,
    )
  }
}

export function createProps() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const props = { palm, cactus, prickly, yucca, scrub, grass, rock, pole, chevron, marker }
  return Object.fromEntries(
    Object.entries(props).map(([name, draw]) => [name, model(name, material, draw)]),
  )
}
