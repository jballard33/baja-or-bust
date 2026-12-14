import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const pi = Math.PI,
  tau = 2 * pi
const sand = 0xf4e6cf,
  ivory = 0xfff3d8,
  trim = 0x242931,
  rubber = 0x18191c
const steel = 0x424a54,
  silver = 0xcac7b8,
  amber = 0xffb332,
  glass = 0x1a3449
const black = 0x0d131b,
  red = 0xdd301c,
  clay = 0xd3501b
const axles = [-1.94, 1.77]
const sides = [-1, 1]

// Batch by finish. The glass can reflect the sky without making the rubber
// and powder-coated fittings as glossy as the windows.
function parts(glazing, enamel) {
  const geometries = []
  function place(shape, color, x = 0, y = 0, z = 0, rotation) {
    if (glazing && color === glass) return glazing.place(shape, color, x, y, z, rotation)
    if (enamel && [sand, ivory, clay, 0xf87a1f, amber].includes(color))
      return enamel.place(shape, color, x, y, z, rotation)
    const g = shape.index ? shape.toNonIndexed() : shape
    g.deleteAttribute('uv')
    if (rotation) g.applyQuaternion(rotation)
    g.translate(x, y, z)
    const c = new THREE.Color(color)
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geometries.push(g)
  }
  function box(c, x, y, z, w, h, d, radius = 0, rx = 0, ry = 0, rz = 0) {
    const g = radius ? new RoundedBoxGeometry(w, h, d, 1, radius) : new THREE.BoxGeometry(w, h, d)
    place(g, c, x, y, z, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)))
  }
  function bar(c, a, b, w, depth = w) {
    const v = new THREE.Vector3(...a),
      u = new THREE.Vector3(...b)
    const mid = v.clone().lerp(u, 0.5)
    const g = new THREE.BoxGeometry(w, v.distanceTo(u), depth)
    place(
      g,
      c,
      ...mid,
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), u.sub(v).normalize()),
    )
  }
  function face(c, points, normals) {
    const positions = [],
      shading = []
    for (let i = 2; i < points.length; i++) {
      positions.push(...points[0], ...points[i - 1], ...points[i])
      if (normals) shading.push(...normals[0], ...normals[i - 1], ...normals[i])
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    if (normals) g.setAttribute('normal', new THREE.Float32BufferAttribute(shading, 3))
    else g.computeVertexNormals()
    place(g, c)
  }
  function disc(c, x, y, z, r, h, axis = 'y', n = 24) {
    const g = new THREE.CylinderGeometry(r, r, h, n)
    if (axis === 'x') g.rotateZ(pi / 2)
    if (axis === 'z') g.rotateX(pi / 2)
    place(g, c, x, y, z)
  }
  function tube(c, points, r = 0.023, segments = points.length * 2) {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    place(new THREE.TubeGeometry(path, segments, r, 8, false), c)
  }
  return { box, bar, face, disc, place, tube, bake: () => mergeGeometries(geometries) }
}

export { parts as vehicleParts }

// The same alloy, sidewall and staggered shoulder blocks are used on the spare.
function wheelGeometry() {
  const { box, disc, place, bake } = parts()
  const lathe = (c, profile, n = 40) => {
    const curve = profile.map(([r, x]) => new THREE.Vector2(r, x))
    place(new THREE.LatheGeometry(curve, n).rotateZ(-pi / 2), c)
  }
  // Rounded shoulders, a raised sidewall rib, and the steel retaining lip.
  lathe(0x222429, [
    [0.205, -0.135],
    [0.284, -0.159],
    [0.368, -0.157],
    [0.412, -0.131],
    [0.425, -0.107],
    [0.425, 0.107],
    [0.416, 0.128],
    [0.381, 0.151],
    [0.335, 0.16],
    [0.282, 0.155],
    [0.226, 0.142],
  ])
  lathe(rubber, [
    [0.366, 0.155],
    [0.359, 0.161],
    [0.309, 0.166],
    [0.302, 0.16],
  ])
  lathe(0x383a3c, [
    [0.282, 0.153],
    [0.279, 0.16],
    [0.274, 0.161],
    [0.272, 0.154],
  ])
  for (let i = 0; i < 34; i++) {
    for (const side of sides) {
      const a = (tau * (i + 0.19 * side)) / 34
      const lug = (x, r, w, h, d, ry, rz = 0) =>
        box(
          i % 2 ? 0x292b2f : 0x202226,
          x * side,
          r * Math.cos(a),
          r * Math.sin(a),
          w,
          h,
          d,
          0,
          a,
          side * ry,
          side * rz,
        )
      lug(0.089, 0.429, 0.104, 0.034, 0.055, 0.14)
      lug(0.136, 0.398, 0.034, 0.065, 0.048, 0.14, 0.42)
      if (i % 2) lug(0.147, 0.363, 0.018, 0.025, 0.039, 0.25, 0.1)
    }
    const a = (tau * i) / 34
    box(rubber, 0, 0.434 * Math.cos(a), 0.434 * Math.sin(a), 0.094, 0.029, 0.053, 0, a, i % 2 ? 0.4 : -0.4)
  }
  // Recessed satin graphite wheel face, beadlock bolts, hub and lug nuts.
  disc(0x0b0e11, 0.105, 0, 0, 0.225, 0.082, 'x', 32)
  lathe(0x545354, [
    [0.241, 0.135],
    [0.24, 0.163],
    [0.227, 0.177],
    [0.208, 0.177],
    [0.202, 0.132],
    [0.126, 0.107],
  ])
  lathe(0x9a7950, [
    [0.236, 0.169],
    [0.232, 0.179],
    [0.213, 0.179],
    [0.207, 0.171],
  ])
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    box(0x474a4e, 0.14, 0.15 * Math.cos(a), 0.15 * Math.sin(a), 0.045, 0.139, 0.037, 0, a, 0, -0.192)
    for (let k = 0; k < 2; k++) {
      const b = a + (k * pi) / 12
      disc(0xe0d6bb, 0.181, 0.222 * Math.cos(b), 0.222 * Math.sin(b), 0.006, 0.008, 'x', 6)
    }
  }
  disc(steel, 0.149, 0, 0, 0.115, 0.04, 'x', 24)
  disc(trim, 0.174, 0, 0, 0.063, 0.037, 'x', 16)
  disc(rubber, 0.194, 0, 0, 0.044, 0.008, 'x', 12)
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6,
      y = 0.085 * Math.cos(a),
      z = 0.085 * Math.sin(a)
    disc(black, 0.17, y, z, 0.02, 0.009, 'x', 8)
    disc(0xb7af9d, 0.183, y, z, 0.012, 0.023, 'x', 6)
  }
  for (let i = 0; i < 3; i++)
    box(
      silver,
      0.201,
      0.019 * Math.cos((tau * i) / 3),
      0.019 * Math.sin((tau * i) / 3),
      0.004,
      0.034,
      0.007,
      0,
      (tau * i) / 3,
    )
  return bake()
}

