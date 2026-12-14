import * as T from 'three'
import { vehicleParts } from './van.js'
import { wrangler } from './rig-catalog.js'

const { PI, sin, cos } = Math
const { halfTrack, halfWheelbase } = wrangler.crawl
const sides = [-1, 1]
const radius = 0.508
const black = 0x10151b,
  rubber = 0x202329,
  trim = 0x252d34,
  steel = 0x414b54
const silver = 0xb4b9b7,
  bronze = 0xc38c50,
  red = 0xe73b26,
  amber = 0xffad24,
  white = 0xffffff

// One shared mesh for the four turning wheels and the swing-away spare.
// The wheel face points along +X. A separate pivot handles steering.
function mudTire() {
  const { place, disc, bar, box, bake } = vehicleParts()
  function lathe(color, profile) {
    const points = profile.map(([r, x]) => new T.Vector2(r, x))
    place(new T.LatheGeometry(points, 40).rotateZ(-PI / 2), color)
  }
  lathe(rubber, [
    [0.2, -0.16],
    [0.34, -0.18],
    [0.415, -0.166],
    [0.48, -0.13],
    [0.48, 0.13],
    [0.425, 0.171],
    [0.35, 0.186],
    [0.28, 0.182],
    [0.22, 0.156],
  ])
  lathe(0x303338, [
    [0.365, 0.183],
    [0.36, 0.189],
    [0.354, 0.189],
    [0.35, 0.184],
  ])
  lathe(black, [
    [0.282, 0.18],
    [0.272, 0.184],
    [0.26, 0.182],
    [0.252, 0.17],
  ])
  // Alternating shoulder blocks wrap onto the sidewall.
  for (let i = 0; i < 30; i++) {
    const angle = (i * PI) / 15
    for (const side of sides) {
      const a = angle + side * 0.046
      box(0x292c31, 0.098 * side, 0.481 * cos(a), 0.481 * sin(a), 0.135, 0.052, 0.065, 0, a, 0.29 * side)
      box(
        0x282b30,
        0.154 * side,
        0.437 * cos(a),
        0.437 * sin(a),
        0.047,
        0.112,
        0.063,
        0,
        a,
        0.18 * side,
        0.36 * side,
      )
    }
    box(
      rubber,
      0,
      0.486 * cos(angle),
      0.486 * sin(angle),
      0.115,
      0.044,
      0.067,
      0,
      angle,
      i % 2 ? 0.53 : -0.53,
    )
  }
  disc(black, 0, 0, 0, 0.221, 0.216, 'x', 32)
  lathe(steel, [
    [0.239, 0.153],
    [0.237, 0.194],
    [0.199, 0.194],
  ])
  lathe(bronze, [
    [0.201, 0.195],
    [0.191, 0.195],
    [0.183, 0.099],
  ])
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5
    bar(
      bronze,
      [0.175, 0.069 * cos(a), 0.069 * sin(a)],
      [0.139, 0.196 * cos(a + 0.115), 0.196 * sin(a + 0.115)],
      0.03,
      0.025,
    )
    for (const b of [a, a + PI / 10]) disc(silver, 0.197, 0.218 * cos(b), 0.218 * sin(b), 0.01, 0.009, 'x', 6)
    if (!(i % 2)) disc(silver, 0.191, 0.066 * cos(a), 0.066 * sin(a), 0.013, 0.026, 'x', 6)
  }
  disc(0x92623d, 0.153, 0, 0, 0.094, 0.064, 'x')
  disc(trim, 0.193, 0, 0, 0.044, 0.026, 'x')
  return bake()
}

// The lower tub, half doors and armour have genuine wheel cutouts. Outlines
// are specified in longitudinal and vertical metres, then extruded across X.
function panel(batch, color, x, width, outline) {
  const shape = new T.Shape(outline.map(([z, y]) => new T.Vector2(z, y)))
  const geometry = new T.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false })
  batch.place(geometry.rotateY(-PI / 2), color, x + width / 2, 0, 0)
}

