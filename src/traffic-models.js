import * as T from 'three'
import { vehicleParts } from './van.js'
import { paint } from './textures.js'

const rubber = 0x181a20,
  trim = 0x20272e,
  glass = 0x1a3449,
  silver = 0xc6cbd0
const sides = [-1, 1]
const tint = (color, shade) => new T.Color(color).multiplyScalar(shade)

// Dimensions in metres, facing +Z, with the origin at the road surface.
// Each cross-section describes distance along the body, half-width and height.
function shell(body, color, floor, sections) {
  let previous
  for (const [z, w, h] of sections) {
    const side = (sign) => [
      [sign * (w - 0.076), floor, z],
      [sign * w, floor + 0.12, z],
      [sign * w, h - 0.15, z],
      [sign * (w - 0.032), h - 0.055, z],
      [sign * (w - 0.15), h, z],
    ]
    const ring = [...side(-1), ...side(1).reverse()]
    if (previous) {
      ring.forEach((p, i) => {
        const j = (i + 1) % ring.length
        body.face(color, [previous[i], p, ring[j], previous[j]])
      })
    } else body.face(color, ring)
    previous = ring
  }
  body.face(color, previous.reverse())
}

// Sloped glass, roof rails, A/C pillars, separate door windows and mirrors.
function greenhouse(body, color, lower, upper, splits) {
  const [rear, nose, w, y] = lower,
    [back, front, roof, h] = upper

  for (const [z0, z1] of [
    [nose, front],
    [rear, back],
  ]) {
    body.face(glass, [
      [-w, y, z0],
      [w, y, z0],
      [roof, h, z1],
      [-roof, h, z1],
    ])
    body.bar(trim, [-w, y, z0], [w, y, z0], 0.055)
  }
  for (const sign of sides) {
    const foot = (z) => [sign * w, y, z]
    const top = (z) => [sign * roof, h, z]
    body.face(glass, [foot(rear), foot(nose), top(front), top(back)])
    body.bar(color, foot(nose), top(front), 0.074)
    body.bar(color, foot(rear), top(back), 0.11)
    body.face(color, [foot(rear), foot(rear + 0.24), top(back + 0.09), top(back)])
    body.bar(trim, foot(rear), foot(nose), 0.045)
    body.bar(color, top(back), top(front), 0.075)
    for (const z of splits) body.bar(trim, foot(z), top(z - 0.046), 0.09)

    body.bar(trim, foot(nose - 0.13), [sign * (w + 0.19), y + 0.11, nose - 0.17], 0.053)
    body.box(trim, sign * (w + 0.206), y + 0.128, nose - 0.17, 0.197, 0.122, 0.148, 0.035)
    body.box(color, sign * (w + 0.206), y + 0.158, nose - 0.126, 0.19, 0.078, 0.089)
  }
  // Two resting wipers follow the rake of the windscreen.
  for (const sign of sides) {
    const x = w * sign * 0.46
    const at = (x, t) => [x, y + (h - y) * t, nose + (front - nose) * t + 0.014]
    body.bar(trim, at(x - 0.3, 0.085), at(x + 0.285, 0.1), 0.018)
    body.bar(trim, at(x - 0.14, 0.02), at(x + 0.012, 0.091), 0.018)
  }
  body.box(color, 0, h + 0.028, (front + back) / 2, roof * 2 + 0.036, 0.083, front - back + 0.052, 0.041)
}