function coachwork({ box, bar, face }) {
  // Cross sections from belt line to roof. Narrowing the upper body creates
  // the characteristic high roof, rounded shoulders and sloping A-pillar.
  const width = (y) => 1.014 - Math.max(0, y - 1.42) * 0.104
  const sections = [
    [0.999, -2.985],
    [1.19, -2.97],
    [1.4, -2.53],
    [1.466, -2.46],
    [2.34, -1.83],
    [2.44, -1.77],
    [2.63, -1.61],
    [2.69, -1.53, 0.872, 2.883],
    [2.739, -1.445, 0.849, 2.858],
    [2.775, -1.388, 0.808, 2.82],
    [2.801, -1.328, 0.741, 2.764],
    [2.811, -1.3, 0.682, 2.721],
  ].map(([y, front, w = width(y), back = 2.89]) => {
    const ring = [
      [0, front],
      [w - 0.2, front],
      [w - 0.103, front + 0.023],
      [w - 0.032, front + 0.083],
      [w, front + 0.185],
      [w, back - 0.12],
      [w - 0.009, back - 0.074],
      [w - 0.035, back - 0.035],
      [w - 0.074, back - 0.009],
      [w - 0.12, back],
      [0, back],
    ]
    return [
      ...ring,
      ...ring
        .slice(1, -1)
        .reverse()
        .map(([x, z]) => [-x, z]),
    ].map(([x, z]) => [x, y, z])
  })
  // Unit tangents prevent the long flanks from flattening the shoulder radii.
  const tangent = (a, b, c) =>
    new THREE.Vector3(...b)
      .sub(new THREE.Vector3(...a))
      .normalize()
      .add(new THREE.Vector3(...c).sub(new THREE.Vector3(...b)).normalize())
      .normalize()
  const normals = sections.map((ring, i) =>
    ring.map((p, j) => {
      const vertical = tangent(sections[i - 1]?.[j] || p, p, sections[i + 1]?.[j] || p)
      const horizontal = tangent(ring.at(j - 1), p, ring[(j + 1) % ring.length])
      return vertical.cross(horizontal).normalize()
    }),
  )
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      b = sections[i]
    const na = normals[i - 1],
      nb = normals[i]
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length
      face(sand, [a[j], b[j], b[k], a[k]], [na[j], nb[j], nb[k], na[k]])
    }
  }
  face(ivory, sections.at(-1))
  box(black, 0, 0.636, 0, 1.54, 0.715, 5.65, 0.08)
  box(trim, 0, 0.487, -0.15, 1.74, 0.2, 4.56, 0.055)
  for (const [z, d] of [
    [-2.71, 0.51],
    [-0.085, 2.69],
    [2.585, 0.61],
  ]) {
    box(trim, 0, 0.68, z, 2.034, 0.478, d, 0.059)
    box(z < -2.5 ? trim : sand, 0, 0.944, z, 2.028, 0.163, d, 0.031)
  }
  box(sand, 0, 1.04, 0, 1.89, 0.15, 5.64)
  for (const s of sides) {
    const panel = (c, points, offset = 0.008) =>
      face(
        c,
        points.map(([z, y]) => [s * (width(y) + offset), y, z]),
      )
    for (const z of axles) {
      // Open wheel wells, bolt-on black flares and mud flaps.
      box(black, s * 0.825, 0.54, z, 0.154, 0.914, 1.046)
      box(rubber, s * 0.933, 0.429, z + 0.501, 0.32, 0.488, 0.045)
      for (let i = 0; i < 14; i++) {
        const arch = (r, t) => [z + r * Math.cos((t * pi) / 14), 0.452 + r * Math.sin((t * pi) / 14)]
        const a = arch(0.511, i),
          b = arch(0.511, i + 1),
          c = arch(0.606, i + 1),
          d = arch(0.606, i)
        panel(trim, [a, b, c, d], 0.085)
        for (const [p, q] of [
          [a, b],
          [c, d],
        ]) {
          face(p === a ? black : steel, [
            [1.099 * s, p[1], p[0]],
            [1.099 * s, q[1], q[0]],
            [0.977 * s, q[1], q[0]],
            [0.977 * s, p[1], p[0]],
          ])
        }
        panel(sand, [a, b, [b[0], 0.999], [a[0], 0.999]], 0)
        if (a[1] < 0.919 || b[1] < 0.919) {
          panel(
            trim,
            [
              [a[0], Math.min(a[1], 0.919)],
              [b[0], Math.min(b[1], 0.919)],
              [b[0], 0.919],
              [a[0], 0.919],
            ],
            0.003,
          )
        }
      }
    }
    box(steel, 1.059 * s, 0.444, -0.086, 0.236, 0.08, 2.5, 0.025)
    box(black, 1.165 * s, 0.443, -0.086, 0.042, 0.087, 2.52, 0.01)
    for (const z of [-1.17, -0.05, 0.96]) box(trim, s * 0.968, 0.44, z, 0.303, 0.087, 0.076)
    for (const z of [-2.69, 0.58, 2.55]) {
      box(black, s * 1.021, 0.718, z, 0.032, 0.081, 0.189)
      box(amber, s * 1.038, 0.718, z, 0.012, 0.041, 0.135)
    }
    // Glazing on a slight inward rake.
    panel(
      black,
      [
        [-2.244, 1.46],
        [-1.645, 2.326],
        [-0.951, 2.326],
        [-0.951, 1.469],
      ],
      0.013,
    )
    panel(
      glass,
      [
        [-2.148, 1.51],
        [-1.606, 2.272],
        [-1.012, 2.272],
        [-1.012, 1.51],
      ],
      0.016,
    )
    panel(
      trim,
      [
        [-1.963, 1.47],
        [-1.867, 2.02],
        [-1.827, 2.02],
        [-1.919, 1.47],
      ],
      0.022,
    )
    for (const [z0, z1, b, t] of [
      [-0.879, 0.604, 1.53, 2.324],
      [0.813, 1.472, 1.945, 2.324],
    ]) {
      const frame = (m) => [
        [z0 + m, b + 0.085],
        [z0 + m, t - 0.085],
        [z0 + 0.086, t - m],
        [z1 - 0.086, t - m],
        [z1 - m, t - 0.085],
        [z1 - m, b + 0.085],
        [z1 - 0.086, b + m],
        [z0 + 0.086, b + m],
      ]
      panel(black, frame(0))
      panel(glass, frame(0.043), 0.012)
      if (z0 < 0)
        panel(
          trim,
          [
            [-0.25, b],
            [-0.25, t],
            [-0.207, t],
            [-0.207, b],
          ],
          0.021,
        )
    }
    for (const z of [-0.925, 0.681])
      panel(
        0x998e7e,
        [
          [z, 0.923],
          [z, 2.39],
          [z + 0.008, 2.39],
          [z + 0.008, 0.923],
        ],
        0.01,
      )
    panel(
      0xc5b69d,
      [
        [-1.58, 2.381],
        [2.654, 2.381],
        [2.643, 2.398],
        [-1.566, 2.398],
      ],
      0.004,
    )
    panel(
      ivory,
      [
        [-1.574, 2.398],
        [2.643, 2.398],
        [2.634, 2.41],
        [-1.563, 2.41],
      ],
      0.004,
    )
    // Sliding door track and its flush rear cap.
    if (s > 0) {
      box(trim, 1.021, 1.424, 1.54, 0.028, 0.035, 1.67, 0.011)
      box(steel, 1.033, 1.435, 1.54, 0.012, 0.013, 1.62)
      box(trim, 1.023, 1.424, 2.385, 0.031, 0.052, 0.065, 0.015)
    }
    for (const z of [-1.103, -0.71]) box(trim, 1.032 * s, 1.401, z, 0.047, 0.066, 0.214, 0.022)
    bar(trim, [0.988 * s, 1.595, -2.087], [1.232 * s, 1.543, -2.069], 0.072)
    box(trim, 1.254 * s, 1.718, -2.064, 0.225, 0.392, 0.166, 0.055)
    box(glass, 1.253 * s, 1.729, -1.979, 0.171, 0.303, 0.019, 0.009)
    box(amber, 1.34 * s, 1.673, -2.098, 0.059, 0.037, 0.092)
    // Sunset livery sweeps up around the rear doors.
    for (const [i, c] of [clay, 0xf87a1f, amber].entries()) {
      const y = 1.087 + 0.082 * i,
        t = 2.395 + 0.068 * i
      const a = 1.185 - 0.105 * i,
        b = 2.565 - 0.105 * i
      const f = -2.486 + 0.062 * i
      panel(
        c,
        [
          [f, y],
          [a, y],
          [a - 0.099, y + 0.077],
          [f + 0.058, y + 0.077],
        ],
        0.006,
      )
      // Split exactly at the body crease to keep the decal flush to both panels.
      const lo = a + ((1.42 - y) * (b - a)) / (t - y)
      const hi = a - 0.099 + ((1.42 - y - 0.077) * (b - a)) / (t - y - 0.013)
      panel(
        c,
        [
          [a, y],
          [lo, 1.42],
          [hi, 1.42],
          [a - 0.099, y + 0.077],
        ],
        0.006,
      )
      panel(
        c,
        [
          [lo, 1.42],
          [b, t],
          [b - 0.099, t + 0.064],
          [hi, 1.42],
        ],
        0.006,
      )
      panel(
        c,
        [
          [b, t],
          [2.77, t],
          [2.77, t + 0.064],
          [b - 0.099, t + 0.064],
        ],
        0.006,
      )
      const edge = (h) =>
        [
          [0.006, 2.77],
          [-0.003, 2.82],
          [-0.029, 2.861],
          [-0.07, 2.888],
          [-0.12, 2.9],
        ].map(([offset, z]) => [s * (width(h) + offset), h, z])
      const lower = edge(t),
        upper = edge(t + 0.064)
      for (let j = 0; j < 4; j++) face(c, [lower[j], lower[j + 1], upper[j + 1], upper[j]])
      box(c, s * 0.401, t + 0.032, 2.898, 0.79, 0.064, 0.011)
    }
  }
}