// Enamel desert sunrise insignia. Bake the artwork into the hardware mesh.
function trailBadge(metal, side) {
  const sand = 0xffe4b4
  const sky = 0x162e33
  const y = 1.071,
    z = -0.357
  function circle(color, x, u, v, r) {
    metal.disc(color, side * x, y + v, z + u, r, 0.002, 'x', 32)
  }
  circle(black, 0.927, 0, 0, 0.211)
  circle(sand, 0.93, 0, 0, 0.195)
  circle(sky, 0.933, 0, 0, 0.178)
  circle(amber, 0.936, 0.069, 0.075, 0.046)
  const ridge = (color, x, points) =>
    metal.face(
      color,
      points.map(([u, v]) => [x * side, y + v, z + u]),
    )
  ridge(sand, 0.939, [
    [-0.159, -0.048],
    [-0.043, 0.104],
    [0.081, -0.048],
  ])
  ridge(sand, 0.94, [
    [-0.015, -0.048],
    [0.083, 0.041],
    [0.157, -0.048],
  ])
  ridge(sky, 0.941, [
    [-0.103, -0.049],
    [-0.043, 0.059],
    [-0.003, -0.049],
  ])
  for (const [v, w] of [
    [-0.091, 0.134],
    [-0.128, 0.098],
  ]) {
    ridge(amber, 0.936, [
      [-w, v],
      [w, v],
      [w + 0.013, v + 0.022],
      [-w - 0.013, v + 0.022],
    ])
  }
}

function bodywork(paint, metal, stripe, lamps) {
  const { box, disc, tube, bar } = metal
  // Narrow boxed chassis rails, belly pan and raised transmission tunnel.
  box(black, 0, 0.683, 0.15, 1.49, 0.16, 2.3)
  box(steel, 0, 0.575, -0.28, 1.15, 0.086, 1.33, 0.03)
  box(trim, 0, 0.95, 1.48, 1.41, 0.43, 1.35)
  box(black, 0, 0.92, -1.51, 1.36, 0.465, 1.13)
  box(trim, 0, 0.899, 0.05, 0.235, 0.36, 1.44, 0.046)
  for (const side of sides) {
    const x = side * 0.858
    box(black, 0.548 * side, 0.659, 0, 0.122, 0.175, 4.3)
    panel(paint, white, x, 0.1, [
      [-1.02, 1.39],
      [-1.02, 1.1],
      [-0.87, 0.69],
      [0.905, 0.69],
      [1.16, 1.123],
      [1.91, 1.123],
      [2.11, 0.81],
      [2.196, 0.81],
      [2.196, 1.39],
    ])
    box(trim, x, 1.397, 1.63, 0.127, 0.043, 1.075, 0.014)
    // Separate door shut lines, belt trim, hinges and pull handles.
    for (const [a, b] of [
      [-0.892, 0.14],
      [0.155, 1.083],
    ]) {
      const end = Math.min(0.897, b)
      const door = [
        [a, 1.38],
        [a, 0.765],
        [end, 0.765],
        [b, 1.134],
        [b, 1.38],
      ]
      panel(metal, black, 0.91 * side, 0.012, door)
      panel(
        paint,
        white,
        0.917 * side,
        0.016,
        door.map(([z, y]) => [a + 0.01 + (z - a) * 0.978, 1.068 + (y - 1.068) * 0.96]),
      )
      box(trim, 0.874 * side, 1.393, (a + b) / 2, 0.113, 0.036, b - a, 0.014)
      box(black, 0.941 * side, 1.282, b - 0.146, 0.047, 0.045, 0.159, 0.012)
      for (const y of [0.899, 1.204]) {
        box(white, 0.935 * side, y, a + 0.043, 0.02, 0.054, 0.066, 0.006)
        disc(steel, 0.949 * side, y, a, 0.02, 0.089, 'y', 8)
      }
      if (a < 0) {
        trailBadge(metal, side)
        continue
      }
      // Raked two-tone stripe on the rear doors.
      const stripeFace = (batch, color, z, w) =>
        batch.face(color, [
          [side * 0.927, 0.815, z],
          [side * 0.927, 0.815, z + w],
          [side * 0.927, 1.32, z + w + 0.255],
          [side * 0.927, 1.32, z + 0.255],
        ])
      stripeFace(stripe, white, a + 0.124, 0.127)
      stripeFace(metal, trim, a + 0.274, 0.049)
    }
    // Plated steps with tubular rock rails.
    box(trim, x, 0.685, 0, 0.146, 0.107, 1.81)
    tube(
      steel,
      [
        [x, 0.659, -0.94],
        [1.019 * side, 0.623, -0.749],
        [1.019 * side, 0.623, 0.73],
        [x, 0.659, 0.94],
      ],
      0.038,
    )
    for (let i = -4; i <= 4; i++) {
      bar(steel, [x, 0.66, i * 0.167], [side * 1.013, 0.623, i * 0.167 + 0.043], 0.043)
      disc(silver, 0.934 * side, 0.696, i * 0.19, 0.011, 0.009, 'x', 6)
    }
    for (const end of sides) {
      const z = end * halfWheelbase
      const front = end < 0
      const arch = front
        ? [
            [-0.6, 1.087],
            [-0.41, 1.152],
            [0.346, 1.152],
            [0.468, 1.037],
            [0.654, 0.67],
          ]
        : [
            [-0.656, 0.67],
            [-0.467, 1.03],
            [-0.324, 1.146],
            [0.372, 1.146],
            [0.642, 0.82],
          ]
      const lip = arch.map(([d, y]) => [z + d, y])
      const band = lip.concat([...lip].reverse().map(([z, y]) => [z, y - 0.057]))
      panel(metal, black, side * 0.923, 0.424, band)
      panel(metal, steel, side * 1.138, 0.022, band)
      for (const [pz, y] of lip) disc(silver, 1.151 * side, y - 0.028, pz, 0.012, 0.008, 'x', 6)
      // Coil springs and shock bodies visible in the open wheel wells.
      const spring = Array.from({ length: 57 }, (_, i) => [
        side * 0.702 + 0.064 * cos((i * PI) / 4),
        0.511 + i * 0.0099,
        z + 0.064 * sin((i * PI) / 4),
      ])
      tube(0xdd5424, spring, 0.012, 66)
      bar(silver, [side * 0.695, 0.511, z + 0.105], [side * 0.725, 1.13, z + 0.235], 0.051)
    }
    lamps.box(amber, side * 1.066, 1.068, -2.118, 0.112, 0.038, 0.026)
    lamps.box(0xfff4d5, side * 0.903, 1.068, -2.118, 0.202, 0.038, 0.026)
  }
  disc(black, -0.914, 1.256, 1.828, 0.091, 0.039, 'x')
  disc(steel, -0.937, 1.256, 1.828, 0.069, 0.012, 'x')
}