function frontEnd(body, beams, kind, z, h, w) {
  const compact = kind === 'sedan',
    shuttle = kind === 'colectivo'
  const top = h + (compact ? 0.065 : 0.125)
  const bottom = h - (compact ? 0.22 : 0.245)
  const chin = compact ? 0.32 : 0.43
  body.box(shuttle ? 0x353942 : trim, 0, chin, z + 0.025, w * 1.93, shuttle ? 0.17 : 0.096, 0.145, 0.03)
  body.box(0x0d1419, 0, chin + 0.074, z + 0.036, 0.98, 0.115, 0.07)
  const grille = compact ? 0.406 : shuttle ? 0.436 : 0.498
  const foot = compact ? 0.286 : shuttle ? 0.436 : 0.396
  body.face(0x11191d, [
    [-grille, top, z + 0.044],
    [grille, top, z + 0.044],
    [foot, bottom, z + 0.044],
    [-foot, bottom, z + 0.044],
  ])
  const bars = compact ? 6 : 4
  for (let j = 1; j < bars; j++) {
    const t = j / bars
    const chrome = !compact && (j === 1 || !shuttle)
    body.box(
      chrome ? silver : 0x49505a,
      0,
      top - (top - bottom) * t,
      z + 0.052,
      2 * (grille + (foot - grille) * t),
      chrome ? 0.027 : 0.012,
      0.017,
    )
  }
  for (const side of sides) {
    body.bar(
      shuttle ? trim : silver,
      [side * grille, top, z + 0.06],
      [side * foot, bottom, z + 0.06],
      compact ? 0.035 : 0.05,
    )
    const inner = side * grille,
      outer = side * (w - 0.037)
    const y0 = h - (compact ? 0.031 : 0.074)
    const lens = [
      [inner, top - 0.013, z + 0.047],
      [outer, top + 0.009, z + 0.002],
      [outer, y0, z + 0.002],
      [inner, y0 - 0.021, z + 0.047],
    ]
    body.face(0x485663, lens)
    beams.face(
      0xfff7dc,
      lens.map(([x, y, d]) => [x, y, d + 0.009]),
    )
    if (compact) {
      // Wrap the lamp around the crease in the fender.
      const tip = [side * 0.856, 0.784, 1.814]
      const edge = [side * 0.858, 0.718, 1.812]
      const kink = [side * 0.821, 0.654, 2.024]
      body.face(0xc6d9e3, [lens[1], tip, edge, kink, lens[2]])
      body.bar(silver, lens[1], tip, 0.018)
      body.bar(trim, lens[2], kink, 0.025)
      body.bar(0xe88418, kink, edge, 0.026)
    } else {
      const divider = (inner + outer) * 0.5
      body.box(0x687881, divider, h + 0.023, z + 0.042, 0.018, 0.209, 0.023)
      body.box(0xff9d23, outer, h + 0.024, z - 0.022, 0.049, 0.18, 0.099)
      if (!shuttle) body.box(silver, side * 0.615, chin + 0.056, z + 0.047, 0.333, 0.106, 0.089)
    }
    body.bar(trim, lens[0], lens[1], 0.021)
    body.bar(trim, lens[2], lens[3], 0.022)
    body.box(trim, side * (w - 0.16), chin + 0.117, z + 0.04, 0.159, 0.115, 0.086)
    body.disc(silver, side * (w - 0.16), chin + 0.116, z + 0.089, 0.035, 0.016, 'z', 10)
  }
  body.box(shuttle ? trim : silver, 0, bottom, z + 0.065, foot * 2 + 0.03, 0.036, 0.054)
  if (!shuttle) {
    body.disc(silver, 0, h - 0.018, z + 0.083, 0.069, 0.026, 'z', 14)
    body.disc(trim, 0, h - 0.018, z + 0.098, 0.051, 0.014, 'z', 14)
  }
  // Plate with a state band, without using real vehicle registrations.
  body.box(0xf3eee1, 0, chin + 0.123, z + 0.092, 0.322, 0.154, 0.025)
  body.box(0x05776d, 0, chin + 0.182, z + 0.106, 0.314, 0.026, 0.01)
  for (let i = -3; i <= 3; i++) body.box(trim, i * 0.039, chin + 0.115, z + 0.106, 0.021, 0.057, 0.01)
}