function nose({ box, bar, disc, face, tube }) {
  const windshield = (c, x, y, z, w, h) => box(c, x, y, z, w, h, 0.037, 0.018, 0.625)
  windshield(black, 0, 1.906, -2.165, 1.772, 1.111)
  windshield(glass, 0, 1.915, -2.186, 1.694, 0.98)
  // Inset tapered grille and the narrow, swept headlight housings.
  for (const s of sides) {
    const fascia = (c, points) =>
      face(
        c,
        points.map(([x, y, z]) => [x * s, y, z]),
      )
    bar(trim, [s * 0.87, 1.433, -2.441], [s * 0.86, 2.374, -1.793], 0.068, 0.089)
    bar(black, [0.408 * s - 0.309, 1.564, -2.49], [0.408 * s + 0.266, 1.639, -2.433], 0.023)
    box(trim, 0.765 * s, 1.412, -2.54, 0.232, 0.022, 0.143, 0.008, -0.429)
    for (let i = 0; i < 5; i++)
      box(black, 0.765 * s, 1.392 + i * 0.012, -2.601 + i * 0.024, 0.201, 0.017, 0.011, 0, -0.429)
    fascia(trim, [
      [0, 0.627, -3.016],
      [0.898, 0.627, -3.016],
      [0.983, 0.917, -2.978],
      [0.977, 1.159, -2.928],
      [0, 1.185, -3.015],
    ])
    fascia(black, [
      [0, 0.771, -3.037],
      [0.398, 0.771, -3.037],
      [0.468, 0.794, -3.037],
      [0.536, 0.856, -3.037],
      [0.646, 1.131, -3.037],
      [0.63, 1.179, -3.037],
      [0.555, 1.205, -3.037],
      [0, 1.205, -3.037],
    ])
    const lens = [
      [0.587, 1.011, -3.045, 0.639, 1.172, -3.044],
      [0.809, 1.009, -3.039, 0.818, 1.193, -3.022],
      [0.931, 1.047, -3.002, 0.952, 1.219, -2.951],
      [1.008, 1.099, -2.927, 1.018, 1.238, -2.84],
      [1.026, 1.146, -2.809, 1.026, 1.24, -2.708],
    ]
    for (let i = 1; i < lens.length; i++) {
      const segment = (p, f, offset = 0) => [
        p[0] + (p[3] - p[0]) * f + offset,
        p[1] + (p[4] - p[1]) * f,
        p[2] + (p[5] - p[2]) * f - offset,
      ]
      const a = lens[i - 1],
        b = lens[i]
      const skirt = (p) => [p[0], 0.794, p[2]]
      fascia(trim, [skirt(a), skirt(b), segment(b, 0), segment(a, 0)])
      fascia(steel, [segment(a, 0), segment(b, 0), segment(b, 1), segment(a, 1)])
      fascia(i === 4 ? amber : 0xc8d4d4, [
        segment(a, 0.16, 0.008),
        segment(b, 0.16, 0.008),
        segment(b, 0.87, 0.008),
        segment(a, 0.87, 0.008),
      ])
    }
    disc(steel, s * 0.748, 1.107, -3.051, 0.052, 0.024, 'z', 16)
    disc(0xf7f2d5, s * 0.748, 1.107, -3.068, 0.036, 0.018, 'z', 12)
    bar(ivory, [s * 0.611, 1.038, -3.066], [s * 0.851, 1.039, -3.049], 0.015)
    bar(ivory, [s * 0.851, 1.039, -3.049], [s * 0.958, 1.068, -2.962], 0.015)
  }
  for (let i = 0; i < 3; i++) {
    box(steel, 0, 0.854 + i * 0.132, -3.043, 0.968 + i * 0.106, 0.029, 0.021, 0.009)
    box(0x8d9493, 0, 0.866 + i * 0.132, -3.052, 0.959 + i * 0.106, 0.008, 0.013)
  }
  disc(silver, 0, 1, -3.068, 0.146, 0.028, 'z', 32)
  disc(black, 0, 1, -3.084, 0.132, 0.012, 'z', 32)
  for (let i = 0; i < 3; i++)
    bar(
      silver,
      [0, 1, -3.101],
      [0.135 * Math.sin((tau * i) / 3), 1 + 0.135 * Math.cos((tau * i) / 3), -3.101],
      0.019,
    )
  box(trim, 0, 0.607, -2.978, 2.032, 0.317, 0.253, 0.082)
  box(black, 0, 0.565, -3.108, 1.156, 0.272, 0.158, 0.04)
  box(steel, 0, 0.445, -3.148, 0.742, 0.134, 0.132, 0.019, -0.38)
  tube(
    trim,
    [
      [-0.545, 0.497, -3.19],
      [-0.503, 0.704, -3.19],
      [-0.422, 0.738, -3.19],
      [0.422, 0.738, -3.19],
      [0.503, 0.704, -3.19],
      [0.545, 0.497, -3.19],
    ],
    0.029,
    22,
  )
  for (const s of sides) {
    box(black, 0.78 * s, 0.646, -3.104, 0.306, 0.139, 0.029, 0.014)
    disc(steel, s * 0.767, 0.643, -3.127, 0.059, 0.036, 'z', 12)
    disc(amber, s * 0.767, 0.643, -3.151, 0.038, 0.019, 'z', 12)
    box(red, 0.433 * s, 0.515, -3.209, 0.053, 0.107, 0.052, 0.016)
    disc(black, s * 0.278, 0.741, -3.196, 0.101, 0.089, 'z')
    disc(steel, s * 0.278, 0.741, -3.241, 0.086, 0.018, 'z')
    disc(0xf7931f, s * 0.278, 0.741, -3.253, 0.078, 0.014, 'z')
    for (const a of sides)
      for (const b of sides)
        disc(0xffca50, s * 0.278 + a * 0.031, 0.741 + b * 0.031, -3.26, 0.026, 0.008, 'z', 10)
  }
}