function nose(paint, metal, lamps) {
  const { box, disc, place, tube } = metal
  // Raked hood and cowl, raised vented centre and latches.
  paint.box(white, 0, 1.211, -1.483, 1.484, 0.283, 1.274, 0.069, -0.057)
  paint.box(white, 0, 1.352, -1.291, 0.988, 0.084, 0.793, 0.039, -0.063)
  box(trim, 0, 1.29, -0.94, 1.778, 0.162, 0.196, 0.025)
  box(black, 0, 1.396, -1.197, 0.64, 0.039, 0.339, 0.018, -0.065)
  for (let i = 0; i < 5; i++)
    box(steel, 0, 1.409 + i * 0.004, -1.323 + 0.06 * i, 0.577, 0.016, 0.024, 0, -0.3)
  // The grille sits behind the leading lip of the hood.
  paint.box(white, 0, 1.041, -2.118, 1.514, 0.554, 0.131, 0.065)
  for (let i = -3; i <= 3; i++) {
    box(black, i * 0.118, 1.039, -2.18, 0.093, 0.412, 0.064, 0.032)
    for (let j = 0; j < 9; j++) box(0x343a42, i * 0.118, 0.895 + j * 0.037, -2.213, 0.06, 0.009, 0.004)
  }
  for (const side of sides) {
    const x = 0.57 * side
    box(trim, 0.749 * side, 1.225, -1.97, 0.048, 0.16, 0.07, 0.012)
    box(steel, 0.774 * side, 1.251, -1.97, 0.022, 0.037, 0.087)
    disc(black, x, 1.113, -2.186, 0.145, 0.053, 'z', 32)
    disc(steel, x, 1.113, -2.214, 0.119, 0.012, 'z', 32)
    lamps.place(new T.TorusGeometry(0.103, 0.013, 6, 36), 0xfff6ce, x, 1.113, -2.224)
    disc(black, x, 1.113, -2.224, 0.071, 0.008, 'z')
    lamps.box(white, x, 1.113, -2.232, 0.154, 0.021, 0.008)
    box(trim, side * 0.592, 0.73, -2.197, 0.293, 0.182, 0.274, 0.016, 0, -0.36 * side)
    disc(black, x, 0.745, -2.347, 0.07, 0.035, 'z')
    lamps.disc(amber, x, 0.745, -2.366, 0.05, 0.012, 'z')
    place(new T.TorusGeometry(0.053, 0.016, 7, 18), red, side * 0.345, 0.65, -2.406)
    box(steel, side * 0.345, 0.728, -2.374, 0.067, 0.09, 0.103)
  }
  // Stubby winch bumper, skid, fairlead, braided line and stinger hoop.
  box(trim, 0, 0.714, -2.22, 0.925, 0.226, 0.277, 0.031)
  box(steel, 0, 0.56, -2.16, 0.819, 0.19, 0.082, 0.018, -0.68)
  box(silver, 0, 0.721, -2.369, 0.31, 0.087, 0.044, 0.021)
  box(black, 0, 0.72, -2.394, 0.24, 0.028, 0.018)
  disc(steel, 0, 0.868, -2.288, 0.061, 0.442, 'x')
  for (let i = -6; i <= 6; i++) disc(0xce4723, 0.017 * i, 0.868, -2.288, 0.065, 0.015, 'x', 10)
  tube(
    trim,
    [
      [-0.35, 0.789, -2.302],
      [-0.24, 1.008, -2.31],
      [-0.16, 1.03, -2.322],
      [0.16, 1.03, -2.322],
      [0.24, 1.008, -2.31],
      [0.35, 0.789, -2.302],
    ],
    0.03,
  )
  tube(
    red,
    [
      [0, 0.72, -2.398],
      [0.027, 0.65, -2.411],
      [0.112, 0.649, -2.4],
    ],
    0.015,
  )
}