function sedan(body, beams, color) {
  shell(body, color, 0.188, [
    [-2.23, 0.686, 0.866],
    [-2.11, 0.829, 0.943],
    [-1.65, 0.872, 1.01],
    [-0.84, 0.873, 1.001],
    [0.15, 0.874, 0.97],
    [1.098, 0.872, 0.941],
    [1.54, 0.867, 0.87],
    [2.02, 0.817, 0.795],
    [2.22, 0.707, 0.72],
  ])
  greenhouse(body, color, [-1.63, 1.08, 0.796, 0.967], [-0.855, 0.34, 0.68, 1.406], [-0.225])
  for (const k of sides) {
    body.bar(silver, [k * 0.794, 0.984, -1.56], [k * 0.794, 0.954, 1.079], 0.02)
    body.bar(trim, [k * 0.875, 0.39, -0.224], [k * 0.874, 0.894, -0.224], 0.012)
    body.box(trim, k * 0.864, 0.236, 0, 0.051, 0.055, 1.89)
    body.box(0x8a0c21, k * 0.566, 0.758, -2.198, 0.307, 0.127, 0.106)
    body.box(0xfe3929, k * 0.566, 0.785, -2.254, 0.308, 0.038, 0.012)
    body.box(0xfde5c4, k * 0.476, 0.739, -2.254, 0.116, 0.026, 0.012)
    body.face(0xa91825, [
      [k * 0.71, 0.823, -2.22],
      [k * 0.861, 0.888, -1.938],
      [k * 0.851, 0.765, -2.053],
      [k * 0.71, 0.69, -2.22],
    ])
    body.bar(trim, [k * 0.879, 0.329, -1.017], [k * 0.879, 0.82, -1.201], 0.014)
    body.bar(tint(color, 0.66), [k * 0.877, 0.684, -1.613], [k * 0.878, 0.638, 1.545], 0.012)
    body.bar(trim, [k * 0.869, 0.427, 0.87], [k * 0.878, 0.804, 0.946], 0.011)
    for (const z of [-1.005, -0.363]) {
      body.box(trim, k * 0.876, 0.827, z, 0.034, 0.043, 0.168)
      body.box(silver, k * 0.891, 0.84, z, 0.019, 0.019, 0.14)
    }
    body.bar(color, [k * 0.79, 0.962, 1.08], [k * 0.787, 0.849, 1.053], 0.056)
  }
  body.box(trim, 0, 0.294, -2.227, 1.378, 0.079, 0.073)
  body.box(silver, 0, 0.77, -2.234, 0.82, 0.028, 0.02)
  body.box(0xf4f0df, 0, 0.594, -2.237, 0.31, 0.143, 0.021)
  frontEnd(body, beams, 'sedan', 2.22, 0.648, 0.742)
  return { width: 0.872, radius: 0.309, axles: [-1.34, 1.3], nose: 2.22, light: 0.65 }
}