function rear({ box, bar, disc, face, tube }, lights) {
  // Shallow stampings, curved door reveals and the camera over the door split.
  box(trim, 0, 1.663, 2.897, 0.013, 1.978, 0.021)
  box(0x62574b, 0, 2.661, 2.892, 1.24, 0.012, 0.012)
  box(0x8a1614, 0, 2.695, 2.888, 0.423, 0.048, 0.07, 0.022)
  lights.box(red, 0, 2.694, 2.927, 0.392, 0.028, 0.022)
  box(trim, 0, 2.735, 2.897, 0.142, 0.086, 0.189, 0.041, 0.145)
  disc(black, 0, 2.722, 2.991, 0.034, 0.011, 'z', 12)
  disc(glass, 0, 2.722, 2.999, 0.022, 0.01, 'z', 12)
  for (const s of sides) {
    const outline = (c, depth, points) => {
      // The gently bowed glass reflects different parts of the horizon
      // across the pane even when the chase camera is exactly centered.
      const normals =
        c === glass
          ? points.map(([x, y]) => [(x - 0.19) * 0.18, s * (0.12 + (y - 1.89) * 0.22), s])
          : undefined
      face(
        c,
        points.map(([x, y]) => [s * x, y, depth]),
        normals,
      )
    }
    box(sand, 0.425 * s, 0.788, 2.893, 0.832, 0.236, 0.035, 0.016)
    const seam = [
      [0.806, 0.677],
      [0.86, 0.717],
      [0.862, 1.489],
      [0.797, 2.286],
      [0.747, 2.582],
      [0.731, 2.618],
      [0.69, 2.647],
      [0.62, 2.661],
    ]
    for (let i = 1; i < seam.length; i++) {
      const [xa, ya] = seam[i - 1],
        [xb, yb] = seam[i]
      bar(0x665c50, [s * xa, ya, 2.906], [s * xb, yb, 2.906], 0.01)
    }
    const pane = (m) => [
      [0.039 + m, 1.534 + m],
      [0.062 + m, 1.5 + m],
      [0.754 - m, 1.5 + m],
      [0.798 - m, 1.519 + m],
      [0.816 - m, 1.562 + m],
      [0.755 - m, 2.252 - m],
      [0.737 - m, 2.289 - m],
      [0.695 - m, 2.304 - m],
      [0.089 + m, 2.304 - m],
      [0.05 + m, 2.287 - m],
      [0.039 + m, 2.251 - m],
    ]
    outline(0xbeb2a1, 2.896, pane(-0.012))
    outline(black, 2.902, pane(0))
    outline(glass, 2.91, pane(0.032))
    bar(0xc0b29b, [s * 0.042, 2.354, 2.9], [s * 0.779, 2.354, 2.9], 0.013)
    bar(ivory, [s * 0.042, 2.34, 2.901], [s * 0.779, 2.34, 2.901], 0.011)
    for (const [x, y] of [
      [0.906, 0.756],
      [0.845, 1.973],
    ]) {
      box(trim, s * x, y, 2.906, 0.157, 0.077, 0.081, 0.016)
      disc(steel, s * (x + 0.042), y, 2.941, 0.027, 0.139, 'y', 10)
      disc(silver, s * (x - 0.041), y, 2.955, 0.012, 0.014, 'z', 6)
    }
    // Red wraparound housings with a stepped clear reversing lens, the
    // narrow outside light pipe and a separate lower illuminated reflector.
    box(0x3c1215, s * 0.934, 1.182, 2.828, 0.161, 0.653, 0.19, 0.056)
    box(0x981923, s * 0.933, 1.179, 2.868, 0.155, 0.632, 0.142, 0.053)
    box(0x72121a, s * 0.921, 1.175, 2.937, 0.132, 0.581, 0.029, 0.014)
    lights.box(red, s * 0.917, 1.421, 2.958, 0.116, 0.088, 0.02, 0.009)
    lights.box(red, s * 0.965, 1.22, 2.962, 0.023, 0.378, 0.021, 0.009)
    lights.box(red, s * 0.918, 0.966, 2.959, 0.115, 0.102, 0.021, 0.01)
    outline(0xe9ddd0, 2.966, [
      [0.863, 1.077],
      [0.865, 1.351],
      [0.935, 1.351],
      [0.935, 1.023],
    ])
    box(0xbd875c, s * 0.899, 1.321, 2.968, 0.067, 0.057, 0.009)
    for (let i = 0; i < 7; i++) box(0xbab8ad, s * 0.899, 1.106 + i * 0.029, 2.973, 0.068, 0.005, 0.006)
    for (const y of [0.955, 1.432]) box(0xee6550, s * 0.915, y, 2.971, 0.089, 0.009, 0.005)
  }
  // Driver's door ladder follows the narrowing body. Its lower triangular
  // tube frame carries the spare, with an outboard peg for the first step.
  const alloy = 0x282c30
  tube(
    alloy,
    [
      [-0.887, 0.703, 3.021],
      [-0.887, 1.22, 3.021],
      [-0.886, 1.939, 3.021],
      [-0.813, 2.388, 3.019],
      [-0.752, 2.661, 3.018],
      [-0.717, 2.694, 3.018],
      [-0.527, 2.694, 3.018],
      [-0.456, 2.668, 3.018],
      [-0.425, 2.597, 3.018],
      [-0.425, 2.22, 3.021],
      [-0.425, 1.479, 3.021],
    ],
    0.024,
    32,
  )
  tube(
    alloy,
    [
      [-0.891, 0.803, 3.022],
      [-0.725, 0.899, 3.022],
      [-0.219, 1.164, 3.022],
      [-0.151, 1.221, 3.022],
      [-0.111, 1.359, 3.022],
      [-0.109, 1.477, 3.022],
    ],
    0.023,
    14,
  )
  bar(trim, [-0.882, 1.478, 3.024], [-0.065, 1.478, 3.024], 0.052)
  box(trim, -0.446, 1.296, 3.023, 0.121, 0.379, 0.062)
  disc(steel, -0.446, 1.338, 3.108, 0.096, 0.193, 'z', 10)
  for (const [y, x] of [
    [0.754, -0.883],
    [1.969, -0.868],
  ])
    box(trim, x, y, 2.989, 0.078, 0.107, 0.134, 0.02)
  disc(trim, -0.959, 1.099, 3.046, 0.022, 0.138, 'x', 10)
  for (let i = 0; i < 6; i++) disc(steel, -0.911 - i * 0.02, 1.099, 3.046, 0.026, 0.008, 'x', 8)
  for (const [y, x] of [
    [1.84, -0.886],
    [2.137, -0.865],
    [2.438, -0.802],
  ]) {
    const midpoint = (x - 0.427) / 2
    box(trim, midpoint, y, 3.022, -0.427 - x, 0.047, 0.079)
    box(steel, midpoint, y + 0.022, 3.022, -0.427 - x, 0.008, 0.081)
    for (let i = -1; i <= 1; i++) {
      box(black, midpoint + i * 0.105, y, 3.064, 0.054, 0.016, 0.007)
      disc(black, midpoint + i * 0.106 + 0.041, y, 3.064, 0.009, 0.007, 'z', 6)
      disc(black, midpoint + i * 0.105, y + 0.028, 3.019, 0.017, 0.009, 'y', 8)
    }
  }
  // Passenger swing-out platform and slotted, drop-front gear locker.
  tube(
    alloy,
    [
      [0.861, 0.758, 3.024],
      [0.859, 1.805, 3.024],
      [0.845, 1.959, 3.024],
      [0.8, 1.988, 3.024],
      [0.237, 1.988, 3.024],
      [0.157, 1.959, 3.024],
      [0.144, 1.857, 3.024],
      [0.145, 0.829, 3.024],
    ],
    0.021,
    28,
  )
  box(trim, 0.489, 1.43, 3.023, 0.668, 1.035, 0.041, 0.018)
  for (const x of [0.205, 0.773])
    for (let i = 0; i < 7; i++) {
      box(black, x, 1.515 + i * 0.065, 3.049, 0.073, 0.019, 0.012)
      disc(steel, x, 1.548 + i * 0.065, 3.053, 0.009, 0.011, 'z', 6)
    }
  for (const y of [0.755, 1.97]) box(trim, 0.848, y, 2.991, 0.085, 0.105, 0.143, 0.013)
  box(0x181f28, 0.483, 1.101, 3.214, 0.701, 0.632, 0.341, 0.025)
  box(steel, 0.483, 1.039, 3.386, 0.654, 0.418, 0.026, 0.012)
  box(trim, 0.483, 1.039, 3.405, 0.632, 0.393, 0.021, 0.01)
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 8; j++) {
      const x = 0.221 + j * 0.075,
        y = 0.909 + i * 0.084
      box(0x080b10, x, y, 3.416, 0.049, 0.012, 0.006)
      disc(black, x, y + 0.036, 3.417, 0.01, 0.006, 'z', 6)
    }
  }
  box(0x11171c, 0.483, 1.414, 3.219, 0.716, 0.033, 0.363, 0.015)
  box(0x333a42, 0.483, 1.322, 3.385, 0.655, 0.084, 0.022)
  box(trim, 0.483, 1.267, 3.406, 0.258, 0.037, 0.047, 0.012)
  for (const x of [0.233, 0.733]) {
    box(black, x, 1.322, 3.401, 0.111, 0.06, 0.025, 0.012)
    disc(steel, x, 1.322, 3.424, 0.031, 0.042, 'z', 10)
    disc(rubber, x, 1.322, 3.447, 0.022, 0.01, 'z', 10)
    disc(silver, x + 0.039, 1.322, 3.418, 0.009, 0.012, 'z', 8)
    box(steel, x, 0.81, 3.394, 0.082, 0.027, 0.033)
    disc(silver, x, 0.81, 3.411, 0.009, 0.012, 'z', 6)
  }
  box(0xd42d19, 0.47, 1.657, 3.188, 0.403, 0.449, 0.193, 0.042)
  box(0xc72810, 0.47, 1.66, 3.288, 0.339, 0.387, 0.019, 0.009)
  for (const s of sides) {
    bar(0xec4728, [0.47 + s * 0.15, 1.832, 3.291], [0.47 - s * 0.15, 1.493, 3.291], 0.027)
    box(0xdd3217, 0.528 + s * 0.086, 1.898, 3.188, 0.042, 0.099, 0.086, 0.018)
  }
  box(red, 0.528, 1.942, 3.188, 0.214, 0.034, 0.077, 0.015)
  disc(red, 0.331, 1.883, 3.188, 0.052, 0.055, 'y', 12)
  disc(black, 0.331, 1.922, 3.188, 0.049, 0.032, 'y', 12)
  box(trim, 0.47, 1.668, 3.312, 0.425, 0.046, 0.022)
  for (const x of [0.266, 0.674]) box(trim, x, 1.668, 3.19, 0.024, 0.046, 0.232)
  disc(steel, 0.47, 1.668, 3.329, 0.052, 0.023, 'z', 12)
  box(trim, 0.47, 1.668, 3.352, 0.033, 0.092, 0.039, 0.01)
  // Step bumper with knurled foot pads, plate recess, reflectors and receiver.
  box(trim, 0, 0.555, 2.962, 2.057, 0.226, 0.271, 0.077)
  box(black, 0, 0.446, 3.051, 1.787, 0.069, 0.216, 0.029)
  tube(
    trim,
    [
      [-0.723, 0.427, 2.995],
      [-0.705, 0.418, 3.157],
      [-0.627, 0.407, 3.248],
      [-0.492, 0.406, 3.26],
      [0.492, 0.406, 3.26],
      [0.627, 0.407, 3.248],
      [0.705, 0.418, 3.157],
      [0.723, 0.427, 2.995],
    ],
    0.032,
    24,
  )
  box(steel, 0, 0.431, 3.183, 1.278, 0.031, 0.176, 0.015)
  for (let i = 0; i < 24; i++) box(black, -0.575 + i * 0.05, 0.447, 3.185, 0.027, 0.004, 0.127)
  box(black, 0, 0.342, 3.217, 0.108, 0.098, 0.166)
  box(steel, 0, 0.342, 3.306, 0.096, 0.087, 0.024)
  box(black, 0, 0.342, 3.323, 0.073, 0.066, 0.016)
  box(black, 0, 0.574, 3.104, 0.447, 0.212, 0.058, 0.023)
  box(0x171921, 0, 0.574, 3.138, 0.407, 0.192, 0.024, 0.009)
  for (const s of sides) {
    box(black, 0.818 * s, 0.565, 3.09, 0.194, 0.061, 0.027, 0.012)
    box(red, 0.818 * s, 0.567, 3.108, 0.167, 0.031, 0.013)
    disc(black, 0.676 * s, 0.575, 3.099, 0.023, 0.014, 'z', 10)
    box(black, 0.514 * s, 0.532, 3.101, 0.151, 0.089, 0.024, 0.009)
    tube(
      0xd45221,
      [
        [0.55 * s, 0.531, 3.148],
        [0.552 * s, 0.498, 3.166],
        [0.512 * s, 0.467, 3.17],
        [0.472 * s, 0.498, 3.166],
        [0.474 * s, 0.531, 3.148],
      ],
      0.012,
      12,
    )
    disc(steel, 0.512 * s, 0.535, 3.14, 0.016, 0.118, 'x', 8)
  }
}