function tail(paint, metal, lamps, brakes) {
  const { box, disc, bar, place } = metal
  paint.box(white, 0, 1.096, 2.135, 1.795, 0.586, 0.142, 0.04)
  box(black, 0, 1.095, 2.21, 1.252, 0.539, 0.022)
  paint.box(white, 0, 1.095, 2.23, 1.232, 0.527, 0.049, 0.017)
  box(trim, 0, 1.392, 2.159, 1.73, 0.041, 0.121, 0.011)
  box(trim, 0, 0.719, 2.171, 1.7, 0.204, 0.233, 0.037)
  box(steel, 0, 0.591, 2.112, 1.423, 0.074, 0.213, 0.019)
  box(black, 0, 0.557, 2.202, 0.113, 0.112, 0.264, 0.016)
  box(trim, 0, 0.557, 2.339, 0.076, 0.079, 0.019)
  for (const side of sides) {
    const x = 0.783 * side
    box(trim, x, 1.184, 2.227, 0.249, 0.318, 0.145, 0.046)
    brakes.box(0xff321d, x, 1.184, 2.293, 0.21, 0.274, 0.061, 0.029)
    box(0x4a1820, x, 1.184, 2.32, 0.147, 0.197, 0.021, 0.009)
    lamps.box(0xffebc7, x, 1.176, 2.333, 0.113, 0.054, 0.009)
    for (const y of [1.112, 1.242]) brakes.box(red, x, y, 2.335, 0.109, 0.016, 0.009)
    box(steel, x, 0.769, 2.149, 0.313, 0.167, 0.224, 0.021, 0, 0.39 * side)
    box(black, 0.424 * side, 0.702, 2.294, 0.162, 0.095, 0.024)
    for (let j = -1; j <= 1; j++) disc(silver, 0.424 * side + j * 0.04, 0.702, 2.307, 0.015, 0.008, 'z', 8)
    box(steel, 0.603 * side, 0.713, 2.307, 0.076, 0.152, 0.156)
    place(new T.TorusGeometry(0.056, 0.017, 8, 20), red, 0.603 * side, 0.633, 2.39)
    disc(silver, 0.603 * side, 0.685, 2.388, 0.018, 0.114, 'x', 8)
    bar(trim, [0.614 * side, 0.855, 2.279], [0, 1.357, 2.316], 0.078)
    bar(steel, [0.614 * side, 0.846, 2.288], [0, 0.848, 2.293], 0.072)
  }
  for (const y of [1.012, 1.316]) box(trim, 0.538, y, 2.274, 0.199, 0.058, 0.057, 0.013)
  box(trim, -0.558, 1.264, 2.283, 0.108, 0.047, 0.04)
  bar(black, [0, 0.81, 2.332], [0, 1.94, 2.332], 0.062)
  box(black, 0, 1.938, 2.398, 0.323, 0.088, 0.184, 0.025)
  brakes.box(red, 0, 1.94, 2.491, 0.276, 0.036, 0.017)
}