function pickup(body, beams, color, seafood) {
  // Short single cab and a separate, open long bed with rolled top rails.
  shell(body, color, 0.288, [
    [-0.49, 0.895, 1.128],
    [1.185, 0.899, 1.118],
    [1.98, 0.897, 1.093],
    [2.46, 0.785, 1.016],
  ])
  greenhouse(body, color, [-0.45, 1.129, 0.811, 1.12], [-0.39, 0.59, 0.713, 1.703], [])
  body.box(trim, 0, 0.541, -1.501, 1.66, 0.372, 2.09)
  body.box(0x343d42, 0, 0.72, -1.5, 1.6, 0.06, 2.04)
  body.box(color, 0, 0.779, -2.503, 1.75, 0.716, 0.114)
  body.box(trim, 0, 1.146, -2.505, 1.78, 0.049, 0.124)
  body.box(trim, 0, 0.963, -2.57, 0.261, 0.068, 0.023)
  body.box(silver, 0, 0.381, -2.55, 1.817, 0.159, 0.149)
  for (const side of sides) {
    body.box(color, side * 0.823, 0.727, -1.526, 0.149, 0.815, 2.005)
    body.box(trim, side * 0.823, 1.151, -1.526, 0.156, 0.045, 2.036)
    body.box(trim, side * 0.908, 0.294, 0.429, 0.104, 0.097, 1.416)
    body.box(0xb0211a, side * 0.817, 0.895, -2.58, 0.139, 0.366, 0.055)
    body.box(0xfbf6dc, side * 0.817, 0.868, -2.61, 0.125, 0.076, 0.015)
    body.box(trim, side * 0.902, 0.763, -0.497, 0.015, 0.668, 0.027)
    body.box(trim, side * 0.9, 0.963, -0.235, 0.026, 0.046, 0.169)
    body.box(silver, side * 0.909, 0.973, -0.235, 0.029, 0.021, 0.131)
    body.box(tint(color, 0.55), side * 0.9, 0.864, 0.935, 0.019, 0.016, 2.91)
    body.box(tint(color, 0.55), side * 0.899, 0.869, -1.527, 0.011, 0.022, 1.949)
    body.bar(trim, [side * 0.905, 0.411, 0.924], [side * 0.905, 1.002, 0.939], 0.018)
    body.box(0xe9a230, side * 0.899, 0.927, 1.096, 0.014, 0.044, 0.126)
    for (const z of [-0.61, -2.263]) body.bar(silver, [side * 0.835, 1.138, z], [side * 0.74, 1.794, z], 0.048)
  }
  for (const z of [-0.61, -2.263]) body.bar(silver, [-0.748, 1.794, z], [0.748, 1.794, z], 0.052)
  for (const side of sides) {
    body.box(silver, side * 0.738, 1.793, -1.396, 0.052, 0.05, 1.93)
  }
  if (seafood) {
    for (const [x, z, c] of [
      [-0.347, -1.88, 0x188ab6],
      [0.347, -1.873, 0xc44c30],
      [0.092, -1.012, 0x20a793],
    ]) {
      body.box(c, x, 1.033, z, 0.599, 0.548, 0.718)
      body.box(0xfff8e7, x, 1.342, z, 0.627, 0.106, 0.747)
      body.box(trim, x, 1.258, z - 0.37, 0.118, 0.089, 0.03)
    }
    for (const side of sides) body.bar(0xefa42c, [side * 0.811, 1.146, -2.12], [-side * 0.184, 1.411, -1.838], 0.03)
  } else {
    for (const x of [-0.324, 0.17]) body.box(0xcacac0, x, 1.87, -1.148, 0.053, 0.119, 3.013)
    for (let i = 0; i < 10; i++) body.box(silver, -0.077, 1.839, 0.237 - i * 0.31, 0.497, 0.06, 0.046)
    for (const z of [-0.61, -2.263]) body.box(0xf28d1b, -0.08, 1.887, z, 0.603, 0.132, 0.044)
  }
  frontEnd(body, beams, 'pickup', 2.46, 0.87, 0.819)
  return { width: 0.898, radius: 0.36, axles: [-1.431, 1.562], nose: 2.46, light: 0.87 }
}