function roof({ box, bar, disc, face }) {
  // Slotted plate side rails with six extruded crossbars and a raked air dam.
  for (const s of sides) {
    const x = s * 0.814
    box(trim, x, 2.95, 0.719, 0.029, 0.058, 4.077, 0.012)
    box(trim, x, 2.855, 0.719, 0.029, 0.067, 4.077, 0.012)
    box(0x494f5a, x, 2.98, 0.719, 0.032, 0.007, 4.036)
    for (let i = 0; i < 10; i++) {
      const z = 2.699 - i * 0.44
      box(trim, x, 2.909, z, 0.031, 0.049, 0.116)
      disc(0x868681, x + s * 0.021, 2.906, z, 0.011, 0.018, 'x', 6)
    }
    for (const z of [-1, 0.82, 2.469]) box(trim, 0.736 * s, 2.813, z, 0.174, 0.13, 0.15)
    face(trim, [
      [x, 2.977, -1.288],
      [x, 2.759, -1.577],
      [x, 2.759, -1.003],
    ])
    for (const z of [2.45, 2.567]) disc(steel, x + s * 0.019, 2.946, z, 0.01, 0.013, 'x', 8)
  }
  for (let i = 0; i < 6; i++) {
    const z = 2.702 - i * 0.763
    box(trim, 0, 2.904, z, 1.624, 0.063, 0.081)
    box(steel, 0, 2.937, z, 1.586, 0.007, 0.016)
  }
  box(trim, 0, 2.891, 2.768, 1.62, 0.086, 0.049, 0.012)
  box(trim, 0, 2.861, -1.43, 1.658, 0.368, 0.038, 0.016, 0.935)
  box(black, 0, 2.755, -1.584, 1.665, 0.038, 0.035, 0.013, 0.935)
  box(steel, 0, 2.967, -1.287, 1.633, 0.015, 0.041, 0.007, 0.935)
  box(black, 0, 2.911, -1.443, 1.302, 0.101, 0.094, 0.021)
  for (let i = 0; i < 24; i++) {
    box(silver, (i - 11.5) * 0.052, 2.91, -1.496, 0.044, 0.068, 0.016)
    disc(ivory, (i - 11.5) * 0.052, 2.91, -1.507, 0.018, 0.008, 'z', 8)
  }
  // Photovoltaics and a louvred roof vent.
  box(silver, -0.429, 2.96, -0.011, 0.766, 0.053, 2.066)
  box(0x192e48, -0.429, 2.992, -0.011, 0.717, 0.023, 2.018)
  for (let i = 1; i < 4; i++) box(0x5f7a8f, -0.786 + i * 0.178, 3.007, -0.011, 0.011, 0.009, 2.018)
  for (let i = 1; i < 11; i++) box(0x60798b, -0.429, 3.008, -1.02 + i * 0.184, 0.717, 0.009, 0.012)
  box(trim, -0.423, 2.964, 1.726, 0.697, 0.104, 0.795, 0.045)
  box(silver, -0.423, 3.043, 1.738, 0.633, 0.104, 0.701, 0.039)
  box(ivory, -0.423, 3.082, 1.724, 0.663, 0.084, 0.725, 0.04, 0.064)
  for (let i = 0; i < 4; i++) box(steel, -0.423, 3.124 + i * 0.006, 1.783 - i * 0.109, 0.52, 0.022, 0.039)
  // Awning cassette opposite the side ladder.
  box(trim, 0.996, 2.736, 0.607, 0.186, 0.18, 4.276, 0.055)
  box(steel, 1.09, 2.733, 0.606, 0.016, 0.052, 4.072)
  for (const z of [0.776, 1.24]) {
    bar(trim, [-0.86, 2.977, z], [-1.116, 2.763, z], 0.056)
    bar(trim, [-1.116, 2.763, z], [-1.138, 0.716, z], 0.055)
    bar(trim, [-1.138, 0.716, z], [-1, 0.596, z], 0.058)
    for (const y of [0.898, 2.498]) box(steel, -1.053, y, z, 0.146, 0.066, 0.071)
  }
  for (let i = 0; i < 8; i++) box(trim, -1.138, 0.715 + 0.281 * i, 1.008, 0.093, 0.051, 0.503, 0.014)
  // Longboard with a rockered nose, foam rails, stringer and swept fin.
  const stations = [
    [-1.257, 0.016, 0.113],
    [-1.163, 0.132, 0.063],
    [-0.939, 0.234, 0.025],
    [-0.566, 0.298, 0.003],
    [0.213, 0.327, 0],
    [1.294, 0.31, 0],
    [1.904, 0.27, 0.012],
    [2.344, 0.196, 0.039],
    [2.598, 0.103, 0.063],
    [2.673, 0.021, 0.071],
  ]
  const cx = 0.391
  for (const [z, w, rise] of [stations[0], stations.at(-1)]) {
    box(0x047e81, cx, 3.054 + rise, z, w * 2, 0.068, 0.005)
  }
  for (let i = 1; i < stations.length; i++) {
    const strip = (a, b, h, c, dh = h) =>
      face(
        c,
        [
          [i - 1, a, h],
          [i, a, h],
          [i, b, dh],
          [i - 1, b, dh],
        ].map(([index, k, y]) => {
          const [z, w, rise] = stations[index]
          return [cx + k * w, 3.054 + rise + y, z]
        }),
      )
    strip(-1, 1, -0.034, 0x028187)
    strip(-1, 1, 0.034, 0x15d1ca)
    strip(-0.052, 0.052, 0.038, ivory)
    for (const s of sides) {
      strip(s, s, -0.034, 0x047e81, 0.034)
      strip(0.86 * s, s, 0.036, 0x83f6db)
    }
  }
  for (const z of [-0.441, 1.389]) {
    box(black, cx, 3.0, z, 0.761, 0.073, 0.132)
    box(0xff6c17, cx, 3.103, z, 0.695, 0.029, 0.084)
    for (const s of sides) box(0xfe7315, cx + s * 0.342, 3.049, z, 0.024, 0.12, 0.084)
    box(steel, cx + 0.245, 3.121, z, 0.082, 0.033, 0.107)
  }
  const fin = [
    [3.111, 1.932],
    [3.312, 2.336],
    [3.22, 2.282],
    [3.118, 2.241],
  ]
  for (const x of [0.378, 0.404])
    face(
      0xff8b20,
      fin.map(([y, z]) => [x, y, z]),
    )
  for (let i = 0; i < 3; i++)
    face(0xe66418, [
      [0.378, ...fin[i]],
      [0.404, ...fin[i]],
      [0.404, ...fin[i + 1]],
      [0.378, ...fin[i + 1]],
    ])
  box(amber, cx, 3.109, 2.118, 0.052, 0.033, 0.334)
}

