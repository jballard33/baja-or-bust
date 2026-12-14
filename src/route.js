import { terrain } from './geography.js'
export const stops = [
  {
    s: 650,
    name: 'Punta Baja',
    kind: 'Surf camp',
    blurb:
      'A clean right peels off the point below the surf shack. Park by the lookout deck before the afternoon wind picks up.',
  },
  {
    s: 1580,
    name: 'Bahía Tortugas',
    kind: 'Fishing village',
    blurb:
      'Pangas rock beside the pier under the harbor lighthouse. Refuel at the canopy, stock up, and grab fresh mariscos.',
  },
  {
    s: 2590,
    name: 'San Juanico',
    kind: 'Surf camp',
    blurb:
      'Long Scorpion Bay waves wrap the palm-lined headland — and the Arroyo Seco 4×4 rock-crawl trailhead climbs straight into the sierra.',
  },
  {
    s: 3560,
    name: 'Todos Santos',
    kind: 'Pueblo Mágico',
    blurb:
      'Pull into the historic plaza beneath Misión Nuestra Señora del Pilar and Hotel California before the final run to Cabo.',
  },
  {
    s: 4610,
    name: 'Cabo San Lucas',
    kind: 'Land’s end',
    blurb:
      'El Arco rises where the Pacific meets the Sea of Cortez. You made it all the way down the peninsula.',
  },
]
export const { sin, cos, abs, max, min } = Math
export const clamp = (x, a = 0, b = 1) => max(a, min(b, x))
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
// The cross-track deflection is measured from the mapped route. Compress
// its radius and add local bends so the tightest switchbacks stay driveable.
export const road = (s) => {
  const mix = clamp((s + 1080) / 180)
  const curve = 0.023 * terrain(s, 5)
  return (
    curve * (0.46 + 0.54 * mix) +
    4.8 * cos((s + 90) / 28) +
    mix * (9 * sin((s - 35) / 53) + 3.3 * sin((s + 43) / 16))
  )
}
export const slope = (s) => (road(s + 0.25) - road(s - 0.25)) * 2
export const angle = (s) => Math.atan(slope(s))
// Compress the measured grade independently from the horizontal scale.
const profileHeight = (s) =>
  5.2 +
  0.91 * Math.sqrt(4 + Math.max(0, terrain(s, 0))) +
  (1.25 * cos(s / 24) + 1.7 * sin(s / 59)) * clamp((s + 950) / 200)
// Leave a level turnout for the town, camp and pier models.
export function elevation(s) {
  for (const stop of stops) {
    const distance = abs(s - stop.s)
    if (distance > 160) continue
    const t = clamp((distance - 17) / 143)
    const ease = t * t * (3 - 2 * t)
    return profileHeight(stop.s) * (1 - ease) + profileHeight(s) * ease
  }
  return profileHeight(s)
}
export const dirt = (s) =>
  (s > 594 && s < 705) || (s > 882 && s < 1034) || (s > 1430 && s < 1530) || (s > 2430 && s < 2730)
export const urban = (s) => s < -615 || (s > -480 && s < -384) || (s > -68 && s < 41)
export const shore = (s, side) => clamp(terrain(s, side < 0 ? 3 : 4) / 94)
export const coast = (s) => max(shore(s, -1), shore(s, 1))
export const shoulder = (s) =>
  6.9 +
  (urban(s) ? 0 : 0.45 * sin(s / 14) + 0.3 * cos(s / 5)) +
  stops.reduce((v, p) => v + max(0, 1 - abs(p.s - s) / 58) * 14, 0)
export const edge = (s) => shoulder(s) + 4.2 + 1.5 * sin(s / 26)
export const beach = (s, side = -1) =>
  edge(s) +
  elevation(s) * 0.84 +
  5 +
  5 * (1 + sin(s / 21)) +
  6 * (1 + cos(s / 75)) +
  197 * (1 - shore(s, side)) ** 1.5
export function ground(s, d) {
  const a = abs(d),
    h = elevation(s),
    verge = shoulder(s)
  if (a < verge) return h - max(0, a - 4.8) * 0.05
  const base = h - 0.05 * (verge - 4.8)
  const u = a - verge,
    sea = shore(s, d)
  let flats = urban(s) ? (s > -855 && s < -615 ? 16 : 36) : 1
  if (d < 0 && s > 540) {
    for (const stop of stops) flats = max(flats, min(51, 97 - abs(stop.s - s)))
  }
  const v = max(0, u - flats)
  const ridge = clamp(terrain(s, d < 0 ? 1 : 2) / 350)
  const hills =
    (v / (1 + v / 95)) *
    (0.04 +
      clamp(v / 9) *
        (0.13 +
          0.43 * ridge +
          0.083 * sin(0.038 * s) +
          0.066 * cos(0.069 * s + v * 0.12) +
          0.06 * sin(v * 0.32 + s * 0.31)))
  // Taper the outer mesh into the water, including when a distant land
  // section can be seen across a bay on the other side of a hairpin.
  const far = clamp((a - 115) / 175)
  const taper = far * far * (3 - 2 * far)
  if (sea <= 0) return (base + hills) * (1 - taper) - taper * 6
  const b = beach(s, d),
    e = edge(s)
  const drop = clamp((a - e) / (b - e - 5)) * clamp(sea * 4)
  const bank = (base + hills * (1 - sea)) * (1 - drop) - max(0, a - b + 5) * 0.25
  return bank * (1 - taper) - taper * 6
}