function colectivo(body, beams, color) {
  shell(body, color, 0.216, [
    [-2.593, 0.828, 1.134],
    [-2.482, 0.96, 1.14],
    [1.89, 0.961, 1.12],
    [2.407, 0.921, 1.031],
    [2.59, 0.838, 0.944],
  ])
  greenhouse(body, color, [-2.531, 2.03, 0.89, 1.12], [-2.438, 1.47, 0.812, 1.98], [-1.5, -0.275, 0.844])
  body.box(0xfaf6e8, 0, 2.043, -0.464, 1.74, 0.177, 4.118, 0.083)
  body.box(0xfaf6e8, 0, 2.147, -0.52, 1.45, 0.061, 3.852, 0.029)
  // The local taxi de ruta uses a contrasting belt and a destination board.
  for (const k of sides) {
    body.box(0xe82829, k * 0.96, 0.939, -0.275, 0.018, 0.218, 4.405)
    body.face(0xe82829, [
      [k * 0.969, 0.83, 1.9],
      [k * 0.969, 1.047, 1.9],
      [k * 0.849, 1.005, 2.589],
      [k * 0.855, 0.934, 2.589],
    ])
    body.box(0xffeac7, k * 0.96, 0.794, -0.271, 0.017, 0.028, 4.405)
    body.box(0xcb161b, k * 0.817, 0.777, -2.596, 0.176, 0.674, 0.051)
    body.box(0xffe3ae, k * 0.817, 0.853, -2.625, 0.167, 0.145, 0.019)
    body.box(0x34373c, k * 0.939, 0.27, -0.05, 0.112, 0.106, 4.756)
    body.box(0xbad4dc, k * 0.956, 0.351, 0, 0.099, 0.032, 2.209)
    body.box(silver, k * 0.963, 0.888, 0.682, 0.027, 0.048, 0.226)
    body.box(trim, k * 0.964, 0.921, 1.03, 0.021, 0.048, 0.19)
    for (const z of [-1.788, 0.199]) body.box(0xe3e9de, k * 0.965, 0.956, z, 0.024, 0.096, 0.268)
    body.box(trim, k * 0.962, 0.75, 0.844, 0.024, 0.673, 0.019)
  }
  body.box(0xec3130, 0, 0.97, 2.583, 1.72, 0.072, 0.063)
  body.box(0xeeeeec, 0, 0.741, -2.604, 0.338, 0.166, 0.019)
  frontEnd(body, beams, 'colectivo', 2.59, 0.791, 0.83)
  return { width: 0.96, radius: 0.342, axles: [-1.608, 1.514], nose: 2.59, light: 0.791 }
}

// An air-cooled coastal runabout with raised fenders, round sealed beams,
// running boards, a curved rear deck and a longboard on the rain gutters.
function vocho(body, beams, color) {
  const chrome = 0xe6e2d4
  shell(body, color, 0.24, [
    [-2.012, 0.362, 0.67],
    [-1.894, 0.529, 0.833],
    [-1.535, 0.623, 0.968],
    [-1.062, 0.682, 1.063],
    [-0.44, 0.704, 1.057],
    [0.766, 0.692, 1.022],
    [1.165, 0.599, 0.963],
    [1.561, 0.487, 0.845],
    [1.857, 0.372, 0.649],
    [1.995, 0.28, 0.446],
  ])
  greenhouse(body, color, [-1.335, 0.791, 0.643, 1.023], [-0.842, 0.469, 0.535, 1.425], [-0.305])
  const oval = (c, x, y, z, a, b, d) => {
    body.place(new T.SphereGeometry(1, 16, 10).scale(a, b, d), c, x, y, z)
  }
  oval(color, 0, 1.449, -0.19, 0.563, 0.097, 0.747)
  for (const k of sides) {
    for (const z of [-1.234, 1.178]) {
      oval(color, k * 0.589, 0.578, z, 0.254, 0.301, 0.706)
      body.box(color, k * 0.678, 0.424, z, 0.213, 0.279, 1.082)
    }
    body.box(0x39373a, k * 0.732, 0.248, 0, 0.216, 0.066, 1.736)
    body.box(chrome, k * 0.835, 0.258, 0, 0.016, 0.019, 1.696)
    body.bar(chrome, [k * 0.669, 0.956, -1.128], [k * 0.709, 0.948, 0], 0.023)
    body.bar(chrome, [k * 0.709, 0.948, 0], [k * 0.681, 0.918, 0.873], 0.023)
    body.box(trim, k * 0.704, 0.632, -0.302, 0.019, 0.728, 0.014)
    body.box(chrome, k * 0.719, 0.89, -0.171, 0.031, 0.044, 0.151)
    body.disc(chrome, k * 0.612, 0.683, 1.803, 0.136, 0.065, 'z', 20)
    body.disc(trim, k * 0.612, 0.683, 1.837, 0.113, 0.015, 'z', 20)
    beams.disc(0xfff8ca, k * 0.612, 0.683, 1.848, 0.096, 0.021, 'z', 16)
    oval(0xff9619, k * 0.622, 0.859, 1.436, 0.056, 0.048, 0.092)
    oval(0xc9201b, k * 0.601, 0.616, -1.922, 0.069, 0.146, 0.05)
    body.box(chrome, k * 0.577, 0.408, 1.966, 0.058, 0.227, 0.101)
    for (const z of [-0.665, 0.289]) {
      body.bar(trim, [k * 0.571, 1.429, z], [k * 0.491, 1.603, z], 0.034)
    }
  }
  for (const z of [-0.665, 0.289]) {
    body.box(chrome, 0, 1.599, z, 1.13, 0.042, 0.052)
    body.box(0xc66b35, 0, 1.708, z, 0.649, 0.025, 0.054)
  }
  oval(0xfff5cd, 0, 1.659, -0.183, 0.305, 0.052, 1.236)
  oval(0xde3a18, 0, 1.685, -0.183, 0.084, 0.029, 1.169)
  body.face(0xe15829, [
    [0, 1.677, -1.156],
    [0, 1.852, -1.261],
    [0, 1.764, -1.082],
    [0, 1.686, -0.948],
  ])
  for (const z of [-2.02, 1.98]) {
    body.box(chrome, 0, 0.384, z, 1.559, 0.104, 0.12, 0.04)
    body.box(trim, 0, 0.397, z + Math.sign(z) * 0.052, 1.36, 0.036, 0.025)
    body.box(0xf9f2d7, 0, 0.346, z + Math.sign(z) * 0.081, 0.328, 0.159, 0.025)
  }
  body.bar(chrome, [0, 1.007, 0.851], [0, 0.838, 1.592], 0.023)
  return { width: 0.819, radius: 0.305, axles: [-1.234, 1.178], nose: 1.803, light: 0.683 }
}