// Pack the plate, badges and a small travel sticker into one procedural atlas.
function markings() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  const labels = []
  const stamp = (x, y, z, w, h, u, v, p, q, angle = 0) => {
    const g = new THREE.PlaneGeometry(w, h)
    const uv = g.attributes.uv
    for (let i = 0; i < 4; i++)
      uv.setXY(i, (u + uv.getX(i) * p) / 1024, 1 - (v + (1 - uv.getY(i)) * q) / 512)
    g.rotateY(angle)
    g.translate(x, y, z)
    labels.push(g)
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#121720'
  ctx.fillRect(0, 0, 512, 252)
  ctx.strokeStyle = '#e7bb3b'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.roundRect(8, 8, 496, 236, 19)
  ctx.stroke()
  ctx.fillStyle = '#ffcf4b'
  ctx.font = 'bold 36px Arial'
  ctx.fillText('CALIFORNIA', 256, 43)
  ctx.font = 'bold 136px Arial'
  ctx.fillText('OR BUST', 256, 152, 455)
  for (const x of [45, 467]) {
    ctx.fillStyle = '#c1beb4'
    ctx.beginPath()
    ctx.arc(x, 38, 7, 0, tau)
    ctx.fill()
  }
  stamp(0, 0.574, 3.152, 0.394, 0.185, 0, 0, 512, 252)
  ctx.fillStyle = '#faf4e5'
  ctx.font = '900 92px Arial'
  ctx.fillText('BAJA', 767, 54)
  stamp(0.483, 1.326, 3.418, 0.156, 0.052, 517, 0, 501, 110)
  stamp(-0.801, 1.84, 3.068, 0.103, 0.029, 517, 0, 501, 110)
  stamp(0, 2.883, 2.799, 0.177, 0.048, 517, 0, 501, 110)
  ctx.fillStyle = '#333b41'
  ctx.font = 'bold italic 91px Arial'
  ctx.fillText('SPRINTER', 760, 176, 454)
  for (const s of sides) stamp(1.023 * s, 1.251, 2.477, 0.448, 0.104, 525, 116, 486, 118, (s * pi) / 2)
  ctx.fillStyle = '#ffb138'
  ctx.beginPath()
  ctx.arc(154, 376, 104, 0, tau)
  ctx.fill()
  for (let i = 0; i < 6; i++) ctx.clearRect(38, 366 + i * 18, 236, 5 + i)
  ctx.fillStyle = '#fffbeb'
  ctx.beginPath()
  ctx.moveTo(12, 465)
  ctx.lineTo(122, 386)
  ctx.lineTo(172, 432)
  ctx.lineTo(225, 397)
  ctx.lineTo(290, 465)
  ctx.fill()
  stamp(-0.249, 2.102, 2.916, 0.218, 0.172, 0, 263, 306, 238)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const decals = new THREE.Mesh(
    mergeGeometries(labels),
    new THREE.MeshStandardMaterial({
      map: texture,
      alphaTest: 0.32,
      roughness: 0.55,
    }),
  )
  decals.receiveShadow = true
  return decals
}

