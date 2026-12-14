export const stops = [
  {
    s: 650,
    name: 'Punta Baja',
    kind: 'Surf camp',
    blurb: 'A clean right peels off the point below the surf shack. Park by the lookout deck before the afternoon wind picks up.',
  },
  {
    s: 1580,
    name: 'Bahía Tortugas',
    kind: 'Fishing village',
    blurb: 'Pangas rock beside the pier under the harbor lighthouse. Refuel at the canopy, stock up, and grab fresh mariscos.',
  },
  {
    s: 2590,
    name: 'San Juanico',
    kind: 'Surf camp',
    blurb: 'Long Scorpion Bay waves wrap the palm-lined headland — and the Arroyo Seco 4×4 rock-crawl trailhead climbs straight into the sierra.',
  },
  {
    s: 3560,
    name: 'Todos Santos',
    kind: 'Pueblo Mágico',
    blurb: 'Pull into the historic plaza beneath Misión Nuestra Señora del Pilar and Hotel California before the final run to Cabo.',
  },
  {
    s: 4610,
    name: 'Cabo San Lucas',
    kind: 'Land’s end',
    blurb: 'El Arco rises where the Pacific meets the Sea of Cortez. You made it all the way down the peninsula.',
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
export const road = (s) =>
  22 * cos((s + 12) / 46) + 14 * sin((s - 35) / 85) + 7 * cos((s + 8) / 24) + 11 * cos((s + 70) / 144)
export const slope = (s) => (road(s + 0.25) - road(s - 0.25)) * 2
export const angle = (s) => Math.atan(slope(s))
export const elevation = (s) =>
  18 + 6.4 * cos((s + 82) / 112) + 3.1 * cos((s + 6) / 53) + 1.4 * sin((s - 38) / 30) + 2.2 * cos(s / 210)
export const dirt = (s) => (s > 850 && s < 1320) || (s > 1960 && s < 2370) || (s > 3830 && s < 4350)
export const shoulder = (s) =>
  6.9 +
  0.6 * sin(s / 14) +
  0.4 * cos(s / 5) +
  stops.reduce((v, p) => v + Math.max(0, 1 - Math.abs(p.s - s) / 58) * 14, 0)
export const edge = (s) => shoulder(s) + 4.2 + 1.5 * sin(s / 26)
export const beach = (s) =>
  edge(s) + elevation(s) * 0.8 + 4 + 6 * (1 + sin(s / 21)) + 14 * (1 + cos(s / 75))
export function ground(s, d) {
  const h = elevation(s),
    a = abs(d)
  const verge = shoulder(s)
  if (a < verge) return h - max(0, a - 4.8) * 0.05
  const e = edge(s),
    b = beach(s)
  if (d < 0)
    return (
      h -
      0.05 * (verge - 4.8) -
      0.29 * min(e - verge, a - verge) -
      (h - 1.65) * clamp((a - e) / (b - e - 6)) -
      max(0, a - b + 6) * 0.16
    )
  const u = d - verge
  return (
    h -
    0.05 * (verge - 4.8) +
    u *
      (0.075 +
        clamp((u - 2) / 8) *
          (0.43 +
            0.22 * sin(s * 0.038) +
            0.19 * cos(0.069 * s + u * 0.12) +
            0.12 * sin(u * 0.32 + s * 0.31))) +
    max(0, u - 24) * (0.17 + 0.13 * cos(0.058 * s + u * 0.14))
  )
}