function wheelGeometry(radius, truck) {
  const wheel = vehicleParts()
  wheel.disc(rubber, 0, 0, 0, radius, 0.211, 'x', 20)
  wheel.disc(0x303236, 0, 0, 0, radius * 0.854, 0.22, 'x', 20)
  wheel.disc(silver, 0, 0, 0, radius * 0.608, 0.225, 'x', 20)
  wheel.disc(0x33353b, 0, 0, 0, radius * 0.533, 0.228, 'x', 20)
  wheel.disc(silver, 0, 0, 0, radius * 0.238, 0.244, 'x', 12)
  wheel.disc(trim, 0, 0, 0, radius * 0.122, 0.251, 'x', 12)
  const n = truck ? 6 : 10
  for (let i = 0; i < n; i++) {
    const angle = (i * 2 * Math.PI) / n
    wheel.box(
      silver,
      0,
      0.114 * Math.cos(angle),
      0.114 * Math.sin(angle),
      0.241,
      radius * 0.489,
      truck ? 0.066 : 0.027,
      0,
      angle,
    )
  }
  return wheel.bake()
}

export const fleet = {
  bug: ['vocho', 0x5ebace],
  ruby: ['sedan', 0xc42220],
  silver: ['sedan', 0xb9c4cf],
  taxi: ['colectivo', 0x22262a],
  dock: ['pickup', 0x137483],
  work: ['pickup', 0xeee9d7],
}

export function vehicleGeometry(id) {
  const [kind, color] = fleet[id]
  const windows = vehicleParts(),
    body = vehicleParts(windows),
    beams = vehicleParts()
  const make = { sedan, pickup, vocho, colectivo }[kind]
  const spec = make(body, beams, color, id === 'dock')
  const { width, radius, axles } = spec
  for (const z of axles)
    for (const side of sides) {
      const arch = new T.RingGeometry(radius * 0.935, radius + 0.045, 16, 1, -0.29, Math.PI + 0.58)
      body.place(arch.rotateY(Math.PI / 2), trim, side * (width + 0.012), radius, z)
    }
  return {
    ...spec,
    body: body.bake(),
    glass: windows.bake(),
    lamps: beams.bake(),
    wheel: wheelGeometry(radius, kind !== 'sedan'),
  }
}

export function routeSign() {
  return paint(256, 56, (c, w, h) => {
    c.fillStyle = '#fff4ce'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#17272b'
    c.font = '900 49px sans-serif'
    c.textAlign = 'center'
    c.fillText('CENTRO', 128, 46)
  })
}