// Open cabin with a sloping rear cage. The driver's hands meet the rim
// at the same height as the centre of the steering column.
function cabin(paint, metal, lamps, driver) {
  const { box, bar, tube, place } = metal
  box(trim, 0, 1.236, -0.743, 1.657, 0.281, 0.317, 0.044)
  box(black, 0, 1.24, -0.568, 0.309, 0.158, 0.042)
  box(0x498d92, 0, 1.24, -0.541, 0.268, 0.117, 0.013)
  bar(trim, [-0.414, 1.23, -0.607], [-0.414, 1.35, -0.443], 0.061)
  place(new T.TorusGeometry(0.164, 0.019, 6, 24).rotateX(-0.37), black, -0.414, 1.35, -0.443)
  box(black, -0.414, 1.35, -0.443, 0.316, 0.032, 0.033)
  for (const side of sides) {
    const x = side * 0.818
    paint.bar(white, [x, 1.35, -0.945], [x, 2.076, -0.565], 0.091)
    bar(trim, [x * 0.948, 1.362, -0.931], [x * 0.948, 2.062, -0.565], 0.042)
    // Front and rear doors share the centre hoop and removable grab straps.
    tube(
      trim,
      [
        [x, 2.053, -0.59],
        [x, 2.053, -0.29],
        [x, 2.053, 1.21],
        [x, 2.029, 1.34],
        [x, 1.971, 1.415],
        [x, 1.41, 2.048],
      ],
      0.064,
      32,
    )
    for (const z of [0.139, 1.115]) {
      bar(trim, [x, 1.353, z], [x, 2.043, z], 0.096)
      bar(steel, [x, 1.939, z], [x, 1.979, z + 0.15], 0.039)
      tube(
        0xcb662c,
        [
          [x, 2.017, z - 0.49],
          [x, 1.94, z - 0.465],
          [x, 1.94, z - 0.33],
          [x, 2.017, z - 0.303],
        ],
        0.014,
      )
    }
    bar(black, [x, 1.35, -0.862], [side * 1.024, 1.494, -0.765], 0.058)
    box(trim, side * 1.066, 1.551, -0.757, 0.198, 0.18, 0.101, 0.036, 0, -0.23 * side)
    box(0x78939d, side * 1.054, 1.551, -0.704, 0.164, 0.15, 0.012, 0, 0, -0.23 * side)
    box(black, side * 0.792, 1.449, -1.002, 0.152, 0.141, 0.137, 0.018)
    lamps.box(amber, side * 0.792, 1.449, -1.077, 0.122, 0.112, 0.016)
    for (const z of [0.016, 0.977]) {
      const u = side * 0.414
      box(trim, u, 0.926, z - 0.181, 0.561, 0.208, 0.491, 0.054)
      box(black, u, 1.248, z, 0.553, 0.678, 0.154, 0.067, 0.126)
      box(0x78513a, u, 1.257, z - 0.063, 0.376, 0.641, 0.089, 0.035, 0.126)
      box(steel, u, 1.655, z + 0.052, 0.257, 0.203, 0.149, 0.047, 0.126)
      for (const sign of sides)
        bar(0x965d37, [u + sign * 0.206, 0.96, z - 0.151], [u + sign * 0.206, 1.471, z - 0.055], 0.06)
    }
  }
  for (const z of [-0.564, 0.147, 1.233]) box(trim, 0, 2.052, z, 1.655, 0.113, 0.111, 0.032)
  paint.box(white, 0, 2.042, -0.611, 1.685, 0.075, 0.085, 0.026)
  box(trim, 0, 1.38, -0.924, 1.65, 0.062, 0.063)
  for (const x of [-0.37, 0.334]) {
    bar(black, [x - 0.138, 1.373, -0.959], [x + 0.041, 1.449, -0.923], 0.021)
    box(black, x, 1.457, -0.915, 0.554, 0.02, 0.028)
  }
  box(trim, 0, 2.126, -0.635, 1.467, 0.094, 0.139, 0.024)
  for (let i = -11; i <= 11; i++)
    lamps.box(Math.abs(i) > 8 ? amber : 0xfff3cf, i * 0.061, 2.127, -0.708, 0.054, 0.052, 0.011)
  box(black, 0, 2.014, 1.24, 1.331, 0.105, 0.157, 0.019)
  for (const x of [-0.502, 0.502]) lamps.box(amber, x, 2.017, 1.322, 0.218, 0.032, 0.011)

  const oval = (color, x, y, z, w, h, d) =>
    driver.place(new T.SphereGeometry(1, 12, 8).scale(w, h, d), color, x, y, z)
  const skin = 0xba7952,
    shirt = 0x216f74
  oval(shirt, -0.414, 1.284, -0.219, 0.198, 0.303, 0.13)
  driver.disc(skin, -0.414, 1.567, -0.235, 0.058, 0.15)
  oval(skin, -0.414, 1.688, -0.249, 0.114, 0.144, 0.123)
  oval(0x452c20, -0.414, 1.715, -0.211, 0.122, 0.126, 0.113)
  oval(0xd99e43, -0.414, 1.781, -0.244, 0.134, 0.104, 0.138)
  oval(0xffb63c, -0.414, 1.757, -0.37, 0.124, 0.016, 0.106)
  driver.box(black, -0.414, 1.692, -0.345, 0.214, 0.055, 0.059, 0.02)
  for (const side of sides) {
    const shoulder = [-0.414 + side * 0.158, 1.441, -0.218]
    const elbow = [-0.414 + side * 0.208, 1.233, -0.31]
    const hand = [-0.414 + side * 0.157, 1.369, -0.443]
    driver.tube(shirt, [shoulder, elbow], 0.059)
    driver.tube(skin, [elbow, hand], 0.039)
    oval(skin, ...hand, 0.047, 0.049, 0.047)
  }
  driver.bar(black, [-0.572, 1.49, -0.28], [-0.268, 1.077, -0.353], 0.043)
}