export function createVan() {
  const group = new THREE.Group()
  const wheels = [],
    frontWheels = [],
    brakeLights = []
  const glazing = parts(),
    enamel = parts(),
    body = parts(glazing, enamel),
    lights = parts()
  coachwork(body)
  nose(body)
  rear(body, lights)
  roof(body)
  const paint = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.72,
  })
  function mount(geometry, material = paint, parent = group) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  mount(body.bake())
  const shell=mount(
    enamel.bake(),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.36,
      metalness: 0.09,
    }),
  )
  mount(
    glazing.bake(),
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      ior: 1.52,
      roughness: 0.105,
      metalness: 0,
      envMapIntensity: 1.3,
      specularIntensity: 1,
    }),
  )
  if (typeof document !== 'undefined') group.add(markings())
  brakeLights.push(
    mount(
      lights.bake(),
      new THREE.MeshStandardMaterial({
        color: 0xec2416,
        emissive: 0xff1905,
        emissiveIntensity: 0.28,
      }),
    ),
  )
  const tire = wheelGeometry()
  const spare = mount(tire)
  spare.position.set(-0.421, 1.338, 3.223)
  spare.rotation.y = -pi / 2
  for (const z of axles) {
    for (const s of sides) {
      const pivot = new THREE.Group()
      pivot.position.set(0.927 * s, 0.445, z)
      group.add(pivot)
      if (z < 0) frontWheels.push(pivot)
      const wheel = mount(tire, paint, pivot)
      if (s < 0) wheel.rotation.y = pi
      wheels.push(wheel)
    }
  }
  const paintColors=shell.geometry.getAttribute('color')
  const palette=[sand,ivory,clay,0xf87a1f,amber]
  const swatches=new Int8Array(paintColors.count)
  const sample=new THREE.Color()
  for(let i=0;i<swatches.length;i++){
    const position=shell.geometry.getAttribute('position')
    let slot=palette.indexOf(sample.fromBufferAttribute(paintColors,i).getHex())
    // Keep amber turn signals, reflectors and the surf strap stock.
    if(slot===4&&(position.getY(i)<1.24||position.getY(i)>2.72||position.getZ(i)<-2))slot=-1
    swatches[i]=slot
  }
  function repaint(colors){
    const colors3=colors.map(c=>new THREE.Color(c))
    swatches.forEach((slot,i)=>{
      if(slot>=0)colors3[slot].toArray(paintColors.array,i*3)
    })
    paintColors.needsUpdate=true
  }
  return { group, wheels, frontWheels, brakeLights,repaint }
}