export function createWrangler() {
  const group = new T.Group(),
    body = new T.Group()
  group.name = wrangler.name
  group.add(body)
  const metal = vehicleParts(),
    paint = vehicleParts(),
    stripe = vehicleParts()
  const lamps = vehicleParts(),
    brakes = vehicleParts(),
    driver = vehicleParts()
  bodywork(paint, metal, stripe, lamps)
  nose(paint, metal, lamps)
  tail(paint, metal, lamps, brakes)
  cabin(paint, metal, lamps, driver)

  // Two strapped recovery boards and a hard case in the rear tub.
  for (const x of [-0.51, -0.234]) {
    metal.box(0xe9631c, x, 1.22, 1.62, 0.24, 0.09, 0.86, 0.03)
    for (let i = -4; i <= 4; i++) metal.box(0xff8623, x, 1.273, 1.62 + i * 0.083, 0.197, 0.025, 0.046)
  }
  for (const z of [1.408, 1.81]) metal.box(trim, -0.369, 1.297, z, 0.575, 0.022, 0.043)
  const cargo = vehicleParts()
  cargo.box(trim, 0.345, 1.4, 1.663, 0.745, 0.484, 0.707, 0.052)
  cargo.box(steel, 0.345, 1.628, 1.663, 0.766, 0.1, 0.719, 0.026)
  for (const x of [0.113, 0.577]) cargo.box(silver, x, 1.56, 2.029, 0.084, 0.114, 0.029)

  function mount(geometry, material, parent = body) {
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const finish = (color, roughness, metalness = 0) =>
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, color, roughness, metalness })
  const hardware = finish(white, 0.62, 0.16)
  const enamel = finish(0xd3501b, 0.31, 0.19)
  const accent = finish(0xffb332, 0.43)
  mount(metal.bake(), hardware)
  mount(paint.bake(), enamel)
  mount(stripe.bake(), accent)
  const occupant = mount(driver.bake(), finish(white, 0.85))
  const lockBox = mount(cargo.bake(), hardware)
  lockBox.visible = false
  const board = new T.Group()
  body.add(board)
  const foam = mount(new T.SphereGeometry(1, 20, 12), new T.MeshStandardMaterial({ color: 0x37bbae }), board)
  foam.scale.set(0.254, 0.053, 1.197)
  const straps = new T.MeshStandardMaterial({ color: black })
  for (const z of [0.147, 1.233])
    mount(new T.BoxGeometry(0.493, 0.113, 0.042), straps, board).position.z = z - 0.635
  board.position.set(0.413, 2.156, 0.635)
  board.visible = false
  const pane = mount(
    new T.PlaneGeometry(1.568, 0.742),
    new T.MeshStandardMaterial({
      color: 0x68a4b8,
      roughness: 0.11,
      metalness: 0.32,
      transparent: true,
      opacity: 0.4,
      side: T.DoubleSide,
    }),
  )
  pane.position.set(0, 1.712, -0.75)
  pane.rotation.x = 0.48
  pane.castShadow = false
  mount(lamps.bake(), new T.MeshBasicMaterial({ vertexColors: true })).castShadow = false
  const stopLamp = mount(
    brakes.bake(),
    new T.MeshStandardMaterial({
      vertexColors: true,
      emissive: 0xff1408,
      emissiveIntensity: 0.27,
    }),
  )
  const tire = mudTire(),
    tireFinish = finish(white, 0.72, 0.06)
  const spare = mount(tire, tireFinish)
  spare.position.set(0, 1.368, 2.521)
  spare.rotation.y = -PI / 2
  const wheels = [],
    frontWheels = [],
    axles = []
  for (const z of [-halfWheelbase, halfWheelbase]) {
    const shaft = vehicleParts()
    shaft.disc(steel, 0, 0, 0, 0.065, 1.828, 'x', 12)
    shaft.place(new T.SphereGeometry(0.148, 12, 8), trim)
    shaft.disc(0x893327, 0, 0, Math.sign(z) * 0.108, 0.108, 0.074, 'z', 10)
    const axle = mount(shaft.bake(), hardware, group)
    axle.position.set(0, radius, z)
    axles.push(axle)
    for (const side of sides) {
      const pivot = new T.Group()
      pivot.position.set(side * halfTrack, radius, z)
      group.add(pivot)
      const wheel = mount(tire, tireFinish, pivot)
      wheel.scale.x = side
      wheels.push(wheel)
      if (z < 0) frontWheels.push(pivot)
    }
  }

  let wheelRadius = radius
  function repaint(colors) {
    enamel.color.set(colors[2])
    accent.color.set(colors[4])
  }
  function applyUpgrades(gear = []) {
    const lift = gear.includes('tires') ? 0.04 : 0
    wheelRadius = radius + lift
    body.position.y = lift
    for (const w of wheels) {
      w.parent.position.y = wheelRadius
      w.parent.scale.setScalar(wheelRadius / radius)
    }
    for (const axle of axles) axle.position.y = wheelRadius
    spare.scale.setScalar(wheelRadius / radius)
    spare.position.z = 2.521 + lift
    lockBox.visible = gear.includes('lock')
    board.visible = gear.includes('board')
  }

  // Remove the body's pitch and roll from the four ground heights. Limit
  // the remaining wheel motion to the travel available inside each fender.
  function articulate(heights, y, pitch, roll) {
    for (const [i, w] of wheels.entries()) {
      const p = w.parent.position
      const local = (heights[i] - y + wheelRadius + p.z * sin(pitch)) / cos(pitch)
      const offset = (local + p.x * sin(roll)) / cos(roll) - wheelRadius
      p.y = wheelRadius + T.MathUtils.clamp(offset, -0.182, 0.084)
    }
    for (const [i, axle] of axles.entries()) {
      const left = wheels[i * 2].parent.position.y,
        right = wheels[i * 2 + 1].parent.position.y
      axle.position.y = (left + right) / 2
      axle.rotation.z = Math.atan2(right - left, 2 * halfTrack)
    }
  }
  return {
    group,
    wheels,
    frontWheels,
    brakeLights: [stopLamp],
    occupant,
    repaint,
    applyUpgrades,
    articulate,
    get wheelRadius() {
      return wheelRadius
    },
  }
}
